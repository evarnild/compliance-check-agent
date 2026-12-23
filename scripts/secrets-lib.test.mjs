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
  // Followed by a comment, or by what closes a list.
  ['assigned-secret', unquoted('API_TOKEN', glue(body(12), '   # the test one'))],
  ['assigned-secret', glue('{ ', 'password', ': ', body(12), ' }')],

  // Every other form of the kinds above.
  ...['o', 'u', 's', 'r'].map((c) => ['github-token', glue('gh', c, '_', body(36))]),
  ['aws-key', glue('AS', 'IA', 'ABCD2345'.repeat(2))],
  ['openai-key', glue('sk', '-svcacct-', body(40))],
  ['openai-key', glue('sk', '-admin-', body(40))],
  ['slack-token', glue('xa', 'pp-', body(30))],
  ['assigned-secret', assigned('passwd', body(12))],
  ['private-key', glue('-----BEGIN PGP ', 'PRIVATE KEY BLOCK-----\n', body(40), '\n-----END PGP ', 'PRIVATE KEY BLOCK-----')],

  // AWS's secret access key.
  ['assigned-secret', unquoted('AWS_SECRET_ACCESS_KEY', body(40), '=')],
  ['assigned-secret', assigned('AWS_SECRET_ACCESS_KEY', body(40))],
  ['assigned-secret', unquoted('aws_secret_access_key', body(40), ' = ')],
  ['assigned-secret', glue('{ ', 'secretAccessKey', ": '", body(40), "' }")],

  // Lower-case, with spaces, inline, in JSON inside JSON, and as a fallback.
  ['assigned-secret', unquoted('api_key', body(12))],
  ['assigned-secret', unquoted('password', body(12))],
  ['assigned-secret', unquoted('API_KEY', body(12), ' = ')],
  ['assigned-secret', glue('PGPASSWORD', '=', body(12), ' psql -h db.invalid')],
  ['assigned-secret', glue('docker run -e API_TOKEN', '=', body(12), ' image')],
  ['assigned-secret', glue('{"body": "{\\"', 'password', '\\": \\"', body(16), '\\"}"}')],
  ['assigned-secret', glue('const k = process.env.API_KEY', ' || "', body(16), '"')],
  ['assigned-secret', glue("process.env['API_TOKEN']", " ?? '", body(16), "'")],
  ['assigned-secret', glue('clientSecret', ': config.value ?? "', body(16), '",')],
  ['assigned-secret', glue('options.apiKey', " ||= '", body(16), "'")],

  // The neighbours of what passes below: a space or a comma first in other quotes, a
  // space further into a backtick literal, and a square bracket not straight after a name.
  ['assigned-secret', assigned('password', glue(' ', body(12)))],
  ['assigned-secret', assigned('password', glue(', ', body(12)), "'")],
  ['assigned-secret', assigned('password', glue(body(6), ' , ', body(6)), '`')],
  ['assigned-secret', unquoted('api_key', glue(body(6), '-[', body(8), ']'))],

  // `:=`, and a value assigned through square brackets.
  ['assigned-secret', glue('password', ' := "', body(16), '"')],
  ['assigned-secret', unquoted('password', body(12), ' := ')],
  ['assigned-secret', glue('config["', 'password', '"] = "', body(16), '"')],
  ['assigned-secret', glue("process.env['", 'API_KEY', "'] = '", body(16), "'")],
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
  ['a port, with an @ in the query', glue('http://localhost:5215', '/?mail=a@b.invalid')],
  ['a port, with the query straight after it', glue('http://localhost:5215', '?mail=a@b.invalid')],
  ['a port, with an @ after a #', glue('http://localhost:5215', '#mail=a@b.invalid')],
  ['an @ after a query that holds a colon', glue('http://db.invalid', '?to:', 'abcdef', '@b.invalid')],
  ['a comparison without a space after it', glue('if (token', ' ==expectedTokenValue) {')],
  ['an @ after a # that holds a colon', glue('http://db.invalid', '#to:', 'abcdef', '@b.invalid')],
  ['an arrow', glue('password =>', body(12))],
  ['a match operator', glue('password =~', body(12))],
  ['a path with two colons', glue('Token::', body(12))],
  ['a fallback after a comma', glue('apiKey: first, label || "', body(16), '"')],
  ['a fallback after a semicolon', glue('apiKey = first; label ?? "', body(16), '"')],
  ['an AWS key id that runs on', glue('AK', 'IA', 'ABCD2345'.repeat(2), 'Z')],
  ['an unquoted value of 11 characters', unquoted('api_key', body(11))],
  ['an unquoted value that calls something', unquoted('VOYAGE_API_KEY', 'z.string().min(1)')],
  ['an unquoted call without a dot', unquoted('api_key', 'readTheKeyFromDisk()')],
  ['an unquoted property of something', unquoted('VOYAGE_API_KEY', 'process.env.VOYAGE_API_KEY,')],
  ['an unquoted optional property', unquoted('apiKey', 'config?.voyageApiKey')],
  ['a comparison', glue('if (token', ' === expectedTokenValue) {')],
  ['an unquoted stand-in in lower case', unquoted('password', '<your-password-here>')],
  ['a stand-in as a fallback', glue('process.env.API_KEY', ' || "', '<your-key-here>', '"')],
  ['a short fallback', glue('process.env.API_KEY', ' || "', body(11), '"')],
  ['the text between two code spans, after a space', glue('the `', 'API_TOKEN=', '` unquoted, the same name `', 'x')],
  ['the text between two code spans, after a comma', glue('the `', 'password:', '`, a quoted value and more `', 'x')],
  ['such a text as a fallback', glue('`', 'process.env.API_KEY ||', '`, or what else is set `')],
  ['an unquoted lookup in square brackets', unquoted('apiKey', 'env[SECRET.voyageName] })')],
  ['a fallback under another name', glue('const label = title', ' ?? "', body(16), '"')],
  ['an address without a password', 'http://localhost:5215/@vite and git@github.com:owner/repo.git'],
  ['a literal of 11 characters', assigned('password', body(11))],
  ['a literal of x only', assigned('api_key', 'x'.repeat(20))],
  ['an interpolated template', assigned('token', glue('$', '{prefix}-', body(12)), '`')],
  ['a name that is not one', assigned('tokenizer', body(20))],
  ['two short literals on two lines', glue('password = ', '"', body(5), '\n', body(9), '"')],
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

  it('finds a key straight after an escaped line break or a percent code', () => {
    const keys = [
      ['anthropic-key', glue('sk-', 'ant-api03-', body(40))],
      ['github-token', glue('gh', 'p_', body(36))],
      ['voyage-key', glue('pa', '-', body(43))],
      ['address-password', address(body(20))],
    ];
    for (const [kind, value] of keys) {
      for (const before of ['\\n', '\\r', '\\t', '%20', '%3D', '%3d']) expect([before, ...kinds(glue('x', before, value))]).toEqual([before, kind]);
    }
    // A letter, digit, `_` or `-` still blocks, one after a `%` with no code too.
    for (const before of ['n', '0', '_', '-', '%zz', '\\x']) expect([before, ...kinds(glue('x', before, keys[1][1]))]).toEqual([before]);
  });

  it('finds a key straight after a Unicode escape or a terminal colour code', () => {
    const keys = [
      ['github-token', glue('gh', 'p_', body(36))],
      ['anthropic-key', glue('sk-', 'ant-api03-', body(40))],
      ['address-password', address(body(20))],
    ];
    const befores = ['\\u0027', '\\u0026', '\\u003D', '\x1b[31m', '\x1b[0m', '\x1b[1;38;5;208m', '\\u001b[31m', '\\u001B[m'];
    for (const [kind, value] of keys) {
      for (const before of befores) expect([before, ...kinds(glue('x', before, value))]).toEqual([before, kind]);
    }
    // Not after what only looks like one.
    for (const before of ['\\u00g7', '[31m', '\x1b[31', '\\u1b[31m']) expect([before, ...kinds(glue('x', before, keys[0][1]))]).toEqual([before]);
  });

  it('reads no value into an unquoted name in TypeScript and JavaScript', () => {
    // A variable, a type and a call argument.
    const code = [
      unquoted('apiKey', 'voyageApiKey,'),
      unquoted('token', 'AuthorizationToken'),
      glue('createVoyage({ ', 'apiKey', ': ', 'voyageApiKey })'),
      glue('connect(user, ', 'password', '=databasePassword)'),
    ];
    for (const ending of ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs']) {
      for (const line of code) expect([ending, ...findSecrets(line, `src/a.${ending}`)]).toEqual([ending]);
    }
    for (const file of ['compose.yml', '.env', 'run.sh', 'notes.md', 'a.tsv', 'a.json', 'a.ts.bak', 'ts', 'a.TS.yaml', '']) {
      for (const line of code) expect([file, ...findSecrets(line, file).map((f) => f.kind)]).toEqual([file, 'assigned-secret']);
    }
    // What `redact` hides does not depend on a file.
    for (const line of code) expect(redact(line)).toContain('<hidden>');
  });

  it('still finds a quoted value, a fallback and a key\'s own form in such a file', () => {
    const texts = [
      ['assigned-secret', assigned('const password', body(16))],
      ['assigned-secret', glue('const k = process.env.API_KEY', ' || "', body(16), '"')],
      ['github-token', unquoted('token', glue('gh', 'p_', body(36)))],
      ['address-password', address(body(20))],
      ['private-key', block(body(40))],
    ];
    for (const [kind, text] of texts) expect(findSecrets(text, 'src/a.ts').map((f) => f.kind)).toEqual([kind]);
  });

  it('reads a long line in good time', { timeout: 60_000 }, () => {
    const started = Date.now();
    expect(kinds(glue('token', ':', ' '.repeat(200_000)))).toEqual([]);
    expect(kinds(glue('token', '=1 ').repeat(40_000))).toEqual([]);
    expect(kinds(glue('token', ':', '\t'.repeat(200_000), 'x'))).toEqual([]);
    // Far above what it takes (under a second), far below what it took (tens of seconds).
    expect(Date.now() - started).toBeLessThan(15_000);
    // The same spaces read twice costs 1,000 readings at most, so it takes a longer line to show:
    // about 3 s as it is, about 40 s read twice.
    const again = Date.now();
    expect(kinds(glue('token', ':', ' '.repeat(16_000_000)))).toEqual([]);
    expect(Date.now() - again).toBeLessThan(15_000);
    // The middle of a fallback is read for 1,000 characters.
    const after = (length) => glue('apiKey', ' = ', 'a'.repeat(length), ' || "', body(16), '"');
    expect(findSecrets(after(900), 'a.ts')).toHaveLength(1);
    expect(findSecrets(after(1100), 'a.ts')).toEqual([]);
  });

  it('takes an address password to the last @ before the host', () => {
    for (const password of [glue('a@', body(12)), glue(body(12), '@', body(6))]) {
      const [found] = findSecrets(address(password));
      expect(found?.fingerprint).toBe(findSecrets(assigned('password', password))[0].fingerprint);
      expect(redact(address(password))).toBe(address('<hidden>'));
    }
  });

  it('takes an unquoted value without what closes it, and not its comment', () => {
    const quoted = findSecrets(assigned('password', body(12)))[0].fingerprint;
    for (const tail of ['', ',', ';', ' }', '})', ']', ' # note']) {
      expect([tail, findSecrets(unquoted('password', glue(body(12), tail)))[0]?.fingerprint]).toEqual([tail, quoted]);
    }
    // 12 characters with what closes it are still 11.
    expect(kinds(unquoted('password', glue(body(11), ',')))).toEqual([]);
  });

  it('tells two private keys without an END line apart', () => {
    const open = (middle) => glue('-----BEGIN RSA ', 'PRIVATE KEY-----\n', middle);
    expect(findSecrets(open(body(40)))[0].fingerprint).not.toBe(findSecrets(open(body(41)))[0].fingerprint);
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
    // A quoted text that holds a token: both are found, and nothing of either stays.
    const outer = glue('before-', token, '-after');
    expect(redact(assigned('password', outer))).toBe(assigned('password', '<hidden>'));
    // One value inside another, in two places.
    const long = glue('a@', token);
    expect(redact(glue(address(long), ' ', assigned('password', glue(long, '@tail'))))).toBe(glue(address('<hidden>'), ' ', assigned('password', '<hidden>')));
  });
});
