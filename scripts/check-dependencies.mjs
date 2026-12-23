#!/usr/bin/env node
// `npm run check:dependencies`: asks npm about the versions in package-lock.json
// and fails for a severe vulnerability in a version this change adds. npm gets
// package names and versions, nothing else. It only reads. The rules are in
// dependencies-lib.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryGit } from './branch-copy-io.mjs';
import { judge, lockedPackages, parseAudit } from './dependencies-lib.mjs';
import { redact } from './secrets-lib.mjs';
import { readAccepted, utcToday } from './secrets-io.mjs';

const LOCKFILE = 'package-lock.json';
export const AUDIT_TIMEOUT_MS = 30_000;
// The lockfile, not node_modules; development tools count, whatever npm's settings leave out. And
// online: set to offline, npm answers with an empty list without asking anybody.
const AUDIT = ['audit', '--json', '--package-lock-only', '--offline=false', '--include=dev', '--include=optional', '--include=peer'];

/** npm's answer as text, or null when npm gave none. The exit code says nothing: a finding and a failed connection both give 1. */
export function npmAudit(root, { env = process.env, timeout = AUDIT_TIMEOUT_MS } = {}) {
  const options = { cwd: root, env, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 };
  // Under `npm run`, npm's own script is started with Node: a time limit on a shell would leave npm running.
  const r = env.npm_execpath
    ? spawnSync(process.execPath, [env.npm_execpath, ...AUDIT], options)
    : spawnSync(`npm ${AUDIT.join(' ')}`, { ...options, shell: true });
  return r.error ? null : r.stdout;
}

// Git's error text stays in the error, to be cleaned before it is printed.
const gitText = (args, options) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options });

/** The lockfile the change started from: where the branch left main, or origin/main's on main. Null when there is none. */
function baseLockfile(root) {
  const onMain = tryGit(root, 'rev-parse', '--abbrev-ref', 'HEAD') === 'main';
  const ref = onMain ? 'refs/remotes/origin/main' : tryGit(root, 'merge-base', 'HEAD', 'refs/heads/main');
  if (!ref || !tryGit(root, 'ls-tree', ref, '--', LOCKFILE)) return null;
  return gitText(['cat-file', 'blob', `${ref}:${LOCKFILE}`], { cwd: root, maxBuffer: 256 * 1024 * 1024 });
}

/** Returns the exit code. `audit(root)` asks npm; `today` is YYYY-MM-DD. */
export function checkDependencies({ root, audit = npmAudit, today = utcToday(), write }) {
  const accepted = readAccepted(root, { today });
  const path = join(root, LOCKFILE);
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  const baseText = baseLockfile(root);
  const lines = (s) => s?.replace(/\r\n/g, '\n') ?? null;
  const result = judge({
    advisories: parseAudit(audit(root)),
    lock: text === null ? new Map() : lockedPackages(text),
    base: baseText === null ? null : new Set([...lockedPackages(baseText).values()].map((p) => `${p.name}@${p.version}`)),
    changed: lines(text) !== lines(baseText),
    accepted,
    today,
  });
  write(['check:dependencies:', ...(result.lines.length ? result.lines : ['no known vulnerabilities'])].join('\n'));
  // verify reads this line, the last one, into its closing list.
  if (result.warnings) write(`warnings: ${result.warnings}`);
  return result.failed ? 1 : 0;
}

// Run as a command, not when a test imports it.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const root = gitText(['rev-parse', '--show-toplevel']).trim();
    process.exitCode = checkDependencies({ root, write: (text) => console.log(text) });
  } catch (error) {
    console.error(`check:dependencies: could not run: ${redact(error.message)}`);
    process.exitCode = 1;
  }
}
