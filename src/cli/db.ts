// Entry point for `npm run db:*`; the logic is in db-commands.ts.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { runDbCommand } from './db-commands.ts';

const root = path.resolve(import.meta.dirname, '../..');

// These would point compose at another project or file than this repository's.
const env = { ...process.env };
delete env.COMPOSE_FILE;
delete env.COMPOSE_PROJECT_NAME;

process.exitCode = await runDbCommand(process.argv.slice(2), {
  env: process.env,
  root,
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  docker: (args) => {
    // `info` is read; everything else talks to the person directly.
    const capture = args[0] === 'info';
    const r = spawnSync('docker', args, { cwd: root, env, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
    return {
      status: r.status,
      stdout: r.stdout ?? '',
      missing: (r.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT',
    };
  },
});
