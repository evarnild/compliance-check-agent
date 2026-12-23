import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { worktreeRoot } from '../db/config.ts';
import type { SeedCase } from '../domain/fixtures.ts';
import type { Usage } from '../domain/model-catalog.ts';
import { loadFixtures } from '../ingest/fixtures.ts';
import { load } from '../ingest/load.ts';
import { ownDatabase } from '../testing/database.ts';
import { fakeEmbedder } from '../testing/fake-embedder.ts';
import { fakeLlm } from '../testing/fake-rerankers.ts';
import { measure } from './measure.ts';

const shipped = loadFixtures(worktreeRoot);
const MODEL = 'ollama:qwen3-embedding:0.6b';
let db: Awaited<ReturnType<typeof ownDatabase>>;
let deviceId: string;

beforeAll(async () => {
  db = await ownDatabase();
  ({ deviceId } = await load(db.url, { read: () => shipped, embedders: [fakeEmbedder(MODEL)] }));
});
afterAll(() => db.drop());

describe('measure', () => {
  it('measures the 17 cases with expected sections, per reranker, on one search each', async () => {
    const { reranker } = fakeLlm('{"order":[]}');
    const usage: Usage = {};
    let time = 0;
    const [route, ...rest] = await measure(db.client, {
      deviceId,
      embedding: MODEL,
      rerankers: [{ kind: 'none', name: 'none' }],
      usage,
      clock: () => (time += 10),
    });
    expect(rest).toEqual([]);
    expect(route!.choice).toEqual({ embedding: MODEL, reranker: 'none' });
    const expected = (shipped.sources.cases as SeedCase[])
      .filter((c) => c.expected_sections.length)
      .map((c) => ({ reference: c.reference, expected: c.expected_sections.map((s) => `${s.document}: ${s.heading}`) }));
    expect(route!.cases.map(({ reference, expected: sections }) => ({ reference, expected: sections }))).toEqual(expected);
    expect(route!.cases).toHaveLength(17);
    for (const { stages } of route!.cases) {
      expect(stages.reranked).toEqual(stages.merged);
      expect(stages.vector).toHaveLength(20);
      expect(stages.keyword.length).toBeGreaterThan(0);
    }
    // 17 cases, each 10 ms to search and 10 ms to rerank on this clock.
    expect(route!.seconds).toBeCloseTo(0.34, 10);
    await expect(
      measure(db.client, { deviceId, embedding: MODEL, rerankers: [reranker], usage, clock: () => 0 }),
    ).rejects.toThrow('no usable order');
  });

  it('gives the reranker nothing of a case but the paraphrase', async () => {
    // Fails on the first case, after two calls: enough to read what was sent.
    const { model, reranker } = fakeLlm('{"order":[]}');
    await expect(measure(db.client, { deviceId, embedding: MODEL, rerankers: [reranker], usage: {}, clock: () => 0 })).rejects.toThrow();
    const [seed] = (shipped.sources.cases as SeedCase[]).filter((c) => c.expected_sections.length);
    const sent = JSON.stringify(model.doGenerateCalls.map((c) => c.prompt));
    for (const secret of [seed!.reason, ...seed!.elements.map((e) => e.text)]) expect(sent).not.toContain(secret);
  });

  it('says so when there is nothing to measure', async () => {
    await expect(measure(db.client, { deviceId: '999999', embedding: MODEL, rerankers: [], usage: {}, clock: () => 0 })).rejects.toThrow(
      'No seed case',
    );
  });
});
