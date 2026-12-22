<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §1 review, round 2 — Stack and skeleton

**What changed.** The repository gets its product skeleton (PostgreSQL 16 + pgvector, migrations for ten tables, one database per worktree, lint-enforced layers, one `verify`, the kit rules and policy paths), and the rework adds the missing proofs and closes the gaps round 1 found.

**Verdict.** rework — 7 findings need rework, 1 of them your decision (F10, decided).

**You.** Nothing more to decide: the implementer fixes F1–F4, F7, F8 and F10, then `/review` runs again (`/auto 1` carries on by itself). Round 3 is the last one.

verdict: rework
tier: reviewed
reviewed-commit: 85bcc6d48eadfeac19b8466adb89c1274a7531fa
round: 2
sampled: no
run: auto
live-check: owed
diff-read: not-needed

Tier: set by input 1, paths (`REVIEW-POLICY.md`, `scripts/intent-check-lib.mjs`, `eslint.config.js`, `.claude/agents/**`, `src/db/config.ts`). `review_tier` is empty, and no finding this round is HIGH.

## Findings

Round 1's F1, F2, F3, F5, F6, F7 and F8 are fixed. Its F4 is fixed for the product tests but not for `verify` as a whole (F1 below). F1 is the finding that matters. F2 to F4 are one-line fixes that would not hold up a merge alone; do them in the same pass. F7 and F8 are optional additions Eric asked for, and F10 comes from the second reading. `0002` can still be edited in place only until the merge.

**F1 · MEDIUM** `scripts/deliver.test.mjs:137` (same limit at 388, 610, 699, 767, 808), `scripts/queue.test.mjs:63` — `verify` still goes red on correct code when three worktrees run it at once, which is what round 1's F4 was about. The new limits work for the product tests: 175 of 175 passed in all three clones. But the kit's `npm run deliver` suite has a 90 s limit, and it timed out in all three, so 3 of 3 verifies exited 1.

| Run | `npm run deliver` suite | Result |
| --- | --- | --- |
| one verify alone | 75 s | green |
| three `test:kit` alone, at once | 86 s | green, 4 s to spare |
| three verifies at once | 94–96 s | red, 3 of 3 |
| three verifies at once, limit raised to 180 s | 93 s | green, 3 of 3 |

The suite was already slow. Running it beside the product checks (B8) is what pushes it over. The `npm run queue` suite took 66 s against a 60 s limit in the red run and passed anyway.
Needs rework: raise `timeout: 90_000` to `180_000` in `scripts/deliver.test.mjs` (six places), and `60_000` to `180_000` at `scripts/queue.test.mjs:63`. Change no assertion. The `deliver` part is tried (last row); the `queue` part is not.

**F2 · LOW** `src/db/migrations/0002_tables.sql:173` — nothing proves the `OF id` in the new `BEFORE DELETE OR UPDATE OF id`. Without it (SN2), every edit of a section an eval case names is refused, for example a corrected heading, and all checks stay green. The code is right today: I updated the heading of a named section and it was accepted.
Needs rework: in `schema.test.ts`, under `eval_case.expected_section_ids`, add a test that `UPDATE section SET heading = 'new'` on a named section changes 1 row. Must kill SN2 (tried: it does).

**F3 · LOW** `src/db/migrations/0002_tables.sql:134-137` — the comment on the limit that remains names "a delete or id change", but the new TRUNCATE trigger has the same gap. With a REPEATABLE READ or SERIALIZABLE snapshot older than a concurrently committed eval case, `TRUNCATE section CASCADE` was accepted and left the case naming a missing section. READ COMMITTED is correct in both orders for all three statements, as the comment says.
Needs rework: write "a delete, id change or truncate".

**F4 · LOW** `scripts/verify-lib.test.mjs:59` — the killed-check test can pass without using its fake. Its command is `'anything'`, which doesn't exist and so fails by itself. If `runChecks` stops passing `spawn` on (VN1), the test stays green and no longer proves that a killed check fails.
Needs rework: give it a command that would pass, `[passing('killed')]`. Must kill VN1 (tried: it does).

**F5 · LOW** `src/cli/db.ts:20-23` — the last step of round 1's F5, handing the cleaned environment to `spawnSync`, is not covered by a test. Dropping `env` in one place is caught by lint only (EN1). Dropping it from both the parameter and the call survives (EN2). The code is right, it is thin wiring, and live-check step 10 exercises it.
Worth a look.

**F6 · LOW** `src/db/migrations/0002_tables.sql:178-189` — the TRUNCATE trigger refuses more than a foreign key would. `TRUNCATE section, eval_case CASCADE` and `TRUNCATE device CASCADE` are refused although they would empty `eval_case` too. The comment says so, the refusal is loud, no code truncates, and `db:reset` drops the whole database.
Worth a look. `AFTER TRUNCATE` might allow both; it passes the current tests (SN8), but I did not try those two statements with it.

**F7 · LOW** `REVIEW-POLICY.md:40` — carried from round 1 (its F9). "Model prompts" are now Reviewed only under `prompts/`; a prompt written inline elsewhere is covered only by a generous reading.
Needs rework: restore "model prompts and" before "agent instructions" in the by-meaning list. (Offered as "Worth a look"; eric@laptop-ddhcbne9 asked for it: "with both additions".)

**F8 · LOW** `vitest.config.ts` — carried from round 1 (its F10). A stray `it.only` skips the rest of its file and Vitest exits 0.
Needs rework: set `allowOnly: false`. (Offered as "Worth a look"; eric@laptop-ddhcbne9 asked for it: "with both additions".)

**F9 · LOW** — survivors with little behind them, no change asked. From round 1 (its F11): C9, C19, C20, A6, A9, A12, A13, M2, D3, D6, E4, S-wf-null, S-trig1-distinct, Y5, P2, P3, P6. (V6 and A10 were carried here too, but the rework's tests now kill both; corrected by the coordinator.) New: DN4 (no effect, the value is set again right after), AN1 and VT1 (time limits; only load shows them).
Worth a look.

**F10 · LOW** `src/db/config.ts:69-77` — a `DATABASE_URL` without `postgres://` is accepted and misread (from the second reading). `user:FAKEPW@127.0.0.1/db` gives the database name `AKEPW@127.0.0.1/db`, and `pg` ignores the host, so it tries its default server. A successful `db:migrate` prints the database name (`db-commands.ts`), which would show most of the password, although the comment says the value is never echoed. The coordinator ran it against a closed port: it failed to connect and printed no part of the password. The successful case follows from the code and was not run.
Needs decision:
a) accept only `postgres:` and `postgresql:`, otherwise throw the existing "DATABASE_URL is not a valid URL" · b) leave it
Recommend a: one condition and one test case.
Decided a (eric@laptop-ddhcbne9: "refuse URLs without postgres://"). The test must fail without the condition, and must check that the error shows no part of the value.

**F11 · LOW** — notes from the second reading, no change asked. `verify-lib.test.mjs` pins the exact text of `lint` and `test:kit` only, so a weakened `typecheck` or `test` script would pass it (P2 is one case). `db:down` with docker missing exits 1 without a message of its own. A file under `prompts/tests/` would count as source but not as core code; no such folder is planned.
Worth a look.

Nits, carried: `DbConfig.overridden` is read only by tests; a wrong password is reported as "Cannot reach PostgreSQL".

## The change

- `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore` — pinned toolchain and scripts, `.env*` ignored (B1, B7, B10; S1). Rework: Vitest limits are 180 s. The lockfile is generated and unchanged since round 1.
- `compose.yaml` — one pgvector server on 127.0.0.1:5433, named volume, health check over TCP (B2, B3).
- `src/db/config.ts` — turns the worktree path or `DATABASE_URL` into a connection and a database name (B3).
- `src/db/admin.ts`, `migrate.ts`, `testing.ts` — create, drop, list and reach databases; one transaction per SQL file; the throwaway test database (B4, B9). Rework: the connect limit is 60 s.
- `src/cli/db.ts`, `db-commands.ts` — `up`, `down`, `migrate`, `reset` (B2, B4). Rework: `dockerEnv` removes the `COMPOSE_*` variables that could redirect compose and turns `.env` reading off.
- `src/db/migrations/0001`, `0002` — the extension; ten tables, their constraints and triggers (B5, B6). Rework: a named section can't get a new id or be truncated away.
- `src/domain/vocabulary.ts` — the closed lists (B12).
- `eslint.config.js`, `src/lint-rules.test.ts` — layer rules, `max-lines`, un-awaited promises (B7, B11). Rework: `import()` needs a plain string, `global` is refused in domain, JavaScript files are covered.
- `scripts/verify.mjs`, `verify-lib.mjs`, `verify-lib.test.mjs` — four checks side by side (B8). Rework: `spawn` can be faked, and exit codes are tested.
- `src/db/triggers.test.ts`, `testing.test.ts` (new), and additions to `admin`, `config`, `schema` and `db` tests — the proofs round 1 asked for (B2, B4, B5, B9).
- `scripts/intent-check-lib.mjs`, `size-budget-lib.mjs`, their tests, two samples in `deliver.test.mjs` — `CORE_CODE`, prompts as source, `BUDGETED` (B13).
- `REVIEW-POLICY.md`, `CLAUDE.md`, `README.md`, `OVERVIEW.md`, `docs/**`, `intents/README.md`, `sdlc.md`, the live-checker agent, a comment in `spawn-intent.mjs` — the decided stack, commands and paths (B14).

No file is without a B, an AC or a plan step, and the rework stays within round 1's findings.

## Read before approving

The first two items are new; they fix round 1's two HIGH findings. After them come the hunks on Reviewed paths. Of those, `eslint.config.js` and the docker environment changed in the rework; the rest are as round 1 quoted them.

- Round 1 F1 (HIGH), `scripts/verify-lib.mjs:3-33`
```diff
-import { spawn } from 'node:child_process';
+import { spawn as spawnProcess } from 'node:child_process';
```
```diff
-function runCheck({ name, command }, cwd) {
+function runCheck({ name, command }, cwd, spawn) {
```
```diff
-export async function runChecks(checks, { cwd, write }) {
+export async function runChecks(checks, { cwd, write, spawn = spawnProcess }) {
   const results = await Promise.all(
     checks.map(async (check) => {
-      const result = await runCheck(check, cwd);
+      const result = await runCheck(check, cwd, spawn);
```
  `scripts/verify-lib.test.mjs:51-70`
```diff
+  it('fails a check that was killed, and so has no exit code', async () => {
+    // Faked: what a kill looks like differs between the platforms' shells.
+    const killed = () => {
+      const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() });
+      setImmediate(() => child.emit('close', null, 'SIGKILL'));
+      return child;
+    };
+    let output = '';
+    const code = await runChecks([{ name: 'killed', command: 'anything' }], { cwd: dir, spawn: killed, write: (text) => (output += text) });
+    expect(code).toBe(1);
+    expect(output).toContain('FAIL killed\n');
+  });
+
+  it('fails a check that could not be spawned', async () => {
+    let output = '';
+    const cwd = join(dir, 'no-such-folder');
+    const code = await runChecks([passing('unstarted')], { cwd, write: (text) => (output += text) });
+    expect(code).toBe(1);
+    expect(output).toContain('FAIL unstarted\n');
+  });
```
  `scripts/verify-lib.test.mjs:101-122`
```diff
+  /** Runs a copy of verify.mjs on four stand-in scripts, `failing` of which fails. */
+  function verifyCopy(failing) {
+    const root = mkdtempSync(join(dir, 'root-'));
+    mkdirSync(join(root, 'scripts'));
+    for (const file of ['verify.mjs', 'verify-lib.mjs']) copyFileSync(new URL(file, import.meta.url), join(root, 'scripts', file));
+    const standIns = Object.fromEntries(CHECKS.map(({ name }) => [name, `node -e "process.exit(${name === failing ? 1 : 0})"`]));
+    writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts: standIns }));
+    // From elsewhere: the runner finds its root from its own path.
+    return spawnSync(process.execPath, [join(root, 'scripts', 'verify.mjs')], { cwd: dir, encoding: 'utf8' });
+  }
+
+  it('exits 0 when every check passes', () => {
+    const r = verifyCopy(null);
+    expect(r.status).toBe(0);
+    expect(r.stdout).toContain('PASS typecheck\nPASS lint\nPASS test\nPASS test:kit\n');
+  });
+
+  it('exits 1 when a check fails', () => {
+    const r = verifyCopy('lint');
+    expect(r.stdout).toContain('FAIL lint\n');
+    expect(r.status).toBe(1);
+  });
```
  `src/cli/db.test.ts:70-73` and `:162-175`
```diff
+  it.each(['up', 'down'])('fails when a killed compose run leaves no exit code (%s)', async (command) => {
+    const f = fakes((args) => (args[0] === 'info' ? ok : { status: null, stdout: '', missing: false }));
+    expect(await runDbCommand([command], f.deps)).not.toBe(0);
+  });
```
```diff
+describe('the db entry point', () => {
+  it('exits non-zero when the command fails', async () => {
+    // A port the system just handed out, closed again: nothing listens on it.
+    const probe = createServer();
+    await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
+    const { port } = probe.address() as AddressInfo;
+    await new Promise((done) => probe.close(done));
+    const env = { ...process.env, DATABASE_URL: `postgres://cca:x@127.0.0.1:${port}/x` };
+    const entry = path.join(worktreeRoot, 'src/cli/db.ts');
+    const run = spawnSync(process.execPath, [entry, 'migrate'], { env, encoding: 'utf8' });
+    expect(run.stderr).toContain('npm run db:up');
+    expect(run.status).toBe(1);
+  });
+});
```
  The real `verify.mjs` and the real `db.ts` are now run as processes and their exit codes checked. Production behaviour is unchanged, because the default is still Node's `spawn`. The killed-check test has the weak spot in F4. Second reading: agrees: a killed check and a failed spawn count as failures, and the tests run the real scripts as processes, so a failure is shown to reach the exit code. One note on unpinned scripts is in F11.

- Round 1 F2 (HIGH), `src/db/admin.test.ts:32-33`
```diff
       await ensureDatabase(withDatabase(server, name));
+      // Looked at before createDatabase is called, which would hide a loss.
+      expect(await listDatabases(server, name)).toEqual([name]);
       await ensureDatabase(withDatabase(server, name));
```
  The database must exist right after the first `ensureDatabase`, before the test creates anything itself. Second reading: agrees: the name is fresh and random, and the list is read before `createDatabase` is called, so an `ensureDatabase` that does nothing fails the test.

- `eslint.config.js:1-103` (new file)
```js
// Lint for the product's TypeScript (src/, evals/). The kit's .mjs scripts stay
// outside: they run on Node alone and have their own tests.
// src/lint-rules.test.ts breaks each rule below on purpose: change both together.
// The layers are written down in docs/architecture.md, principles 1 and 2.
import tseslint from 'typescript-eslint';

// The layer rules also cover JavaScript: a .js file under src/ can import too.
const CODE = '{ts,tsx,mts,cts,js,mjs,cjs}';

/** The layer rules only read a plain string: a template or a sum would pass them by. */
const PLAIN_SOURCE = {
  selector: "ImportExpression[source.type!='Literal']",
  message: 'Give import() a plain string, so that the layer rules can read it.',
};

/** A relative import that lands in one of `layers`. `./review.ts` is a file, not that layer. */
const into = (layers) => `^\\.{1,2}/(.*/)?(${layers})(/|$)`;

/** The import rules of a layer that must not reach up into `layers`. */
function notInto(layers) {
  const message = `Dependencies point one way: entry points, then workflow, then I/O folders, then domain. Don't import ${layers.replaceAll('|', ', ')} from here.`;
  // esquery ends a /regex/ at the first slash, so the slashes are escaped.
  const source = `/${into(layers).replaceAll('/', '\\u002F')}/`;
  return {
    'no-restricted-imports': ['error', { patterns: [{ regex: into(layers), message }] }],
    'no-restricted-syntax': [
      'error',
      PLAIN_SOURCE,
      { selector: `ImportExpression[source.value=${source}]`, message },
      { selector: `TSImportType Literal[value=${source}]`, message },
    ],
  };
}

/** Domain code imports its own siblings and zod, plus `extra` in its tests. */
function domainImports(...extra) {
  const allowed = ['zod(/.*)?', ...extra].join('|');
  return [
    'error',
    {
      patterns: [
        {
          // Everything but `./…` without a `..` in it, and the allowed packages.
          regex: `^(?!(\\./(?!(.*/)?\\.\\.(/|$)).*|${allowed})$)`,
          message: 'src/domain/ is pure: it imports only its own files and zod.',
        },
      ],
    },
  ];
}

const NO_IO = 'src/domain/ is pure: no I/O. Pass the value in as an argument.';

export default tseslint.config(
  { ignores: ['scripts/**', '.claude/**', '.codex/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      // Physical lines, the same limit as the size budget (scripts/size-budget-lib.mjs).
      'max-lines': ['error', { max: 500 }],
    },
  },
  {
    // Outside src/domain/ too; the layer blocks below repeat it.
    files: [`**/*.${CODE}`],
    rules: { 'no-restricted-syntax': ['error', PLAIN_SOURCE] },
  },
  {
    files: ['**/*.test.{ts,tsx,mts,cts}'],
    rules: { 'max-lines': 'off' },
  },
  {
    files: [`src/domain/**/*.${CODE}`],
    rules: {
      'no-restricted-imports': domainImports(),
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'src/domain/ has no dynamic imports.' },
        { selector: 'TSImportType', message: 'src/domain/ takes types through a plain import, so that the import rule sees them.' },
      ],
      'no-restricted-globals': ['error', ...['process', 'fetch', 'globalThis', 'global'].map((name) => ({ name, message: NO_IO }))],
    },
  },
  {
    files: [`src/domain/**/*.test.${CODE}`],
    rules: { 'no-restricted-imports': domainImports('vitest') },
  },
  {
    // Every other folder under src/ is an I/O folder.
    files: [`src/**/*.${CODE}`],
    ignores: ['src/domain/**', 'src/workflow/**', 'src/cli/**', 'src/review/**'],
    rules: notInto('workflow|cli|review'),
  },
  {
    files: [`src/workflow/**/*.${CODE}`],
    rules: notInto('cli|review'),
  },
);
```
  It enforces B7 and B11. Every bypass round 1 listed is now reported, and all 13 mutants of the changed lines are killed. I tried 24 more samples. Legitimate code stays clean: `import('pg')`, a lower-layer dynamic import, a parameter named `global`, a file named like a higher layer. `require('../cli/db.ts')` is refused by the recommended set. The one new restriction, a computed `import()` anywhere, is written in `docs/architecture.md`. Second reading: agrees: every sample path, import and package it tried was judged correctly, and each block that overrides a rule repeats it or is stricter.

- `package.json:26` (the warning cap)
```diff
+    "lint": "eslint --max-warnings 0 .",
```
  The cap is zero, as B7 asks, and `verify-lib.test.mjs` now asserts this exact line. Second reading: agrees.

- `src/cli/db-commands.ts:33-53` and `src/cli/db.ts:20-23` (which compose project the commands act on)
```diff
+// Each of these would point compose at another project or file than this
+// repository's, or is set below.
+const COMPOSE_OVERRIDES = ['COMPOSE_FILE', 'COMPOSE_PROJECT_NAME', 'COMPOSE_ENV_FILES', 'COMPOSE_DISABLE_ENV_FILE'];
+
+/** The environment docker runs with. */
+export function dockerEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
+  // Windows matches variable names whatever their case.
+  const kept = Object.entries(env).filter(([name]) => !COMPOSE_OVERRIDES.includes(name.toUpperCase()));
+  // Compose would otherwise read a `.env` in the project folder, which can set
+  // the same variables again, or a port the client doesn't use.
+  return { ...Object.fromEntries(kept), COMPOSE_DISABLE_ENV_FILE: '1' };
+}
+
+function docker(deps: DbDeps, args: string[]): DockerResult {
+  return deps.docker(args, dockerEnv(deps.env));
+}
+
 function compose(deps: DbDeps, args: string[]): number {
-  return deps.docker(['compose', '-f', 'compose.yaml', ...args]).status ?? 1;
+  // A killed run has no status, and is a failure.
+  return docker(deps, ['compose', '-f', 'compose.yaml', ...args]).status ?? 1;
 }
```
```diff
-  docker: (args) => {
+  docker: (args, env) => {
     // `info` is read; everything else talks to the person directly.
     const capture = args[0] === 'info';
     const r = spawnSync('docker', args, { cwd: root, env, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
```
  I put `COMPOSE_PROJECT_NAME`, `COMPOSE_FILE` and `CCA_DB_PORT=6123` in a `.env` and ran `docker compose config`. With the plain environment it resolved to `other-project` and 6123; with `dockerEnv`, to `compliance-check-agent` and 5433. A `CCA_DB_PORT` set in the shell still gets through, as it should. The hand-over in `db.ts` is F5. Second reading: agrees, both files. One note on `db:down` without docker is in F11.

- `src/db/config.ts:1-81` (new file, unchanged since round 1)
```ts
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

export function resolveDbConfig(env: NodeJS.ProcessEnv, worktreePath: string, platform: NodeJS.Platform = process.platform): DbConfig {
  const worktreeDatabase = databaseName(worktreePath, platform);
  if (env.DATABASE_URL) {
    // The value is never echoed: it may hold a password. Node's own error for a
    // bad URL carries the whole input, so it is replaced.
    if (!URL.canParse(env.DATABASE_URL)) throw new Error('DATABASE_URL is not a valid URL');
    const database = decodeURIComponent(new URL(env.DATABASE_URL).pathname.slice(1));
    if (!database) throw new Error('DATABASE_URL names no database');
    return { url: env.DATABASE_URL, database, worktreeDatabase, overridden: true };
  }
  const url = `postgres://${USER}:${PASSWORD}@127.0.0.1:${port(env.CCA_DB_PORT)}/${worktreeDatabase}`;
  return { url, database: worktreeDatabase, worktreeDatabase, overridden: false };
}
```
  It meets B3. The credential is a development default for a port bound to 127.0.0.1, and a `DATABASE_URL` that cannot be parsed never reaches the output (r1-C14 killed again); one without a scheme is F10. Second reading: objection, LOW: a `DATABASE_URL` without a scheme is accepted and misread. It is F10. The rest agrees: the longest name is exactly 63 characters and both overrides work.

- `scripts/intent-check-lib.mjs:173-192` (unchanged since round 1)
```diff
-// Path rules. The stack is not chosen yet (§1 decides it), so these are
-// deliberately language-neutral; §1 narrows CORE_CODE to the modules whose
-// mistakes cost most, for example a domain or engine module.
+// Path rules. Test names stay language-neutral; CORE_CODE is the folders whose
+// mistakes cost most: the pure domain, the database, the workflow, the model
+// calls, the validators and the prompts (docs/architecture.md).
 const TEST_RE = [
   /\.(test|spec)\.[cm]?[jt]sx?$/, // JS/TS
   /(^|\/)test_[^/]+\.py$/, // pytest
   /_test\.(py|go)$/,
   /(^|\/)(tests?|__tests__)\//, // anything under a test directory
 ];
-export const CORE_CODE = [/^src\//];
+export const CORE_CODE = [/^src\/(domain|db|workflow|agent|validate)\//, /^prompts\//];
 
 const isTest = (p) => TEST_RE.some((re) => re.test(p));
 const isCoreCode = (p) => CORE_CODE.some((re) => re.test(p)) && !isTest(p);
 const isIntentArtefact = (p) => p.startsWith('intents/');
 // Code, as far as the gates care: anything that is not an intent artefact,
 // documentation or a test. A test written before the plan is approved is
-// harmless; a config or source file is not.
-const isSource = (p) => !isIntentArtefact(p) && !p.startsWith('docs/') && !p.endsWith('.md') && !isTest(p);
+// harmless; a config or source file is not. A prompt is code whatever its
+// extension: it decides what the model does.
+const isPrompt = (p) => p.startsWith('prompts/');
+const isSource = (p) => isPrompt(p) || (!isIntentArtefact(p) && !p.startsWith('docs/') && !p.endsWith('.md') && !isTest(p));
```
  Exactly B13's list. The plan gate covers what it covered on `main`, plus prompts; only the "core code" routing is narrower, as the accepted spec says. Second reading: agrees: it matches B13's list exactly. One note on `prompts/tests/` is in F11.

- `.claude/agents/compliance-check-agent-live-checker.md:36`
```diff
-`README.md` (§1 writes it down). Start it yourself, from the worktree, on the
+`README.md`. Start it yourself, from the worktree, on the
```
  Removes a placeholder that is now false (AC13). Second reading: agrees.

- `REVIEW-POLICY.md:31`
```diff
-the kit's enforcement, the skills, whatever §1 adds) are the ones where a mistake costs
+the kit's enforcement, the skills, the product paths named below) are the ones where a mistake costs
```
  Wording only (B14). Second reading: agrees.

- `REVIEW-POLICY.md:40` (the Reviewed row's last cell; the first three cells are unchanged)
```diff
-this file; the kit's enforcement (`scripts/intent-check-lib.mjs`, `scripts/check-intent.mjs`, and the merge preconditions in `scripts/deliver-lib.mjs`, `scripts/deliver.mjs`, and the one push an agent may make, `scripts/push-branch-lib.mjs`, `scripts/push-branch.mjs`); `maintainers.yml`; lint guardrails once they exist (a config change that loosens a rule, a raised or removed warning cap, a new disable comment in `src/`); `.claude/agents/**`, `.codex/agents/**`, `.claude/skills/**`; `.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session); **and, by meaning until §1 names the paths:** model prompts and agent instructions the product ships, anything that sends text to a user or an external system without a human in between, credential handling, and storage or logging of users' personal data |
+this file; the kit's enforcement (`scripts/intent-check-lib.mjs`, `scripts/check-intent.mjs`, and the merge preconditions in `scripts/deliver-lib.mjs`, `scripts/deliver.mjs`, and the one push an agent may make, `scripts/push-branch-lib.mjs`, `scripts/push-branch.mjs`); `maintainers.yml`; lint guardrails (`eslint.config.js`; a config change that loosens a rule, a raised or removed warning cap, a new disable comment in `src/`); `.claude/agents/**`, `.codex/agents/**`, `.claude/skills/**`; `.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session); model prompts the product ships (`prompts/`); the model calls and the expert's page, which send text on without a human in between (`src/agent/`, `src/review/`); the file that reads credentials (`src/db/config.ts`); **and, by meaning, wherever it is:** agent instructions the product ships, anything else that sends text to a user or an external system without a human in between, other credential handling, and storage or logging of users' personal data |
```
  Names every path B13 asks for and keeps the by-meaning net, with the small gap in F7. Second reading: agrees.

- `REVIEW-POLICY.md:55-56`
```diff
-**Until §1 adds the product's test suite, only the kit itself (`scripts/`)
-meets this**, so any `src/` change before then is reviewed as Reviewed.
+`npm run verify` runs the product's tests (`src/`) and the kit's (`scripts/`);
+its database tests need `npm run db:up` and are never skipped.
```
  The condition for ending the blanket Reviewed rule is met: `src/` has a suite and `verify` runs it. Second reading: agrees.

- `REVIEW-POLICY.md:95-96` and `:272`
```diff
-  1. the diff touches a runtime path listed here. §1 adds the product's
-     entry points, UI and integration adapters; until then this rule names
-     nothing;
+  1. the diff touches a runtime path: `src/cli/`, `src/workflow/`,
+     `src/review/` or `compose.yaml`;
```
```diff
-8. **Guardrails and hygiene.** Lint passes (once there is lint) and the
+8. **Guardrails and hygiene.** Lint passes and the
```
  B13's live-check list, word for word, and a placeholder removed. Second reading: agrees, both hunks.

## Live check

- owed: rule 1 (`src/cli/`, `compose.yaml`) and rule 3 (a real server started and stopped; Not checked, items 1 and 2)
- Setting: a fresh clone of the branch outside the repo, with its push URL set to `DISABLED`; `DATABASE_URL`, `CCA_DB_PORT` and `COMPOSE_*` unset. The server on 127.0.0.1:5433 is shared, and step 4 stops it for every worktree, so no other session may use it meanwhile. Never touch the `langfuse-*` containers, and never use `down -v`.
- steps:
  1. [agent] In the clone → `npm run setup:worktree`, `npm run db:up`, `npm run db:migrate`, `npm run verify`, printing the exit code after each — you should see: all exit 0; migrate prints `cca_<folder>_<hash>: applied 0001_vector, 0002_tables`; verify ends with four PASS lines.
  2. [agent] `npm run db:migrate` again — you should see: `<database>: nothing to apply`, exit 0.
  3. [agent] `docker exec compliance-check-agent-db-1 psql -U cca -d postgres -Atc "select datname from pg_database"` before and after one more `npm run verify` — you should see: the same list, with no `_test_` name left over.
  4. [agent] Insert a device: `docker exec compliance-check-agent-db-1 psql -U cca -d <the clone's database> -c "insert into device(name,class,is_active,has_software,is_sterile,version) values('x','IIb',true,true,false,'1')"`. Then `npm run db:down`, `npm run db:up`, and `select count(*) from device` the same way — you should see: count 1, so the data survived.
  5. [agent] `npm run db:reset`, then the same count — you should see: exit 0, both migrations applied again, count 0, and every other `cca_…` database still listed.
  6. [agent] `docker port compliance-check-agent-db-1` — you should see: only `5432/tcp -> 127.0.0.1:5433`, no `0.0.0.0` or `[::]`.
  7. [agent] `DATABASE_URL=postgres://cca:x@127.0.0.1:<closed port>/x npm run verify` — you should see: non-zero exit, a message naming `npm run db:up`, `FAIL test`, and the other three still reported PASS.
  8. [agent] `DATABASE_URL=postgres://cca:x@127.0.0.1:<closed port>/x npm run db:reset` — you should see: a refusal naming `DATABASE_URL`, exit 1.
  9. [agent] In a second clone without `node_modules`, `npm run test:kit` — you should see: 0 failures, exit 0.
  10. [agent] In the first clone, write a `.env` with the two lines `COMPOSE_PROJECT_NAME=other-project` and `CCA_DB_PORT=6123`. Run `npm run db:up`, then `docker ps` and `docker compose ls`. Delete `.env` — you should see: exit 0, no `other-project` anywhere, and the database still on 127.0.0.1:5433. If an `other-project` does appear, the step fails: report it, and remove only that container.
  11. [owner only — machine state outside the repo] Quit Docker Desktop, run `npm run db:up`, then start Docker again — you should see: "Docker isn't running. Start Docker Desktop, then run `npm run db:up` again.", exit 1.

## Not checked

- `db:up` and `db:down` were not run (told not to run `db:down`). Whether data survives a `down` rests on the volume test and live-check step 4.
- Docker Desktop stopped, or docker missing, on a real machine: only faked in tests (step 11).
- F1's cause was measured on this branch's clones, not on `main`. The proposed limit for `queue.test.mjs` was not tried. More than three verifies at once were not tried.
- Lint bypasses beyond ordinary code: `module.require(…)` in a `.cjs` file is clean, and so, by reading, is `createRequire` in an I/O folder. `.jsx` files are not linted (Progress says so).
- Linux and macOS: unit tests only.
- DBOS, the AI SDK, zod and OpenTelemetry with this toolchain: not installed yet (the spec's own weak point).
- `NOT NULL` on ordinary columns, beyond round 1's one sample.
- Round 1's 21 must-kill mutants (the coordinator's), and its killed mutants beyond the 13 repeated here.

## Earlier rounds

- r1: rework — F1, F2, F3, F5, F6, F7, F8 fixed; F4 fixed for the product tests only (now r2 F1); F9, F10 left as "Worth a look" (now r2 F7, F8, asked for by Eric); F11 left (now r2 F9)

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass; the rework stays within F1–F8 |
| 2 | Type check | pass; the one error is the expected live check |
| 3 | Behaviour against the spec | pass; AC5 and AC7, partly met in round 1, are now met |
| 4 | Tests prove the behaviour | findings (3: F2, F4, F8) |
| 5 | Conventions | findings (1: F1, the intent's "in parallel worktrees"). No model call or external API in the suite |
| 6 | Numbers in prose | pass; 175 and 711 tests match, and the "40 s" checkpoint is plausible (45 s sync today) |
| 7 | Documentation | findings (2: F3, F7). `CLAUDE.md`'s "No `.env` file is loaded" is now true; AC13 holds by search |
| 8 | Guardrails and hygiene | findings (1: F10, added from the second reading); lint clean, cap 0 and now asserted, no new dependency, no secret |
| 9 | Repository footguns | pass (the list is empty). Candidate: a test whose stand-in would fail by itself (F4), kin to round 1's F2 |
| 10 | Architecture | pass; `dockerEnv` sits with the command logic, principles 1 and 2 updated with the rules; no `konmari.md` yet |

**Do the tests prove the behaviour?** Yes, apart from F2, F4 and the wiring in F5. Exit codes, database creation, clean-up, reversed ranges, strict mode and the warning cap, all open in round 1, now have tests that fail for the right reason. No existing assertion was weakened: the only test lines the rework removed are three imports and two lines of a helper, so round 1's results on untouched code carry over.

**The concurrency test** (`src/db/triggers.test.ts`)
- It does not pass without the lock. It needs the delete to be seen waiting on a lock and then rejected with the constraint's name; without `FOR KEY SHARE` the delete finishes at once.
- It should not hang: the loop ends when the delete waits or finishes, and the 180 s limit bounds it.
- 8 of 8 runs alone passed, as did all 7 full verifies.

**The triggers under concurrency.** I ran delete, id change and truncate against a concurrent eval-case insert, in three isolation levels and both orders. READ COMMITTED never left a dangling reference. The other two did only when the eval case committed first (F3).

## Type check

```
type-check: FAIL (intent 1, feature)
  error: A live check is owed and not recorded. Do the steps in intents/1-stack-and-skeleton/review.md → ## Live check, then set live_checked: <stamp> in intents/1-stack-and-skeleton/metadata.yml.
  note:  41 file(s), 5032 line(s) changed outside intents/.
exit: 1
```

The only error is the expected one.

`npm run sdlc:scan -- --sample-due auto --exclude 1`: `sample-due auto: nth approved auto change = 1, every 3, sampled: no`

## Mutants

50 mutants this round: 37 on lines the rework changed (30 killed, 7 survived) and 13 repeated from round 1 (13 killed). Each file was asserted changed before the run and restored by copy. For product files "survived" means all product tests, typecheck and lint were green; for `verify-lib.mjs` it means `verify-lib.test.mjs` was green. No kill was a timeout. Round 1's other results are carried.

**Survivors a rework must kill (2)**

| Mutant | File | Change | Result |
| --- | --- | --- | --- |
| SN2 | `src/db/migrations/0002_tables.sql:173` | `UPDATE OF id ON section` → `UPDATE ON section` | survived (F2) |
| VN1 | `scripts/verify-lib.mjs:33` | `await runCheck(check, cwd, spawn)` → `await runCheck(check, cwd, spawnProcess)` | survived (F4) |

**Survivors with no change asked (5)**

| Mutant | File | Change | Why |
| --- | --- | --- | --- |
| EN2 | `src/cli/db.ts:20,23` | `(args, env)` → `(args)` and `env, ` dropped from `spawnSync` | wiring; live-check step 10 (F5) |
| SN8 | `0002_tables.sql:188` | `BEFORE TRUNCATE` → `AFTER TRUNCATE` | still refuses the tested cases (F6) |
| DN4 | `db-commands.ts:35` | `'COMPOSE_DISABLE_ENV_FILE'` removed from the list | no effect: set again on return |
| AN1 | `admin.ts:7` | `60_000` → `5000` | shows only under load |
| VT1 | `vitest.config.ts` | both limits `180_000` → `30_000` | shows only under load |

**Killed, rework lines (30)**

| Mutant | Change | Killed by |
| --- | --- | --- |
| LN1 / LN2 / LN3 | `js` / `mjs` / `cjs` removed from `CODE` | `lint-rules.test.ts`: the `.js` / `.mjs` / `.cjs` samples |
| LN4 | `PLAIN_SOURCE` removed from `notInto` | `lint-rules.test.ts`: backtick and computed imports, I/O and workflow |
| LN5 | `PLAIN_SOURCE` removed from the general block | `lint-rules.test.ts`: a computed import in an entry point; in evals |
| LN6 | `'global'` removed | `lint-rules.test.ts`: process, fetch through global |
| LN7 / LN8 | `!='Literal'` → `='TemplateLiteral'` / `='BinaryExpression'` | `lint-rules.test.ts`: computed / backtick imports |
| LN9 | domain test glob without js | `lint-rules.test.ts`: a `.mjs` domain test importing Vitest |
| LN10 / LN11 / LN12 / LN13 | domain / I/O / workflow / general glob without js | `lint-rules.test.ts`: the matching `.js`, `.mjs`, `.cjs` and evals samples |
| VN2 | the default `= spawnProcess` removed | `verify-lib.test.mjs`: exits 0 and names each check |
| DN1 / DN2 / DN3 | `COMPOSE_FILE` / `COMPOSE_PROJECT_NAME` / `COMPOSE_ENV_FILES` removed from the list | `db.test.ts`: drops what would point compose elsewhere |
| DN5 | `name.toUpperCase()` → `name` | `db.test.ts`: matches the names whatever their case |
| DN6 | `COMPOSE_DISABLE_ENV_FILE: '1'` removed | `db.test.ts`: drops what would point compose elsewhere |
| DN7 / DN8 / DN9 | plain `deps.env` passed: everywhere / to compose / to `docker info` | `db.test.ts`: runs docker up (and down) with an environment that cannot redirect compose |
| EN1 | `env, ` dropped from `spawnSync` in `db.ts` | lint only (unused variable) |
| SN1 | `OR UPDATE OF id` removed | `schema.test.ts`: keeps its id from being changed |
| SN3 | the last `RETURN NEW` → `RETURN OLD` | `schema.test.ts`: lets an unreferenced section take a new id |
| SN4 | the `TG_OP = 'DELETE'` branch removed | `schema.test.ts`: lets an unreferenced section be deleted |
| SN5 / SN7 / SN9 | truncate trigger removed / `> 0` → `> 1` / its error code and constraint removed | `schema.test.ts`: keeps the table from being truncated |
| SN6 | `WHERE cardinality(…) > 0` removed | `schema.test.ts`: lets the table be truncated when no eval case names a section |

**Killed, repeated from round 1 (13)**

| Mutant | File | Change | Killed by |
| --- | --- | --- | --- |
| r1-C3 | `config.ts` | `.slice(0, SLUG_LIMIT)` removed | `config.test.ts`: more than 63 characters |
| r1-C14 | `config.ts` | the `canParse` check removed | `config.test.ts`: keeps an unparsable DATABASE_URL… |
| r1-A3 | `admin.ts` | the `db:up` hint removed | `admin.test.ts`: an unreachable server; `db.test.ts`: the db entry point |
| r1-D7 | `db-commands.ts` | the hex filter removed | `db.test.ts`: drops this worktree database and its leftovers only |
| r1-D11 | `db-commands.ts` | the `DATABASE_URL` guard → `if (false)` | `db.test.ts`: refuses when DATABASE_URL is set |
| r1-M1 | `migrate.ts` | `singleTransaction: true` | `migrate.test.ts`: keeps earlier files and nothing of a failing one |
| r1-S-fk | `0002_tables.sql` | `finding_run_fk` removed | `schema.test.ts`: finding.run_id naming a missing row |
| r1-S-high | `0002_tables.sql` | the score's upper bound removed | `schema.test.ts`: a judge score above 1 |
| r1-S-edge | `0002_tables.sql` | the `cites` triple removed | `schema.test.ts`: accepts an edge finding cites section; lists equal |
| r1-L13 | `eslint.config.js` | `no-floating-promises` off | `lint-rules.test.ts`: an un-awaited promise |
| r1-V4 | `verify-lib.mjs` | `every` → `some` | `verify-lib.test.mjs`: reports the other three when one of four fails |
| r1-K-prompts | `intent-check-lib.mjs` | `isPrompt(p) \|\|` removed from `isSource` | `intent-check-lib.test.mjs`: fails a change to prompts/check.md before the plan is approved |
| r1-Y1 | `compose.yaml` | `127.0.0.1:` removed | `config.test.ts`: publishes the default port on 127.0.0.1 only |

## Verified myself vs. taken on trust

Verified:
- `npm run verify` alone in the worktree at `85bcc6d`: exit 0 in 174 s. 8 files and 175 product tests; 711 kit tests, 0 failed, 0 skipped. Its summary:
```
verify:
PASS typecheck
PASS lint
PASS test
PASS test:kit
```
- `npm run setup:worktree` (`npm ci`) in three fresh clones: exit 0, 0 vulnerabilities reported.
- F4 of round 1, repeated in those clones with nothing else of mine running:
  - Three verifies at once: exit 1, 3 of 3, 221 s each; product tests about 90 s, all passed; `npm run deliver` timed out. No throwaway database was left behind. The longest checkpoint synced for 45 s.
  - Three `test:kit` at once: exit 0, 3 of 3, 190 s each.
  - Three verifies at once with 180 s in `deliver.test.mjs`: exit 0, 3 of 3, 205 s each; product tests 65–67 s.
- In a clone: `db:migrate` applied both files, a second run applied nothing, `db:reset` rebuilt to 0 rows. A closed port failed in 0.8 s, naming `npm run db:up` and not the password. `db:reset` with `DATABASE_URL` set refused, exit 1.
- `docker port`: `127.0.0.1:5433` only.
- The trigger matrix, the lint samples and the `.env` check described above.
- The proposed fixes for F2 and F4: green on the unmutated code, and they kill SN2 and VN1.

Carried from round 1 (files the rework didn't touch): AC12 without `node_modules`, the lockfile and licence check, the kit-gate comparison with `main`, and the remaining killed mutants.

On trust: the npm version facts in the spec.

Coordinator:
- **Coordinator, re-run:** `npm run verify` alone in the worktree: exit 0 in 141 s at `85bcc6d`, and in 130 s at `60fde18` (only `metadata.yml` differs). Four PASS lines, 175 product and 711 kit tests, none failed or skipped. Matches.
- **Coordinator, re-run:** `npm run check:intent`: the one expected error, 41 files, 5032 lines. Matches.
- **Coordinator, re-run:** the survivors, in three scratch clones: SN2, VN1, EN2, SN8, DN4, AN1, VT1 and 17 of the 19 carried from round 1 survived. Matches.
- **Coordinator, re-run:** V6 and A10 were killed twice, by "fails a check that was killed" (`verify-lib.test.mjs`) and "returns a teardown that removes the database it provided" (`testing.test.ts`). The review had carried them as survivors without running them again. The run stopped for this mismatch, and F9 is corrected.
- **Coordinator, re-run:** the 21 mutants round 1's rework had to kill: all killed.
- Each mutant ran against the checks that can see its file, not the whole kit suite.
- Not re-run by the coordinator: this round's 43 killed mutants, the timing runs behind F1 and the trigger matrix behind F3.

State left behind: all mutations were in my own scratch clones and restored by copy. In the worktree HEAD is still `85bcc6d` and `git status --short` is empty. I dropped the databases I created and stopped only my own processes. No container, volume or `langfuse-*` service was touched, and nothing was committed or pushed.
