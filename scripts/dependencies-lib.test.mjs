// The judging of npm's answer. npm is never called: the answers are recorded
// (test-support/npm-audit.json, for a made-up project) or written here.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { inRange, judge, lockedPackages, parseAudit } from './dependencies-lib.mjs';

const recorded = (name) => readFileSync(new URL(`test-support/${name}`, import.meta.url), 'utf8');
const lock = lockedPackages(recorded('npm-audit-lock.json'));
const everything = new Set([...lock.values()].map((p) => `${p.name}@${p.version}`));
const UNREACHABLE = JSON.stringify({ message: 'request to https://registry.npmjs.org/ failed', error: { code: 'ENOTFOUND' } });

const answer = (severity, extra = {}) =>
  JSON.stringify({
    auditReportVersion: 2,
    vulnerabilities: {
      left: {
        severity,
        via: [{ source: 1, url: 'https://github.com/advisories/GHSA-aaaa', severity, range: '<2.0.0' }],
        nodes: ['node_modules/left'],
        fixAvailable: true,
        ...extra,
      },
    },
  });
const left = new Map([['node_modules/left', { name: 'left', version: '1.0.0' }]]);
const accept = (date) => [{ type: 'vulnerability', advisory: 'GHSA-aaaa', package: 'left', reason: 'r', date, by: 'b' }];
const judged = (text, over = {}) =>
  judge({ advisories: parseAudit(text), lock: left, base: new Set(), changed: true, accepted: [], today: '2026-06-01', ...over });

describe('parseAudit', () => {
  it('takes one finding per advisory and package, not one for a package affected through another', () => {
    const found = parseAudit(recorded('npm-audit.json'));
    expect(found.map((a) => a.package).sort()).toEqual(['lodash', 'lodash', 'lodash', 'lodash', 'lodash', 'minimist', 'minimist']);
    expect(found.find((a) => a.package === 'minimist').advisory).toBe('GHSA-vh95-rmgr-6w4m');
  });

  it('reads no vulnerabilities as none', () => {
    expect(parseAudit('{"auditReportVersion":2,"vulnerabilities":{}}')).toEqual([]);
  });

  it('gives null for anything it cannot read', () => {
    const unreadable = [
      null,
      '',
      'npm ERR!',
      UNREACHABLE,
      '{"auditReportVersion":1,"vulnerabilities":{}}',
      '{"auditReportVersion":2}',
      answer('severe'),
      answer('high', { via: undefined }),
      answer('high', { nodes: undefined }),
      answer('high', { via: ['gone'] }),
      answer('high', { via: [{ severity: 'high' }] }),
      answer('high', { via: ['left'] }), // listed, and no advisory anywhere
    ];
    for (const text of unreadable) expect([text, parseAudit(text)]).toEqual([text, null]);
  });
});

describe('judge', () => {
  it('fails only for high or critical, in a version the change adds, that nobody accepted', () => {
    for (const severity of ['info', 'low', 'moderate', 'high', 'critical']) {
      for (const isNew of [true, false]) {
        for (const accepted of [true, false]) {
          const r = judged(answer(severity), { base: isNew ? new Set(['left@0.9.0']) : new Set(['left@1.0.0']), accepted: accepted ? accept('2026-05-01') : [] });
          const fails = !accepted && isNew && ['high', 'critical'].includes(severity);
          const status = accepted ? 'accepted' : fails ? 'FAIL' : 'warning';
          const shown = isNew ? '1.0.0 (added here)' : '1.0.0';
          expect([r.failed, r.warnings, ...r.lines]).toEqual([
            fails,
            status === 'warning' ? 1 : 0,
            `${status}  ${severity}  left ${shown}  GHSA-aaaa  fixed in left@2.0.0`,
          ]);
        }
      }
    }
  });

  it('takes everything as new without a base', () => {
    expect(judged(answer('high'), { base: null }).failed).toBe(true);
  });

  it('counts an accepted one again after 90 days', () => {
    const r = judged(answer('high'), { accepted: accept('2026-01-01') });
    expect(r.failed).toBe(true);
    expect(r.lines[0]).toContain('(its acceptance has expired)');
  });

  it('says not checked: a warning for an unchanged lockfile, a failure for a changed one', () => {
    for (const text of [UNREACHABLE, 'nonsense', null]) {
      const same = judged(text, { changed: false });
      expect([same.failed, same.warnings]).toEqual([false, 1]);
      expect(same.lines[0]).toContain('not checked');
      const changed = judged(text);
      expect([changed.failed, changed.warnings]).toEqual([true, 0]);
      expect(changed.lines[0]).toContain('not checked');
    }
  });

  it('names the package, the severity and the fix of each recorded finding, failures first', () => {
    const base = new Set([...everything].filter((v) => !v.startsWith('minimist@')));
    const r = judge({ advisories: parseAudit(recorded('npm-audit.json')), lock, base, changed: true, accepted: [], today: '2026-06-01' });
    expect(r.failed).toBe(true);
    expect(r.warnings).toBe(6);
    expect(r.lines[0]).toBe('FAIL  critical  minimist 0.0.8 (added here)  GHSA-xvch-5gv4-984h  fixed by minimist@1.2.8');
    expect(r.lines[1]).toBe('warning  high  lodash 4.17.15  GHSA-35jh-r3h4-6jhm  fixed by lodash@4.18.1');
    expect(r.lines.join('\n')).not.toContain('mkdirp');
  });

  it('judges each advisory by the installed versions its range covers', () => {
    const two = new Map([...left, ['node_modules/a/node_modules/left', { name: 'left', version: '2.1.0' }]]);
    const r = judged(answer('high', { nodes: [...two.keys()] }), { lock: two, base: new Set(['left@1.0.0']) });
    // The new 2.1.0 is outside the range: the old 1.0.0 is a warning.
    expect([r.failed, r.lines[0]]).toEqual([false, 'warning  high  left 1.0.0  GHSA-aaaa  fixed in left@2.0.0']);
  });

  it('takes the fix from the part of the range that holds the installed version', () => {
    const installed = (version) => new Map([['node_modules/left', { name: 'left', version }]]);
    const text = answer('high', { via: [{ url: 'https://github.com/advisories/GHSA-aaaa', severity: 'high', range: '<1.2.6 || >= 2.0.0 < 2.0.3' }] });
    expect(judged(text, { lock: installed('2.0.1') }).lines[0]).toContain('fixed in left@2.0.3');
    expect(judged(text, { lock: installed('1.0.0') }).lines[0]).toContain('fixed in left@1.2.6');
    const both = new Map([...installed('1.0.0'), ['node_modules/a/node_modules/left', { name: 'left', version: '2.0.1' }]]);
    const nested = answer('high', { nodes: [...both.keys()], via: JSON.parse(text).vulnerabilities.left.via });
    expect(judged(nested, { lock: both }).lines[0]).toContain('fixed in left@1.2.6, left@2.0.3');
  });

  it('takes a package the lockfile does not list as unknown, and a range that covers none as covering all', () => {
    const range = (r) => answer('high', { via: [{ url: 'https://github.com/advisories/GHSA-aaaa', severity: 'high', range: r }], fixAvailable: false });
    expect(judged(range('>=1.0.0'), { lock: new Map() }).lines).toEqual(['FAIL  high  left unknown (added here)  GHSA-aaaa  no fix yet']);
    expect(judged(range('>=5.0.0')).lines).toEqual(['FAIL  high  left 1.0.0 (added here)  GHSA-aaaa  no fix yet']);
  });

  it('says when there is no fix, and keeps odd characters off the terminal', () => {
    expect(judged(answer('low', { fixAvailable: false, via: [{ source: 7, severity: 'low', range: '*' }] })).lines[0]).toContain('no fix yet');
    expect(judged(answer('low', { fixAvailable: { name: 'x\u001b[2J', version: '1' } })).lines[0]).toContain('fixed by x??2J@1');
  });
});

describe('inRange', () => {
  it('reads the ranges advisories use, and counts an unknown form as in it', () => {
    const cases = [
      ['1.0.0', '<2.0.0', true], ['2.0.0', '<2.0.0', false], ['2.0.0', '<=2.0.0', true], ['2.0.1', '<=2.0.0', false],
      ['1.5.0', '>=1.0.0 <2.0.0', true], ['0.9.0', '>=1.0.0 <2.0.0', false], ['1.0.0', '>1.0.0', false],
      ['3.1.0', '<1.0.0 || >=3.0.0 <3.2.0', true], ['2.0.0', '<1.0.0 || >=3.0.0 <3.2.0', false],
      ['1.2.3', '=1.2.3', true], ['1.2.4', '1.2.3', false], ['2.0.0-rc.1', '<2.0.0', true], ['2.0.0-rc.10', '<2.0.0-rc.2', false],
      ['1.10.0', '<1.9.0', false], ['9.0.0', '*', true], ['unknown', '<1.0.0', true], ['1.0.0', undefined, true],
      // A space after the operator, and forms not read here.
      ['1.5.0', '< 2.0.0', true], ['2.0.0', '< 2.0.0', false], ['0.9.0', '>= 1.0.0 < 2.0.0', false],
      ['2.5.0', '<2.0.0, >=1.0.0', true], ['3.0.0', '1.0.0 - 2.0.0', true], ['3.0.0', '~1.0.0', true], ['3.0.0', '<2.0.0 beta', true],
    ];
    for (const [version, range, expected] of cases) expect([version, range, inRange(version, range)]).toEqual([version, range, expected]);
  });
});

describe('lockedPackages', () => {
  it('quotes nothing of a lockfile that is not JSON', () => {
    const value = ['np', 'm_', 'Zk9q'.repeat(9)].join('');
    for (const text of [value, `{"packages": ${value}`, 'null']) {
      let message = '';
      try {
        lockedPackages(text);
      } catch (error) {
        message = error.message;
      }
      expect(message).toContain('package-lock.json');
      for (let i = 0; i + 4 <= value.length; i += 1) expect(message).not.toContain(value.slice(i, i + 4));
    }
    expect(() => lockedPackages(value)).toThrow('package-lock.json is not valid JSON');
  });

  it('names a package by its folder, or by its own name for an alias', () => {
    const text = JSON.stringify({ packages: { '': { version: '1' }, 'node_modules/a/node_modules/@s/b': { version: '2.0.0' }, 'node_modules/alias': { name: 'real', version: '3.0.0' } } });
    expect([...lockedPackages(text).values()]).toEqual([{ name: '@s/b', version: '2.0.0' }, { name: 'real', version: '3.0.0' }]);
    expect(() => lockedPackages('{}')).toThrow('lists no');
  });
});
