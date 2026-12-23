// The git guard hook run as Claude Code runs it: event JSON on standard input,
// against a repository, its worktree, a clone of it and another repository, all
// in the temporary folder (§14 B1, B4, B8, B9). One set of repositories.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { after, describe, it } from 'node:test';
import { each, expect } from './expect.mjs';
import { CLOSING } from './git-guard-lib.mjs';
import { GIT_ENV, SCRIPTS, git, makeTwoClones } from './test-support/two-clones.mjs';

// `a` is the project's main checkout; `b` is a clone of the same origin.
const sandbox = makeTwoClones('gg14-');
after(sandbox.cleanup);
const MAIN = sandbox.a;
const CLONE = sandbox.b;
const WT = join(sandbox.sandbox, 'wt', '14');
git(MAIN, 'worktree', 'add', '-q', '-b', 'feat/14-x', WT);
const OTHER = join(sandbox.sandbox, 'other');
const PLAIN = join(sandbox.sandbox, 'plain');
mkdirSync(join(MAIN, 'sub'));
mkdirSync(OTHER);
mkdirSync(PLAIN);
git(OTHER, 'init', '-q', '-b', 'main');
// a repository git itself cannot read
const UNREADABLE = join(sandbox.sandbox, 'unreadable');
mkdirSync(UNREADABLE);
git(UNREADABLE, 'init', '-q', '-b', 'main');
writeFileSync(join(UNREADABLE, '.git', 'config'), '[\n');

/** Runs the hook on `input`, as Claude Code does, for the project in `MAIN`. */
function hook(input, { script = join(SCRIPTS, 'git-guard.mjs'), env = {} } = {}) {
  const r = spawnSync(process.execPath, [script], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    cwd: sandbox.sandbox,
    env: { ...GIT_ENV, CLAUDE_PROJECT_DIR: MAIN, ...env },
    encoding: 'utf8',
    timeout: 60_000,
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}
const event = (command, cwd = MAIN, tool_name = 'Bash') => ({ hook_event_name: 'PreToolUse', tool_name, cwd, tool_input: { command } });
const PASSED = { status: 0, stdout: '', stderr: '' };
const passes = (input, options) => expect(hook(input, options)).toEqual(PASSED);
function refused(input, pattern, options) {
  const r = hook(input, options);
  expect(r.status, r.stderr).toBe(2);
  expect(r.stdout).toBe('');
  expect(r.stderr).toMatch(pattern);
}

describe('the folder, asked of git', () => {
  it('refuses a push in the main checkout and in a worktree', () => {
    refused(event('git push', MAIN), /npm run push-branch/);
    refused(event('git push', WT), /npm run push-branch/);
    refused(event('git push', join(MAIN, 'sub'), 'PowerShell'), /push/);
    expect(hook(event('git push', WT)).stderr).toContain(CLOSING);
  });

  it('lets the same push through in a clone, another repository and a plain folder', () => {
    for (const cwd of [CLONE, OTHER, PLAIN]) passes(event('git push', cwd));
  });

  it('refuses a checkout in the main checkout only', () => {
    refused(event('git checkout -b y', MAIN), /main checkout/);
    refused(event('git checkout -b y', join(MAIN, '.git')), /main checkout/);
    passes(event('git checkout -b y', WT));
    passes(event('git checkout -b y', CLONE));
  });

  it('follows cd and -C, in the forms a folder is written on this computer', () => {
    const forward = MAIN.replace(/\\/g, '/');
    const forms = [MAIN, forward];
    if (process.platform === 'win32') {
      forms.push(forward.replace(/^([a-z]):/i, (_, d) => `/${d.toLowerCase()}`), forward.toUpperCase());
      forms.push(`/tmp/${relative(tmpdir(), MAIN).replace(/\\/g, '/')}`); // Git Bash's name for the temporary folder
    }
    for (const form of forms) {
      refused(event(`git -C "${form}" merge x`, CLONE), /npm run deliver/);
      refused(event(`cd "${form}" && git merge x`, CLONE), /npm run deliver/);
    }
    refused(event('git -C ../../a/repo merge x', WT), /npm run deliver/);
    passes(event(`cd "${CLONE.replace(/\\/g, '/')}" && git push`, MAIN));
  });

  it('refuses an unreadable folder, and passes a missing one unless the command adds a worktree', () => {
    refused(event('git -C "$SOMEWHERE" push', CLONE), /write the path out/);
    passes(event('git clone . ../later && cd ../later && git push', CLONE));
    passes(event('git -C ./missing push', MAIN));
    refused(event('cd ./missing\ngit reset --hard', MAIN), /reset/);
    refused(event('git worktree add ../later && cd ../later && git reset --hard', MAIN), /write the path out/);
  });
});

describe('how the hook reads the event and its surroundings', () => {
  it('reads the command of the PowerShell tool as PowerShell', () => {
    refused(event('Write-Host `"x; git push', MAIN, 'PowerShell'), /npm run push-branch/);
  });

  it('asks git about the folder itself, whatever GIT_DIR it inherited', () => {
    passes(event('git push', CLONE), { env: { GIT_DIR: join(MAIN, '.git') } });
  });

  it('takes the repository it lies in when no project folder is named', () => {
    mkdirSync(join(MAIN, 'scripts'), { recursive: true });
    for (const f of ['git-guard.mjs', 'git-guard-lib.mjs', 'shell-words.mjs']) copyFileSync(join(SCRIPTS, f), join(MAIN, 'scripts', f));
    refused(event('git push'), /npm run push-branch/, { script: join(MAIN, 'scripts', 'git-guard.mjs'), env: { CLAUDE_PROJECT_DIR: '' } });
  });
});

describe('what passes without asking git', () => {
  each([
    'git status',
    'git restore --staged .',
    'git commit -m "never git push"',
    'npm run push-branch -- 14',
    'npm run spawn -- 14',
    'npm run hold -- 14',
    'npm run deliver -- 14',
    '',
  ])('%j passes', (command) => {
    passes(event(command), { env: { CLAUDE_PROJECT_DIR: PLAIN } });
  });
});

describe('B8: when the hook cannot judge', () => {
  const broken = /could not judge this command.*so it is refused/;

  it('refuses input that is not JSON, or holds no command', () => {
    refused('not json', broken);
    refused({ tool_name: 'Bash', cwd: MAIN, tool_input: {} }, broken);
    refused('', broken);
  });

  it('refuses unreadable quoting only when it names git and a guarded verb', () => {
    refused(event('git push "x'), /quoting/);
    passes(event('echo "x'));
  });

  it('refuses when git cannot be run', () => {
    const env = Object.fromEntries(Object.keys(GIT_ENV).filter((k) => /^path$/i.test(k)).map((k) => [k, PLAIN]));
    refused(event('git push'), broken, { env: { ...env, PATH: PLAIN } });
  });

  it('refuses when git fails to read the folder', () => {
    refused(event('git push', UNREADABLE), broken);
  });

  it('refuses when the project folder is no repository', () => {
    refused(event('git push'), broken, { env: { CLAUDE_PROJECT_DIR: PLAIN } });
  });

  it('refuses when its rules file is broken', () => {
    const copy = join(sandbox.sandbox, 'broken');
    mkdirSync(copy);
    copyFileSync(join(SCRIPTS, 'git-guard.mjs'), join(copy, 'git-guard.mjs'));
    writeFileSync(join(copy, 'git-guard-lib.mjs'), 'export const = ;\n');
    refused(event('git status'), broken, { script: join(copy, 'git-guard.mjs') });
  });
});

describe('B1: the settings run it before every shell command', () => {
  const settings = JSON.parse(readFileSync(join(SCRIPTS, '..', '.claude', 'settings.json'), 'utf8'));

  it('one PreToolUse hook on Bash and PowerShell that blocks when it fails', () => {
    expect(settings.hooks.PreToolUse).toEqual([
      {
        matcher: 'Bash|PowerShell',
        hooks: [
          { type: 'command', command: 'node', args: ['${CLAUDE_PROJECT_DIR}/scripts/git-guard.mjs'], timeout: 10, onFailure: 'block' },
        ],
      },
    ]);
    expect(existsSync(join(SCRIPTS, 'git-guard.mjs'))).toBe(true);
  });
});
