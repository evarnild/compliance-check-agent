// Brings the database in line with the fixture files (§3 spec, B1 and B4-B7).
// Every statement writes only what differs, so that a second load of the same
// files writes nothing.
import { createHash } from 'node:crypto';
import type { Client } from 'pg';
import { connected } from '../db/admin.ts';
import type { FixtureSources } from '../domain/fixture-checks.ts';
import { fixtureContent, type CaseContent, type DocumentContent, type FixtureContent } from '../domain/load-content.ts';
import { searchText } from '../domain/search-text.ts';
import type { EmbeddingKind } from '../domain/vocabulary.ts';
import type { Embedder } from '../models/embedder.ts';
import { missingTexts, saveEmbeddings } from './embeddings.ts';

export interface LoadOptions {
  /** The fixture files and §2's findings on them. */
  read: () => { sources: FixtureSources; problems: string[] };
  /** One per embedding model whose embeddings the database should hold. */
  embedders: readonly Embedder[];
  /**
   * Called once, before the first model call, with the embedders that have
   * something to embed. It throws when a key or a server is missing.
   */
  beforeCalls?: (needed: readonly string[]) => Promise<void>;
}

export interface LoadResult {
  /** The device the files describe. */
  deviceId: string;
  /** Rows of the device, documents, requirements and cases that were written. */
  written: number;
  /** Texts embedded, by model. */
  embedded: Record<string, number>;
}

/** The problems §2's checks found: nothing is loaded. */
export class FixtureProblems extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(`The fixture files have problems:\n${problems.join('\n')}`);
    this.problems = problems;
  }
}

async function written(client: Client, sql: string, values: unknown[]): Promise<number> {
  return (await client.query(sql, values)).rowCount ?? 0;
}

// The spec doesn't say how a device is known: by its tenant, here the default,
// and its name (plan, "Assumptions I made").
async function storeDevice(client: Client, device: FixtureContent['device']) {
  const values = [device.name, device.class, device.is_active, device.has_software, device.is_sterile, device.version];
  const facts = 'class, is_active, has_software, is_sterile, version';
  const own = "tenant_id = 'default' AND name = $1";
  let count = await written(client, `UPDATE device SET (${facts}) = ($2, $3, $4, $5, $6) WHERE ${own} AND (${facts}) IS DISTINCT FROM ($2, $3::boolean, $4::boolean, $5::boolean, $6)`, values);
  count += await written(client, `INSERT INTO device (name, ${facts}) SELECT $1, $2, $3, $4, $5, $6 WHERE NOT EXISTS (SELECT 1 FROM device WHERE ${own})`, values);
  const { rows } = await client.query<{ id: string }>(`SELECT id FROM device WHERE ${own}`, [device.name]);
  return { id: rows[0]!.id, count };
}

/**
 * A changed or gone document is marked as replaced and keeps its sections; an
 * earlier text that comes back gets its row again (§3 spec, B5).
 */
async function storeDocuments(client: Client, deviceId: string, documents: DocumentContent[]): Promise<number> {
  const hashed = documents.map((d) => ({ ...d, sha256: createHash('sha256').update(d.text).digest('hex') }));
  const wanted = '(title, sha256) IN (SELECT * FROM unnest($2::text[], $3::text[]))';
  const values = [deviceId, hashed.map((d) => d.title), hashed.map((d) => d.sha256)];
  // Replaced first: a title has one current document at a time.
  let count = await written(client, `UPDATE document SET replaced_at = now() WHERE device_id = $1 AND replaced_at IS NULL AND NOT ${wanted}`, values);
  count += await written(client, `UPDATE document SET replaced_at = NULL WHERE device_id = $1 AND replaced_at IS NOT NULL AND ${wanted}`, values);
  for (const document of hashed) {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO document (device_id, title, version, sha256) SELECT $1, $2, $3, $4
        WHERE NOT EXISTS (SELECT 1 FROM document WHERE device_id = $1 AND title = $2 AND sha256 = $4) RETURNING id`,
      [deviceId, document.title, document.version, document.sha256],
    );
    const id = rows[0]?.id;
    if (id === undefined) continue;
    count++;
    for (const [index, { heading, text, start, end }] of document.sections.entries()) {
      count += await written(
        client,
        'INSERT INTO section (document_id, heading, ordinal, text, start_offset, end_offset) VALUES ($1, $2, $3, $4, $5, $6)',
        [id, heading, index + 1, text, start, end],
      );
    }
  }
  return count;
}

/** Known by source, reference and version (§3 spec, B6). Ones that left the file stay. */
async function storeRequirements(client: Client, requirements: FixtureContent['requirements']): Promise<number> {
  const own = 'source = $1 AND reference = $2 AND version = $3';
  let count = 0;
  for (const r of requirements) {
    const values = [r.source, r.reference, r.version, r.text_paraphrase, r.applicability_rule];
    count += await written(client, `UPDATE requirement SET (text_paraphrase, applicability_rule) = ($4, $5) WHERE ${own} AND (text_paraphrase, applicability_rule) IS DISTINCT FROM ($4, $5)`, values);
    count += await written(client, `INSERT INTO requirement (source, reference, version, text_paraphrase, applicability_rule) SELECT $1, $2, $3, $4, $5 WHERE NOT EXISTS (SELECT 1 FROM requirement WHERE ${own})`, values);
  }
  return count;
}

async function sectionId(client: Client, deviceId: string, document: string, heading: string): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `SELECT s.id FROM section s JOIN document d ON d.id = s.document_id
      WHERE d.device_id = $1 AND d.replaced_at IS NULL AND d.title = $2 AND s.heading = $3`,
    [deviceId, document, heading],
  );
  if (!rows[0]) throw new Error(`No current section "${heading}" in "${document}"`);
  return rows[0].id;
}

/** Seed cases follow the current sections; cases from expert review are never touched (§3 spec, B5). */
async function storeCases(client: Client, deviceId: string, cases: CaseContent[]): Promise<number> {
  const own = "requirement_id = $1 AND device_id = $2 AND source = 'seed'";
  const kept: string[] = [];
  let count = 0;
  for (const { requirement, verdict, sections } of cases) {
    const { rows } = await client.query<{ id: string }>(
      'SELECT id FROM requirement WHERE source = $1 AND reference = $2 AND version = $3',
      [requirement.source, requirement.reference, requirement.version],
    );
    const requirementId = rows[0]!.id;
    kept.push(requirementId);
    const expected: string[] = [];
    for (const { document, heading } of sections) expected.push(await sectionId(client, deviceId, document, heading));
    const values = [requirementId, deviceId, verdict, expected];
    count += await written(client, `UPDATE eval_case SET (expected_verdict, expected_section_ids) = ($3, $4::bigint[]) WHERE ${own} AND (expected_verdict, expected_section_ids) IS DISTINCT FROM ($3, $4::bigint[])`, values);
    count += await written(client, `INSERT INTO eval_case (requirement_id, device_id, expected_verdict, expected_section_ids, source) SELECT $1, $2, $3, $4::bigint[], 'seed' WHERE NOT EXISTS (SELECT 1 FROM eval_case WHERE ${own})`, values);
  }
  count += await written(client, "DELETE FROM eval_case WHERE device_id = $1 AND source = 'seed' AND requirement_id <> ALL ($2::bigint[])", [deviceId, kept]);
  return count;
}

async function store(client: Client, content: FixtureContent) {
  const device = await storeDevice(client, content.device);
  const count =
    device.count +
    (await storeDocuments(client, device.id, content.documents)) +
    (await storeRequirements(client, content.requirements)) +
    (await storeCases(client, device.id, content.cases));
  return { deviceId: device.id, written: count };
}

async function embed(client: Client, content: FixtureContent, options: LoadOptions): Promise<LoadResult['embedded']> {
  const texts: Record<EmbeddingKind, string[]> = {
    document: content.documents.flatMap((d) => d.sections.map((s) => searchText(s.heading, s.text))),
    query: content.requirements.map((r) => r.text_paraphrase),
  };
  const work: { embedder: Embedder; kind: EmbeddingKind; missing: string[] }[] = [];
  for (const embedder of options.embedders) {
    for (const kind of ['document', 'query'] as const) {
      const missing = await missingTexts(client, embedder.model, kind, texts[kind]);
      if (missing.length) work.push({ embedder, kind, missing });
    }
  }
  await options.beforeCalls?.([...new Set(work.map((w) => w.embedder.model))]);
  const embedded: LoadResult['embedded'] = {};
  for (const { embedder, kind, missing } of work) {
    await saveEmbeddings(client, embedder, kind, missing);
    embedded[embedder.model] = (embedded[embedder.model] ?? 0) + missing.length;
  }
  return embedded;
}

/**
 * Loads the files: the missing embeddings first, saved as they arrive, then the
 * device, documents, requirements and cases in one transaction.
 */
export function load(url: string, options: LoadOptions): Promise<LoadResult> {
  return connected(url, async (client) => {
    // Two loads at once wait for each other. Closing the connection releases it,
    // and rolls back a transaction that did not commit.
    await client.query("SELECT pg_advisory_lock(hashtext('cca:load'))");
    const { sources, problems } = options.read();
    if (problems.length) throw new FixtureProblems(problems);
    const content = fixtureContent(sources);
    const embedded = await embed(client, content, options);
    await client.query('BEGIN');
    const stored = await store(client, content);
    await client.query('COMMIT');
    return { ...stored, embedded };
  });
}
