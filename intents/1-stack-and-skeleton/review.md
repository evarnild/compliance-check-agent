<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §1 review, round 4 — Stack and skeleton

**What changed.** The repository gets its product skeleton (PostgreSQL 16 + pgvector, migrations for ten tables, one database per worktree, lint-enforced layers, one `verify`, the kit rules and policy paths), and this rework makes `DATABASE_URL` refuse every mistyped form round 3 found.

**Verdict.** escalate — no finding needs rework; Reviewed tier: read `## Read before approving`, then approve.

**You.** Read `## Read before approving` and the live-check page, do step 11 (Docker Desktop off), and say "record live_checked for §1", or say what is wrong.

verdict: escalate
tier: reviewed
reviewed-commit: aa31f831e9cbf4d1fd4fa7334f6711d9217f6521
round: 4
sampled: no
run: manual
live-check: owed
diff-read: not-needed

Tier: set by input 1, paths (`REVIEW-POLICY.md`, `scripts/intent-check-lib.mjs`, `eslint.config.js`, `.claude/agents/**`, `src/db/config.ts`). `review_tier` is empty, and no finding this round is HIGH.

## Findings

Round 3's F1 is fixed for every case it listed, and its F2 is fixed. The escape that option a offered for a database name containing `@` does not work.

**F1 · MEDIUM** `src/db/config.ts:75-79` — a database name with `@` written as `%40` is accepted, but `db:migrate` then fails and leaves an empty database behind. The new comment says "one that is meant is written `%40`", and round 3 recommended option a partly for that reason. Our code decodes `%40` to `@`. The `pg` driver does not (`pg-connection-string` 2.14.1 uses `decodeURI`, which leaves `%40` alone). So we create one name and the driver connects to another. Run against the local server:

| Database name in `DATABASE_URL` | Round 3's code | Now |
| --- | --- | --- |
| `name@y` | works | refused, as decided |
| `name%40y` | exit 1, `database "name%40y" does not exist` | the same error, and an empty database `name@y` is left on the server |

A name with `@` therefore worked before this rework and now cannot be used at all. The new test "accepts an @ written %40 in the database name" passes because it checks only the parsing, never a connection. `%23` (`#`) fails the same way; that is older than this rework. No password is shown and no data is lost, and such names are rare.
Decided d (eric@laptop-ddhcbne9: "yes, leave the gap and go on with the tidy-up"): a known gap in §1. The fix (b) and the missing `jdbc:` test are on §3's list, in its intent. Until then the comment at `src/db/config.ts:75-79` is wrong about `%40`.
The options were:
a) make `%40` work: hand the driver the URL with a bare `@` in the name, after the check · b) refuse a name the driver would read differently (`%40`, `%23` and similar) with the same fixed error, and correct the comment · c) keep the behaviour and only correct the comment and the test's claim · d) (added by the coordinator) accept it as a known gap: change nothing now, and put b on §3's list, which works on the database code anyway
The reviewer recommends b: it is one more condition, leaves no stray database, and covers `#` too; nobody has asked for such names.
Recommend d (coordinator): b is the right fix, but any code change now costs another review round, and this only affects a database name with `@` or `#`, fails with a clear error and loses nothing.
I tried a and b in a clone.
- a: `db:migrate` works twice in a row. Three test expectations change if the URL is normalised as I did it.
- b, as `|| decodeURI(parsed.pathname) !== decodeURIComponent(parsed.pathname)`: `%40` and `%23` are refused, and `%20` still works. Only the `a%40b` test case has to change; typecheck and lint pass.

With b, move `a%40b` to the "refuses" cases, add `a%23b` there, and accept a name with `%20`. Must kill: the new condition removed, M10 and M16. With any option, add `jdbc:postgresql://h/db` to the "refuses" cases, which kills M4.

**F2 · LOW** `src/db/config.ts:77` — two mutants survived (see Mutants). Without the `^`, a pasted `jdbc:postgresql://h/db` would be accepted and its host ignored. The code refuses it today, but no test says so. The other lets an invented scheme such as `postgresfoo://` through, as in round 3.
Worth a look; the test case named under F1 closes the first. The second reader found the same gap, asked for the same test case, and said it need not hold the change back.

**F3 · LOW** `src/db/config.ts:77-78` — a URL with two mistakes at once can still show part of a password. `postgres:///u:FAKE#PW@h/db` (three slashes and an unencoded `#`) printed `u:FAKE: applied …`, because the `@` lands after the `#` and is not part of the name. `postgres:///u:FAKEPW/h/db` (three slashes, `/` typed for `@`) printed it whole. Both need a default server that accepts the connection; I set `PGHOST`, `PGPORT`, `PGUSER` and `PGPASSWORD` for that. The text goes only to the person's own terminal. Neither is a case that option a promised to refuse. The second reader found more of the same kind, such as `postgres://h/db&password=FAKEPW` (`&` typed for `?`), and would not extend the rule for them either.
Worth a look. I would not chase these.

**F4 · LOW** `docs/sdlc-grid.md:21` — the row still says "`npm run verify` runs the kit's 254 tests; there is no product suite". There are now 190 product and 712 kit tests. B14 does not list this file, and `/grid` regenerates it. (Round 3's F3.)
Worth a look: run `/grid` after the merge.

**F5 · LOW** — round 3's surviving mutants (its F4). They are listed in round 3's report, which moves to `review-history.md` with this round. The code they cover is unchanged, with two exceptions: C20 (`decodeURIComponent` removed) is now killed, and R5's line was rewritten (now M7).
Worth a look.

**F6 · LOW** — notes that still hold (round 3's F5).
- The TRUNCATE trigger refuses more than a foreign key would, loudly, and nothing truncates.
- `db:down` without docker exits 1 with no message of its own.
- A file under `prompts/tests/` counts as source but not as core code.
- `verify-lib.test.mjs` pins the exact text of `lint` and `test:kit` only.
- A badly encoded name (`/%zz`) gives "URI malformed", which doesn't mention `DATABASE_URL`.
- "not a valid URL" is also the answer to an `http://` value or a bare `@` in the name, so the person has to guess the rule.

Worth a look.

Nits: `DbConfig.overridden` is read only by tests. A wrong password is reported as "Cannot reach PostgreSQL".

## The change

New since round 3 (three files outside `intents/`):
- `src/db/config.ts` — `DATABASE_URL` must begin `postgres://` or `postgresql://`, in any case, and have no bare `@` in the database name; anything else gets one fixed error (B3; round 3's F1, decided a).
- `src/db/config.test.ts` — five new refused forms, two accepted `%40` forms and two upper-case schemes (B3).
- `vitest.config.ts` — the `.only` comment and setting moved above the note on timeouts; no setting changed (B8; round 3's F2).

The rest of the branch, unchanged since round 3 (checked with `git diff 1a5bb5c HEAD`):
- `package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore` — pinned toolchain and scripts, `.env*` ignored (B1, B7, B10). The lockfile is generated.
- `compose.yaml` — one pgvector server on 127.0.0.1:5433, named volume, health check over TCP (B2, B3).
- `src/db/admin.ts`, `migrate.ts`, `testing.ts` and their tests — create, drop, list and reach databases; one transaction per SQL file; the throwaway test database (B4, B9).
- `src/cli/db.ts`, `db-commands.ts`, `db.test.ts` — `up`, `down`, `migrate`, `reset` (B2, B4).
- `src/db/migrations/0001`, `0002`, `schema.test.ts`, `triggers.test.ts` — the extension, ten tables, constraints and triggers (B5, B6).
- `src/domain/vocabulary.ts` — the closed lists (B12).
- `eslint.config.js`, `src/lint-rules.test.ts` — layer rules, `max-lines`, un-awaited promises (B7, B11).
- `scripts/verify.mjs`, `verify-lib.mjs`, `verify-lib.test.mjs` — four checks side by side (B8).
- `scripts/intent-check-lib.mjs`, `size-budget-lib.mjs` and their tests, `deliver.test.mjs`, `queue.test.mjs` — `CORE_CODE`, prompts as source, `BUDGETED`, and longer suite limits (B8, B13).
- `CLAUDE.md`, `README.md`, `OVERVIEW.md`, `REVIEW-POLICY.md`, `docs/**`, `sdlc.md`, the live-checker agent, a comment in `spawn-intent.mjs` — the decided stack, commands and paths (B13, B14).

No file is without a B, an AC or a plan step.

## Read before approving

First the hunks that fixed round 1's two HIGH findings, then every hunk on a Reviewed path. Only `src/db/config.ts:74-78` changed since round 3.

- Round 1 F1 (HIGH), `scripts/verify-lib.mjs:3-33` (as the round 1 fix changed it)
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
+    const code = await runChecks([passing('killed')], { cwd: dir, spawn: killed, write: (text) => (output += text) });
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
  `scripts/verify-lib.test.mjs`, under `npm run verify`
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
  The real `verify.mjs` and the real `db.ts` run as processes and their exit codes are checked; a killed or unstartable check counts as failed. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- Round 1 F2 (HIGH), `src/db/admin.test.ts:31-34` (as the round 1 fix changed it)
```diff
       await ensureDatabase(withDatabase(server, name));
+      // Looked at before createDatabase is called, which would hide a loss.
+      expect(await listDatabases(server, name)).toEqual([name]);
       await ensureDatabase(withDatabase(server, name));
```
  The database must exist right after the first `ensureDatabase`, before the test creates anything itself. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- `src/db/config.ts:1-85` (new file; lines 74-78 changed since round 3)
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
    // A mistyped URL can still parse, with the password in what would be taken
    // for the database name, which is printed. So: the scheme needs both
    // slashes, and the name no bare `@` (one that is meant is written `%40`).
    const parsed = /^postgres(ql)?:\/\//i.test(env.DATABASE_URL) && URL.canParse(env.DATABASE_URL) ? new URL(env.DATABASE_URL) : null;
    if (!parsed || parsed.pathname.includes('@')) throw new Error('DATABASE_URL is not a valid URL');
    const database = decodeURIComponent(parsed.pathname.slice(1));
    if (!database) throw new Error('DATABASE_URL names no database');
    return { url: env.DATABASE_URL, database, worktreeDatabase, overridden: true };
  }
  const url = `postgres://${USER}:${PASSWORD}@127.0.0.1:${port(env.CCA_DB_PORT)}/${worktreeDatabase}`;
  return { url, database: worktreeDatabase, worktreeDatabase, overridden: false };
}
```
  It meets B3, and the credential is a development default for a port bound to 127.0.0.1. Both decided rules are in place, each with a test that fails without it (M1, M10), and the error never carries the value (M14, M15). The remark about `%40` in the comment is not true in practice: F1. Second reading: agrees: both rules do what was decided, no correct URL it tried is refused because of them, and `%40` parses as intended. It did not try a connection, so it did not see F1. Its remark on the missing test is in F2. The rest of the file was read in earlier rounds.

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
  It enforces B7 and B11. `src/lint-rules.test.ts` breaks each rule with a sample, and passes in this round's `verify`. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- `package.json:26` (the warning cap)
```diff
+    "lint": "eslint --max-warnings 0 .",
```
  The cap is zero, as B7 asks, and `verify-lib.test.mjs` asserts this exact line. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- `scripts/intent-check-lib.mjs:173-192`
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
  Exactly B13's list. The plan gate covers what it covered on `main`, plus prompts; only the "core code" routing is narrower, as the accepted spec says. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- `.claude/agents/compliance-check-agent-live-checker.md:36`
```diff
-`README.md` (§1 writes it down). Start it yourself, from the worktree, on the
+`README.md`. Start it yourself, from the worktree, on the
```
  Removes a placeholder that is now false (AC13). Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- `REVIEW-POLICY.md:31`
```diff
-the kit's enforcement, the skills, whatever §1 adds) are the ones where a mistake costs
+the kit's enforcement, the skills, the product paths named below) are the ones where a mistake costs
```
  Wording only (B14). Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- `REVIEW-POLICY.md:40` (the Reviewed row's last cell; the first three cells are unchanged)
```diff
-this file; the kit's enforcement (`scripts/intent-check-lib.mjs`, `scripts/check-intent.mjs`, and the merge preconditions in `scripts/deliver-lib.mjs`, `scripts/deliver.mjs`, and the one push an agent may make, `scripts/push-branch-lib.mjs`, `scripts/push-branch.mjs`); `maintainers.yml`; lint guardrails once they exist (a config change that loosens a rule, a raised or removed warning cap, a new disable comment in `src/`); `.claude/agents/**`, `.codex/agents/**`, `.claude/skills/**`; `.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session); **and, by meaning until §1 names the paths:** model prompts and agent instructions the product ships, anything that sends text to a user or an external system without a human in between, credential handling, and storage or logging of users' personal data |
+this file; the kit's enforcement (`scripts/intent-check-lib.mjs`, `scripts/check-intent.mjs`, and the merge preconditions in `scripts/deliver-lib.mjs`, `scripts/deliver.mjs`, and the one push an agent may make, `scripts/push-branch-lib.mjs`, `scripts/push-branch.mjs`); `maintainers.yml`; lint guardrails (`eslint.config.js`; a config change that loosens a rule, a raised or removed warning cap, a new disable comment in `src/`); `.claude/agents/**`, `.codex/agents/**`, `.claude/skills/**`; `.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session); model prompts the product ships (`prompts/`); the model calls and the expert's page, which send text on without a human in between (`src/agent/`, `src/review/`); the file that reads credentials (`src/db/config.ts`); **and, by meaning, wherever it is:** model prompts and agent instructions the product ships, anything else that sends text to a user or an external system without a human in between, other credential handling, and storage or logging of users' personal data |
```
  Names every path B13 asks for and keeps the whole by-meaning list, so nothing that was Reviewed drops out. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

- `REVIEW-POLICY.md:55-56`
```diff
-**Until §1 adds the product's test suite, only the kit itself (`scripts/`)
-meets this**, so any `src/` change before then is reviewed as Reviewed.
+`npm run verify` runs the product's tests (`src/`) and the kit's (`scripts/`);
+its database tests need `npm run db:up` and are never skipped.
```
  The condition for ending the blanket Reviewed rule is met: `src/` has a suite and `verify` runs it. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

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
  B13's live-check list, word for word, and a placeholder removed. Unchanged since round 3. Second reading: agrees (read in an earlier round by another fresh reviewer; unchanged since).

## Live check

- owed: rule 1 (`src/cli/`, `compose.yaml`) and rule 3 (a real server started and stopped; Not checked, items 1 and 2)
- Setting: a fresh clone of the branch outside the repo, with its push URL set to `DISABLED`; `DATABASE_URL`, `CCA_DB_PORT`, `COMPOSE_*` and `PG*` unset. Commands are written for Git Bash. `<closed port>` is a port nothing listens on, for example 1. The server on 127.0.0.1:5433 is shared, and step 4 stops it for every worktree, so no other session may use it meanwhile. Never touch the `langfuse-*` containers, and never use `down -v`.
- steps:
  1. [agent] In the clone → `npm run setup:worktree`, `npm run db:up`, `npm run db:migrate`, `npm run verify`, printing the exit code after each — you should see: all exit 0; migrate prints `cca_<folder>_<hash>: applied 0001_vector, 0002_tables` (note this name: it is the clone's database); verify ends with four PASS lines.
  2. [agent] `npm run db:migrate` again — you should see: `<the clone's database>: nothing to apply`, exit 0.
  3. [agent] `docker exec compliance-check-agent-db-1 psql -U cca -d postgres -Atc "select datname from pg_database order by 1"` before and after one more `npm run verify` — you should see: the same list, with no `_test_` name left over.
  4. [agent] Insert a device: `docker exec compliance-check-agent-db-1 psql -U cca -d <the clone's database> -c "insert into device(name,class,is_active,has_software,is_sterile,version) values('x','IIb',true,true,false,'1')"`. Then `npm run db:down`, `npm run db:up`, and `docker exec compliance-check-agent-db-1 psql -U cca -d <the clone's database> -Atc "select count(*) from device"` — you should see: `1`, so the data survived.
  5. [agent] `npm run db:reset`, then the same count, then step 3's list — you should see: exit 0, both migrations applied again, `0`, and every other `cca_…` database still listed.
  6. [agent] `docker port compliance-check-agent-db-1` — you should see: only `5432/tcp -> 127.0.0.1:5433`, no `0.0.0.0` or `[::]`.
  7. [agent] `DATABASE_URL=postgres://cca:FAKEPW@127.0.0.1:<closed port>/x npm run verify` — you should see: exit 1, a message naming `npm run db:up`, `FAIL test`, the other three PASS, and `FAKEPW` nowhere in the output.
  8. [agent] `DATABASE_URL=postgres://cca:FAKEPW@127.0.0.1:<closed port>/x npm run db:reset` — you should see: a refusal naming `DATABASE_URL`, exit 1.
  9. [agent] In a second clone without `node_modules`, `npm run test:kit` — you should see: 0 failures, exit 0.
  10. [agent] In the first clone, write a `.env` with the two lines `COMPOSE_PROJECT_NAME=other-project` and `CCA_DB_PORT=6123`. Run `npm run db:up`, then `docker ps` and `docker compose ls`. Delete `.env` — you should see: exit 0, no `other-project` anywhere, and the database still on 127.0.0.1:5433. If an `other-project` does appear, the step fails: report it, and remove only that container.
  11. [owner only — machine state outside the repo] Quit Docker Desktop, run `npm run db:up`, then start Docker again — you should see: "Docker isn't running. Start Docker Desktop, then run `npm run db:up` again.", exit 1.
- When done, drop only the clone's database: `docker exec compliance-check-agent-db-1 psql -U cca -d postgres -c 'DROP DATABASE "<the clone's database>"'`.
- No step for a mistyped `DATABASE_URL`: I ran those against the real server this round (Verified myself).

result: pass pending owner

Run by a fresh live-checker at `96378ca` (the tidied code) on 2026-12-22. Page: https://claude.ai/artifact/Vcn5ahppNFYZuzZ5iL7dXM (private). Committed copy: [live-check/result.md](live-check/result.md).

1. agent: pass (coordinator re-ran: same)
2. agent: pass (coordinator re-ran: same)
3. agent: pass
4. agent: pass (coordinator re-ran: same)
5. agent: pass (coordinator re-ran: same)
6. agent: pass (coordinator re-ran: same)
7. agent: pass
8. agent: pass (coordinator re-ran: same)
9. agent: pass
10. agent: pass (coordinator re-ran with the server stopped first: same)
11. owner only: not done. Quitting Docker Desktop also stops the `langfuse-*` containers, which restart by themselves; this project's server needs `npm run db:up` again afterwards.

Every step is a command, so there are no screenshots.

## Not checked

- `db:up` and `db:down` were not run (told not to run `db:down`). That data survives a `down` rests on the volume test and live-check step 4.
- Docker Desktop stopped, or docker missing, on a real machine: only faked in tests (step 11).
- Several verifies at once: not repeated. Round 3 ran three side by side; the limits have not changed.
- Mutants on code unchanged since round 3 were not re-run.
- The full product suite was not run for mutants that two test files already killed (see Mutants).
- `DATABASE_URL` query parameters such as `?host=` or `?password=`, and Unix-socket hosts: not tried.
- Lint bypasses beyond ordinary code: `module.require(…)` in a `.cjs` file, `createRequire` in an I/O folder, `.jsx` files (see round 2 in `review-history.md`).
- Linux and macOS: unit tests only.
- DBOS, the AI SDK, zod and OpenTelemetry with this toolchain: not installed yet (the spec's own weak point).
- `NOT NULL` on ordinary columns: not proven by a test (round 3); B5 does not list them.

## Earlier rounds

- r1: rework — F1, F2, F3, F5, F6, F7, F8 fixed; F4 fixed in full by round 3; F9, F10 fixed in round 3 (as r2 F7, F8); F11 left (now F5)
- r2: rework — F1, F2, F3, F4, F7, F8 fixed; F10 decided a (eric@laptop-ddhcbne9), completed in round 4 (as r3 F1); F5, F9 left (now F5); F6, F11 left (now F6)
- r3: rework — F1 decided a (eric@laptop-ddhcbne9), all its cases now refused, but the `%40` escape does not work (now F1); F2 fixed; F3, F4, F5 left (now F4, F5, F6)

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass; the rework stays within round 3's F1 and F2 |
| 2 | Type check | pass; the one error is the expected live check |
| 3 | Behaviour against the spec | findings (1: F1) |
| 4 | Tests prove the behaviour | findings (3: F1, F2, F5); the `%40` test proves the parsing, not the connection |
| 5 | Conventions | pass; no model call or external API in the suite |
| 6 | Numbers in prose | pass; 190 product and 712 kit tests match Progress. F4's "254" is old text |
| 7 | Documentation | findings (2: F1's comment, F4); AC13 holds by search |
| 8 | Guardrails and hygiene | findings (1: F3); lint clean, cap 0, no new dependency, no secret |
| 9 | Repository footguns | pass (the list is empty) |
| 10 | Architecture | pass; no new module, no `konmari.md` yet |

**Do the tests prove the behaviour?** For the refusals, yes: each decided rule has a test that fails without it. For the `%40` escape, no: the test passes while the command fails.

**The implementer's Progress entry.** Its test counts match. Its mutant claims hold in my own runs, and with the slashes removed only "refuses postgres:/h/db" fails, as it says. The entry does not mention that a `%40` name fails in use. I did not separately re-run "the five new refusal cases failed before the change".

## Type check

```
type-check: FAIL (intent 1, feature)
  error: A live check is owed and not recorded. Do the steps in intents/1-stack-and-skeleton/review.md → ## Live check, then set live_checked: <stamp> in intents/1-stack-and-skeleton/metadata.yml.
  note:  42 file(s), 5106 line(s) changed outside intents/.
exit 1
```

The only error is the expected one.

`npm run sdlc:scan -- --sample-due manual --exclude 1`: `sample-due manual: nth approved manual change = 1, every 5, sampled: no`

## Mutants

19 mutants, all run by me at this HEAD: 2 survived, 17 killed. Each file was asserted changed and restored by copy. Checks that ran:
- **C** (`config.ts`): `config.test.ts` and `cli/db.test.ts`, typecheck, and lint on `src/db`.
- **V** (`vitest.config.ts`): `verify-lib.test.mjs` and typecheck.
- **Full**: added for any mutant that passed those: all product tests, full lint and `verify-lib.test.mjs`.

The full kit suite was not run per mutant. Round 3's survivors on unchanged code are not repeated (F5).

| Mutant | Line | Change | Checks | Result |
| --- | --- | --- | --- | --- |
| M4 | `config.ts:77` | the leading `^` removed from the pattern | C + Full | survived (F2) |
| M7 | `config.ts:77` | `postgres(ql)?` → `postgres\w*` | C + Full | survived (F2; round 3's R5) |
| M1 | `config.ts:77` | the pattern without `\/\/` (round 3's R10) | C | killed by "refuses postgres:/h/db" |
| M2 | `config.ts:77` | one slash instead of two | C | killed by "refuses postgres:/h/db" |
| M3 | `config.ts:77` | case-sensitive | C | killed by the two upper-case scheme cases |
| M5 | `config.ts:77` | `postgres` only | C | killed by "accepts a postgresql: URL" |
| M6 | `config.ts:77` | `postgresql` only | C | killed by "accepts a postgres: URL" and others |
| M8 | `config.ts:77` | the pattern check removed | C | killed by "refuses localhost:5432/cca", "refuses http://…", "refuses postgres:/h/db" |
| M9 | `config.ts:77` | the `canParse` guard removed | C | killed by "keeps an unparsable DATABASE_URL…" |
| M10 | `config.ts:78` | the `@` rule removed | C | killed by "refuses postgres:///…" and "refuses postgres://u:12/…" |
| M11 | `config.ts:78` | the null check removed | C | killed by seven refusal tests and typecheck |
| M12 | `config.ts:78` | `@` looked for in the whole value | C | killed by "accepts a postgres: URL" and others |
| M13 | `config.ts:78` | `@` looked for after decoding | C | killed by "accepts an @ written %40 in the database name" |
| M14 | `config.ts:78` | the value added to the message | C | killed by all the refusal tests |
| M15 | `config.ts:78` | the value added as the error's cause | C | killed by all the refusal tests |
| M16 | `config.ts:79` | `decodeURIComponent` removed (round 3's C20) | C | killed by "accepts an @ written %40 in the database name" |
| M17 | `config.ts:78` | `includes('@')` → `endsWith('@')` | C | killed by the same two cases as M10 |
| M18 | `vitest.config.ts:8` | `allowOnly: false` removed | V | killed by "fails the product tests on a stray .only" |
| M19 | `vitest.config.ts:8` | `allowOnly: true` | V | killed by the same test |

## Verified myself vs. taken on trust

Verified:
- `npm run verify` alone in the worktree at `aa31f83`: exit 0 in 127 s, four PASS lines. 8 files and 190 product tests; 712 kit tests, 0 failed, 0 skipped.
- Only `config.ts`, `config.test.ts` and `vitest.config.ts` differ from round 3 outside `intents/`. Round 3's quoted hunks still match the files, apart from `config.ts:74-78`.
- `db:migrate` with a mistyped `DATABASE_URL` and a fake password, with the `PG*` variables pointing at the local test server. These were all refused with the fixed text, exit 1, nothing created:
  - `postgres:/user:FAKEPW@127.0.0.1/…`
  - `postgres:user:FAKEPW@127.0.0.1/…`
  - `postgres:///u:FAKEPW@h/db`
  - `postgres://u:12/FAKEPW@127.0.0.1:1/db`
  - `user:FAKEPW@127.0.0.1:1/db`
- Correct forms: `POSTGRESQL://…` migrates. A correct URL on a closed port says "Cannot reach PostgreSQL at 127.0.0.1:1" without the password.
- F1: the runs in its table, and options a and b in a clone. F3: both runs.
- In a clone: `db:migrate` applied both files, a second run applied nothing, `db:reset` rebuilt. `db:reset` with `DATABASE_URL` set refused, exit 1.
- `npm run verify` with `DATABASE_URL` on a closed port: exit 1, `FAIL test`, the other three PASS, names `npm run db:up`, password not shown.
- `npm run test:kit` in a clone without `node_modules`: 712 passed, 0 failed (AC12).
- `docker port`: `127.0.0.1:5433` only.
- `main` is 24 commits ahead of the branch's base, touching `intents/2-…` to `intents/10-…` only; a trial merge has no conflict.

Carried from earlier rounds, for files unchanged since: three verifies at once (round 3); the trigger behaviour under concurrency, the extra lint samples and the `.env` check (round 2); the lockfile and licence check, and the kit gates compared with `main` (round 1).

On trust: the npm version facts in the spec.

Coordinator:
- **Coordinator, re-run:** `npm run verify` alone in the worktree at `aa31f83`: exit 0 in 127 s, four PASS lines, 190 product and 712 kit tests, none failed or skipped. Matches.
- **Coordinator, re-run:** `npm run check:intent`: the one expected error, 42 files, 5106 lines. Matches.
- **Coordinator, re-run:** both surviving mutants (M4, M7) survived, against all product tests, typecheck and lint. The mutants the rework had to kill were killed by the tests named above: M1, M3, M10 and M19. Matches.
- **Coordinator, re-run:** F1, with the name `r4co%40y`: exit 1, `database "r4co%40y" does not exist`, and an empty database `r4co@y` left behind, which was dropped. Matches.
- Not re-run by the coordinator: the other 13 killed mutants, options a and b, and F3.

State left behind: all mutations and trial fixes were in my own scratch clones and restored by copy; those clones are clean. In the worktree HEAD is still `aa31f83` and `git status --short` is empty. I dropped the 12 databases I created, and the server's list is the same as before. No container or volume was stopped or changed, and nothing was committed or pushed.

## KonMari check

Outcome: **kept**. One tidy-up, `e892970`: the test code that finds a port nothing listens on was written twice, and is now one `closedPort` in `src/db/testing.ts`. No product line changed. The record is `konmari.md` (`badde09`).

- **Coordinator, re-run** at `badde09`: `npm run verify` exit 0 in 129 s, four PASS, 190 product and 712 kit tests, 0 lint warnings. The counts equal round 4's.
- **Coordinator, re-run**: `npm run check:intent` reports only the expected error (live check owed and not recorded).
- **Coordinator, re-run**, in a clone, running `admin.test.ts`, `testing.test.ts` and `db.test.ts`: `assertReachable` removed from the setup (T1), `return drop;` removed (T2), `await drop();` in the catch removed (T3), `process.exitCode =` removed in `src/cli/db.ts` (E2). All four killed, each by the test that killed it before. This report's own killed mutants target no file the tidy-up changed.
- No size ceiling applies: `scripts/size-baseline.json` is empty and unchanged.
- Taken on trust: the KonMari agent's own runs of A3, A4 and M8 (killed).
- **Reviewer's read** of the two commits (reading only): keep. Within reach, no assertion or test case changed, the two copies computed the same thing, nothing added to dependencies or suppressions, and no product module imports `testing.ts`. Three LOW notes, none acted on:
  - `db.test.ts` held inline code, not a moved symbol, so the edit rests on the "fold duplicates into one" rule and not on the narrower one for test files;
  - the header of `src/db/testing.ts` still describes only the global setup;
  - `konmari.md` is loose in places: `insert` and `insertChanged` don't build quite the same SQL (`insert` adds `RETURNING *`).

The hunk of `src/cli/db.test.ts:162-175` quoted under "Read before approving" (round 1 F1) now reads as follows. The assertions are the same:
```diff
+describe('the db entry point', () => {
+  it('exits non-zero when the command fails', async () => {
+    const env = { ...process.env, DATABASE_URL: `postgres://cca:x@127.0.0.1:${await closedPort()}/x` };
+    const entry = path.join(worktreeRoot, 'src/cli/db.ts');
+    const run = spawnSync(process.execPath, [entry, 'migrate'], { env, encoding: 'utf8' });
+    expect(run.stderr).toContain('npm run db:up');
+    expect(run.status).toBe(1);
+  });
+});
```
