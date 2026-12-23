// Runs the retrieval routes over the seed cases that have expected sections
// (§3 spec, B13). The expected sections are used to score only: retrieval gets
// the requirement's paraphrase and nothing else.
import type { Client } from 'pg';
import { addUsage, estimateTokens, type ModelName, type Spent, type Usage } from '../domain/model-catalog.ts';
import type { CaseResult, RouteResult } from '../domain/retrieval-report.ts';
import { searchText } from '../domain/search-text.ts';
import type { Reranker } from '../models/providers.ts';
import type { Ranked } from '../retrieve/rerank.ts';
import { rerankMerged, search, topPassages } from '../retrieve/retrieve.ts';
import type { Found } from '../retrieve/search.ts';

const sectionName = (s: { title: string; heading: string }) => `${s.title}: ${s.heading}`;

// "Applicable" comes from the seed cases until step 4 (§3 spec, "Assumptions").
// The cases expected to be `missing` name no section, so they aren't measured.
async function measuredCases(client: Client, deviceId: string) {
  const sql = `SELECT r.reference, r.text_paraphrase AS paraphrase,
      array_agg(d.title || ': ' || s.heading ORDER BY e.at) AS expected
    FROM eval_case c
    JOIN requirement r ON r.id = c.requirement_id
    CROSS JOIN unnest(c.expected_section_ids) WITH ORDINALITY AS e(id, at)
    JOIN section s ON s.id = e.id
    JOIN document d ON d.id = s.document_id
   WHERE c.device_id = $1 AND c.source = 'seed'
   GROUP BY r.id ORDER BY r.id`;
  const { rows } = await client.query<{ reference: string; paraphrase: string; expected: string[] }>(sql, [deviceId]);
  if (!rows.length) throw new Error('No seed case with expected sections to measure');
  return rows;
}

/** The texts that a route's embedding model embeds once: every current section. */
async function sectionTexts(client: Client, deviceId: string): Promise<string[]> {
  const sql = `SELECT s.heading, s.text FROM section s JOIN document d ON d.id = s.document_id
    WHERE d.device_id = $1 AND d.replaced_at IS NULL`;
  const { rows } = await client.query<{ heading: string; text: string }>(sql, [deviceId]);
  return rows.map((row) => searchText(row.heading, row.text));
}

export interface Measured {
  deviceId: string;
  embedding: RouteResult['choice']['embedding'];
  rerankers: readonly Reranker[];
  usage: Usage;
  /** Milliseconds; for the time a route took. */
  clock: () => number;
}

/** Adds what one request spent to the run's total and to its route's. */
function addSpent(spent: Usage, ...totals: Usage[]) {
  for (const [model, tokens] of Object.entries(spent) as [ModelName, Spent][]) {
    for (const total of totals) addUsage(total, model, tokens);
  }
}

/**
 * One result per reranker. Each case is searched once, and its merged list
 * reranked by each. A reranker that fails for good is asked nothing more, and the
 * others go on (§3 spec, B14).
 */
export async function measure(client: Client, { deviceId, embedding, rerankers, usage, clock }: Measured): Promise<RouteResult[]> {
  const routes = rerankers.map((reranker) => ({
    reranker,
    cases: [] as CaseResult[],
    milliseconds: 0,
    spent: {} as Usage,
    failure: null as RouteResult['failure'],
  }));
  const cases = await measuredCases(client, deviceId);
  const embeddingTokens = estimateTokens([...(await sectionTexts(client, deviceId)), ...cases.map((c) => c.paraphrase)]);
  for (const { reference, paraphrase, expected } of cases) {
    const started = clock();
    const searched = await search(client, deviceId, embedding, paraphrase);
    const searching = clock() - started;
    for (const route of routes) {
      const from = clock();
      let ranked: Ranked<Found>[] | null = null;
      if (!route.failure) {
        const spent: Usage = {};
        try {
          ranked = await rerankMerged(route.reranker, paraphrase, searched, spent);
        } catch (error) {
          // All it can throw is fixed text: a provider's error or two bad orders.
          route.failure = { reference, message: (error as Error).message };
        } finally {
          addSpent(spent, usage, route.spent);
        }
      }
      route.milliseconds += searching + clock() - from;
      route.cases.push({
        reference,
        expected,
        stages: {
          keyword: searched.keyword.map(sectionName),
          vector: searched.vector.map(sectionName),
          merged: searched.merged.map((m) => sectionName(m.item)),
          reranked: (ranked ?? []).map((r) => sectionName(r.passage)),
        },
        passages:
          ranked && topPassages(route.reranker, searched, ranked).map((p) => ({ section: sectionName(p), stages: p.stages })),
      });
    }
  }
  return routes.map(({ reranker, cases, milliseconds, spent, failure }) => ({
    choice: { embedding, reranker: reranker.name },
    cases,
    seconds: milliseconds / 1000,
    embeddingTokens,
    reranking: spent[reranker.name] ?? { input: 0, output: 0 },
    failure,
  }));
}
