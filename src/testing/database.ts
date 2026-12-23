// A migrated database of a test file's own, for tests that commit.
import { Client } from 'pg';
import { inject } from 'vitest';
import { createDatabase, dropDatabase } from '../db/admin.ts';
import { resolveDbConfig, testDatabaseName, withDatabase, worktreeRoot } from '../db/config.ts';
import { migrate, MIGRATIONS_DIR } from '../db/migrate.ts';

export async function ownDatabase() {
  const server = inject('databaseUrl');
  const name = testDatabaseName(resolveDbConfig(process.env, worktreeRoot).worktreeDatabase);
  await createDatabase(server, name);
  const url = withDatabase(server, name);
  await migrate(url, MIGRATIONS_DIR);
  const client = new Client({ connectionString: url });
  await client.connect();
  return {
    url,
    client,
    /** Empties every table that loading writes. */
    async empty() {
      // Cases first: sections they name can't be truncated away.
      await client.query('DELETE FROM eval_case');
      await client.query('TRUNCATE device, document, section, requirement, embedding CASCADE');
    },
    async drop() {
      await client.end();
      await dropDatabase(server, name);
    },
  };
}
