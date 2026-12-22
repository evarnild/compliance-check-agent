import { spawnSync } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import path from 'node:path';
import { describe, expect, inject, it } from 'vitest';
import { assertReachable, createDatabase, dropDatabase, ensureDatabase, listDatabases } from './admin.ts';
import { resolveDbConfig, testDatabaseName, withDatabase, worktreeRoot } from './config.ts';

const server = inject('databaseUrl');
const { worktreeDatabase } = resolveDbConfig(process.env, worktreeRoot);

/** A port nothing listens on: one the system just handed out, closed again. */
async function closedPort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  return port;
}

describe('the throwaway database', () => {
  it('is named after the worktree, and is never the worktree database', () => {
    const database = new URL(server).pathname.slice(1);
    expect(database.startsWith(`${worktreeDatabase}_test_`)).toBe(true);
  });
});

describe('creating and dropping', () => {
  it('creates a missing database once, lists it by prefix and drops it', async () => {
    const name = testDatabaseName(worktreeDatabase);
    try {
      await ensureDatabase(withDatabase(server, name));
      // Looked at before createDatabase is called, which would hide a loss.
      expect(await listDatabases(server, name)).toEqual([name]);
      await ensureDatabase(withDatabase(server, name));
      await createDatabase(server, name);
      expect(await listDatabases(server, name)).toEqual([name]);
    } finally {
      await dropDatabase(server, name);
    }
    expect(await listDatabases(server, name)).toEqual([]);
  });
});

describe('an unreachable server', () => {
  it('is reported with the command that starts it, without the password', async () => {
    const url = `postgres://someone:hunter2@127.0.0.1:${await closedPort()}/x`;
    const error = await assertReachable(url).then(
      () => null,
      (e: Error) => e,
    );
    expect(error?.message).toContain('npm run db:up');
    expect(error?.message).not.toContain('hunter2');
  });

  it('fails the test run instead of skipping the database tests', async () => {
    const env: NodeJS.ProcessEnv = { ...process.env, DATABASE_URL: `postgres://cca:x@127.0.0.1:${await closedPort()}/x` };
    for (const key of Object.keys(env)) if (key.startsWith('VITEST')) delete env[key];
    // One file that needs no database: it would pass if the setup let it run.
    const vitest = path.join(worktreeRoot, 'node_modules/vitest/vitest.mjs');
    const run = spawnSync(process.execPath, [vitest, 'run', 'src/db/config.test.ts'], { cwd: worktreeRoot, env, encoding: 'utf8' });
    expect(run.status).not.toBe(0);
    expect(run.stdout + run.stderr).toContain('npm run db:up');
  }, 60_000);
});
