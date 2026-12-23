import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { databaseName, DEFAULT_PORT, resolveDbConfig, testDatabaseName } from './config.ts';

const win = (p: string) => databaseName(p, 'win32');
const posix = (p: string) => databaseName(p, 'linux');

// Postgres truncates identifiers beyond 63 bytes, silently.
const LIMIT = 63;
const VALID = /^cca_[a-z0-9_]+$/;

describe('databaseName', () => {
  it('gives two worktree folders two names', () => {
    expect(win('C:\\src\\wt\\1-stack')).not.toBe(win('C:\\src\\wt\\2-fixtures'));
  });

  it('tells apart two folders with the same name', () => {
    expect(win('C:\\a\\project')).not.toBe(win('C:\\b\\project'));
    expect(posix('/a/project')).not.toBe(posix('/b/project'));
  });

  it('carries the folder name, so a person can recognise it', () => {
    expect(win('C:\\src\\wt\\1-stack-and-skeleton')).toMatch(/^cca_1_stack_and_skeleton_[0-9a-f]{8}$/);
  });

  it.each([
    ['spaces', 'C:\\My Projects\\Compliance Check'],
    ['capitals', 'C:\\SRC\\MyProject'],
    ['punctuation and non-ASCII', "C:\\src\\Éric's (copy).v2"],
    ['nothing usable in the folder name', 'C:\\src\\___'],
    ['more than 63 characters', `C:\\src\\${'very-long-folder-'.repeat(8)}`],
  ])('is a valid identifier with %s, also with the test suffix', (_name, path) => {
    const name = win(path);
    expect(name).toMatch(VALID);
    expect(name).not.toContain('__');
    const throwaway = testDatabaseName(name);
    expect(throwaway.startsWith(`${name}_test_`)).toBe(true);
    expect(Buffer.byteLength(throwaway)).toBeLessThanOrEqual(LIMIT);
  });

  it('tells apart long paths that differ only past the truncation', () => {
    const stem = `C:\\src\\${'x'.repeat(80)}`;
    expect(win(`${stem}a`)).not.toBe(win(`${stem}b`));
  });

  it('ignores case on Windows, where shells disagree about the drive letter', () => {
    expect(win('c:\\Src\\Project')).toBe(win('C:\\src\\project'));
  });

  it('keeps case elsewhere', () => {
    expect(posix('/src/Project')).not.toBe(posix('/src/project'));
  });

  it('ignores a trailing separator', () => {
    expect(win('C:\\src\\project\\')).toBe(win('C:\\src\\project'));
  });

  it('gives each throwaway database its own name', () => {
    expect(testDatabaseName('cca_x_00000000')).not.toBe(testDatabaseName('cca_x_00000000'));
  });
});

describe('resolveDbConfig', () => {
  const root = 'C:\\src\\project';

  it('defaults to this worktree database on the local server', () => {
    const c = resolveDbConfig({}, root, 'win32');
    const url = new URL(c.url);
    expect(url.hostname).toBe('127.0.0.1');
    expect(url.port).toBe('5433');
    expect(url.pathname).toBe(`/${win(root)}`);
    expect(c.database).toBe(win(root));
    expect(c.worktreeDatabase).toBe(win(root));
    expect(c.overridden).toBe(false);
  });

  it('takes the port from CCA_DB_PORT', () => {
    expect(new URL(resolveDbConfig({ CCA_DB_PORT: '6000' }, root, 'win32').url).port).toBe('6000');
  });

  it.each(['abc', '0', '70000', '54.3'])('rejects CCA_DB_PORT=%s', (port) => {
    expect(() => resolveDbConfig({ CCA_DB_PORT: port }, root, 'win32')).toThrow(/CCA_DB_PORT/);
  });

  it('lets DATABASE_URL override the whole connection', () => {
    const DATABASE_URL = 'postgres://u:p@db.example:7000/other';
    const c = resolveDbConfig({ DATABASE_URL, CCA_DB_PORT: '6000' }, root, 'win32');
    expect(c.url).toBe(DATABASE_URL);
    expect(c.database).toBe('other');
    expect(c.overridden).toBe(true);
    // Throwaway databases are still named after the worktree, never after the URL.
    expect(c.worktreeDatabase).toBe(win(root));
  });

  it('treats an empty DATABASE_URL as unset', () => {
    expect(resolveDbConfig({ DATABASE_URL: '' }, root, 'win32').overridden).toBe(false);
  });

  it('keeps an unparsable DATABASE_URL, which may hold a password, out of the error', () => {
    let error: unknown;
    try {
      resolveDbConfig({ DATABASE_URL: 'postgres://u:hunter2@h:notaport/x' }, root, 'win32');
    } catch (e) {
      error = e;
    }
    expect((error as Error).message).toBe('DATABASE_URL is not a valid URL');
    // Test runners print an error's own properties and causes too.
    expect(inspect(error)).not.toContain('hunter2');
  });

  // Each parses as a URL, but not the one meant: the host would be ignored or
  // wrong, and the "database name" that is printed could hold the password.
  it.each([
    'user:FAKEPW@127.0.0.1/db',
    'localhost:5432/cca',
    'http://someone:FAKEPW@db.example/name',
    // A slash missing.
    'postgres:/u:FAKEPW@h/db',
    'postgresql:u:FAKEPW@h/db',
    'postgres:/h/db',
    // Both slashes, and the password still lands in the path.
    'postgres:///u:FAKEPW@h/db',
    'postgres://u:12/FAKEPW@h/db',
  ])(
    'refuses %s, a wrong or mistyped postgres URL, without showing any of it',
    (DATABASE_URL) => {
      let error: unknown;
      try {
        resolveDbConfig({ DATABASE_URL }, root, 'win32');
      } catch (e) {
        error = e;
      }
      // Fixed text, with no cause and no property that could carry the value.
      expect((error as Error | undefined)?.message).toBe('DATABASE_URL is not a valid URL');
      expect((error as Error).cause).toBeUndefined();
      expect(Object.keys(error as Error)).toEqual([]);
      expect(inspect(error)).not.toContain('FAKEPW');
      expect(inspect(error)).not.toContain(DATABASE_URL);
    },
  );

  it.each(['postgres', 'postgresql'])('accepts a %s: URL', (scheme) => {
    const DATABASE_URL = `${scheme}://u:p@h:1/other`;
    expect(resolveDbConfig({ DATABASE_URL }, root, 'win32')).toMatchObject({ url: DATABASE_URL, database: 'other', overridden: true });
  });

  it.each([
    ['a space written %20 in the database name', 'postgres://u:p@h:1/my%20db', 'my db'],
    ['a letter outside ASCII in the database name', 'postgres://u:p@h:1/caf%C3%A9', 'café'],
    ['an @ written %40 in the password', 'postgres://u:p%40ss@h:1/other', 'other'],
    ['an upper-case scheme', 'POSTGRESQL://u:p@h:1/other', 'other'],
    ['an upper-case short scheme', 'Postgres://u:p@h:1/other', 'other'],
  ])('accepts %s', (_name, DATABASE_URL, database) => {
    expect(resolveDbConfig({ DATABASE_URL }, root, 'win32')).toMatchObject({ url: DATABASE_URL, database, overridden: true });
  });

  // The pg driver reads the name with decodeURI, which leaves these encoded: it
  // would look for another database than the one that is created (§3 spec, B19).
  it.each([...'@#/?:&=+$,;'].map((character) => [character, encodeURIComponent(character)]))(
    'refuses a database name with %s written %s',
    (_character, written) => {
      expect(written).toMatch(/^%[0-9A-F]{2}$/);
      expect(() => resolveDbConfig({ DATABASE_URL: `postgres://u:p@h:1/a${written}b` }, root, 'win32')).toThrow(
        new Error('DATABASE_URL is not a valid URL'),
      );
    },
  );

  it.each(['jdbc:postgresql://h/db', 'postgres://u:p@h:1/a%zzb', 'postgres://u:p@h:1/a%E9b'])('refuses %s', (DATABASE_URL) => {
    expect(() => resolveDbConfig({ DATABASE_URL }, root, 'win32')).toThrow(new Error('DATABASE_URL is not a valid URL'));
  });

  it('rejects a DATABASE_URL that names no database', () => {
    expect(() => resolveDbConfig({ DATABASE_URL: 'postgres://u:p@h:1' }, root, 'win32')).toThrow(/database/);
  });
});

describe('compose.yaml agrees with the defaults', () => {
  const compose = readFileSync(new URL('../../compose.yaml', import.meta.url), 'utf8');
  const url = new URL(resolveDbConfig({}, 'C:\\src\\project', 'win32').url);

  it('publishes the default port on 127.0.0.1 only', () => {
    expect(compose).toContain(`"127.0.0.1:\${CCA_DB_PORT:-${DEFAULT_PORT}}:5432"`);
  });

  it('creates the user the client connects as', () => {
    expect(compose).toContain(`POSTGRES_USER: ${url.username}`);
    expect(compose).toContain(`POSTGRES_PASSWORD: ${url.password}`);
  });

  it('keeps the data in a named volume, so that down loses nothing', () => {
    expect(compose).toMatch(/\r?\n {4}volumes:\r?\n {6}- pgdata:\/var\/lib\/postgresql\/data\r?\n/);
    expect(compose).toMatch(/\r?\nvolumes:\r?\n {2}pgdata:/);
  });

  it('names one project for every worktree, and checks health over TCP', () => {
    // \r?: git may check the file out with CRLF.
    expect(compose).toMatch(/^name: compliance-check-agent\r?$/m);
    expect(compose).toContain('"pg_isready", "-h", "127.0.0.1"');
  });
});
