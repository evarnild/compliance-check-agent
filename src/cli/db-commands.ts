// The logic behind `npm run db:*`. src/cli/db.ts is the thin entry point; the
// side effects arrive as `DbDeps`, so tests can fake Docker and the database.
import { resolveDbConfig, testDatabasePrefix, type DbConfig } from '../db/config.ts';

export interface DockerResult {
  status: number | null;
  stdout: string;
  /** The docker executable was not found. */
  missing: boolean;
}

export interface DatabaseOps {
  assertReachable: (url: string) => Promise<void>;
  ensure: (url: string) => Promise<void>;
  list: (url: string, prefix: string) => Promise<string[]>;
  drop: (url: string, name: string) => Promise<void>;
  /** Applies the pending migrations and returns their names. */
  migrate: (url: string) => Promise<string[]>;
}

export interface DbDeps {
  env: NodeJS.ProcessEnv;
  /** The worktree's root folder. */
  root: string;
  log: (line: string) => void;
  error: (line: string) => void;
  docker: (args: readonly string[], env: NodeJS.ProcessEnv) => DockerResult;
  database: DatabaseOps;
}

const USAGE = 'usage: node src/cli/db.ts up|down|migrate|reset';

// Each of these would point compose at another project or file than this
// repository's, or is set below.
const COMPOSE_OVERRIDES = ['COMPOSE_FILE', 'COMPOSE_PROJECT_NAME', 'COMPOSE_ENV_FILES', 'COMPOSE_DISABLE_ENV_FILE'];

/** The environment docker runs with. */
export function dockerEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  // Windows matches variable names whatever their case.
  const kept = Object.entries(env).filter(([name]) => !COMPOSE_OVERRIDES.includes(name.toUpperCase()));
  // Compose would otherwise read a `.env` in the project folder, which can set
  // the same variables again, or a port the client doesn't use.
  return { ...Object.fromEntries(kept), COMPOSE_DISABLE_ENV_FILE: '1' };
}

function docker(deps: DbDeps, args: string[]): DockerResult {
  return deps.docker(args, dockerEnv(deps.env));
}

function compose(deps: DbDeps, args: string[]): number {
  // A killed run has no status, and is a failure.
  return docker(deps, ['compose', '-f', 'compose.yaml', ...args]).status ?? 1;
}

/** Why the Docker engine can't be used, or null when it answers. */
function dockerProblem(deps: DbDeps): string | null {
  const info = docker(deps, ['info', '--format', '{{.ServerVersion}}']);
  if (info.missing) return 'docker was not found. Install Docker Desktop, then run `npm run db:up` again.';
  // Some Docker versions exit 0 with the engine down, and print no version.
  if (info.status !== 0 || !info.stdout.trim()) return "Docker isn't running. Start Docker Desktop, then run `npm run db:up` again.";
  return null;
}

async function migrate(deps: DbDeps, config: DbConfig): Promise<void> {
  await deps.database.ensure(config.url);
  const applied = await deps.database.migrate(config.url);
  deps.log(applied.length ? `${config.database}: applied ${applied.join(', ')}` : `${config.database}: nothing to apply`);
}

/** Drops this worktree's database and its test leftovers, never another name. */
async function drop(deps: DbDeps, { url, worktreeDatabase }: DbConfig): Promise<void> {
  const prefix = testDatabasePrefix(worktreeDatabase);
  // The exact shape testDatabaseName makes, not merely the prefix.
  const leftovers = (await deps.database.list(url, prefix)).filter((name) => /^[0-9a-f]{8}$/.test(name.slice(prefix.length)));
  for (const name of [...leftovers, worktreeDatabase]) await deps.database.drop(url, name);
}

async function withServer(deps: DbDeps, work: (config: DbConfig) => Promise<void>): Promise<number> {
  try {
    const config = resolveDbConfig(deps.env, deps.root);
    await deps.database.assertReachable(config.url);
    await work(config);
    return 0;
  } catch (error) {
    deps.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

export async function runDbCommand(argv: readonly string[], deps: DbDeps): Promise<number> {
  const [command] = argv;
  if (command === 'up') {
    const problem = dockerProblem(deps);
    if (problem) {
      deps.error(problem);
      return 1;
    }
    return compose(deps, ['up', '-d', '--wait']);
  }
  // No `-v`: the volume, and so the data, stays.
  if (command === 'down') return compose(deps, ['down']);
  if (command === 'migrate') return withServer(deps, (config) => migrate(deps, config));
  if (command === 'reset') {
    // Dropping is only ever done to the local database this worktree owns.
    if (deps.env.DATABASE_URL) {
      deps.error('db:reset refuses while DATABASE_URL is set: it only drops this worktree\'s own database. Unset it first.');
      return 1;
    }
    return withServer(deps, async (config) => {
      await drop(deps, config);
      await migrate(deps, config);
    });
  }
  deps.error(USAGE);
  return 1;
}
