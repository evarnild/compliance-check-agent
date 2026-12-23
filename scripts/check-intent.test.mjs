// End-to-end tests for `npm run check:intent`'s live-check enforcement,
// against a throwaway git repository in the OS temp dir — never this
// repository. The rules are unit-tested in intent-check-lib.test.mjs; these
// prove the CLI actually reads review.md (from the branch and from the
// working tree) and refuses a merge check that can't see what's uncommitted.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after as afterAll, afterEach, before as beforeAll, describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { hashEmail } from './maintainers-lib.mjs';
import { commitTime } from './session-io.mjs';

const CHECK = join(dirname(fileURLToPath(import.meta.url)), 'check-intent.mjs');
const BRANCH = 'feat/97-probe';
const DIR = join('intents', '97-probe');

// Drop inherited GIT_* variables so the sandbox's git never points at this
// repository (a hook or a parent git process may have set them).
const GIT_ENV = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k))),
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@example.com',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.com',
};

let sandbox;
let repo;
// Guard: every git or check run happens in a sandbox under the OS
// temp folder, never in this repository. Real paths on both sides, because on
// Windows `tmpdir()` can be a short 8.3 name.
const inside = (root, p) => {
  const rel = relative(realpathSync.native(root), realpathSync.native(p));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};
const inSandbox = (p, root = sandbox) => {
  if (!root || !inside(root, p)) throw new Error(`refusing to run git outside the sandbox: ${p}`);
  return p;
};
const git = (...args) => execFileSync('git', args, { cwd: inSandbox(repo), env: GIT_ENV, encoding: 'utf8' }).trim();
const check = (...args) => spawnSync(process.execPath, [CHECK, ...args], { cwd: inSandbox(repo), env: GIT_ENV, encoding: 'utf8' });
const write = (name, text) => writeFileSync(join(repo, DIR, name), text);
const metadata = (liveChecked = '') =>
  [
    'id: 97',
    'slug: probe',
    'type: feature',
    'status: in-review',
    'intent_accepted: 2026-10-08',
    'spec_accepted: 2026-10-08',
    'plan_approved: 2026-10-08',
    `live_checked: ${liveChecked}`,
    '',
  ].join('\n');

beforeAll(() => {
  sandbox = mkdtempSync(join(tmpdir(), 'sdlc-check-'));
  if (!inside(tmpdir(), sandbox)) throw new Error('sandbox is not under the OS temp folder');
  repo = join(sandbox, 'repo');
  mkdirSync(repo);
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  writeFileSync(join(repo, 'README.md'), 'probe\n');
  git('add', '.');
  git('commit', '-q', '-m', 'init');

  git('checkout', '-q', '-b', BRANCH);
  mkdirSync(join(repo, DIR), { recursive: true });
  for (const f of ['intent.md', 'spec.md', 'plan.md']) write(f, `# §97 ${f}\n`);
  write('metadata.yml', metadata());
  write('review.md', 'verdict: attest\ntier: attested\nlive-check: owed\n\n## Live check\n- steps: …\n');
  git('add', '.');
  git('commit', '-q', '-m', '§97 reviewed, live check owed');
  git('checkout', '-q', 'main');
});

afterAll(() => {
  rmSync(sandbox, { recursive: true, force: true });
});

describe('check:intent and live checks, end to end', { timeout: 60_000 }, () => {
  it('reads a committed review.md in branch mode, from another checkout', () => {
    const r = check(BRANCH);
    expect(r.status, r.stdout + r.stderr).toBe(1);
    expect(r.stdout).toMatch(/A live check is owed and not recorded.*## Live check.*set live_checked: <stamp> in/);
  });

  it('reads review.md in working-tree mode', () => {
    git('checkout', '-q', BRANCH);
    const r = check();
    expect(r.status, r.stdout + r.stderr).toBe(1);
    expect(r.stdout).toMatch(/A live check is owed/);
  });

  it("fails the branch-mode check while the date is recorded but not committed, in the branch's own checkout", () => {
    write('metadata.yml', metadata('2026-12-22'));
    const wt = check();
    expect(wt.status, wt.stdout).toBe(0); // the working tree has the date
    const br = check(BRANCH);
    expect(br.status, br.stdout).toBe(1);
    expect(br.stdout).toMatch(/changes not committed to feat\/97-probe/);
    expect(br.stdout).toMatch(/A live check is owed/); // what git holds still lacks the date
  });

  it('the guard refuses a cwd outside the sandbox and accepts the sandbox', () => {
    expect(() => inSandbox(process.cwd())).toThrow(/outside the sandbox/);
    expect(inSandbox(repo)).toBe(repo);
  });

  it('the git and check helpers themselves refuse a cwd outside the sandbox', () => {
    const real = repo;
    repo = process.cwd();
    try {
      expect(() => git('status')).toThrow(/outside the sandbox/);
      expect(() => check('--help')).toThrow(/outside the sandbox/);
    } finally {
      repo = real;
    }
  });

  it("fails the branch-mode check while review.md is changed but not committed, in the branch's own checkout", () => {
    // The round-1 case: a fresh report on disk that the merge check can't see.
    const committed = metadata('2026-12-22');
    write('metadata.yml', committed);
    git('commit', '-q', '-am', '§97 live check done');
    write('review.md', 'verdict: rework\ntier: attested\nlive-check: owed\n');
    try {
      const r = check(BRANCH);
      expect(r.status, r.stdout).toBe(1);
      expect(r.stdout).toMatch(/changes not committed to feat\/97-probe/);
    } finally {
      git('checkout', '-q', '--', join(DIR, 'review.md'));
    }
  });

  it("fails the branch-mode check while review-history.md is untracked, in the branch's own checkout", () => {
    // Runs after the test above has committed the date.
    write('review-history.md', '# Round 1 (history)\n');
    try {
      const r = check(BRANCH);
      expect(r.status, r.stdout).toBe(1);
      expect(r.stdout).toMatch(/changes not committed to feat\/97-probe/);
    } finally {
      rmSync(join(repo, DIR, 'review-history.md'), { force: true });
    }
    expect(git('status', '--porcelain')).toBe('');
  });

  it('passes once the date is committed, from either checkout', () => {
    // Committed by the previous test; review.md was restored there.
    expect(git('status', '--porcelain')).toBe('');
    expect(check(BRANCH).status).toBe(0);
    git('checkout', '-q', 'main');
    const r = check(BRANCH);
    expect(r.status, r.stdout).toBe(0);
  });

  it("ignores another checkout's uncommitted files at the intent's path", () => {
    // The coordinator, on main, may have a stray draft there; it says nothing
    // about what the branch holds.
    mkdirSync(join(repo, DIR), { recursive: true });
    write('review.md', 'verdict: rework\nlive-check: owed\n');
    try {
      const r = check(BRANCH);
      expect(r.status, r.stdout).toBe(0);
    } finally {
      rmSync(join(repo, DIR), { recursive: true, force: true });
    }
  });
});

describe('check:intent and blocked_by, end to end', { timeout: 60_000 }, () => {
  const blockedMeta = (items) => `${metadata('2026-11-09')}blocked_by:\n${items.map((i) => `  - ${i}`).join('\n')}\n`;
  const mainIntent = (merged) => {
    git('checkout', '-q', 'main');
    mkdirSync(join(repo, 'intents', '96-blocker'), { recursive: true });
    writeFileSync(join(repo, 'intents', '96-blocker', 'metadata.yml'), `id: 96\nslug: blocker\nstatus: ${merged ? 'done' : 'accepted'}\nmerged: ${merged}\n`);
    git('add', '.');
    git('commit', '-q', '-m', `§96 ${merged || 'open'}`);
  };
  const onBranch = (items) => {
    git('checkout', '-q', BRANCH);
    write('metadata.yml', blockedMeta(items));
    git('commit', '-q', '-am', '§97 blocked_by');
    git('checkout', '-q', 'main');
  };

  it('FAILs on an open blocker, PASSes once main has merged:, FAILs on an unknown id', () => {
    mainIntent('');
    onBranch(['96    needs it']);
    const open = check(BRANCH);
    expect(open.status, open.stdout).toBe(1);
    expect(open.stdout).toContain('§97 is blocked by §96, which is not merged into main (needs it).');

    mainIntent('abc1234');
    const cleared = check(BRANCH);
    expect(cleared.status, cleared.stdout).toBe(0);

    onBranch(['95    nobody']);
    const unknown = check(BRANCH);
    expect(unknown.status, unknown.stdout).toBe(1);
    expect(unknown.stdout).toContain('blocked_by names §95, which is on no branch.');
  });

  it('a blocker that exists only on a branch is open, not unknown', () => {
    git('branch', 'feat/94-only', 'main');
    onBranch(['94    only on a branch']);
    const r = check(BRANCH);
    expect(r.status, r.stdout).toBe(1);
    expect(r.stdout).toContain('§97 is blocked by §94, which is not merged into main');
    expect(r.stdout).not.toContain('on no branch');
  });

  it("ignores a merged: on the blocker's own branch", () => {
    git('checkout', '-q', '-b', 'feat/96-blocker', 'main');
    writeFileSync(join(repo, 'intents', '96-blocker', 'metadata.yml'), 'id: 96\nslug: blocker\nstatus: done\nmerged: zzz9999\n');
    git('commit', '-q', '-am', 'branch says merged');
    git('checkout', '-q', 'main');
    mainIntent('');
    onBranch(['96    needs it']);
    expect(check(BRANCH).status).toBe(1);
  });
});

// The size budget end to end: the CLI
// measures budgeted files from the branch's tree (git cat-file --batch) or the
// working tree, reads scripts/size-baseline.json on the branch and the merge
// base, reads plan.md, and joins the failures into its errors and routes. The
// rules themselves are unit-tested in size-budget-lib.test.mjs.
describe('check:intent and the size budget, end to end', { timeout: 120_000 }, () => {
  const BIG = 'scripts/big.mjs';
  const lines = (n) => '// line\n'.repeat(n);
  const plan = (budget = '') => `# §9 plan\n\n## Where this goes\n- everything in scripts/big.mjs\n${budget}\n## Phases\n- one\n`;
  const baseline = (n) => `${JSON.stringify({ [BIG]: n }, null, 2)}\n`;
  let box;
  let r; // the sandbox repository
  const sh = (...args) => execFileSync('git', args, { cwd: inSandbox(r, box), env: GIT_ENV, encoding: 'utf8' }).trim();
  const run = (...args) => spawnSync(process.execPath, [CHECK, ...args], { cwd: inSandbox(r, box), env: GIT_ENV, encoding: 'utf8' });
  const put = (rel, text) => {
    mkdirSync(dirname(join(r, rel)), { recursive: true });
    writeFileSync(join(r, rel), text);
  };

  /** main has big.mjs at 520 lines and a baseline saying so (or no baseline at all). */
  const newRepo = (withBaseline) => {
    box = mkdtempSync(join(tmpdir(), 'h61-budget-'));
    r = join(box, 'repo');
    mkdirSync(r);
    sh('init', '-q', '-b', 'main');
    sh('config', 'core.autocrlf', 'false');
    put('README.md', 'probe\n');
    put(BIG, lines(520));
    if (withBaseline) put('scripts/size-baseline.json', baseline(520));
    sh('add', '.');
    sh('commit', '-q', '-m', 'init');
  };

  /** A feature branch 96 that grows big.mjs to `size`, with the given baseline text and plan budget line. */
  const featureBranch = ({ size, ceiling, budget }) => {
    sh('checkout', '-q', '-b', 'feat/96-grow');
    put('intents/96-grow/intent.md', '# §96\n');
    put('intents/96-grow/spec.md', '# §96\n');
    put('intents/96-grow/plan.md', plan(budget));
    put(
      'intents/96-grow/metadata.yml',
      ['id: 96', 'slug: grow', 'type: feature', 'status: in-review', 'intent_accepted: 2026-10-08', 'spec_accepted: 2026-10-08', 'plan_approved: 2026-10-08', 'live_checked: ', ''].join('\n'),
    );
    put('intents/96-grow/review.md', 'verdict: attest\ntier: attested\nlive-check: not-needed\n');
    put(BIG, lines(size));
    if (ceiling !== undefined) put('scripts/size-baseline.json', baseline(ceiling));
    sh('add', '.');
    sh('commit', '-q', '-m', '§96 grow');
  };

  afterEach(() => {
    rmSync(box, { recursive: true, force: true });
  });

  it('the sh and run helpers themselves refuse a cwd outside the sandbox', () => {
    newRepo(true);
    const real = r;
    r = process.cwd();
    try {
      expect(() => sh('status')).toThrow(/outside the sandbox/);
      expect(() => run('--help')).toThrow(/outside the sandbox/);
    } finally {
      r = real;
    }
  });

  it('fails a branch that grows a budgeted file past its ceiling, in branch and working-tree mode', () => {
    newRepo(true);
    featureBranch({ size: 540 });
    const byBranch = run('feat/96-grow');
    expect(byBranch.status, byBranch.stdout + byBranch.stderr).toBe(1);
    expect(byBranch.stdout).toMatch(/Size budget: scripts\/big\.mjs has 540 lines, over its ceiling of 520/);
    const byTree = run();
    expect(byTree.status, byTree.stdout + byTree.stderr).toBe(1);
    expect(byTree.stdout).toMatch(/Size budget: scripts\/big\.mjs has 540 lines, over its ceiling of 520/);
  });

  it('passes the same growth when the ceiling is raised with a budget: line under "Where this goes"', () => {
    newRepo(true);
    featureBranch({ size: 540, ceiling: 540, budget: '- budget: scripts/big.mjs +20: the check grew\n' });
    expect(run('feat/96-grow').status).toBe(0);
    expect(run().status).toBe(0);
  });

  it('fails a raised ceiling with no budget: line, and one whose line sits outside "Where this goes"', () => {
    newRepo(true);
    featureBranch({ size: 540, ceiling: 540 });
    const none = run('feat/96-grow');
    expect(none.status, none.stdout).toBe(1);
    expect(none.stdout).toMatch(/without a matching "budget: scripts\/big\.mjs \+20/);
    expect(run().status).toBe(1);
    put('intents/96-grow/plan.md', `${plan()}\n- budget: scripts/big.mjs +20: wrong section\n`);
    sh('commit', '-q', '-am', 'budget line in the wrong section');
    expect(run('feat/96-grow').status).toBe(1);
  });

  it('routes an over-budget adjustment, which has no plan to state a budget line', () => {
    newRepo(true);
    sh('checkout', '-q', '-b', 'adjust/95-grow');
    put('intents/95-grow/intent.md', '# §95\n');
    put('intents/95-grow/metadata.yml', ['id: 95', 'slug: grow', 'type: adjustment', 'status: in-review', 'intent_accepted: 2026-10-08', ''].join('\n'));
    put('intents/95-grow/review.md', 'verdict: attest\ntier: attested\nlive-check: not-needed\n');
    put(BIG, lines(540));
    put('scripts/size-baseline.json', baseline(540));
    sh('add', '.');
    sh('commit', '-q', '-m', '§95 grow');
    const byBranch = run('adjust/95-grow');
    expect(byBranch.status, byBranch.stdout + byBranch.stderr).toBe(2);
    expect(byBranch.stdout).toMatch(/Declared adjustment, which has no plan to state a budget: line/);
    expect(run().status).toBe(2);
  });

  it('skips the budget when neither the branch nor its merge base has a baseline', () => {
    newRepo(false);
    featureBranch({ size: 900 });
    const byBranch = run('feat/96-grow');
    expect(byBranch.status, byBranch.stdout + byBranch.stderr).toBe(0);
    expect(byBranch.stdout).not.toMatch(/Size budget/);
    expect(run().status).toBe(0);
  });

  it('checks a baseline the branch creates (the merge base has none), skipping only the growth rules', () => {
    newRepo(false);
    featureBranch({ size: 540, ceiling: 520 }); // creates the baseline, but big.mjs is already over it
    const over = run('feat/96-grow');
    expect(over.status, over.stdout).toBe(1);
    expect(over.stdout).toMatch(/has 540 lines, over its ceiling of 520/);
    expect(over.stdout).not.toMatch(/without a matching/); // nothing to grow from, so rules 3 and 4 stay quiet
    sh('checkout', '-q', 'main');
    sh('branch', '-D', 'feat/96-grow');
    featureBranch({ size: 520, ceiling: 520 });
    expect(run('feat/96-grow').status).toBe(0);
  });

  it('measures a budgeted file that is only untracked in working-tree mode', () => {
    newRepo(true);
    featureBranch({ size: 520, ceiling: 520 });
    put('scripts/fresh.mjs', lines(530)); // new, over the limit, in no baseline
    const r2 = run();
    expect(r2.status, r2.stdout).toBe(1);
    expect(r2.stdout).toMatch(/scripts\/fresh\.mjs has 530 lines, over 500, and is not in scripts\/size-baseline\.json/);
  });
});

// A live-check approval must cover the reviewed code: the CLI reads the commit
// time of review.md's `reviewed-commit` from git. Commit times are set with
// GIT_COMMITTER_DATE, so nothing here depends on today's date.
describe('check:intent and an approval older than the reviewed commit', { timeout: 120_000 }, () => {
  const AGE = 'feat/98-age';
  const OLDER = /older than the reviewed commit/;
  let box;
  let r; // the sandbox repository
  const sh = (args, date) =>
    execFileSync('git', args, { cwd: inSandbox(r, box), env: date ? { ...GIT_ENV, GIT_COMMITTER_DATE: date } : GIT_ENV, encoding: 'utf8' }).trim();
  const run = (...args) => spawnSync(process.execPath, [CHECK, ...args], { cwd: inSandbox(r, box), env: GIT_ENV, encoding: 'utf8' });
  const put = (name, text) => writeFileSync(join(r, 'intents', '98-age', name), text);

  /** A code commit made at `date`, which a review can name. */
  const codeCommit = (date) => {
    sh(['commit', '-q', '--allow-empty', '-m', `§98 code ${date}`], date);
    return sh(['rev-parse', '--short', 'HEAD']);
  };

  /**
   * Commits a review naming `rc` and an approval, on top of the reviewed commit
   * and later than every approval here, so comparing the tip would show.
   */
  const record = ({ rc, approval, liveCheck = 'owed' }) => {
    put('metadata.yml', metadata(approval).replace('id: 97', 'id: 98').replace('slug: probe', 'slug: age'));
    const line = rc === undefined ? '' : `reviewed-commit: ${rc}\n`;
    put('review.md', `verdict: attest\ntier: attested\n${line}live-check: ${liveCheck}\n\n## Live check\n- steps: …\n`);
    sh(['add', '.']);
    sh(['commit', '-q', '--allow-empty', '-m', '§98 review and approval'], '2027-01-05T00:00:00Z');
  };

  beforeAll(() => {
    box = mkdtempSync(join(tmpdir(), 'sdlc-age-'));
    r = join(box, 'repo');
    mkdirSync(r);
    sh(['init', '-q', '-b', 'main']);
    sh(['config', 'core.autocrlf', 'false']);
    writeFileSync(join(r, 'README.md'), 'probe\n');
    writeFileSync(join(r, 'maintainers.yml'), `maintainers:\n  - tester  ${hashEmail('t@example.com')}  desk\n`);
    sh(['add', '.']);
    sh(['commit', '-q', '-m', 'init']);
    sh(['checkout', '-q', '-b', AGE]);
    mkdirSync(join(r, 'intents', '98-age'), { recursive: true });
    for (const f of ['intent.md', 'spec.md', 'plan.md']) put(f, `# §98 ${f}\n`);
    sh(['add', '.']);
    sh(['commit', '-q', '-m', '§98 intent']);
  });
  afterAll(() => {
    rmSync(box, { recursive: true, force: true });
  });

  it('fails an approval from before the reviewed commit, in branch and working-tree mode', () => {
    record({ rc: codeCommit('2026-12-22T10:15:40Z'), approval: '2026-10-02' });
    for (const res of [run(AGE), run()]) {
      expect(res.status, res.stdout + res.stderr).toBe(1);
      expect(res.stdout).toMatch(OLDER);
      expect(res.stdout).toContain('live_checked: (2026-10-02)');
    }
  });

  it('names the approval, the reviewed commit and its time, and says what to do', () => {
    const rc = codeCommit('2026-12-22T10:15:40Z');
    record({ rc, approval: '2026-12-22T10:14Z by-agent tester@desk    # tester@desk: "fine"' });
    const res = run(AGE);
    expect(res.status, res.stdout).toBe(1);
    expect(res.stdout).toContain(
      `A live check is owed, and the approval in live_checked: (2026-12-22T10:14Z by-agent tester@desk) is older than the reviewed commit ${rc} (committed 2026-12-22T10:15Z): it does not cover that code. Run the live check again (intents/98-age/review.md → ## Live check), then set live_checked: to the new approval in intents/98-age/metadata.yml.`,
    );
  });

  it('passes an approval from the reviewed commit on, with the record committed later', () => {
    const res = (record({ rc: codeCommit('2026-12-22T10:15:40Z'), approval: '2026-12-22' }), run(AGE));
    expect(res.status, res.stdout + res.stderr).toBe(0);
  });

  it('asks nothing of an old approval when the review says not-needed', () => {
    record({ rc: codeCommit('2026-12-22T10:15:40Z'), approval: '2026-10-02', liveCheck: 'not-needed' });
    const res = run(AGE);
    expect(res.status, res.stdout + res.stderr).toBe(0);
  });

  it("compares in UTC, whatever the commit's own time zone", () => {
    // 12:00+02:00 is 10:00Z.
    const rc = codeCommit('2026-12-22T12:00:00+02:00');
    for (const [approval, status] of [['2026-12-22T09:59Z tester@desk', 1], ['2026-12-22T10:00Z tester@desk', 0]]) {
      record({ rc, approval });
      const res = run(AGE);
      expect(res.status, `${approval}: ${res.stdout}`).toBe(status);
    }
    // 2026-12-23 01:00+02:00 is still the 22nd in UTC.
    record({ rc: codeCommit('2026-12-23T01:00:00+02:00'), approval: '2026-12-22' });
    expect(run(AGE).status).toBe(0);
  });

  it('counts the approval as today when the reviewed commit is missing, unknown or looks like an option', () => {
    for (const rc of [undefined, '', 'deadbeef', '--all', '--output=pwned', '^HEAD']) {
      record({ rc, approval: '2026-10-02' });
      const res = run(AGE);
      expect(res.status, `${rc}: ${res.stdout}${res.stderr}`).toBe(0);
    }
  });

  it('reads a commit time as ISO UTC, null when there is no commit, and a ref named like a file as the ref', () => {
    const rc = codeCommit('2026-12-22T12:00:00+02:00');
    const at = (rev) => commitTime(inSandbox(r, box), rev);
    expect(at(rc)).toBe('2026-12-22T10:00:00.000Z');
    for (const rev of [undefined, '', 'deadbeef', '--all', '^HEAD']) expect(at(rev)).toBe(null);
    sh(['tag', 'README.md', rc]);
    expect(at('README.md')).toBe('2026-12-22T10:00:00.000Z');
    sh(['tag', '-d', 'README.md']);
  });
});
