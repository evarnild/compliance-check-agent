// Runs the retrieval routes over the seed cases that have expected sections
// (§3 spec, B13). The expected sections are used to score only: retrieval gets
// the requirement's paraphrase and nothing else.
import type { Client } from 'pg';
import type { Usage } from '../domain/model-catalog.ts';
import type { CaseResult, RouteResult } from '../domain/retrieval-report.ts';
import type { Reranker } from '../models/providers.ts';
import { rerankMerged, search } from '../retrieve/retrieve.ts';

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

export interface Measured {
  deviceId: string;
  embedding: RouteResult['choice']['embedding'];
  rerankers: readonly Reranker[];
  usage: Usage;
  /** Milliseconds; for the time a route took. */
  clock: () => number;
}

/** One result per reranker. Each case is searched once, and its merged list reranked by each. */
export async function measure(client: Client, { deviceId, embedding, rerankers, usage, clock }: Measured): Promise<RouteResult[]> {
  const routes = rerankers.map((reranker) => ({ reranker, cases: [] as CaseResult[], milliseconds: 0 }));
  for (const { reference, paraphrase, expected } of await measuredCases(client, deviceId)) {
    const started = clock();
    const searched = await search(client, deviceId, embedding, paraphrase);
    const searching = clock() - started;
    for (const route of routes) {
      const from = clock();
      const ranked = await rerankMerged(route.reranker, paraphrase, searched, usage);
      route.milliseconds += searching + clock() - from;
      route.cases.push({
        reference,
        expected,
        stages: {
          keyword: searched.keyword.map(sectionName),
          vector: searched.vector.map(sectionName),
          merged: searched.merged.map((m) => sectionName(m.item)),
          reranked: ranked.map((r) => sectionName(r.passage)),
        },
      });
    }
  }
  return routes.map(({ reranker, cases, milliseconds }) => ({
    choice: { embedding, reranker: reranker.name },
    cases,
    seconds: milliseconds / 1000,
  }));
}
