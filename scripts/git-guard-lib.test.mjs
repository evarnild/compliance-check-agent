// What the git guard refuses (§14 B2 to B8). Pure: the folders are a table here;
// git-guard.test.mjs runs the hook against real repositories.
import { describe, it } from 'node:test';
import { each, expect } from './expect.mjs';
import { CLOSING, REFUSALS, judge } from './git-guard-lib.mjs';

const MAIN = 'C:/repo';
const WT = 'C:/repo-wt/14';
const OTHER = 'C:/clone';
const FOLDERS = {
  [MAIN]: { inRepo: true, isMain: true },
  [`${MAIN}/src`]: { inRepo: true, isMain: true },
  [WT]: { inRepo: true, isMain: false },
  [OTHER]: { inRepo: false, isMain: false },
  'C:/': { inRepo: false, isMain: false },
  'C:/Users/ada/Temp/scratch': { inRepo: true, isMain: false },
  'C:/Users/ada/Tempx/scratch': { inRepo: true, isMain: false },
  'C:/Users/ada': { inRepo: false, isMain: false },
};
const folder = (dir) => {
  const key = Object.keys(FOLDERS).find((k) => k.toLowerCase() === dir.toLowerCase());
  return key ? { exists: true, ...FOLDERS[key] } : { exists: false };
};
const ask = (command, { cwd = MAIN, dialect = 'bash' } = {}) =>
  judge({ command, cwd, dialect, folder, home: 'C:\\Users\\ada', tmp: 'C:\\Users\\ada\\Temp', platform: 'win32' });
/** The id of the refusal, or null. */
const verdict = (command, options) => ask(command, options)?.id ?? null;

describe('B2: refused in every checkout of the repository', () => {
  each([
    ['git push', 'push'],
    ['git push origin main', 'push'],
    ['git push --force origin feat/x', 'push'],
    ['git push --delete origin feat/x', 'push'],
    ['git push -on origin x', 'push'], // -o takes the n as its value: no dry run
    ['git reset --hard', 'reset'],
    ['git reset --hard HEAD~1', 'reset'],
    ['git reset --merge', 'reset'],
    ['git clean -fd', 'clean'],
    ['git clean -f -e n', 'clean'],
    ['git clean -fen', 'clean'],
    ['git restore src/a.ts', 'restore'],
    ['git restore .', 'restore'],
    ['git restore --staged --worktree a', 'restore'],
    ['git restore -SW a', 'restore'],
    ['git restore -s HEAD~1 a', 'restore'],
    ['git restore -sSTABLE a', 'restore'], // the S belongs to the source's name
    ['git checkout -- src/a.ts', 'checkout-discard'],
    ['git checkout .', 'checkout-discard'],
    ['git checkout ./', 'checkout-discard'],
    ['git checkout HEAD -- a', 'checkout-discard'],
    ['git checkout --force main', 'checkout-discard'],
    ['git checkout -qf main', 'checkout-discard'],
    ['git switch -f main', 'switch-discard'],
    ['git switch --force main', 'switch-discard'],
    ['git switch --discard-changes main', 'switch-discard'],
    ['git stash drop', 'stash'],
    ['git stash drop stash@{1}', 'stash'],
    ['git stash clear', 'stash'],
    ['git branch -d old', 'branch'],
    ['git branch -D old', 'branch'],
    ['git branch --delete old', 'branch'],
    ['git branch -f main HEAD', 'branch'],
    ['git branch --force main HEAD', 'branch'],
    ['git branch -M other main', 'branch'],
    ['git branch -rd origin/x', 'branch'],
    ['git branch -C a b', 'branch'], // A1: overwriting one
    ['git checkout -B x', 'branch'],
    ['git checkout -Bx origin/main', 'branch'],
    ['git switch -C x', 'branch'],
    ['git switch --force-create x', 'branch'],
    ['git worktree remove --force ../x', 'worktree-remove'],
    ['git worktree remove -f ../x', 'worktree-remove'],
    ['git update-ref refs/heads/main HEAD~1', 'rewrite'],
    ['git filter-branch --all', 'rewrite'],
    ['git reflog expire --all', 'rewrite'],
    ['git reflog delete HEAD@{0}', 'rewrite'],
  ])('%j is refused (%s)', (command, id) => {
    expect(verdict(command)).toBe(id);
    expect(verdict(command, { cwd: WT })).toBe(id);
    expect(verdict(command, { cwd: OTHER })).toBeNull();
  });
});

describe('the harmless neighbour of each passes, also in the main checkout', () => {
  each([
    'git push --dry-run',
    'git push -n origin main',
    'git reset',
    'git reset --soft HEAD~1',
    'git reset src/a.ts',
    'git reset -- --hard',
    'git clean -n',
    'git clean -fdn',
    'git clean --dry-run -fd',
    'git restore --staged src/a.ts',
    'git restore -S .',
    'git stash',
    'git stash push -m "drop this"',
    'git stash list',
    'git stash pop',
    'git branch',
    'git branch --list "feat/*"',
    'git branch --show-current',
    'git branch -vv',
    'git branch -u origin/main',
    'git branch -uorigin/dev',
    'git branch --sort -committerdate',
    'git branch --sort=-committerdate',
    'git branch new-one',
    'git worktree remove ../x',
    'git worktree list',
    'git worktree add ../x feat/y',
    'git reflog',
    'git reflog show main',
    'git merge --abort',
    'git rebase --abort',
    'git cherry-pick --abort',
    'git pull --ff-only',
    'git merge-base --is-ancestor a main',
    'git status --short',
    'git diff main...HEAD',
    'git commit --amend --no-verify -m x',
    'git revert abc123',
    'git fetch --prune origin',
    'git log --grep push',
    'git config push.default simple',
    'git -c core.pager=cat log',
    'git --no-pager log -p',
    'git --version',
    'git add .',
  ])('%j passes', (command) => {
    expect(verdict(command)).toBeNull();
    expect(verdict(command, { cwd: WT })).toBeNull();
  });
});

describe('B3: refused in the main checkout only', () => {
  each([
    ['git checkout feat/x', 'switch-main'],
    ['git checkout -b feat/x', 'switch-main'],
    ['git checkout --detach feat/x', 'switch-main'],
    ['git checkout src/a.ts', 'switch-main'],
    ['git switch main', 'switch-main'],
    ['git switch -c feat/x', 'switch-main'],
    ['git merge feat/x', 'merge'],
    ['git merge --no-ff feat/x', 'merge'],
    ['git merge --continue', 'merge'],
    ['git rebase main', 'rebase'],
    ['git cherry-pick abc123', 'cherry-pick'],
    ['git pull', 'pull'],
    ['git pull --rebase origin main', 'pull'],
  ])('%j (%s)', (command, id) => {
    expect(verdict(command)).toBe(id);
    expect(verdict(command, { cwd: `${MAIN}/src` })).toBe(id);
    expect(verdict(command, { cwd: WT })).toBeNull();
    expect(verdict(command, { cwd: OTHER })).toBeNull();
  });
});

describe('B4: the folder a call acts on', () => {
  each([
    [`cd ${OTHER} && git push`, MAIN],
    [`cd "C:\\clone" && git push`, MAIN],
    [`cd /c/clone && git push`, MAIN],
    [`cd ../clone; git push`, MAIN],
    [`git -C ${OTHER} push`, MAIN],
    [`git -C /c/clone push`, MAIN],
    [`git -C .. -C clone push`, MAIN],
    [`cd .. && cd clone && git push`, MAIN],
    [`pushd ${OTHER} && git push; popd`, MAIN],
    [`if true; then cd ${OTHER}; git push; fi`, MAIN],
    [`pushd ${MAIN}; popd; git push`, OTHER], // popd goes back to where pushd was
    [`D=${OTHER}; (cd $D && git push)`, MAIN], // a bracket has the shell's variables
    [`git checkout -bfix`, WT],
    [`git switch -cfix`, WT],
    [`cd ~ && git push`, MAIN],
    [`cd && git push`, MAIN],
    [`cd "$HOME" && git push`, MAIN],
    [`D=/c/clone; cd "$D" && git push`, MAIN],
    [`export D=/c; E=$D/clone; git -C \${E} push`, MAIN],
    [`mkdir C:/new && cd C:/new && git push`, MAIN],
    [`git init -q C:/new && cd C:/new && git push`, MAIN],
    [`bash -c "mkdir C:/new"; cd C:/new; git push`, MAIN],
    [`git -C C:/nowhere push`, MAIN],
    [`cd C:/nowhere; git push`, OTHER],
    [`cd C:/nowhere; cd ..; git checkout x`, WT],
    [`git clone url C:/new && cd C:/new && git push`, MAIN],
    [`cd ${OTHER} && git checkout x`, MAIN],
    [`cd ${WT} && git checkout x`, MAIN],
    [`cd ${OTHER}\ngit push`, WT],
  ])('%j passes', (command, cwd) => {
    expect(verdict(command, { cwd })).toBeNull();
  });

  each([
    [`cd ${MAIN} && git push`, OTHER, 'push'],
    [`cd ${MAIN.toLowerCase()} && git push`, OTHER, 'push'],
    [`cd "C:\\repo" && git checkout x`, WT, 'switch-main'],
    [`cd /c/repo && git checkout x`, WT, 'switch-main'],
    [`cd ../../repo && git checkout x`, WT, 'switch-main'],
    [`cd src && git checkout x`, MAIN, 'switch-main'],
    [`git -C ${MAIN} merge x`, WT, 'merge'],
    [`git -C ${WT} push`, OTHER, 'push'],
    [`(cd ${OTHER} && git status); git push`, MAIN, 'push'],
    [`echo "$(cd ${OTHER} && pwd)"; git push`, MAIN, 'push'],
    [`pushd ${OTHER}; popd; git push`, MAIN, 'push'],
    [`git -C ${OTHER} status; git push`, MAIN, 'push'],
  ])('%j from %s is refused', (command, cwd, id) => {
    expect(verdict(command, { cwd })).toBe(id);
  });

  each([
    ['cd "$SOMEWHERE" && git push'],
    ['cd "$SOMEWHERE"; cd sub; git push'], // relative to a folder that can't be read
    ['cd "$SOMEWHERE"; git -C sub push'], // and so is a relative -C
    ['cd "$SOMEWHERE"; cd C:/nowhere; git push'], // a full path that isn't there leaves the shell in it
    // F13: brackets and bash -c inherit GIT_DIR
    ['export GIT_DIR=x; (git push)'],
    ['export GIT_DIR=x; bash -c "git push"'],
    ['cd $(git rev-parse --show-toplevel) && git checkout x'],
    ['git -C "$T/repo" push'],
    ['cd - && git push'],
    ['cd ../clone* && git push'],
    ['D=$(mktemp -d); cd $D && git reset --hard'],
    ['for d in a b; do cd "$d"; git push; done'],
    [`git --git-dir=${OTHER}/.git push`],
    [`git --git-dir ${OTHER}/.git push`],
    [`git --work-tree=${OTHER} checkout .`],
    [`GIT_DIR=${OTHER}/.git git push`],
    [`export GIT_WORK_TREE=${OTHER}; git reset --hard`],
    [`env GIT_DIR=x git push`],
    ['git worktree add ../new && cd ../new && git reset --hard'],
  ])('%j cannot be read: refused', (command) => {
    const r = ask(command, { cwd: OTHER });
    expect(r?.message).toContain('write the path out');
  });

  each([
    ['cd ./missing\ngit reset --hard', MAIN, 'reset'],
    ['cd ./missing; git push', MAIN, 'push'],
    ['cd C:/nowhere && git push', MAIN, 'push'],
    ['pushd C:/nowhere; git push', MAIN, 'push'],
    ['cd C:/nowhere; cd ..; git checkout x', `${MAIN}/src`, 'switch-main'],
    ['cd C:/nowhere; git -C . merge x', MAIN, 'merge'],
    ['echo mkdir; cd C:/nowhere; git push', MAIN, 'push'],
  ])('A1: after a cd to a missing folder, %j from %s is judged in the folder before it', (command, cwd, id) => {
    expect(verdict(command, { cwd })).toBe(id);
  });

  it('A1: PowerShell creates folders with mkdir, md and New-Item of a directory', () => {
    const ps = { dialect: 'powershell' };
    for (const create of ['mkdir C:\\new', 'md C:\\new', 'New-Item -ItemType Directory C:\\new', 'New-Item -Path C:\\new -Type:Directory']) {
      expect(verdict(`${create}; cd C:\\new; git push`, ps), create).toBeNull();
    }
    for (const other of ['New-Item C:\\new', 'New-Item -ItemType File C:\\new']) {
      expect(verdict(`${other}; cd C:\\new; git push`, ps), other).toBe('push');
    }
    expect(verdict('Set-Location C:\\nowhere; git push', ps)).toBe('push');
  });

  it('PowerShell: an unreadable folder stays so through a cd to a missing one', () => {
    expect(ask('cd "$SOMEWHERE"; cd C:\\nowhere; git push', { dialect: 'powershell' })?.message).toContain('write the path out');
  });

  it('git is asked once per folder, however many calls act on it', () => {
    const asked = [];
    const counted = (dir) => {
      asked.push(dir);
      return folder(dir);
    };
    expect(judge({ command: 'git reset --hard; git clean -fd', cwd: OTHER, folder: counted, platform: 'win32' })).toBeNull();
    expect(asked).toEqual([OTHER]);
  });

  it('outside Windows /tmp is the folder it names', () => {
    const only = (dir) => ({ exists: true, inRepo: dir === '/tmp/s', isMain: false });
    expect(judge({ command: 'git -C /tmp/s push', cwd: '/home/a', tmp: '/var/t', folder: only, platform: 'linux' })?.id).toBe('push');
  });

  it('a missing folder that passes does not end the check', () => {
    expect(verdict('git -C C:/nowhere push; git push')).toBe('push');
  });

  it('an unreadable folder lets a harmless command through', () => {
    expect(verdict('cd "$X" && git status && git commit -m y && git merge --abort')).toBeNull();
  });

  it('a readable cd after an unreadable one is read again', () => {
    expect(verdict(`cd "$X"; cd ${OTHER}; git push`)).toBeNull();
  });

  it('no current folder is unreadable', () => {
    expect(ask('git push', { cwd: null })?.message).toContain('write the path out');
  });

  it("reads Git Bash's /tmp as the temporary folder, and PowerShell's as it is", () => {
    expect(verdict('git -C /tmp/scratch push', { cwd: OTHER })).toBe('push');
    expect(verdict('cd /tmp/scratch && git reset --hard', { cwd: OTHER })).toBe('reset');
    expect(verdict('git push', { cwd: '/tmp/scratch' })).toBe('push');
    expect(verdict('git -C /tmp/scratch push', { cwd: OTHER, dialect: 'powershell' })).toBeNull();
    expect(verdict('git -C /tmpx/scratch push', { cwd: OTHER })).toBeNull();
  });

  it('PowerShell: Set-Location, $variables, $env: and backslashes', () => {
    const ps = { dialect: 'powershell' };
    expect(verdict('Set-Location C:\\clone; git push', ps)).toBeNull();
    expect(verdict('set-location -Path "C:\\clone"; git push', ps)).toBeNull();
    expect(verdict('$d = "C:\\clone"; cd $D; git push', ps)).toBeNull();
    expect(verdict('$d="C:\\clone"; git -C $d push', ps)).toBeNull();
    expect(verdict('cd C:\\repo; git checkout x', { ...ps, cwd: WT })).toBe('switch-main');
    expect(verdict('$env:GIT_DIR = "x"; git push', { ...ps, cwd: OTHER })).toBe('push');
    expect(verdict('$x = git push', ps)).toBe('push');
    expect(verdict('$x=git push', ps)).toBe('push');
    expect(verdict('(cd C:\\clone); git push', ps)).toBeNull();
  });
});

describe('B2, B4: a brace inside a word does not end the command', () => {
  it('reads what follows it', () => {
    expect(verdict('git worktree list | xargs -I{} git worktree remove {} --force')).toBe('worktree-remove');
    expect(verdict('git reset HEAD^{commit} --hard')).toBe('reset');
    expect(ask('ls | xargs -I{} git -C {} push')?.message).toContain('write the path out');
    expect(ask('cd "a{b}" && git push')?.message).toContain('write the path out');
  });

  it('a brace of its own still groups, and PowerShell reads every brace', () => {
    expect(verdict('{ git push; }')).toBe('push');
    expect(verdict('if true; then { git push; }; fi')).toBe('push');
    for (const command of ['if ($true) { git push }', '& {git push}', '{git push}']) {
      expect(verdict(command, { dialect: 'powershell' }), command).toBe('push');
    }
  });
});

describe('B5, A1: a quoted git program counts when it is the command', () => {
  each([
    ['"git" push', 'bash'],
    ['"C:/Program Files/Git/cmd/git.exe" push', 'bash'],
    ["'/usr/bin/git' push", 'bash'],
    ['FOO=1 "git" push', 'bash'],
    ['if true; then "git" push; fi', 'bash'],
    ['& "C:\\Program Files\\Git\\cmd\\git.exe" push', 'powershell'],
    ['$x = 1; & "git" push', 'powershell'],
  ])('%j (%s)', (command, dialect) => {
    expect(verdict(command, { dialect })).toBe('push');
  });

  each(['node tool.mjs "git" push', '"git push"', 'x="git" y push', 'ls "C:/Git/cmd/git.exe" push'])('%j is text', (command) => {
    expect(verdict(command)).toBeNull();
  });
});

describe('a long command', () => {
  // quadratic reading took 40 s for this; the limit is generous for a loaded computer
  it('of 50,000 words is judged well within the hook\'s 10 seconds', () => {
    const started = Date.now();
    expect(verdict(`ls ${'a '.repeat(50_000)}; git push`)).toBe('push');
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe('B5: finding the git call', () => {
  each([
    'git status && git push',
    'npm run verify; git push',
    'ls |\ngit push',
    'timeout 90 git push',
    'echo main | xargs git push origin',
    'env FOO=1 git push',
    'if true; then git push; fi',
    'x=$(git push)',
    'echo "done: $(git push)"',
    'bash -c "git push --force"',
    "sh -c 'cd . && git push'",
    'bash -lc "git push"',
    'timeout 5 bash -c \'git push\'',
    'powershell -Command "git push"',
    'powershell.exe -NoProfile -Command git push',
    'pwsh -c "git push"',
    'git -c a.b=c --no-pager -C . push',
    'git "push"',
    '/usr/bin/git push',
    'C:/Git/cmd/git.exe push',
    'find . -maxdepth 0 -exec git push {} \\;',
  ])('%j is found', (command) => {
    expect(verdict(command)).toBe('push');
  });

  each(['& git push', 'git status; git push', 'bash -c "git push"', 'powershell -Command "git push"'])(
    'PowerShell: %j is found',
    (command) => {
      expect(verdict(command, { dialect: 'powershell' })).toBe('push');
    },
  );

  each([
    'git commit -m "never git push"',
    "git commit -m 'git reset --hard; git push'",
    "git commit -F - <<'EOF'\nfix: don't git push\ngit push\nEOF",
    'git commit -m "$(cat <<\'EOF\'\ngit push\nEOF\n)"',
    'echo git push',
    'printf "%s" git push',
    'grep -rn git push docs',
    'rg git push',
    'cat notes | grep "git push"',
    '# git push',
    'ls # then git push',
    'node tool.mjs --grep "git" push',
    'npm run push-branch -- 14',
    'bash scripts/x.sh',
  ])('%j passes', (command) => {
    expect(verdict(command)).toBeNull();
  });

  it('a PowerShell here-string that names a push passes', () => {
    expect(verdict("git commit -m @'\ngit push\n'@", { dialect: 'powershell' })).toBeNull();
  });
});

describe('B6, B7: the refusal', () => {
  it('has the two lines: what, what instead and which rule; then the closing sentence', () => {
    const { message } = ask('git push');
    expect(message.split('\n')).toEqual([
      'git guard: refused `git push` (a push by hand). Use `npm run push-branch -- <id>` for the intent\'s own branch. Rule: CLAUDE.md, "How work flows".',
      CLOSING,
    ]);
    expect(CLOSING).toBe("Don't look for a way around. If a maintainer asked for this, give them the exact command to run themselves.");
  });

  it('every entry names what to use instead and the rule, and the closing names the maintainer', () => {
    expect(Object.keys(REFUSALS).length).toBeGreaterThanOrEqual(14);
    for (const [id, r] of Object.entries(REFUSALS)) {
      expect(r.use, id).toMatch(/`(npm run|git) [^`]+`|ask the maintainer/);
      expect(r.rule, id).toMatch(/(CLAUDE|REVIEW-POLICY)\.md, "/);
      expect(r.what.length, id).toBeGreaterThan(5);
    }
    expect(CLOSING).toContain('maintainer');
  });

  each([
    ['git push', /npm run push-branch -- <id>/],
    ['git merge x', /npm run deliver -- <id>/],
    ['git pull', /git pull --ff-only/],
    ['git checkout -- a', /copy/],
    ['git checkout -B x', /deletes or overwrites a branch\). Leave the branch/],
    ['git branch -D x', /npm run deliver -- <id>/],
    ['git worktree remove --force x', /npm run spawn -- <id> --remove/],
    ['git checkout x', /npm run spawn -- <id>/],
  ])('%j names its own way', (command, use) => {
    expect(ask(command).message).toMatch(use);
  });
});

describe('B8: quoting it cannot follow', () => {
  each(['git push "oops', "git commit -m 'x && git merge y", 'x "$(git checkout main', "git stash drop '"])(
    '%j is refused',
    (command) => {
      expect(verdict(command, { cwd: OTHER })).toBe('quoting');
      expect(ask(command).message).toContain(CLOSING);
    },
  );

  each(["echo 'oops", 'git status "oops', 'push "oops', 'legit push "', 'git log --since="'])('%j passes', (command) => {
    expect(verdict(command)).toBeNull();
  });

  it('unclosed quoting inside bash -c counts too, whatever follows it', () => {
    expect(verdict('bash -c "git push \'x"')).toBe('quoting');
    expect(verdict('bash -c "git commit -m \'x && git merge y"; bash -c "ls"')).toBe('quoting');
  });
});

describe('B9: the kit runs git itself', () => {
  each([
    'npm run push-branch -- 14',
    'npm run spawn -- 14 --remove',
    'npm run hold -- 14',
    'npm run deliver -- 14 --dry-run',
    'SDLC_SHIP_VERIFY="npm run setup:worktree && npm run verify" npm run deliver -- 14',
  ])('%j passes', (command) => {
    expect(verdict(command)).toBeNull();
  });
});
