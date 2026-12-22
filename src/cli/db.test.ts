import { spawnSync } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { databaseName, worktreeRoot } from '../db/config.ts';
import { dockerEnv, runDbCommand, type DbDeps, type DockerResult } from './db-commands.ts';

const ROOT = 'C:\\src\\project';
const OWN = databaseName(ROOT);

function fakes(docker: (args: readonly string[]) => DockerResult, env: NodeJS.ProcessEnv = {}, existing: string[] = []) {
  const out: string[] = [];
  const calls: string[][] = [];
  const envs: NodeJS.ProcessEnv[] = [];
  const ops: string[] = [];
  const deps: DbDeps = {
    env,
    root: ROOT,
    database: {
      assertReachable: async () => void ops.push('reachable'),
      ensure: async (url) => void ops.push(`ensure ${new URL(url).pathname.slice(1)}`),
      list: async (_url, prefix) => existing.filter((name) => name.startsWith(prefix)),
      drop: async (_url, name) => void ops.push(`drop ${name}`),
      migrate: async (url) => {
        ops.push(`migrate ${new URL(url).pathname.slice(1)}`);
        return [];
      },
    },
    log: (line) => out.push(line),
    error: (line) => out.push(line),
    docker: (args, dockerRunEnv) => {
      envs.push(dockerRunEnv);
      calls.push([...args]);
      return docker(args);
    },
  };
  return { deps, calls, envs, ops, text: () => out.join('\n') };
}

const ok: DockerResult = { status: 0, stdout: '29.0.0\n', missing: false };

describe('db up and down', () => {
  it('starts the server and waits until it is healthy', async () => {
    const f = fakes(() => ok);
    expect(await runDbCommand(['up'], f.deps)).toBe(0);
    expect(f.calls.at(-1)).toEqual(['compose', '-f', 'compose.yaml', 'up', '-d', '--wait']);
  });

  it.each<[string, DockerResult]>([
    ['the engine refuses the connection', { status: 1, stdout: '', missing: false }],
    ['docker exits 0 without a server version', { status: 0, stdout: '\n', missing: false }],
  ])('says Docker is not running when %s', async (_name, result) => {
    const f = fakes(() => result);
    expect(await runDbCommand(['up'], f.deps)).toBe(1);
    expect(f.text()).toMatch(/Docker isn't running/);
    expect(f.calls).toHaveLength(1);
  });

  it('says so when docker is not installed', async () => {
    const f = fakes(() => ({ status: null, stdout: '', missing: true }));
    expect(await runDbCommand(['up'], f.deps)).toBe(1);
    expect(f.text()).toMatch(/docker was not found/);
  });

  it('passes on a failing compose run', async () => {
    const f = fakes((args) => (args[0] === 'info' ? ok : { status: 17, stdout: '', missing: false }));
    expect(await runDbCommand(['up'], f.deps)).toBe(17);
  });

  it.each(['up', 'down'])('fails when a killed compose run leaves no exit code (%s)', async (command) => {
    const f = fakes((args) => (args[0] === 'info' ? ok : { status: null, stdout: '', missing: false }));
    expect(await runDbCommand([command], f.deps)).not.toBe(0);
  });

  it.each(['up', 'down'])('runs docker %s with an environment that cannot redirect compose', async (command) => {
    const f = fakes(() => ok, { COMPOSE_PROJECT_NAME: 'other-project', COMPOSE_FILE: 'other.yaml' });
    expect(await runDbCommand([command], f.deps)).toBe(0);
    for (const env of f.envs) {
      expect(env).not.toHaveProperty('COMPOSE_PROJECT_NAME');
      expect(env).not.toHaveProperty('COMPOSE_FILE');
      expect(env.COMPOSE_DISABLE_ENV_FILE).toBe('1');
    }
    expect(f.envs.length).toBeGreaterThan(0);
  });

  it('stops the server without removing the volume', async () => {
    const f = fakes(() => ok);
    expect(await runDbCommand(['down'], f.deps)).toBe(0);
    expect(f.calls.at(-1)).toEqual(['compose', '-f', 'compose.yaml', 'down']);
  });

  it('rejects an unknown command without touching anything', async () => {
    const f = fakes(() => ok);
    expect(await runDbCommand(['drop'], f.deps)).toBe(1);
    expect(f.calls).toEqual([]);
    expect(f.text()).toMatch(/up\|down\|migrate\|reset/);
    expect(f.ops).toEqual([]);
  });
});

describe('db migrate', () => {
  it('creates the database if needed, then migrates it', async () => {
    const f = fakes(() => ok);
    expect(await runDbCommand(['migrate'], f.deps)).toBe(0);
    expect(f.ops).toEqual(['reachable', `ensure ${OWN}`, `migrate ${OWN}`]);
    expect(f.text()).toMatch(/nothing to apply/);
  });

  it('works on the database DATABASE_URL names', async () => {
    const f = fakes(() => ok, { DATABASE_URL: 'postgres://u:p@h:1/other' });
    expect(await runDbCommand(['migrate'], f.deps)).toBe(0);
    expect(f.ops).toContain('migrate other');
  });

  it('reports a failure and exits non-zero', async () => {
    const f = fakes(() => ok);
    f.deps.database.migrate = async () => {
      throw new Error('syntax error at or near "CREAT"');
    };
    expect(await runDbCommand(['migrate'], f.deps)).toBe(1);
    expect(f.text()).toMatch(/syntax error/);
  });
});

describe('db reset', () => {
  it('refuses when DATABASE_URL is set, and touches nothing', async () => {
    const f = fakes(() => ok, { DATABASE_URL: `postgres://u:p@h:1/${OWN}` }, [OWN]);
    expect(await runDbCommand(['reset'], f.deps)).toBe(1);
    expect(f.ops).toEqual([]);
    expect(f.text()).toMatch(/DATABASE_URL/);
  });

  it('drops this worktree database and its leftovers only, then migrates', async () => {
    const mine = [`${OWN}_test_0a1b2c3d`, `${OWN}_test_ffffffff`];
    const others = [`${OWN}_keep`, `${OWN}_test_mine`, 'cca_other_00000000', 'cca_other_00000000_test_0a1b2c3d', 'postgres'];
    const f = fakes(() => ok, {}, [OWN, ...mine, ...others]);
    expect(await runDbCommand(['reset'], f.deps)).toBe(0);
    expect(f.ops).toEqual(['reachable', ...mine.map((name) => `drop ${name}`), `drop ${OWN}`, `ensure ${OWN}`, `migrate ${OWN}`]);
  });
});

describe('the environment docker runs with', () => {
  const given = {
    PATH: '/bin',
    CCA_DB_PORT: '6000',
    COMPOSE_FILE: 'other.yaml',
    COMPOSE_PROJECT_NAME: 'other-project',
    COMPOSE_ENV_FILES: 'other.env',
    COMPOSE_DISABLE_ENV_FILE: '0',
  };

  it('drops what would point compose elsewhere and turns .env reading off', () => {
    expect(dockerEnv(given)).toEqual({ PATH: '/bin', CCA_DB_PORT: '6000', COMPOSE_DISABLE_ENV_FILE: '1' });
    expect(given.COMPOSE_PROJECT_NAME).toBe('other-project');
  });

  it('matches the names whatever their case, as Windows does', () => {
    expect(dockerEnv({ Compose_Project_Name: 'other-project' })).toEqual({ COMPOSE_DISABLE_ENV_FILE: '1' });
  });
});

describe('the db entry point', () => {
  it('exits non-zero when the command fails', async () => {
    // A port the system just handed out, closed again: nothing listens on it.
    const probe = createServer();
    await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
    const { port } = probe.address() as AddressInfo;
    await new Promise((done) => probe.close(done));
    const env = { ...process.env, DATABASE_URL: `postgres://cca:x@127.0.0.1:${port}/x` };
    const entry = path.join(worktreeRoot, 'src/cli/db.ts');
    const run = spawnSync(process.execPath, [entry, 'migrate'], { env, encoding: 'utf8' });
    expect(run.stderr).toContain('npm run db:up');
    expect(run.status).toBe(1);
  });
});
