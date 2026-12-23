// The patterns. Every made-up key is put together from pieces, so that neither
// this file nor GitHub's scanner holds a whole one.
import { describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { findSecrets, KINDS, redact } from './secrets-lib.mjs';

const body = (n) => 'Ab1x'.repeat(30).slice(0, n);
const glue = (...pieces) => pieces.join('');
const address = (password, user = 'u') => glue('postgres://', user, ':', password, '@db.invalid/x');
const assigned = (name, value, quote = '"') => glue(name, ' = ', quote, value, quote);
const unquoted = (name, value, separator = ': ') => glue('      ', name, separator, value);
const block = (middle) => glue('-----BEGIN RSA ', 'PRIVATE KEY-----\n', middle, '\n-----END RSA ', 'PRIVATE KEY-----');

const kinds = (text) => findSecrets(text).map((f) => f.kind);

const FOUND = [
  ['anthropic-key', glue('sk-', 'ant-api03-', body(40))],
  ['voyage-key', glue('pa', '-', body(43))],
  ['openai-key', glue('sk', '-', body(48))],
  ['openai-key', glue('sk', '-proj-', body(20), '_', body(20))],
  ['github-token', glue('gh', 'p_', body(36))],
  ['github-token', glue('github', '_pat_', body(60))],
  ['aws-key', glue('AK', 'IA', 'ABCD2345'.repeat(2))],
  ['google-key', glue('AI', 'za', body(35))],
  ['slack-token', glue('xo', 'xb-', body(24))],
  ['npm-token', glue('np', 'm_', body(36))],
  ['private-key', block(body(40))],
  ['web-token', glue('ey', 'J', body(20), '.ey', 'J', body(20), '.', body(30))],
  ['address-password', address('abc')],
  ['address-password', address(body(20), '')],
  ['assigned-secret', assigned('api_key', body(12))],
  ['assigned-secret', assigned('clientSecret', body(12), "'")],
  ['assigned-secret', assigned('ACCESS_TOKEN', body(12), '`')],
  ['assigned-secret', assigned('const password: string', body(12))],
  ['assigned-secret', glue('"', 'password', '": "', body(16), '"')],
  // A passphrase holds spaces.
  ['assigned-secret', assigned('password', 'four made up words')],
  // Unquoted, as YAML, .env and shell files write it.
  ['assigned-secret', unquoted('POSTGRES_PASSWORD', body(12))],
  ['assigned-secret', unquoted('export API_KEY', body(12), '=')],
  ['assigned-secret', unquoted('- APP_TOKEN', body(12), '=')],
];

const PASSED = [
  ['a file name with sk- inside', 'risk-management-summary-and-a-risk-management-file-of-some-length'],
  ['a long name with a key\'s prefix inside a word', glue('sher', 'pa-', 'and-so-on-'.repeat(5))],
  ['a hash in the lockfile', glue('"integrity": "sha512-', 'Ab1x'.repeat(21), '==",')],
  ['a variable as an address password', address(glue('$', 'PASSWORD'))],
  ['a template as an address password', address(glue('$', '{PASSWORD}'))],
  ['angle brackets as an address password', address('<password>')],
  ['stars as an address password', address('*****')],
  ['an address password of 2 characters', address('ab')],
  ['an address without a password', 'http://localhost:5215/@vite and git@github.com:owner/repo.git'],
  ['a literal of 11 characters', assigned('password', body(11))],
  ['a literal of x only', assigned('api_key', 'x'.repeat(20))],
  ['an interpolated template', assigned('token', glue('$', '{prefix}-', body(12)), '`')],
  ['a name that is not one', assigned('tokenizer', body(20))],
  ['two short literals on two lines', glue('password = ', '"', body(5), '\n', body(9), '"')],
  ['an unquoted value under a lower-case name', unquoted('password', body(12))],
  ['an unquoted variable', unquoted('POSTGRES_PASSWORD', glue('$', '{POSTGRES_PASSWORD}'))],
];

describe('findSecrets', () => {
  it('finds each kind', () => {
    for (const [kind, text] of FOUND) expect([text.slice(0, 12), ...kinds(text)]).toEqual([text.slice(0, 12), kind]);
    expect([...new Set(FOUND.map(([kind]) => kind))].sort()).toEqual([...KINDS].sort());
  });

  it('lets near misses pass', () => {
    for (const [what, text] of PASSED) expect([what, ...kinds(text)]).toEqual([what]);
  });

  it('gives the line, and a fingerprint of 12 hexadecimal digits that is the value\'s alone', () => {
    const password = body(20);
    const [first, second] = findSecrets(glue('one\ntwo ', address(password), '\nthree ', address(password, 'other')));
    expect([first.line, second.line]).toEqual([2, 3]);
    expect(first.fingerprint).toMatch(/^[0-9a-f]{12}$/);
    expect(second.fingerprint).toBe(first.fingerprint);
    expect(findSecrets(address(body(21)))[0].fingerprint).not.toBe(first.fingerprint);
    expect(Object.keys(first).sort()).toEqual(['fingerprint', 'kind', 'line']);
  });

  it('takes a private key\'s fingerprint over the whole block, whatever its line ends', () => {
    const one = findSecrets(block(body(40)))[0].fingerprint;
    expect(findSecrets(block(body(41)))[0].fingerprint).not.toBe(one);
    expect(findSecrets(block(body(40)).replaceAll('\n', '\r\n'))[0].fingerprint).toBe(one);
  });
});

describe('redact', () => {
  it('hides every value and keeps the rest', () => {
    const password = body(20);
    const token = glue('np', 'm_', body(36));
    expect(redact(glue('open ', token, '.txt at ', address(password)))).toBe(glue('open <hidden>.txt at ', address('<hidden>')));
    expect(redact('nothing here')).toBe('nothing here');
  });
});
