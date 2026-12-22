// Entry point for `npm run db:*`; the logic is in db-commands.ts.
import { spawnSync } from 'node:child_process';
import { assertReachable, dropDatabase, ensureDatabase, listDatabases } from '../db/admin.ts';
import { worktreeRoot as root } from '../db/config.ts';
import { migrate, MIGRATIONS_DIR } from '../db/migrate.ts';
import { runDbCommand } from './db-commands.ts';

// These would point compose at another project or file than this repository's.
const env = { ...process.env };
delete env.COMPOSE_FILE;
delete env.COMPOSE_PROJECT_NAME;

process.exitCode = await runDbCommand(process.argv.slice(2), {
  env: process.env,
  root,
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  database: {
    assertReachable,
    ensure: ensureDatabase,
    list: listDatabases,
    drop: dropDatabase,
    migrate: (url) => migrate(url, MIGRATIONS_DIR),
  },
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
