// The logic behind `npm run db:*`. src/cli/db.ts is the thin entry point; the
// side effects arrive as `DbDeps`, so tests can fake Docker.

export interface DockerResult {
  status: number | null;
  stdout: string;
  /** The docker executable was not found. */
  missing: boolean;
}

export interface DbDeps {
  env: NodeJS.ProcessEnv;
  /** The worktree's root folder. */
  root: string;
  log: (line: string) => void;
  error: (line: string) => void;
  docker: (args: readonly string[]) => DockerResult;
}

const USAGE = 'usage: node src/cli/db.ts up|down';

function compose(deps: DbDeps, args: string[]): number {
  return deps.docker(['compose', '-f', 'compose.yaml', ...args]).status ?? 1;
}

/** Why the Docker engine can't be used, or null when it answers. */
function dockerProblem(deps: DbDeps): string | null {
  const info = deps.docker(['info', '--format', '{{.ServerVersion}}']);
  if (info.missing) return 'docker was not found. Install Docker Desktop, then run `npm run db:up` again.';
  // Some Docker versions exit 0 with the engine down, and print no version.
  if (info.status !== 0 || !info.stdout.trim()) return "Docker isn't running. Start Docker Desktop, then run `npm run db:up` again.";
  return null;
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
  deps.error(USAGE);
  return 1;
}
