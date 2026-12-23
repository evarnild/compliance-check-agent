// §14 AC7: every git command the kit's instructions tell an agent to run passes
// the guard. The commands are collected from the files; each must be listed
// below, as an instruction or as something that is not one. A doc test: it
// reads the real files and runs no git.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { judge } from './git-guard-lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  'CLAUDE.md',
  'sdlc.md',
  'REVIEW-POLICY.md',
  ...readdirSync(join(root, '.claude', 'skills')).map((name) => `.claude/skills/${name}/SKILL.md`),
  ...readdirSync(join(root, '.claude', 'agents')).map((name) => `.claude/agents/${name}`),
];

/** What an agent is told to run, and passes anywhere, the main checkout included. */
const INSTRUCTIONS = [
  'git blame',
  'git branch --show-current',
  'git config compliance-check-agent.computer <label>',
  'git diff',
  'git diff --quiet',
  'git diff base..HEAD',
  'git diff main...<branch>',
  'git diff main...HEAD',
  'git fetch --prune origin',
  'git fetch origin',
  'git log --first-parent main --since=<last grid date> --oneline',
  'git log -S',
  'git log -p',
  'git log <branch>..origin/<branch>',
  'git log <reviewed-commit>..<branch>',
  'git log base..HEAD',
  'git merge-base --is-ancestor',
  'git revert',
  'git rev-parse --show-toplevel',
  'git rev-parse HEAD',
  'git rev-parse main',
  'git show <branch>:intents/<id>-<slug>/review.md',
  'git status --short',
  'git worktree list',
];
/** Told to an agent for a worktree only: refused in the main checkout. */
const IN_A_WORKTREE = ['git checkout --detach <branch>'];
/** Prohibitions, descriptions and the maintainer's own steps. */
const NOT_INSTRUCTIONS = [
  'git branch -d <branch>', // the maintainer's step (/spawn --remove)
  'git checkout',
  'git checkout --',
  'git checkout -- <path>',
  'git merge', // how merges are described
  'git merge --no-ff', // the maintainer's step in sdlc.md
  'git push',
];

/** The git commands in a Markdown text: inline code (also over a line break) and lines of code blocks. */
function gitCommands(text) {
  const found = [];
  const prose = text.replace(/\r\n/g, '\n').replace(/^[ \t]*```[^\n]*\n([\s\S]*?)^[ \t]*```/gm, (_, block) => {
    for (const line of block.split('\n')) found.push(line.replace(/\s+#.*$/, ''));
    return '';
  });
  for (const m of prose.matchAll(/`([^`]+)`/g)) found.push(m[1].replace(/\s+/g, ' '));
  return found.map((c) => c.trim()).filter((c) => c.startsWith('git '));
}

const repo = (dir) => ({ exists: true, inRepo: true, isMain: dir === '/repo' });
const verdict = (command, cwd) => judge({ command: command.replace(/<([^<>]+)>/g, 'x'), cwd, home: '/home/a', folder: repo, platform: 'linux' });

describe('AC7: the git commands in the instructions', () => {
  const collected = [...new Set(FILES.flatMap((f) => gitCommands(readFileSync(join(root, f), 'utf8'))))].sort();

  it('collects them from the skills, the agents and the policy', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(18);
    expect(collected.length).toBeGreaterThanOrEqual(10);
    // one from a code block, one over a line break, one from an agent
    for (const c of ['git status --short', 'git merge-base --is-ancestor', 'git checkout --detach <branch>']) expect(collected).toContain(c);
  });

  it('knows each one as an instruction or not', () => {
    const listed = [...INSTRUCTIONS, ...IN_A_WORKTREE, ...NOT_INSTRUCTIONS];
    expect(collected.filter((c) => !listed.includes(c))).toEqual([]);
    expect(listed.filter((c) => !collected.includes(c))).toEqual([]);
  });

  it('lets every instruction through', () => {
    for (const c of INSTRUCTIONS) for (const cwd of ['/repo', '/repo-wt']) expect(verdict(c, cwd), c).toBeNull();
    for (const c of IN_A_WORKTREE) {
      expect(verdict(c, '/repo-wt'), c).toBeNull();
      expect(verdict(c, '/repo')?.id, c).toBe('switch-main');
    }
  });
});
