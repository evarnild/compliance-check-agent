// The one trigger behaviour that needs committed rows and two connections, so
// it has a database of its own.
import { Client, type DatabaseError } from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDatabase, dropDatabase } from './admin.ts';
import { resolveDbConfig, testDatabaseName, withDatabase, worktreeRoot } from './config.ts';
import { migrate, MIGRATIONS_DIR } from './migrate.ts';

const server = inject('databaseUrl');
const name = testDatabaseName(resolveDbConfig(process.env, worktreeRoot).worktreeDatabase);
const url = withDatabase(server, name);
const writer = new Client({ connectionString: url });
const deleter = new Client({ connectionString: url });

beforeAll(async () => {
  await createDatabase(server, name);
  await migrate(url, MIGRATIONS_DIR);
  await writer.connect();
  await deleter.connect();
});

afterAll(async () => {
  await writer.end();
  await deleter.end();
  await dropDatabase(server, name);
});

async function id(sql: string, values: unknown[] = []): Promise<string> {
  const { rows } = await writer.query<{ id: string }>(`${sql} RETURNING id`, values);
  return rows[0]?.id ?? '';
}

describe('deleting a section while an eval case naming it is being written', () => {
  it('waits for the writer, and is then rejected', async () => {
    const device = await id("INSERT INTO device (name, class, is_active, has_software, is_sterile, version) VALUES ('d', 'IIb', true, true, false, '1')");
    const document = await id("INSERT INTO document (device_id, title, version, sha256) VALUES ($1, 't', '1', 'x')", [device]);
    const section = await id("INSERT INTO section (document_id, heading, ordinal, text, start_offset, end_offset) VALUES ($1, 'h', 1, 'text', 0, 4)", [document]);
    const requirement = await id("INSERT INTO requirement (source, reference, version, text_paraphrase, applicability_rule) VALUES ('s', 'r', '1', 't', 'always')");
    const { rows } = await deleter.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');

    await writer.query('BEGIN');
    await writer.query(
      "INSERT INTO eval_case (requirement_id, device_id, expected_verdict, expected_section_ids, source) VALUES ($1, $2, 'met', $3, 'seed')",
      [requirement, device, [section]],
    );

    let finished = false;
    const deletion = deleter
      .query('DELETE FROM section WHERE id = $1', [section])
      .then(
        () => null,
        (e: DatabaseError) => e,
      )
      .finally(() => (finished = true));

    // Until the delete is seen waiting on a lock, or has not waited at all.
    let waiting = false;
    while (!waiting && !finished) {
      const activity = await writer.query("SELECT 1 FROM pg_stat_activity WHERE pid = $1 AND wait_event_type = 'Lock'", [rows[0]?.pid]);
      waiting = activity.rowCount === 1;
      // The view is a snapshot for the length of a transaction, unless cleared.
      await writer.query('SELECT pg_stat_clear_snapshot()');
    }
    await writer.query('COMMIT');

    const error = await deletion;
    expect(waiting).toBe(true);
    expect({ code: error?.code, constraint: error?.constraint }).toEqual({ code: '23503', constraint: 'eval_case_expected_section_ids_fk' });
  });
});
