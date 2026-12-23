// Turns the environment and the worktree's path into a database connection.
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';

export const DEFAULT_PORT = 5433;
/** The folder that holds package.json and compose.yaml: it names the database. */
export const worktreeRoot = path.resolve(import.meta.dirname, '../..');
// The development defaults compose.yaml creates (config.test.ts compares them).
const USER = 'cca';
const PASSWORD = 'cca-dev-only';

/** Postgres silently truncates identifiers past this, which could merge two databases. */
const IDENTIFIER_LIMIT = 63;
const TEST_MARK = '_test_';
const RANDOM_BYTES = 4;
const HASH_LENGTH = 8;
const SLUG_LIMIT = IDENTIFIER_LIMIT - 'cca__'.length - HASH_LENGTH - TEST_MARK.length - RANDOM_BYTES * 2;

export interface DbConfig {
  /** Connection URL of the database that `migrate` works on. */
  url: string;
  database: string;
  /** This worktree's own database name, whatever DATABASE_URL says. */
  worktreeDatabase: string;
  /** True when DATABASE_URL set the connection. */
  overridden: boolean;
}

/** `cca_<folder>_<hash of the full path>`: readable, and unique per worktree. */
export function databaseName(worktreePath: string, platform: NodeJS.Platform = process.platform): string {
  const windows = platform === 'win32';
  const paths = windows ? path.win32 : path.posix;
  let full = paths.resolve(worktreePath);
  // Windows paths ignore case, and shells disagree about the drive letter's.
  if (windows) full = full.toLowerCase();
  const hash = createHash('sha256').update(full).digest('hex').slice(0, HASH_LENGTH);
  const slug = paths
    .basename(full)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .slice(0, SLUG_LIMIT)
    .replace(/^_+|_+$/g, '');
  return ['cca', slug, hash].filter(Boolean).join('_');
}

/** Everything a worktree's throwaway databases start with. */
export function testDatabasePrefix(worktreeDatabase: string): string {
  return `${worktreeDatabase}${TEST_MARK}`;
}

export function testDatabaseName(worktreeDatabase: string): string {
  return `${testDatabasePrefix(worktreeDatabase)}${randomBytes(RANDOM_BYTES).toString('hex')}`;
}

/** The same server and credentials, another database. */
export function withDatabase(url: string, database: string): string {
  const next = new URL(url);
  next.pathname = `/${encodeURIComponent(database)}`;
  return next.href;
}

function port(value: string | undefined): number {
  if (!value) return DEFAULT_PORT;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error(`CCA_DB_PORT must be a port number, got "${value}"`);
  return n;
}

/**
 * The decoded database name, or null when the pg driver would read another one.
 * It decodes with `decodeURI`, which leaves `@ # / ? : & = + $ , ;` written as
 * `%..`: such a name would be created here and then not found by the driver.
 */
function driverDecodes(written: string): string | null {
  try {
    const name = decodeURIComponent(written);
    return name === decodeURI(written) ? name : null;
  } catch {
    // Not UTF-8 after a `%`. The error is not passed on: it isn't the fixed one.
    return null;
  }
}

export function resolveDbConfig(env: NodeJS.ProcessEnv, worktreePath: string, platform: NodeJS.Platform = process.platform): DbConfig {
  const worktreeDatabase = databaseName(worktreePath, platform);
  if (env.DATABASE_URL) {
    // The value is never echoed: it may hold a password. Node's own error for a
    // bad URL carries the whole input, so it is replaced.
    // A mistyped URL can still parse, with the password in what would be taken
    // for the database name, which is printed. So: the scheme needs both
    // slashes, and the name no `@`.
    const parsed = /^postgres(ql)?:\/\//i.test(env.DATABASE_URL) && URL.canParse(env.DATABASE_URL) ? new URL(env.DATABASE_URL) : null;
    const database = parsed && !parsed.pathname.includes('@') ? driverDecodes(parsed.pathname.slice(1)) : null;
    if (database === null) throw new Error('DATABASE_URL is not a valid URL');
    if (!database) throw new Error('DATABASE_URL names no database');
    return { url: env.DATABASE_URL, database, worktreeDatabase, overridden: true };
  }
  const url = `postgres://${USER}:${PASSWORD}@127.0.0.1:${port(env.CCA_DB_PORT)}/${worktreeDatabase}`;
  return { url, database: worktreeDatabase, worktreeDatabase, overridden: false };
}
