// `npm run check:dependencies` against repositories in the temp dir. npm is
// never called: a function or a stand-in script answers for it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { checkDependencies, npmAudit } from './check-dependencies.mjs';
import { git, makeTwoClones, run } from './test-support/two-clones.mjs';

let t;
const lockfile = (versions, padding = '') =>
  `${JSON.stringify({ padding, packages: { '': {}, ...Object.fromEntries(Object.entries(versions).map(([n, v]) => [`node_modules/${n}`, { version: v }])) } }, null, 2)}\n`;
const write = (name, content) => writeFileSync(join(t.a, name), content);
const ANSWER = JSON.stringify({
  auditReportVersion: 2,
  vulnerabilities: { left: { via: [{ url: 'https://github.com/advisories/GHSA-aaaa', severity: 'high', range: '<9.0.0' }], nodes: ['node_modules/left'], fixAvailable: false } },
});

function check(answer = ANSWER, today = '2026-06-01') {
  let output = '';
  const code = checkDependencies({ root: t.a, audit: () => answer, today, write: (text) => (output += `${text}\n`) });
  return { code, output };
}

beforeAll(() => {
  t = makeTwoClones('s15-cd-');
  // Larger than git's usual 1 MB of output: a real project's lockfile can be.
  write('package-lock.json', lockfile({ left: '1.0.0' }, 'x'.repeat(2_000_000)));
  git(t.a, 'add', '.');
  git(t.a, 'commit', '-q', '-m', 'lockfile');
  git(t.a, 'push', '-q', 'origin', 'main');
  git(t.a, 'checkout', '-q', '-b', 'feat/1-x');
}, { timeout: 60_000 });
afterAll(() => t.cleanup(), { timeout: 60_000 });

describe('checkDependencies', { timeout: 60_000 }, () => {
  it('warns for a version main has, and ends with the count', () => {
    const r = check();
    expect(r.code).toBe(0);
    expect(r.output).toContain('warning  high  left 1.0.0');
    expect(r.output.endsWith('\nwarnings: 1\n')).toBe(true);
  });

  it('takes an unchanged lockfile as unchanged with Windows line ends', () => {
    write('package-lock.json', lockfile({ left: '1.0.0' }, 'x'.repeat(2_000_000)).replaceAll('\n', '\r\n'));
    const r = check(null);
    expect(r.code).toBe(0);
    expect(r.output).toContain('warning  not checked');
  });

  it('fails for a version the branch adds, committed or not, and when it cannot ask', () => {
    write('package-lock.json', lockfile({ left: '2.0.0' }));
    const r = check();
    expect(r.code).toBe(1);
    expect(r.output).toContain('FAIL  high  left 2.0.0 (added here)');
    expect(r.output).not.toContain('warnings:');
    expect(check(null).code).toBe(1);
    git(t.a, 'commit', '-q', '-am', 'upgrade');
    expect(check().code).toBe(1);
  });

  it('compares with origin/main when on main', () => {
    git(t.a, 'checkout', '-q', 'main');
    git(t.a, 'merge', '-q', '--ff-only', 'feat/1-x');
    expect(check().code).toBe(1); // main has 2.0.0 and origin/main does not
    git(t.a, 'push', '-q', 'origin', 'main');
    expect(check().code).toBe(0);
  });

  it('compares a branch with the commit where it left main', () => {
    write('package-lock.json', lockfile({ left: '2.0.0' }));
    git(t.a, 'checkout', '-q', '-b', 'feat/2-behind');
    git(t.a, 'checkout', '-q', 'main');
    write('package-lock.json', lockfile({ left: '4.0.0' }));
    git(t.a, 'commit', '-q', '-am', 'main upgrades');
    git(t.a, 'checkout', '-q', 'feat/2-behind');
    // The branch touched nothing: main's upgrade is not its change, online or not.
    expect(check().code).toBe(0);
    expect(check(null).code).toBe(0);
    write('package-lock.json', lockfile({ left: '3.0.0' }));
    expect(check().code).toBe(1);
    // After a merge, main's newer lockfile is what the change is compared with.
    write('package-lock.json', lockfile({ left: '2.0.0' }));
    git(t.a, 'merge', '-q', '--no-ff', '-m', 'merge main', 'main');
    write('package-lock.json', lockfile({ left: '2.0.0' }));
    expect(check().output).toContain('FAIL  high  left 2.0.0 (added here)');
    git(t.a, 'checkout', '-q', '--', 'package-lock.json');
    expect(check().code).toBe(0);
    git(t.a, 'checkout', '-q', 'main');
    git(t.a, 'reset', '-q', '--hard', 'origin/main');
  });

  it('takes everything as new without a base', () => {
    git(t.a, 'remote', 'rename', 'origin', 'elsewhere');
    const r = check();
    git(t.a, 'remote', 'rename', 'elsewhere', 'origin');
    expect(r.code).toBe(1);
  });

  it('reads the accepted findings, and fails on a broken file', () => {
    write('package-lock.json', lockfile({ left: '3.0.0' }));
    write('accepted-findings.json', JSON.stringify([{ type: 'vulnerability', advisory: 'GHSA-aaaa', package: 'left', reason: 'r', date: '2026-05-01', by: 'b' }]));
    const r = check();
    expect([r.code, r.output.includes('accepted  high  left 3.0.0')]).toEqual([0, true]);
    // The day it is given decides what is in the future.
    expect(() => check(ANSWER, '2026-04-30')).toThrow('in the future');
    write('accepted-findings.json', '[{}]');
    expect(() => check()).toThrow('entry 1');
  });
});

describe('npmAudit and the command', { timeout: 60_000 }, () => {
  const standIn = (name, body) => {
    const path = join(t.sandbox, name);
    writeFileSync(path, body);
    return path;
  };
  const env = (path) => ({ ...process.env, npm_execpath: path });

  it('asks npm about the lockfile, development tools included, and takes its answer whatever the exit code', () => {
    const path = standIn('npm.cjs', 'console.log(JSON.stringify(process.argv.slice(2))); process.exit(1)');
    // --offline=false: set to offline, npm answers with an empty list without asking anybody.
    const expected = ['audit', '--json', '--package-lock-only', '--offline=false', '--include=dev', '--include=optional', '--include=peer'];
    expect(JSON.parse(npmAudit(t.a, { env: env(path) }))).toEqual(expected);
  });

  it('gives null when npm takes longer than the limit', () => {
    const path = standIn('slow.cjs', 'console.log("{}"); setTimeout(() => {}, 20000)');
    const started = Date.now();
    expect(npmAudit(t.a, { env: env(path), timeout: 500 })).toBeNull();
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it('shows no value of a broken lockfile, or of Git\'s own error message', () => {
    write('accepted-findings.json', '[]'); // the case before leaves a broken one
    const value = ['np', 'm_', 'Zk9q'.repeat(9)].join('');
    const path = standIn('empty.cjs', 'console.log(\'{"auditReportVersion":2,"vulnerabilities":{}}\')');
    const shown = () => {
      const r = run(t.a, 'check-dependencies.mjs', [], { npm_execpath: path });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('could not run');
      for (let i = 0; i + 4 <= value.length; i += 1) expect(`${r.stdout}${r.stderr}`).not.toContain(value.slice(i, i + 4));
      return r.stderr;
    };
    const kept = readFileSync(join(t.a, 'package-lock.json'), 'utf8');
    write('package-lock.json', value);
    expect(shown()).toContain('package-lock.json is not valid JSON');
    write('package-lock.json', kept);
    // Git puts a broken setting's value into its message.
    const config = join(t.a, '.git', 'config');
    const settings = readFileSync(config, 'utf8');
    git(t.a, 'config', 'core.bare', value);
    try {
      expect(shown()).toContain('<hidden>');
    } finally {
      writeFileSync(config, settings);
    }
  });

  it('runs as a command: exit 1 and the finding, or exit 1 and the reason it could not run', () => {
    write('accepted-findings.json', '[]');
    const path = standIn('high.cjs', `console.log(${JSON.stringify(ANSWER)})`);
    const r = run(t.a, 'check-dependencies.mjs', [], { npm_execpath: path });
    expect(r.status, r.stderr).toBe(1);
    expect(r.stdout).toContain('FAIL  high  left 3.0.0');
    write('accepted-findings.json', '{');
    const broken = run(t.a, 'check-dependencies.mjs', [], { npm_execpath: path });
    expect(broken.status).toBe(1);
    expect(broken.stderr).toContain('could not run');
  });
});
