import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { worktreeRoot } from '../db/config.ts';
import { searchText } from '../domain/search-text.ts';
import { parseDocument } from '../domain/markdown.ts';
import type { Requirement, SeedCase } from '../domain/fixtures.ts';
import type { Usage } from '../domain/model-catalog.ts';
import { loadFixtures } from '../ingest/fixtures.ts';
import { load } from '../ingest/load.ts';
import { ownDatabase } from '../testing/database.ts';
import { fakeEmbedder } from '../testing/fake-embedder.ts';
import { arrangingLlm, arrangingRanker, fakeLlm } from '../testing/fake-rerankers.ts';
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
    expect(route!.failure).toBeNull();
  });

  // F3: one reranker that fails for good costs its own route, no other.
  it('marks a failed route, asks its reranker nothing more, and finishes the others', async () => {
    const good = arrangingRanker((positions) => positions);
    // Its first 3 calls are good, then a bad order twice: the 4th case fails.
    let calls = 0;
    const failing = arrangingLlm((numbers) => (++calls > 3 ? [] : numbers));
    const usage: Usage = {};
    const [failed, kept] = await measure(db.client, { deviceId, embedding: MODEL, rerankers: [failing.reranker, good.reranker], usage, clock: () => 0 });
    const references = kept!.cases.map((c) => c.reference);
    expect(failed!.failure).toEqual({
      reference: references[3],
      message: 'anthropic:claude-haiku-5-5 gave no usable order, twice. Its reply leaves a section out.',
    });
    expect(failing.model.doGenerateCalls).toHaveLength(5);
    expect(failed!.cases.map((c) => c.reference)).toEqual(references);
    for (const [at, result] of failed!.cases.entries()) {
      expect(result.passages === null).toBe(at >= 3);
      expect(result.stages.reranked.length > 0).toBe(at < 3);
      expect(result.stages.merged).toEqual(kept!.cases[at]!.stages.merged);
    }
    expect(kept!.failure).toBeNull();
    expect(good.calls).toHaveLength(17);
    // The five requests were paid for.
    expect(usage['anthropic:claude-haiku-5-5']).toEqual({ input: 500, output: 50 });
    expect(failed!.reranking).toEqual({ input: 500, output: 50 });
  });

  // F5: a route's price is the embedding of every text once and its own requests.
  it("counts each route's own reranking tokens, and estimates the embedding tokens of the set", async () => {
    const ranker = arrangingRanker((positions) => positions);
    let calls = 0;
    // The first reply is bad, so one case is asked twice.
    const llm = arrangingLlm((numbers) => (++calls === 1 ? [] : numbers));
    const usage: Usage = {};
    const routes = await measure(db.client, {
      deviceId,
      embedding: MODEL,
      rerankers: [{ kind: 'none', name: 'none' }, ranker.reranker, llm.reranker],
      usage,
      clock: () => 0,
    });
    expect(routes.map((r) => r.reranking)).toEqual([
      { input: 0, output: 0 },
      { input: 17 * 1000, output: 0 },
      { input: 18 * 100, output: 18 * 10 },
    ]);
    expect(usage).toEqual({ 'voyage:rerank-3': { input: 17_000, output: 0 }, 'anthropic:claude-haiku-5-5': { input: 1800, output: 180 } });
    const sections = shipped.sources.documents.flatMap((d) => parseDocument(d.source).sections.map((s) => searchText(s.heading, s.text)));
    const characters = [...sections, ...measuredParaphrases()].join('').length;
    expect(sections).toHaveLength(33);
    expect(routes.map((r) => r.embeddingTokens)).toEqual(Array(3).fill(Math.ceil(characters / 4.5)));
  });

  it('does not price the text of a replaced document', async () => {
    const run = async () =>
      (await measure(db.client, { deviceId, embedding: MODEL, rerankers: [{ kind: 'none', name: 'none' }], usage: {}, clock: () => 0 }))[0]!;
    const before = (await run()).embeddingTokens;
    await db.client.query('BEGIN');
    await db.client.query(
      `WITH old AS (INSERT INTO document (device_id, title, version, sha256, replaced_at) VALUES ($1, 'Old', '0.1', 'old', now()) RETURNING id)
       INSERT INTO section (document_id, heading, ordinal, text, start_offset, end_offset) SELECT id, 'Old', 1, repeat('x', 900), 0, 900 FROM old`,
      [deviceId],
    );
    expect((await run()).embeddingTokens).toBe(before);
    await db.client.query('ROLLBACK');
  });

  it("does not price the text of another device's document", async () => {
    const run = async () =>
      (await measure(db.client, { deviceId, embedding: MODEL, rerankers: [{ kind: 'none', name: 'none' }], usage: {}, clock: () => 0 }))[0]!;
    const before = (await run()).embeddingTokens;
    await db.client.query('BEGIN');
    await db.client.query(
      `WITH other AS (INSERT INTO device (name, class, is_active, has_software, is_sterile, version) VALUES ('Other', 'IIb', true, true, false, '1') RETURNING id),
            theirs AS (INSERT INTO document (device_id, title, version, sha256) SELECT id, 'Theirs', '1.0', 'theirs' FROM other RETURNING id)
       INSERT INTO section (document_id, heading, ordinal, text, start_offset, end_offset) SELECT id, 'Theirs', 1, repeat('x', 900), 0, 900 FROM theirs`,
    );
    expect((await run()).embeddingTokens).toBe(before);
    await db.client.query('ROLLBACK');
  });

  // F6: what came back is kept, with every stage's place and score.
  it("keeps each route's first five sections with their places and scores", async () => {
    const reversing = arrangingRanker((positions) => positions.reverse());
    const [none, reversed] = await measure(db.client, {
      deviceId,
      embedding: MODEL,
      rerankers: [{ kind: 'none', name: 'none' }, reversing.reranker],
      usage: {},
      clock: () => 0,
    });
    for (const [route, result] of [none!, reversed!].flatMap((route) => route.cases.map((result) => [route, result] as const))) {
      const passages = result.passages!;
      expect(passages.map((p) => p.section)).toEqual(result.stages.reranked.slice(0, 5));
      for (const [at, { section, stages }] of passages.entries()) {
        expect(stages.merged!.place).toBe(result.stages.merged.indexOf(section) + 1);
        expect(stages.merged!.score).toBeGreaterThan(0);
        expect(stages.vector?.place ?? 0).toBe(result.stages.vector.indexOf(section) + 1);
        expect(stages.keyword?.place ?? 0).toBe(result.stages.keyword.indexOf(section) + 1);
        expect(stages.reranked).toEqual(route.choice.reranker === 'none' ? null : { place: at + 1, score: 1 - at / 100 });
      }
    }
  });

  const measuredParaphrases = () => {
    const paraphrases = new Map((shipped.sources.requirements as Requirement[]).map((r) => [r.reference, r.text_paraphrase]));
    return (shipped.sources.cases as SeedCase[]).filter((c) => c.expected_sections.length).map((c) => paraphrases.get(c.reference)!);
  };

  it("reports each route under its reranker's name, with that reranker's order", async () => {
    const reversing = arrangingRanker((positions) => positions.reverse());
    const rotating = arrangingLlm((numbers) => [...numbers.slice(1), numbers[0]!]);
    const routes = await measure(db.client, {
      deviceId,
      embedding: MODEL,
      rerankers: [{ kind: 'none', name: 'none' }, reversing.reranker, rotating.reranker],
      usage: {},
      clock: () => 0,
    });
    expect(routes.map((r) => r.choice)).toEqual(
      ['none', 'voyage:rerank-3', 'anthropic:claude-haiku-5-5'].map((reranker) => ({ embedding: MODEL, reranker })),
    );
    const [none, reversed, rotated] = routes;
    for (const [at, { stages }] of none!.cases.entries()) {
      expect(stages.reranked).toEqual(stages.merged);
      expect(reversed!.cases[at]!.stages.reranked).toEqual([...stages.merged].reverse());
      expect(rotated!.cases[at]!.stages.reranked).toEqual([...stages.merged.slice(1), stages.merged[0]]);
    }
  });

  // Exactly the paraphrase: no expected section, reason or element beside it.
  it('gives each reranker the paraphrase and nothing else as its query', async () => {
    const ranker = arrangingRanker((positions) => positions);
    const llm = arrangingLlm((numbers) => numbers);
    await measure(db.client, { deviceId, embedding: MODEL, rerankers: [ranker.reranker, llm.reranker], usage: {}, clock: () => 0 });
    expect(ranker.calls.map((c) => c.query)).toEqual(measuredParaphrases());
    const asked = llm.model.doGenerateCalls.map((call) => {
      const [part] = call.prompt[1]!.content as { text: string }[];
      return part!.text.slice(0, part!.text.indexOf('<sections>'));
    });
    expect(asked).toEqual(measuredParaphrases().map((p) => `<requirement>\n${p}\n</requirement>\n\n`));
  });

  // The expected sections score a route; a reranker must not be told which they
  // are (§3 spec, B13). So the whole of what each one gets is compared.
  it('gives each reranker the merged sections as they are in the files, and nothing more', async () => {
    const shippedSections = new Map<string, string>(
      shipped.sources.documents
        .map((d) => parseDocument(d.source))
        .flatMap((d) => d.sections.map((s) => [`${d.title}: ${s.heading}`, `${s.heading}\n${s.text}`] as const)),
    );
    const instructions = readFileSync(path.join(worktreeRoot, 'prompts/rerank-v1.md'), 'utf8');
    const ranker = arrangingRanker((positions) => positions);
    const llm = arrangingLlm((numbers) => numbers);
    const [route] = await measure(db.client, { deviceId, embedding: MODEL, rerankers: [ranker.reranker, llm.reranker], usage: {}, clock: () => 0 });
    const texts = route!.cases.map((c) => c.stages.merged.map((name) => shippedSections.get(name)!));
    expect(ranker.calls.map((c) => c.documents)).toEqual(texts);
    expect(llm.model.doGenerateCalls.map((c) => c.prompt)).toEqual(
      texts.map((sections, at) => {
        const numbered = sections.map((text, i) => `<section number="${i + 1}">\n${text}\n</section>`).join('\n');
        const user = `<requirement>\n${measuredParaphrases()[at]}\n</requirement>\n\n<sections>\n${numbered}\n</sections>`;
        return [
          { role: 'system', content: instructions },
          { role: 'user', content: [{ type: 'text', text: user }] },
        ];
      }),
    );
  });

  it('does not count a case from expert review', async () => {
    await db.client.query(
      `INSERT INTO eval_case (requirement_id, device_id, expected_verdict, expected_section_ids, source)
       SELECT c.requirement_id, c.device_id, 'met', ARRAY[(SELECT min(id) FROM section)], 'expert_review'
         FROM eval_case c WHERE c.expected_section_ids = '{}' ORDER BY c.id LIMIT 1`,
    );
    const [route] = await measure(db.client, { deviceId, embedding: MODEL, rerankers: [{ kind: 'none', name: 'none' }], usage: {}, clock: () => 0 });
    expect(route!.cases).toHaveLength(17);
  });

  it('gives the reranker nothing of a case but the paraphrase', async () => {
    // Fails on the first case, after two calls: enough to read what was sent.
    const { model, reranker } = fakeLlm('{"order":[]}');
    await measure(db.client, { deviceId, embedding: MODEL, rerankers: [reranker], usage: {}, clock: () => 0 });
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
