import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { worktreeRoot } from '../db/config.ts';
import type { Requirement, SeedCase } from '../domain/fixtures.ts';
import { recallAt5 } from '../domain/retrieval-metrics.ts';
import { searchText } from '../domain/search-text.ts';
import { loadFixtures } from '../ingest/fixtures.ts';
import { load } from '../ingest/load.ts';
import { ownDatabase } from '../testing/database.ts';
import { fakeEmbedder, vector } from '../testing/fake-embedder.ts';
import { fakeLlm } from '../testing/fake-rerankers.ts';
import { retrieve, search } from './retrieve.ts';
import { keywordSearch, vectorSearch } from './search.ts';

const MODEL = 'fake:one';
const shipped = loadFixtures(worktreeRoot);
let db: Awaited<ReturnType<typeof ownDatabase>>;

const id = async (sql: string, values: unknown[]) => (await db.client.query<{ id: string }>(`${sql} RETURNING id`, values)).rows[0]!.id;

async function device(name: string): Promise<string> {
  return id("INSERT INTO device (name, class, is_active, has_software, is_sterile, version) VALUES ($1, 'IIb', true, true, false, '1')", [name]);
}

async function embedding(kind: 'document' | 'query', text: string, parts: number[]) {
  await db.client.query('INSERT INTO embedding (model, kind, text_md5, embedding) VALUES ($1, $2, md5($3), $4::vector)', [
    MODEL,
    kind,
    text,
    JSON.stringify(vector(...parts)),
  ]);
}

/** A document whose sections have the given headings, bodies and vectors. */
async function document(deviceId: string, title: string, sections: [string, string, number[]][], replaced = false) {
  const documentId = await id('INSERT INTO document (device_id, title, version, sha256, replaced_at) VALUES ($1, $2, $3, $4, $5)', [
    deviceId,
    title,
    '1.0',
    `${title}${replaced}`,
    replaced ? new Date(0) : null,
  ]);
  for (const [at, [heading, body, parts]] of sections.entries()) {
    await id('INSERT INTO section (document_id, heading, ordinal, text, start_offset, end_offset) VALUES ($1, $2, $3, $4, 0, $5)', [
      documentId,
      heading,
      at + 1,
      body,
      body.length,
    ]);
    await embedding('document', searchText(heading, body), parts);
  }
}

let pump: string;
const QUERY = 'occlusion alarms';

beforeAll(async () => {
  db = await ownDatabase();
  await load(db.url, { read: () => shipped, embedders: [fakeEmbedder(MODEL)] });
  // A second set, with vectors of a known order, for two devices of its own.
  pump = await device('Hand pump');
  await document(pump, 'B manual', [
    ['Far', 'Nothing about it.', [0, 1]],
    ['Near', 'The occlusion alarm sounds.', [1, 0.1]],
  ]);
  await document(pump, 'A manual', [
    ['Occlusion', 'A heading holds the word.', [1, 0.5]],
    ['Twin', 'The occlusion alarm sounds again.', [1, 1]],
  ]);
  await document(pump, 'Old manual', [['Old', 'Occlusion alarms, replaced.', [1, 0]]], true);
  await document(await device('Other pump'), 'Other manual', [['Other', 'Occlusion alarms elsewhere.', [1, 0]]]);
  await embedding('query', QUERY, [1, 0]);
});
afterAll(() => db.drop());

describe('keyword search on the real files', () => {
  it('reaches recall@5 0.90 over the cases with expected sections', async () => {
    const { rows } = await db.client.query<{ id: string }>("SELECT id FROM device WHERE name = 'FlowSure 300'");
    const paraphrases = new Map((shipped.sources.requirements as Requirement[]).map((r) => [r.reference, r.text_paraphrase]));
    const cases = (shipped.sources.cases as SeedCase[]).filter((c) => c.expected_sections.length);
    expect(cases).toHaveLength(17);
    let sum = 0;
    for (const seed of cases) {
      const found = await keywordSearch(db.client, rows[0]!.id, paraphrases.get(seed.reference)!);
      const ranked = found.map((f) => `${f.title}: ${f.heading}`);
      sum += recallAt5(ranked, seed.expected_sections.map((s) => `${s.document}: ${s.heading}`));
    }
    expect(sum / cases.length).toBeGreaterThanOrEqual(0.9);
  });
});

describe('the two searches', () => {
  const headings = (found: { heading: string }[]) => found.map((f) => f.heading);

  it('finds any of the words, by stem, also in a heading, and only current sections of the device', async () => {
    const found = await keywordSearch(db.client, pump, 'alarm raised for an occlusion');
    expect(headings(found).sort()).toEqual(['Near', 'Occlusion', 'Twin']);
    expect(found.every((f) => f.score > 0)).toBe(true);
  });

  it('finds nothing for words no section has, or for no words', async () => {
    expect(await keywordSearch(db.client, pump, 'sterilisation')).toEqual([]);
    expect(await keywordSearch(db.client, pump, 'the of and')).toEqual([]);
  });

  it('orders by cosine distance, only current sections of the device', async () => {
    const found = await vectorSearch(db.client, pump, MODEL, QUERY);
    expect(headings(found)).toEqual(['Near', 'Occlusion', 'Twin', 'Far']);
    expect(found.map((f) => f.score)).toEqual([expect.closeTo(0.995, 3), expect.closeTo(0.894, 3), expect.closeTo(0.707, 3), 0]);
  });

  it('refuses to search without the saved embeddings', async () => {
    await expect(vectorSearch(db.client, pump, 'fake:other', QUERY)).rejects.toThrow('npm run ingest');
    await expect(vectorSearch(db.client, pump, MODEL, 'never embedded')).rejects.toThrow('npm run ingest');
  });

  it('gives at most 20', async () => {
    const { rows } = await db.client.query<{ id: string }>("SELECT id FROM device WHERE name = 'FlowSure 300'");
    const [keyword, near] = [
      await keywordSearch(db.client, rows[0]!.id, 'device risk software alarm user pump'),
      await vectorSearch(db.client, rows[0]!.id, MODEL, (shipped.sources.requirements as Requirement[])[0]!.text_paraphrase),
    ];
    expect([keyword.length, near.length]).toEqual([20, 20]);
    // All fake vectors are alike, so the order is the tie break: title, position.
    const order = near.map((f) => `${f.title}\u0000${String(f.position).padStart(2, '0')}`);
    expect(order).toEqual([...order].sort());
  });
});

describe('retrieve', () => {
  const route = () => ({ deviceId: pump, embedding: MODEL, usage: {} });

  it('gives each passage with its place and score in every stage', async () => {
    const passages = await retrieve(db.client, { ...route(), reranker: { kind: 'none', name: 'none' } }, QUERY);
    // Keyword: Twin and Near hold both words, equal, so by title; then Occlusion.
    // Vector: Near, Occlusion, Twin, Far. Merged, by 1 / (60 + place) of both:
    expect(passages.map((p) => p.heading)).toEqual(['Near', 'Twin', 'Occlusion', 'Far']);
    expect(passages[0]).toEqual({
      sectionId: expect.any(String),
      title: 'B manual',
      position: 2,
      heading: 'Near',
      text: 'The occlusion alarm sounds.',
      start: 0,
      end: 27,
      stages: {
        keyword: { place: 2, score: expect.any(Number) },
        vector: { place: 1, score: expect.closeTo(0.995, 3) },
        merged: { place: 1, score: 1 / 62 + 1 / 61 },
        reranked: null,
      },
    });
    expect(passages[3]!.stages.keyword).toBeNull();
  });

  it('gives only the paraphrase and the sections to the reranker, and returns its first five', async () => {
    const { rows } = await db.client.query<{ id: string }>("SELECT id FROM device WHERE name = 'FlowSure 300'");
    const [requirement] = shipped.sources.requirements as Requirement[];
    const seed = (shipped.sources.cases as SeedCase[]).find((c) => c.reference === requirement!.reference)!;
    // The merged list's length depends on the searches; the fake answers for it.
    const searched = await search(db.client, rows[0]!.id, MODEL, requirement!.text_paraphrase);
    const length = searched.merged.length;
    const full = fakeLlm(JSON.stringify({ order: Array.from({ length }, (_, i) => length - i) }));
    const passages = await retrieve(db.client, { deviceId: rows[0]!.id, embedding: MODEL, usage: {}, reranker: full.reranker }, requirement!.text_paraphrase);
    expect(passages.map((p) => p.sectionId)).toEqual(searched.merged.slice(-5).reverse().map((m) => m.item.sectionId));
    expect(passages.map((p) => p.stages.reranked!.place)).toEqual([1, 2, 3, 4, 5]);

    const sent = JSON.stringify(full.model.doGenerateCalls[0]!.prompt);
    expect(sent).toContain(JSON.stringify(requirement!.text_paraphrase).slice(1, -1));
    for (const secret of [seed.reason, ...seed.elements.map((e) => e.text)]) expect(sent).not.toContain(secret);  });
});
