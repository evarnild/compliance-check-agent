// Vitest global setup: one throwaway database per test run, migrated once and
// dropped at the end. It throws when the server can't be reached, which fails
// the whole run: database tests are never skipped.
import type { TestProject } from 'vitest/node';
import { assertReachable, createDatabase, dropDatabase } from './admin.ts';
import { resolveDbConfig, testDatabaseName, withDatabase, worktreeRoot } from './config.ts';
import { migrate, MIGRATIONS_DIR } from './migrate.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Connection URL of the migrated throwaway database. */
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const { url, worktreeDatabase } = resolveDbConfig(process.env, worktreeRoot);
  await assertReachable(url);
  const name = testDatabaseName(worktreeDatabase);
  const drop = () => dropDatabase(url, name);
  await createDatabase(url, name);
  try {
    const testUrl = withDatabase(url, name);
    await migrate(testUrl, MIGRATIONS_DIR);
    project.provide('databaseUrl', testUrl);
  } catch (error) {
    await drop();
    throw error;
  }
  return drop;
}
