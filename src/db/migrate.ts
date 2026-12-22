// Applies the SQL files in migrations/, in name order, forward only.
import path from 'node:path';
import { runner } from 'node-pg-migrate';

export const MIGRATIONS_DIR = path.join(import.meta.dirname, 'migrations');

/** Returns the names of the migrations this call applied. */
export async function migrate(url: string, dir: string): Promise<string[]> {
  const applied = await runner({
    databaseUrl: url,
    dir,
    direction: 'up',
    migrationsTable: 'pgmigrations',
    // One transaction per file: a failing file leaves nothing of its own behind,
    // and the files before it stay applied.
    singleTransaction: false,
    // A second migrate on the same database waits its turn instead of failing.
    advisoryLockMode: 'wait',
    // Errors are thrown, so the tool's own progress lines are noise.
    logger: { info: () => {}, warn: () => {}, error: () => {} },
  });
  return applied.map((migration) => migration.name);
}
