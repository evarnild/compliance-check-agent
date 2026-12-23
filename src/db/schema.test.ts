import { Client, type DatabaseError } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { EDGE_TRIPLES, EMBEDDING_KINDS, EVAL_CASE_SOURCES, REVIEW_DECISIONS, ROUTINGS, VERDICTS } from '../domain/vocabulary.ts';
import { searchText } from '../domain/search-text.ts';

const CHECK = '23514';
const UNIQUE = '23505';
const FOREIGN_KEY = '23503';
const MISSING = 999_999;

const client = new Client({ connectionString: inject('databaseUrl') });
beforeAll(() => client.connect());
afterAll(() => client.end());
beforeEach(async () => void (await client.query('BEGIN')));
afterEach(async () => void (await client.query('ROLLBACK')));

type Row = Record<string, unknown>;

async function insert(table: string, row: Row): Promise<number> {
  const columns = Object.keys(row);
  const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`;
  const { rows } = await client.query<{ id: string }>(sql, Object.values(row));
  return Number(rows[0]?.id);
}

/** One valid row in every table; the rejection tests each change one value. */
async function valid() {
  const device = { name: 'FlowSure 300', class: 'IIb', is_active: true, has_software: true, is_sterile: false, version: '1' };
  const deviceId = await insert('device', device);
  const document = { device_id: deviceId, title: 'Description', version: '1', sha256: 'abc' };
  const documentId = await insert('document', document);
  const section = { document_id: documentId, heading: 'Alarms', ordinal: 1, text: 'The pump raises an occlusion alarm.', start_offset: 0, end_offset: 35 };
  const sectionId = await insert('section', section);
  const requirement = { source: 'synthetic', reference: 'R1', version: '1', text_paraphrase: 'Alarms exist.', applicability_rule: 'always' };
  const requirementId = await insert('requirement', requirement);
  const run = { device_id: deviceId, workflow_id: 'wf-1', model: 'fake', prompt_version: '1', status: 'running' };
  const runId = await insert('run', run);
  const finding = { run_id: runId, requirement_id: requirementId, verdict: 'met', reason: 'Cited.', judge_score: 0.9, routing: 'auto_accepted', status: 'valid' };
  const findingId = await insert('finding', finding);
  const citation = { finding_id: findingId, section_id: sectionId, start_offset: 0, end_offset: 8, quote: 'The pump' };
  await insert('citation', citation);
  const review = { finding_id: findingId, reviewer: 'expert', decision: 'accept' };
  await insert('review', review);
  const evalCase = { requirement_id: requirementId, device_id: deviceId, expected_verdict: 'met', expected_section_ids: [sectionId], source: 'seed' };
  await insert('eval_case', evalCase);
  const edge = { from_type: 'device', from_id: deviceId, relation: 'applies_to', to_type: 'requirement', to_id: requirementId };
  await client.query('INSERT INTO edge VALUES ($1, $2, $3, $4, $5)', Object.values(edge));
  return {
    ids: { deviceId, documentId, sectionId, requirementId, runId, findingId },
    rows: { device, document, section, requirement, run, finding, citation, review, eval_case: evalCase, edge },
  };
}

type Table = keyof Awaited<ReturnType<typeof valid>>['rows'];

async function rejection(work: Promise<unknown>) {
  const error = await work.then(
    () => null,
    (e: DatabaseError) => e,
  );
  return { code: error?.code, constraint: error?.constraint };
}

/** Inserts a second copy of the table's valid row with `change` applied. */
async function insertChanged(table: Table, change: Row) {
  const { rows } = await valid();
  // What must differ for a second copy to be a row of its own.
  const own: Partial<Record<Table, Row>> = { run: { workflow_id: 'wf-2' }, eval_case: { source: 'expert_review' } };
  const row = { ...rows[table], ...own[table], ...change };
  const columns = Object.keys(row);
  const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`;
  return client.query(sql, Object.values(row));
}

describe('a valid row in every table', () => {
  it('is accepted', async () => {
    await valid();
    const tables = ['device', 'document', 'section', 'requirement', 'edge', 'run', 'finding', 'citation', 'review', 'eval_case'];
    for (const table of tables) {
      const { rows } = await client.query<{ n: string }>(`SELECT count(*) AS n FROM ${table}`);
      expect([table, rows[0]?.n]).toEqual([table, '1']);
    }
  });

  it('puts a default tenant on device and run only', async () => {
    const { rows } = await client.query<{ table_name: string; column_default: string | null }>(
      "SELECT table_name, column_default FROM information_schema.columns WHERE column_name = 'tenant_id' ORDER BY table_name",
    );
    expect(rows.map((r) => r.table_name)).toEqual(['device', 'run']);
    for (const r of rows) expect(r.column_default).toContain("'default'");
  });

  it('lets a finding have no verdict, score or routing', async () => {
    await expect(insertChanged('finding', { verdict: null, judge_score: null, routing: null, status: 'invalid' })).resolves.toBeDefined();
  });

  it.each([0, 1])('accepts a judge score of %s', async (judge_score) => {
    await expect(insertChanged('finding', { judge_score })).resolves.toBeDefined();
  });

  it.each(VERDICTS)('accepts the verdict %s', async (verdict) => {
    await expect(insertChanged('finding', { verdict })).resolves.toBeDefined();
  });

  it.each(EDGE_TRIPLES)('accepts an edge $from $relation $to', async ({ from, relation, to }) => {
    await expect(insertChanged('edge', { from_type: from, from_id: MISSING, relation, to_type: to })).resolves.toBeDefined();
  });
});

describe('the database rejects', () => {
  it.each<[string, Table, Row, string]>([
    ['a verdict outside the list', 'finding', { verdict: 'maybe' }, 'finding_verdict_allowed'],
    ['an edited verdict outside the list', 'review', { edited_verdict: 'maybe' }, 'review_edited_verdict_allowed'],
    ['an expected verdict outside the list', 'eval_case', { expected_verdict: 'maybe' }, 'eval_case_expected_verdict_allowed'],
    ['a routing outside the list', 'finding', { routing: 'discarded' }, 'finding_routing_allowed'],
    ['a review decision outside the list', 'review', { decision: 'defer' }, 'review_decision_allowed'],
    ['an eval-case source outside the list', 'eval_case', { source: 'guess' }, 'eval_case_source_allowed'],
    ['an edge relation outside the list', 'edge', { relation: 'mentions' }, 'edge_triple_allowed'],
    ['a listed relation between the wrong kinds', 'edge', { relation: 'cites' }, 'edge_triple_allowed'],
    ['a judge score below 0', 'finding', { judge_score: -0.01 }, 'finding_judge_score_range'],
    ['a judge score above 1', 'finding', { judge_score: 1.01 }, 'finding_judge_score_range'],
    ['a judge score that is not a number', 'finding', { judge_score: 'NaN' }, 'finding_judge_score_range'],
    ['a negative section offset', 'section', { start_offset: -1 }, 'section_offsets_range'],
    ['an empty section range', 'section', { start_offset: 5, end_offset: 5 }, 'section_offsets_range'],
    ['a section range that ends before it starts', 'section', { start_offset: 5, end_offset: 3 }, 'section_offsets_range'],
    ['a citation range that ends before it starts', 'citation', { start_offset: 8, end_offset: 3 }, 'citation_offsets_range'],
    ['a negative citation offset', 'citation', { start_offset: -1 }, 'citation_offsets_range'],
    ['an empty citation range', 'citation', { start_offset: 8, end_offset: 8 }, 'citation_offsets_range'],
  ])('%s', async (_name, table, change, constraint) => {
    expect(await rejection(insertChanged(table, change))).toEqual({ code: CHECK, constraint });
  });

  it('a second run with the same workflow_id', async () => {
    expect(await rejection(insertChanged('run', { workflow_id: 'wf-1' }))).toEqual({ code: UNIQUE, constraint: 'run_workflow_id_unique' });
  });

  it.each<[Table, string, string]>([
    ['document', 'device_id', 'document_device_fk'],
    ['section', 'document_id', 'section_document_fk'],
    ['run', 'device_id', 'run_device_fk'],
    ['finding', 'run_id', 'finding_run_fk'],
    ['finding', 'requirement_id', 'finding_requirement_fk'],
    ['citation', 'finding_id', 'citation_finding_fk'],
    ['citation', 'section_id', 'citation_section_fk'],
    ['review', 'finding_id', 'review_finding_fk'],
    ['eval_case', 'requirement_id', 'eval_case_requirement_fk'],
    ['eval_case', 'device_id', 'eval_case_device_fk'],
  ])('%s.%s naming a missing row', async (table, column, constraint) => {
    expect(await rejection(insertChanged(table, { [column]: MISSING }))).toEqual({ code: FOREIGN_KEY, constraint });
  });
});

// An array column can't carry a foreign key, so triggers stand in for one.
describe('eval_case.expected_section_ids', () => {
  const rejected = { code: FOREIGN_KEY, constraint: 'eval_case_expected_section_ids_fk' };

  it('accepts no sections', async () => {
    await expect(insertChanged('eval_case', { expected_section_ids: [] })).resolves.toBeDefined();
  });

  it.each([[[MISSING]], [[null]]])('rejects %j on insert', async (expected_section_ids) => {
    expect(await rejection(insertChanged('eval_case', { expected_section_ids }))).toEqual(rejected);
  });

  it('rejects a missing section added by an update', async () => {
    const { ids } = await valid();
    const update = client.query('UPDATE eval_case SET expected_section_ids = $1', [[ids.sectionId, MISSING]]);
    expect(await rejection(update)).toEqual(rejected);
  });

  it('keeps a section an eval case expects from being deleted', async () => {
    await valid();
    await client.query('DELETE FROM citation');
    expect(await rejection(client.query('DELETE FROM section'))).toEqual(rejected);
  });

  it('lets the other columns of a section an eval case names be edited', async () => {
    await valid();
    expect((await client.query("UPDATE section SET heading = 'new'")).rowCount).toBe(1);
  });

  it('keeps its id from being changed', async () => {
    await valid();
    await client.query('DELETE FROM citation');
    expect(await rejection(client.query('UPDATE section SET id = DEFAULT'))).toEqual(rejected);
  });

  it('keeps the table from being truncated, also by a cascade', async () => {
    await valid();
    await client.query('SAVEPOINT before');
    expect(await rejection(client.query('TRUNCATE section CASCADE'))).toEqual(rejected);
    await client.query('ROLLBACK TO before');
    expect(await rejection(client.query('TRUNCATE document CASCADE'))).toEqual(rejected);
  });

  /** A valid set of rows in which no eval case names a section any more. */
  async function unreferenced() {
    await valid();
    await client.query('DELETE FROM citation');
    await client.query("UPDATE eval_case SET expected_section_ids = '{}'");
  }

  const sectionIds = async () => (await client.query<{ id: string }>('SELECT id FROM section')).rows.map((r) => r.id);

  it('lets an unreferenced section be deleted', async () => {
    await unreferenced();
    expect((await client.query('DELETE FROM section')).rowCount).toBe(1);
    expect(await sectionIds()).toEqual([]);
  });

  it('lets an unreferenced section take a new id', async () => {
    await unreferenced();
    const before = await sectionIds();
    expect((await client.query('UPDATE section SET id = DEFAULT')).rowCount).toBe(1);
    expect(await sectionIds()).not.toEqual(before);
  });

  it('lets the table be truncated when no eval case names a section', async () => {
    await unreferenced();
    await client.query('TRUNCATE section CASCADE');
    expect(await sectionIds()).toEqual([]);
  });
});

// §3: what loading relies on, so that it can't write a row twice.
describe('one of each', () => {
  const unique = (constraint: string) => ({ code: UNIQUE, constraint });

  /** Inserts a second row like the table's valid one, with `change` applied. */
  async function second(table: Table, change: Row = {}) {
    const { rows } = await valid();
    await client.query('SAVEPOINT one');
    return rejection(insert(table, { ...rows[table], ...change }));
  }

  it.each<[string, Table, Row, string]>([
    ['current document per device and title', 'document', { sha256: 'other' }, 'document_one_current'],
    ['row per device, title and hash', 'document', { replaced_at: new Date(0) }, 'document_content_unique'],
    ['requirement per source, reference and version', 'requirement', {}, 'requirement_key_unique'],
    ['device per tenant and name', 'device', {}, 'device_name_unique'],
    ['seed case per requirement and device', 'eval_case', {}, 'eval_case_seed_unique'],
  ])('%s', async (_name, table, change, constraint) => {
    expect(await second(table, change)).toEqual(unique(constraint));
  });

  it.each<[string, Table, Row]>([
    ['a replaced version beside the current one', 'document', { sha256: 'older', replaced_at: new Date(0) }],
    ['a new version of a requirement', 'requirement', { version: '2' }],
    ['the same device name for another tenant', 'device', { tenant_id: 'other' }],
    ['an expert review beside the seed case', 'eval_case', { source: 'expert_review' }],
  ])('allows %s', async (_name, table, change) => {
    expect(await second(table, change)).toEqual({ code: undefined, constraint: undefined });
  });
});

describe('embedding', () => {
  const vector = (length: number) => `[${Array.from({ length }, () => 1).join(',')}]`;
  const add = (change: Row = {}) => {
    const row = { model: 'fake', kind: 'document', text_md5: 'a', embedding: vector(1024), ...change };
    return client.query('INSERT INTO embedding (model, kind, text_md5, embedding) VALUES ($1, $2, $3, $4)', Object.values(row));
  };

  it('takes 1024 numbers, once per model, kind and text', async () => {
    await add();
    await add({ model: 'other' });
    await add({ kind: 'query' });
    await add({ text_md5: 'b' });
    expect(await rejection(add())).toEqual({ code: UNIQUE, constraint: 'embedding_pkey' });
  });

  it.each([1023, 1025])('refuses %i numbers', async (length) => {
    expect((await rejection(add({ embedding: vector(length) }))).code).toBe('22000');
  });

  it('refuses another kind', async () => {
    expect(await rejection(add({ kind: 'title' }))).toEqual({ code: CHECK, constraint: 'embedding_kind_allowed' });
  });
});

describe('search', () => {
  it('measures a vector distance', async () => {
    const { rows } = await client.query<{ distance: number }>("SELECT '[1,2,3]'::vector <-> '[1,2,5]'::vector AS distance");
    expect(rows[0]?.distance).toBe(2);
  });

  it('finds a section by full text, matching English word forms', async () => {
    const { ids } = await valid();
    const sql = "SELECT id FROM section WHERE tsv @@ plainto_tsquery('english', $1)";
    expect((await client.query<{ id: string }>(sql, ['alarms raised'])).rows.map((r) => Number(r.id))).toEqual([ids.sectionId]);
    expect((await client.query(sql, ['sterile'])).rows).toEqual([]);
  });

  it('finds a word that is only in the heading', async () => {
    const { ids } = await valid();
    const sql = "SELECT id FROM section WHERE tsv @@ plainto_tsquery('english', 'alarm') AND NOT to_tsvector('english', text) @@ plainto_tsquery('english', 'occlusions')";
    await client.query("UPDATE section SET heading = 'Occlusion', text = 'The pump stops.'");
    expect((await client.query(sql)).rows).toEqual([]);
    const found = await client.query<{ id: string }>("SELECT id FROM section WHERE tsv @@ plainto_tsquery('english', 'occlusion')");
    expect(found.rows.map((r) => Number(r.id))).toEqual([ids.sectionId]);
  });

  // The keys of the saved embeddings: the database computes both (§3 spec, B7).
  it('keeps the md5 of what is searched, heading and body, and of a paraphrase', async () => {
    await valid();
    const section = await client.query<{ same: boolean }>("SELECT search_md5 = md5($1) AS same FROM section", [
      searchText('Alarms', 'The pump raises an occlusion alarm.'),
    ]);
    const requirement = await client.query<{ same: boolean }>('SELECT query_md5 = md5($1) AS same FROM requirement', ['Alarms exist.']);
    expect([section.rows[0]?.same, requirement.rows[0]?.same]).toEqual([true, true]);
  });

  it('indexes the full-text column, and has no embedding column yet', async () => {
    const index = await client.query<{ indexdef: string }>("SELECT indexdef FROM pg_indexes WHERE indexname = 'section_tsv_index'");
    expect(index.rows[0]?.indexdef).toContain('USING gin (tsv)');
    const column = await client.query("SELECT 1 FROM information_schema.columns WHERE table_name = 'section' AND column_name = 'embedding'");
    expect(column.rows).toEqual([]);
  });
});

/** The quoted values of one check constraint, in the order they are written. */
async function listed(constraint: string): Promise<string[]> {
  const { rows } = await client.query<{ def: string }>('SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = $1', [constraint]);
  return [...(rows[0]?.def ?? '').matchAll(/'([^']*)'/g)].map((m) => m[1] ?? '');
}

describe("the database's lists equal the ones in src/domain", () => {
  it.each<[string, readonly string[]]>([
    ['finding_verdict_allowed', VERDICTS],
    ['review_edited_verdict_allowed', VERDICTS],
    ['eval_case_expected_verdict_allowed', VERDICTS],
    ['finding_routing_allowed', ROUTINGS],
    ['review_decision_allowed', REVIEW_DECISIONS],
    ['eval_case_source_allowed', EVAL_CASE_SOURCES],
    ['embedding_kind_allowed', EMBEDDING_KINDS],
  ])('%s', async (constraint, expected) => {
    expect((await listed(constraint)).sort()).toEqual([...expected].sort());
  });

  it('edge_triple_allowed', async () => {
    const values = await listed('edge_triple_allowed');
    const triples = values.flatMap((_, i) => (i % 3 === 0 ? [values.slice(i, i + 3).join(' ')] : []));
    expect(triples.sort()).toEqual(EDGE_TRIPLES.map((t) => `${t.from} ${t.relation} ${t.to}`).sort());
  });
});
