// The accepted findings: the file's form, and what an entry lets through.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { parseAccepted, secretAccepted, vulnerabilityAccepted } from './accepted-lib.mjs';

const secret = { type: 'secret', kind: 'npm-token', fingerprint: '0123456789ab', reason: 'made up', date: '2026-01-01', by: 'ada@pc' };
const vulnerability = { type: 'vulnerability', advisory: 'GHSA-aaaa', package: 'left', reason: 'unused', date: '2026-01-01', by: 'ada@pc' };
const TODAY = '2026-06-01';
const parse = (...entries) => parseAccepted(JSON.stringify(entries), TODAY);

describe('parseAccepted', () => {
  it('reads both kinds of entry, and no file is no entry', () => {
    expect(parse(secret, vulnerability)).toEqual([secret, vulnerability]);
    expect(parseAccepted(null, TODAY)).toEqual([]);
  });

  it('fails on a malformed file', () => {
    const wrong = (text, message) => expect(() => parseAccepted(text, TODAY)).toThrow(message);
    const entry = (e, message) => wrong(JSON.stringify([secret, e]), message);
    wrong('[', 'is not valid JSON');
    wrong('{}', 'must hold a list');
    entry(null, 'entry 2 is not an object');
    entry({ ...secret, type: 'other' }, 'entry 2 has a type');
    for (const e of [secret, vulnerability]) {
      for (const field of Object.keys(e).filter((f) => f !== 'type')) entry({ ...e, [field]: undefined }, `needs a text in "${field}"`);
      entry({ ...e, reason: ' ' }, 'needs a text in "reason"');
      entry({ ...e, extra: 'x' }, 'unknown field "extra"');
    }
    entry({ ...secret, date: '2026-02-30' }, '"date"');
    entry({ ...secret, date: '1 January 2026' }, '"date"');
    entry({ ...secret, kind: 'other' }, '"kind"');
    entry({ ...secret, fingerprint: '0123456789AB' }, '"fingerprint"');
  });

  it('takes a date of today, and fails one in the future, for both types', () => {
    for (const entry of [secret, vulnerability]) {
      expect(parse({ ...entry, date: TODAY })).toHaveLength(1);
      expect(() => parse({ ...entry, date: '2026-06-02' })).toThrow('entry 1 has a "date" in the future (today is 2026-06-01, UTC)');
      expect(() => parse({ ...entry, date: '2062-06-01' })).toThrow('in the future');
    }
  });

  it('never quotes the file in an error', () => {
    const value = ['np', 'm_', 'Ab1x'.repeat(9)].join('');
    for (const text of [`[${value}`, JSON.stringify([{ ...secret, [value]: 'x' }]), JSON.stringify([{ ...secret, kind: value }])]) {
      let message = '';
      try {
        parseAccepted(text, TODAY);
      } catch (error) {
        message = error.message;
      }
      expect(message).toContain('accepted-findings.json');
      expect(message).not.toContain(value.slice(4, 10));
    }
  });
});

describe('what is accepted', () => {
  it('takes a secret by kind and fingerprint together, and does not expire it', () => {
    expect(secretAccepted([secret], { kind: 'npm-token', fingerprint: '0123456789ab' })).toBe(true);
    expect(secretAccepted([secret], { kind: 'aws-key', fingerprint: '0123456789ab' })).toBe(false);
    expect(secretAccepted([secret], { kind: 'npm-token', fingerprint: 'ba9876543210' })).toBe(false);
    expect(secretAccepted([vulnerability], { kind: 'npm-token', fingerprint: '0123456789ab' })).toBe(false);
  });

  it('takes a vulnerability by number and package, for 90 days', () => {
    const found = { advisory: 'GHSA-aaaa', package: 'left' };
    expect(vulnerabilityAccepted([vulnerability], found, '2026-04-01')).toBe(true); // day 90
    expect(vulnerabilityAccepted([vulnerability], found, '2026-04-02')).toBe(false); // day 91
    expect(vulnerabilityAccepted([vulnerability], { ...found, package: 'right' }, '2026-01-02')).toBe(false);
    expect(vulnerabilityAccepted([vulnerability], { ...found, advisory: 'GHSA-bbbb' }, '2026-01-02')).toBe(false);
  });
});

describe('the repository\'s own file', () => {
  it('is well formed', () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(() => parseAccepted(readFileSync(new URL('../accepted-findings.json', import.meta.url), 'utf8'), today)).not.toThrow();
  });
});
