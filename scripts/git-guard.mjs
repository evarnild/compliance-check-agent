#!/usr/bin/env node
// Claude Code `PreToolUse` hook for Bash and PowerShell (.claude/settings.json):
// refuses git commands that push by hand, change main around `npm run deliver`,
// switch the main checkout's branch, or lose work (§14). What is refused is in
// git-guard-lib.mjs. Exit 0 with no output lets the command through; exit 2
// refuses it, with the reason on standard error. Its own failures refuse too.
// It only reads: the one git command it runs is `rev-parse`.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

function refuse(message) {
  process.stderr.write(`${message}\n`);
  process.exitCode = 2;
}

/** `{ own, common }`, the git folders of the repository holding `cwd`; null outside one. */
function gitFolders(cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  try {
    const out = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'], {
      cwd,
      env: { ...env, LC_ALL: 'C' },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 5000,
    });
    const [own, common] = out.split(/\r?\n/).map((p) => (process.platform === 'win32' ? p.toLowerCase() : p));
    return { own, common };
  } catch (e) {
    if (/not a git repository/i.test(e.stderr ?? '')) return null;
    throw e;
  }
}

const isFolder = (dir) => statSync(dir, { throwIfNoEntry: false })?.isDirectory() === true;

/** What a folder is to this project: the repository it was started for, its main checkout, or neither. */
function folderReader(projectDir) {
  let project;
  return (dir) => {
    if (!isFolder(dir)) return { exists: false };
    project ??= gitFolders(projectDir);
    if (!project) throw new Error(`the project folder ${projectDir} is not a git repository`);
    const at = gitFolders(dir);
    const inRepo = at?.common === project.common;
    return { exists: true, inRepo, isMain: inRepo && at.own === at.common };
  };
}

try {
  // imported here so that a broken rules file is reported like any other failure
  const { judge } = await import('./git-guard-lib.mjs');
  const event = JSON.parse(readFileSync(0, 'utf8'));
  const command = event?.tool_input?.command;
  if (typeof command !== 'string') throw new Error('the hook input holds no command');
  const projectDir = process.env.CLAUDE_PROJECT_DIR || join(dirname(fileURLToPath(import.meta.url)), '..');
  const verdict = judge({
    command,
    dialect: event.tool_name === 'PowerShell' ? 'powershell' : 'bash',
    cwd: event.cwd,
    home: homedir(),
    tmp: tmpdir(),
    folder: folderReader(projectDir),
    exists: isFolder,
  });
  if (verdict) refuse(verdict.message);
} catch (e) {
  refuse(
    `git guard: scripts/git-guard.mjs could not judge this command (${String(e?.message ?? e).split('\n')[0]}), so it is refused.\n` +
      'Repair the script with your file tools, or give the maintainer the exact command to run themselves.',
  );
}
