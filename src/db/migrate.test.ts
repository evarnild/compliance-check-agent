import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from 'pg';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { createDatabase, dropDatabase } from './admin.ts';
import { resolveDbConfig, testDatabaseName, withDatabase, worktreeRoot } from './config.ts';
import { migrate, MIGRATIONS_DIR } from './migrate.ts';

const server = inject('databaseUrl');
const { worktreeDatabase } = resolveDbConfig(process.env, worktreeRoot);
const created: string[] = [];
const folders: string[] = [];

/** An empty database of this test's own, named so that `db:reset` can sweep it. */
async function emptyDatabase(): Promise<string> {
  const name = testDatabaseName(worktreeDatabase);
  await createDatabase(server, name);
  created.push(name);
  return withDatabase(server, name);
}

function migrations(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'cca-migrations-'));
  folders.push(dir);
  for (const [name, sql] of Object.entries(files)) writeFileSync(path.join(dir, name), sql);
  return dir;
}

async function tables(url: string): Promise<string[]> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    return rows.map((r) => r.tablename).filter((t) => t !== 'pgmigrations').sort();
  } finally {
    await client.end();
  }
}

afterAll(async () => {
  for (const name of created) await dropDatabase(server, name);
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

describe('migrate', () => {
  it('creates the eleven tables in an empty database, and then has nothing to apply', async () => {
    const url = await emptyDatabase();
    expect(await migrate(url, MIGRATIONS_DIR)).toEqual(['0001_vector', '0002_tables', '0003_retrieval']);
    const expected = ['citation', 'device', 'document', 'edge', 'embedding', 'eval_case', 'finding', 'requirement', 'review', 'run', 'section'];
    expect(await tables(url)).toEqual(expected);
    expect(await migrate(url, MIGRATIONS_DIR)).toEqual([]);
    expect(await tables(url)).toEqual(expected);
  });

  it('keeps earlier files and nothing of a failing one', async () => {
    const url = await emptyDatabase();
    const good = 'CREATE TABLE first (id int);';
    const dir = migrations({ '0001_first.sql': good, '0002_broken.sql': 'CREATE TABLE half (id int);\nSELECT 1 / 0;' });
    await expect(migrate(url, dir)).rejects.toThrow(/division by zero/);
    expect(await tables(url)).toEqual(['first']);

    // The failed file is not recorded as applied: once fixed, it alone runs.
    writeFileSync(path.join(dir, '0002_broken.sql'), 'CREATE TABLE half (id int);');
    expect(await migrate(url, dir)).toEqual(['0002_broken']);
    expect(await tables(url)).toEqual(['first', 'half']);
  });
});
