import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { worktreeRoot } from '../db/config.ts';
import type { FixtureSources } from '../domain/fixture-checks.ts';
import type { Requirement, SeedCase } from '../domain/fixtures.ts';
import { parseDocument } from '../domain/markdown.ts';
import { ownDatabase } from '../testing/database.ts';
import { fakeEmbedder, type FakeEmbedder } from '../testing/fake-embedder.ts';
import { loadFixtures } from './fixtures.ts';
import { FixtureProblems, load } from './load.ts';

let db: Awaited<ReturnType<typeof ownDatabase>>;
beforeAll(async () => void (db = await ownDatabase()));
afterAll(() => db.drop());
beforeEach(() => db.empty());

const shipped = loadFixtures(worktreeRoot);
/** A copy of the shipped files to change. The §2 checks are not run on it again. */
const files = () => structuredClone(shipped.sources);

const loadOf = (sources: FixtureSources, embedder: FakeEmbedder = fakeEmbedder()) =>
  load(db.url, { read: () => ({ sources, problems: [] }), embedders: [embedder] });

const rows = async <T extends object = Record<string, unknown>>(sql: string, values: unknown[] = []) =>
  (await db.client.query<T>(sql, values)).rows;

const count = async (table: string) => Number((await rows<{ n: string }>(`SELECT count(*) AS n FROM ${table}`))[0]!.n);

const asked = (embedder: FakeEmbedder) => embedder.calls.flatMap((c) => c.values);

/** Every row with the transaction that wrote it: any write changes this. */
async function everyRow() {
  const tables = ['device', 'document', 'section', 'requirement', 'eval_case', 'embedding'];
  const all: Record<string, unknown[]> = {};
  for (const table of tables) all[table] = await rows(`SELECT xmin::text AS written_by, t::text AS row FROM ${table} AS t ORDER BY 2`);
  return all;
}

/** The sections each seed case expects, as "title: heading (current or replaced)". */
async function expectations() {
  const found = await rows<{ reference: string; section: string }>(
    `SELECT r.reference, d.title || ': ' || s.heading || CASE WHEN d.replaced_at IS NULL THEN '' ELSE ' (replaced)' END AS section
       FROM eval_case c JOIN requirement r ON r.id = c.requirement_id
       JOIN section s ON s.id = ANY (c.expected_section_ids) JOIN document d ON d.id = s.document_id
      WHERE c.source = 'seed' ORDER BY 1, 2`,
  );
  return found.map((r) => `${r.reference} ${r.section}`);
}

const documentStates = () =>
  rows<{ id: string; replaced: boolean }>("SELECT id, replaced_at IS NOT NULL AS replaced FROM document WHERE title = 'Software description' ORDER BY id");

const software = (sources: FixtureSources) => sources.documents.find((d) => d.file === 'software-description.md')!;

/** The shipped files with one sentence more in one section of one document. */
function changed(): FixtureSources {
  const sources = files();
  const document = software(sources);
  document.source = document.source.replace('## Fault handling\n', '## Fault handling\n\nOne new sentence.\n').replace('## Fault handling\r\n', '## Fault handling\r\n\r\nOne new sentence.\r\n');
  return sources;
}

/** The shipped files without the software description, its cases adjusted. */
function removed(): FixtureSources {
  const sources = files();
  sources.documents = sources.documents.filter((d) => d !== software(sources));
  const cases = sources.cases as SeedCase[];
  for (const seed of cases) seed.expected_sections = seed.expected_sections.filter((s) => s.document !== 'Software description');
  return sources;
}

describe('loading the real files', () => {
  it('stores the device, documents, requirements and cases, each section at its offsets', async () => {
    const embedder = fakeEmbedder();
    const result = await load(db.url, { read: () => loadFixtures(worktreeRoot), embedders: [embedder] });
    const counts: number[] = [];
    for (const table of ['device', 'document', 'section', 'requirement', 'eval_case']) counts.push(await count(table));
    expect(counts).toEqual([1, 6, 33, 24, 24]);
    expect(result.embedded).toEqual({ 'fake:one': 57 });
    expect(result.written).toBe(1 + 6 + 33 + 24 + 24);

    const texts = new Map(shipped.sources.documents.map((d) => parseDocument(d.source)).map((d) => [d.title, d.text]));
    const sections = await rows<{ title: string; text: string; start_offset: number; end_offset: number }>(
      'SELECT d.title, s.text, s.start_offset, s.end_offset FROM section s JOIN document d ON d.id = s.document_id',
    );
    for (const s of sections) expect(texts.get(s.title)!.slice(s.start_offset, s.end_offset)).toBe(s.text);
  });

  it('writes nothing and calls no model the second time, also with other line ends', async () => {
    await loadOf(files());
    const before = await everyRow();
    const other = files();
    for (const d of other.documents) d.source = `\uFEFF${d.source.replace(/\r?\n/g, '\r\n')}`;
    const embedder = fakeEmbedder();
    const needed: string[][] = [];
    const result = await load(db.url, {
      read: () => ({ sources: other, problems: [] }),
      embedders: [embedder],
      beforeCalls: async (models) => void needed.push([...models]),
    });
    expect(result).toEqual({ deviceId: expect.any(String), written: 0, embedded: {} });
    expect(embedder.calls).toEqual([]);
    expect(needed).toEqual([[]]);
    expect(await everyRow()).toEqual(before);
  });

  it('stops on a problem in the files, before any call', async () => {
    const embedder = fakeEmbedder();
    const read = () => ({ sources: files(), problems: ['case 3: unknown requirement'] });
    await expect(load(db.url, { read, embedders: [embedder] })).rejects.toThrow(FixtureProblems);
    expect(embedder.calls).toEqual([]);
    expect(await count('device')).toBe(0);
  });

  it('embeds nothing when the check before the calls fails', async () => {
    const embedder = fakeEmbedder();
    const beforeCalls = async () => {
      throw new Error('no key');
    };
    await expect(load(db.url, { read: () => shipped, embedders: [embedder], beforeCalls })).rejects.toThrow('no key');
    expect(embedder.calls).toEqual([]);
    expect(await count('device')).toBe(0);
  });
});

describe('a changed set', () => {
  it('embeds only the text of the one section that changed, and keeps the old version', async () => {
    await loadOf(files());
    const before = await documentStates();
    const embedder = fakeEmbedder();
    await loadOf(changed(), embedder);
    expect(asked(embedder)).toEqual([expect.stringMatching(/^Fault handling\nOne new sentence\./)]);
    const after = await documentStates();
    expect(after).toEqual([{ id: before[0]!.id, replaced: true }, { id: expect.any(String), replaced: false }]);
    expect(await count('section')).toBe(33 + 5);
  });

  it('points the cases at the new sections, and back at the old ones when the text returns', async () => {
    await loadOf(files());
    const original = await expectations();
    const [first] = await documentStates();
    await loadOf(changed());
    expect(await expectations()).toEqual(original);
    const embedder = fakeEmbedder();
    await loadOf(files(), embedder);
    expect(embedder.calls).toEqual([]);
    expect(await documentStates()).toEqual([{ id: first!.id, replaced: false }, { id: expect.any(String), replaced: true }]);
    expect(await expectations()).toEqual(original);
    expect(await count('document')).toBe(7);
  });

  it('marks a removed document as replaced, and takes it up again', async () => {
    await loadOf(files());
    const original = await expectations();
    await loadOf(removed());
    expect((await documentStates()).map((d) => d.replaced)).toEqual([true]);
    expect(await expectations()).toEqual(original.filter((e) => !e.includes('Software description')));
    await loadOf(files());
    expect((await documentStates()).map((d) => d.replaced)).toEqual([false]);
    expect(await expectations()).toEqual(original);
    expect(await count('document')).toBe(6);
  });

  it('removes a seed case that left the file, and never touches one from expert review', async () => {
    await loadOf(files());
    await db.client.query(
      `INSERT INTO eval_case (requirement_id, device_id, expected_verdict, expected_section_ids, source)
       SELECT requirement_id, device_id, expected_verdict, expected_section_ids, 'expert_review' FROM eval_case ORDER BY id LIMIT 1`,
    );
    const review = () => rows("SELECT xmin::text, c::text FROM eval_case c WHERE source = 'expert_review'");
    const before = await review();
    const sources = changed();
    sources.cases = (sources.cases as SeedCase[]).slice(1);
    await loadOf(sources);
    expect(await count("eval_case WHERE source = 'seed'")).toBe(23);
    expect(await review()).toEqual(before);
  });

  it('updates a requirement and the device in place, and adds a new version as a new row', async () => {
    await loadOf(files());
    const sources = files();
    const requirements = sources.requirements as Requirement[];
    requirements[0] = { ...requirements[0]!, text_paraphrase: 'Another wording.' };
    requirements[1] = { ...requirements[1]!, applicability_rule: { is_sterile: false } };
    requirements[2] = { ...requirements[2]!, version: '2026-06-01' };
    sources.device = { ...(sources.device as object), version: '2.1' };
    const embedder = fakeEmbedder();
    const result = await loadOf(sources, embedder);
    expect(asked(embedder)).toEqual(['Another wording.']);
    expect(await count('device')).toBe(1);
    expect(await rows('SELECT version FROM device')).toEqual([{ version: '2.1' }]);
    expect(await count('requirement')).toBe(25);
    expect(await count('eval_case')).toBe(24);
    // The device, two requirements, one new row, and the case that moves to it.
    expect(result.written).toBe(1 + 2 + 1 + 1 + 1);
  });
});

describe('a load that fails or meets another', () => {
  it('keeps the finished batches, and leaves everything else as it was', async () => {
    await loadOf(files());
    const before = await everyRow();
    const embedder = fakeEmbedder('fake:two');
    const embed = embedder.embed;
    embedder.embed = async (kind, values) => {
      if (embedder.calls.length === 1) throw new Error('the model failed');
      return embed(kind, values);
    };
    await expect(loadOf(changed(), embedder)).rejects.toThrow('the model failed');
    const after = await everyRow();
    expect({ ...after, embedding: [] }).toEqual({ ...before, embedding: [] });
    expect(await count("embedding WHERE model = 'fake:two'")).toBe(16);

    const retry = fakeEmbedder('fake:two');
    await loadOf(changed(), retry);
    expect(asked(retry)).toHaveLength(57 - 16);
  });

  // Fails after the documents are written: only the one transaction undoes them.
  it('writes nothing of the set when a case names a section that does not exist', async () => {
    await loadOf(files());
    const before = await everyRow();
    const sources = changed();
    const seed = (sources.cases as SeedCase[]).find((c) => c.expected_sections.length)!;
    seed.expected_sections = [{ document: 'Software description', heading: 'No such section' }];
    await expect(loadOf(sources)).rejects.toThrow('No current section "No such section"');
    const after = await everyRow();
    expect({ ...after, embedding: [] }).toEqual({ ...before, embedding: [] });
  });

  it('refuses a model that returns one embedding too few', async () => {
    const embedder = fakeEmbedder('fake:short');
    const embed = embedder.embed;
    embedder.embed = async (kind, values) => (await embed(kind, values)).slice(1);
    await expect(loadOf(files(), embedder)).rejects.toThrow('fake:short returned 15 embeddings for 16 texts');
    expect(await count('embedding')).toBe(0);
  });

  it('waits for a load that is running, and then has nothing to do', async () => {
    const [first, second] = [fakeEmbedder(), fakeEmbedder()];
    const results = await Promise.all([loadOf(files(), first), loadOf(files(), second)]);
    expect(results.map((r) => r.written).sort((a, b) => a - b)).toEqual([0, 88]);
    expect([...asked(first), ...asked(second)]).toHaveLength(57);
    expect(await count('section')).toBe(33);
  });
});
