// Creates and drops databases, and checks that the server can be reached.
import { Client, DatabaseError, escapeIdentifier } from 'pg';
import { withDatabase } from './config.ts';

// Long, because a busy shared server answers slowly (5 s failed while parallel
// worktrees ran verify). A server that is down refuses at once, whatever this is.
const CONNECT_TIMEOUT_MS = 60_000;
const NO_SUCH_DATABASE = '3D000';
// Another process created it first: the catalog reports either code.
const ALREADY_THERE = ['42P04', '23505'];

/** Runs `work` on a connection of its own, which is closed afterwards. */
export async function connected<T>(url: string, work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: CONNECT_TIMEOUT_MS });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Server-wide statements run from the `postgres` database, which every server has. */
function onServer<T>(url: string, work: (client: Client) => Promise<T>): Promise<T> {
  return connected(withDatabase(url, 'postgres'), work);
}

const sqlState = (error: unknown) => (error instanceof DatabaseError ? error.code : undefined);

export async function assertReachable(url: string): Promise<void> {
  try {
    await onServer(url, (client) => client.query('SELECT 1'));
  } catch (error) {
    // Host and port only: the URL may carry a password.
    const { host } = new URL(url);
    const cause = error as NodeJS.ErrnoException;
    throw new Error(`Cannot reach PostgreSQL at ${host} (${cause.code ?? cause.message}). Start it with \`npm run db:up\`.`, { cause: error });
  }
}

/** Creates the database; one that already exists is left as it is. */
export async function createDatabase(serverUrl: string, name: string): Promise<void> {
  try {
    await onServer(serverUrl, (client) => client.query(`CREATE DATABASE ${escapeIdentifier(name)}`));
  } catch (error) {
    if (!ALREADY_THERE.includes(sqlState(error) ?? '')) throw error;
  }
}

/** Creates the database `url` names, if it is missing. */
export async function ensureDatabase(url: string): Promise<void> {
  try {
    await connected(url, async () => {});
  } catch (error) {
    if (sqlState(error) !== NO_SUCH_DATABASE) throw error;
    await createDatabase(url, decodeURIComponent(new URL(url).pathname.slice(1)));
  }
}

export async function dropDatabase(serverUrl: string, name: string): Promise<void> {
  // FORCE: a killed test run or an open psql must not keep a database alive.
  await onServer(serverUrl, (client) => client.query(`DROP DATABASE IF EXISTS ${escapeIdentifier(name)} WITH (FORCE)`));
}

export async function listDatabases(serverUrl: string, prefix: string): Promise<string[]> {
  const sql = 'SELECT datname FROM pg_database WHERE starts_with(datname, $1) ORDER BY datname';
  const { rows } = await onServer(serverUrl, (client) => client.query<{ datname: string }>(sql, [prefix]));
  return rows.map((row) => row.datname);
}
