<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# Round 3 (history)

# §1 review, round 3 — Stack and skeleton

**What changed.** The repository gets its product skeleton (PostgreSQL 16 + pgvector, migrations for ten tables, one database per worktree, lint-enforced layers, one `verify`, the kit rules and policy paths), and this rework fixes all seven of round 2's findings except for one gap in F10.

**Verdict.** rework — 2 findings need rework, 1 of them your decision (F1, decided).

**You.** Nothing more to decide: the implementer fixes F1 (option a) and F2, then one more review runs by hand, because the auto run's three rounds are used up.

- verdict: rework
- tier: reviewed
- reviewed-commit: 1a5bb5c5ef5d208fe109cdd1011a913cb6c077bc
- round: 3
- sampled: no
- run: auto
- live-check: owed
- diff-read: not-needed

Tier: set by input 1, paths (`REVIEW-POLICY.md`, `scripts/intent-check-lib.mjs`, `eslint.config.js`, `.claude/agents/**`, `src/db/config.ts`). `review_tier` is empty, and no finding this round is HIGH.

## Findings

Round 2's F1, F2, F3, F4, F7 and F8 are fixed. Its F10 is fixed for the reported case, but not for a URL that has the scheme and lacks `//`.

**F1 · MEDIUM** `src/db/config.ts:76-77` — a `DATABASE_URL` without `postgres://` can still be accepted, and the password printed. The new check looks at the scheme (`postgres:`) and not at the two slashes. With one slash missing, everything after it is taken for the database name, and the host is ignored. I ran it against the local server, with the default connection pointed there through `PGHOST`, `PGPORT`, `PGUSER` and `PGPASSWORD`:

| `DATABASE_URL` | `db:migrate` |
| --- | --- |
| `postgres:/user:FAKEPW@127.0.0.1/r3probe` | exit 0, prints `user:FAKEPW@127.0.0.1/r3probe: applied 0001_vector, 0002_tables`, and creates a database with that name |
| `postgres:user:FAKEPW@127.0.0.1/r3probe` | exit 1, "Cannot reach PostgreSQL at  (3D000)", password not shown |
| `user:FAKEPW@127.0.0.1:1/db` (round 2's case) | exit 1, "DATABASE_URL is not a valid URL" |

Eric's decision was "refuse URLs without postgres://", and `CLAUDE.md` promises "a `postgres://` or `postgresql://` URL". The reviewer rated it LOW and the second reader MEDIUM; the higher one stands. It takes a typing mistake and a default server that accepts the connection, and the text goes to the person's own terminal.
The second reading found a case with both slashes in place: `postgres://u:12/FAKEPW@h/db` (a password with an unencoded `/` after digits) gives the database name `FAKEPW@h/db`, and so does a third slash, `postgres:///u:FAKEPW@h/db` (`u:FAKEPW@h/db`). The coordinator confirmed both with the real `resolveDbConfig`.
Needs decision: the first rule below follows from the earlier decision, the second goes beyond it.
a) require `postgres://` or `postgresql://` with both slashes, and refuse an unencoded `@` in the database name; same fixed error · b) only require both slashes; the last two cases stay open · c) leave it
Decided a (eric@laptop-ddhcbne9: "yes, fix it with both rules and move the comment").
Recommend a: together the rules refuse every case found, each needs one condition, and a name that really contains `@` can be written with `%40`.
Add all four mistyped forms, and `postgres:/h/db`, to the "refuses %s" cases, and one accepted name with `%40`. Must kill R10 (the rule without `\/\/`) and the `@` rule removed. The reviewer tried the first rule in a clone: 183 of 183 product tests, typecheck and lint pass.

**F2 · LOW** `vitest.config.ts:7-13` — `allowOnly: false` was inserted between the timeouts and the comment that explains them. The note on slow checkpoints and 30 s limits now sits above `allowOnly`.
Needs rework: move the `.only` comment and `allowOnly` above that note. (Offered as "Worth a look"; eric@laptop-ddhcbne9 asked for it: "move the comment".)

**F3 · LOW** `docs/sdlc-grid.md:21` — the row still says "`npm run verify` runs the kit's 254 tests; there is no product suite". This branch adds the product suite, and the kit now has 712 tests. B14 does not list this file, and `/grid` regenerates it.
Worth a look: run `/grid` after the merge.

**F4 · LOW** — 34 mutants survived, all run by me at this HEAD (see Mutants). None contradicts the spec, and I ask for no change. The closest to real behaviour:
- D6b: `db:migrate` could say "nothing to apply" after applying files.
- EN2: the cleaned docker environment might not reach docker (live-check step 10 covers it).
- N19: a narrower `include` in `vitest.config.ts` would silently drop test files.
- N15: removing `.env*` from `.gitignore` goes unnoticed.
- N3: a duplicate edge would be accepted.

Worth a look.

**F5 · LOW** — notes that still hold from round 2 (its F6 and F11).
- The TRUNCATE trigger refuses more than a foreign key would, loudly, and nothing truncates.
- `db:down` without docker exits 1 with no message of its own.
- A file under `prompts/tests/` counts as source but not as core code.
- `verify-lib.test.mjs` pins the exact text of `lint` and `test:kit` only.
- From this round's second reading: a badly encoded database name (`/%zz`) gives "URI malformed", which is safe but doesn't mention `DATABASE_URL`; an `http://` value is called "not a valid URL", although it is one.

Worth a look.

Nits: `DbConfig.overridden` is read only by tests. A wrong password is reported as "Cannot reach PostgreSQL".

## The change

New since round 2:
- `src/db/config.ts`, `config.test.ts` — a `DATABASE_URL` with another scheme is refused with a fixed text (B3; round 2's F10). Incomplete: F1.
- `scripts/deliver.test.mjs`, `queue.test.mjs` — seven suite limits are now 180 s; no assertion changed (B8; F1).
- `src/db/schema.test.ts` — proves that a named section's other columns can be edited (B5; F2).
- `src/db/migrations/0002_tables.sql` — comment only: truncate is named in the remaining limit (F3).
- `scripts/verify-lib.test.mjs` — the killed-check test now uses a command that would pass (F4), and `allowOnly` is asserted (F8).
- `vitest.config.ts` — a stray `.only` fails the run (F8).
- `REVIEW-POLICY.md` — "model prompts and" is back in the by-meaning list (F7).
- `CLAUDE.md`, `README.md` — name the URL form (B14).

The rest of the branch, unchanged since round 2:
- `package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore` — pinned toolchain and scripts, `.env*` ignored (B1, B7, B10). The lockfile is generated.
- `compose.yaml` — one pgvector server on 127.0.0.1:5433, named volume, health check over TCP (B2, B3).
- `src/db/admin.ts`, `migrate.ts`, `testing.ts` and their tests — create, drop, list and reach databases; one transaction per SQL file; the throwaway test database (B4, B9).
- `src/cli/db.ts`, `db-commands.ts`, `db.test.ts` — `up`, `down`, `migrate`, `reset` (B2, B4).
- `src/db/migrations/0001`, `0002`, `triggers.test.ts` — the extension, ten tables, constraints and triggers (B5, B6).
- `src/domain/vocabulary.ts` — the closed lists (B12).
- `eslint.config.js`, `src/lint-rules.test.ts` — layer rules, `max-lines`, un-awaited promises (B7, B11).
- `scripts/verify.mjs`, `verify-lib.mjs` — four checks side by side (B8).
- `scripts/intent-check-lib.mjs`, `size-budget-lib.mjs` and their tests, two samples in `deliver.test.mjs` — `CORE_CODE`, prompts as source, `BUDGETED` (B13).
- `OVERVIEW.md`, `docs/**`, `intents/README.md`, `sdlc.md`, the live-checker agent, a comment in `spawn-intent.mjs` — the decided stack and paths (B14).

No file is without a B, an AC or a plan step.

## Read before approving

First the hunks that fixed round 1's two HIGH findings, then every hunk on a Reviewed path. `src/db/config.ts` and `REVIEW-POLICY.md:40` changed since round 2, and so did one line of the killed-check test. The others are unchanged.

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
  The real `verify.mjs` and the real `db.ts` run as processes and their exit codes are checked. The killed-check test now needs its fake: without it the command passes, and the test fails (VN1, killed). Second reading: agrees: the unchanged part was read in round 2; for the changed line, the killed-check test now fails if the fake is not used.

- Round 1 F2 (HIGH), `src/db/admin.test.ts:31-34`
```diff
       await ensureDatabase(withDatabase(server, name));
+      // Looked at before createDatabase is called, which would hide a loss.
+      expect(await listDatabases(server, name)).toEqual([name]);
       await ensureDatabase(withDatabase(server, name));
```
  The database must exist right after the first `ensureDatabase`, before the test creates anything itself. Second reading: agrees (read in round 2 by another fresh reviewer; unchanged since).

- `src/db/config.ts:1-84` (new file; lines 74-78 changed since round 2)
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
    // Without the scheme check, `user:password@host/db` parses, with `user:` as
    // the scheme and the password in what would be taken for the database name.
    const parsed = URL.canParse(env.DATABASE_URL) ? new URL(env.DATABASE_URL) : null;
    if (parsed?.protocol !== 'postgres:' && parsed?.protocol !== 'postgresql:') throw new Error('DATABASE_URL is not a valid URL');
    const database = decodeURIComponent(parsed.pathname.slice(1));
    if (!database) throw new Error('DATABASE_URL names no database');
    return { url: env.DATABASE_URL, database, worktreeDatabase, overridden: true };
  }
  const url = `postgres://${USER}:${PASSWORD}@127.0.0.1:${port(env.CCA_DB_PORT)}/${worktreeDatabase}`;
  return { url, database: worktreeDatabase, worktreeDatabase, overridden: false };
}
```
  It meets B3, and the credential is a development default for a port bound to 127.0.0.1. A value with another scheme is refused with a fixed text (R1 to R4, R6 and R7 killed). A value with the right scheme but without `//` gets through: F1. Second reading: objection, MEDIUM: the scheme check does what was asked and no error shows the value, but a mistyped URL with the right scheme can still put the password in the database name. It is F1.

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
  It enforces B7 and B11. `src/lint-rules.test.ts` breaks each rule with a sample, and all of them are reported in this round's runs. Second reading: agrees (read in round 2 by another fresh reviewer; unchanged since).

- `package.json:26` (the warning cap)
```diff
+    "lint": "eslint --max-warnings 0 .",
```
  The cap is zero, as B7 asks, and `verify-lib.test.mjs` asserts this exact line. Second reading: agrees (read in round 2 by another fresh reviewer; unchanged since).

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
  Exactly B13's list. The plan gate covers what it covered on `main`, plus prompts; only the "core code" routing is narrower, as the accepted spec says. Second reading: agrees (read in round 2 by another fresh reviewer; unchanged since).

- `.claude/agents/compliance-check-agent-live-checker.md:36`
```diff
-`README.md` (§1 writes it down). Start it yourself, from the worktree, on the
+`README.md`. Start it yourself, from the worktree, on the
```
  Removes a placeholder that is now false (AC13). Second reading: agrees (read in round 2 by another fresh reviewer; unchanged since).

- `REVIEW-POLICY.md:31`
```diff
-the kit's enforcement, the skills, whatever §1 adds) are the ones where a mistake costs
+the kit's enforcement, the skills, the product paths named below) are the ones where a mistake costs
```
  Wording only (B14). Second reading: agrees (read in round 2 by another fresh reviewer; unchanged since).

- `REVIEW-POLICY.md:40` (the Reviewed row's last cell; the first three cells are unchanged; "model prompts and" is new since round 2)
```diff
-this file; the kit's enforcement (`scripts/intent-check-lib.mjs`, `scripts/check-intent.mjs`, and the merge preconditions in `scripts/deliver-lib.mjs`, `scripts/deliver.mjs`, and the one push an agent may make, `scripts/push-branch-lib.mjs`, `scripts/push-branch.mjs`); `maintainers.yml`; lint guardrails once they exist (a config change that loosens a rule, a raised or removed warning cap, a new disable comment in `src/`); `.claude/agents/**`, `.codex/agents/**`, `.claude/skills/**`; `.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session); **and, by meaning until §1 names the paths:** model prompts and agent instructions the product ships, anything that sends text to a user or an external system without a human in between, credential handling, and storage or logging of users' personal data |
+this file; the kit's enforcement (`scripts/intent-check-lib.mjs`, `scripts/check-intent.mjs`, and the merge preconditions in `scripts/deliver-lib.mjs`, `scripts/deliver.mjs`, and the one push an agent may make, `scripts/push-branch-lib.mjs`, `scripts/push-branch.mjs`); `maintainers.yml`; lint guardrails (`eslint.config.js`; a config change that loosens a rule, a raised or removed warning cap, a new disable comment in `src/`); `.claude/agents/**`, `.codex/agents/**`, `.claude/skills/**`; `.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session); model prompts the product ships (`prompts/`); the model calls and the expert's page, which send text on without a human in between (`src/agent/`, `src/review/`); the file that reads credentials (`src/db/config.ts`); **and, by meaning, wherever it is:** model prompts and agent instructions the product ships, anything else that sends text to a user or an external system without a human in between, other credential handling, and storage or logging of users' personal data |
```
  Names every path B13 asks for and keeps the whole by-meaning list, so a prompt written outside `prompts/` is Reviewed again. Second reading: agrees: "model prompts" is back, so a prompt outside `prompts/` is Reviewed again, and the path list still meets B13.

- `REVIEW-POLICY.md:55-56`
```diff
-**Until §1 adds the product's test suite, only the kit itself (`scripts/`)
-meets this**, so any `src/` change before then is reviewed as Reviewed.
+`npm run verify` runs the product's tests (`src/`) and the kit's (`scripts/`);
+its database tests need `npm run db:up` and are never skipped.
```
  The condition for ending the blanket Reviewed rule is met: `src/` has a suite and `verify` runs it. Second reading: agrees (read in round 2 by another fresh reviewer; unchanged since).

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
  B13's live-check list, word for word, and a placeholder removed. Second reading: agrees, both hunks (read in round 2; unchanged since).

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
- No step for a `DATABASE_URL` without a scheme: a closed port shows only the refusal, which the tests already check.

## Not checked

- `db:up` and `db:down` were not run (told not to run `db:down`). That data survives a `down` rests on the volume test and live-check step 4.
- Docker Desktop stopped, or docker missing, on a real machine: only faked in tests (step 11).
- More than three verifies at once, or three on a busier machine.
- `npm run test:kit` without `node_modules`: not repeated this round; round 1 ran it (step 9).
- Round 2's 43 killed mutants and round 1's killed ones were not re-run, apart from SN2 and VN1. The code they cover is unchanged, apart from the `DATABASE_URL` branch, which has new mutants here.
- Lint bypasses beyond ordinary code: `module.require(…)` in a `.cjs` file, `createRequire` in an I/O folder, `.jsx` files (see round 2 in `review-history.md`).
- Linux and macOS: unit tests only.
- DBOS, the AI SDK, zod and OpenTelemetry with this toolchain: not installed yet (the spec's own weak point).
- `NOT NULL` on ordinary columns: three sampled (N4, N5, S-wf-null), none proven by a test; B5 does not list them.

## Earlier rounds

- r1: rework — F1, F2, F3, F5, F6, F7, F8 fixed; F4 fixed in full by round 3; F9, F10 fixed in round 3 (as r2 F7, F8); F11 left (now F4)
- r2: rework — F1, F2, F3, F4, F7, F8 fixed; F10 decided a (eric@laptop-ddhcbne9), fixed for the reported case, not for other mistyped URLs (now F1); F5, F9 left (now F4); F6, F11 left (now F5)

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass; the rework stays within round 2's findings |
| 2 | Type check | pass; the one error is the expected live check |
| 3 | Behaviour against the spec | pass; F1 departs from the maintainer's decision and `CLAUDE.md`, not from a B or an AC |
| 4 | Tests prove the behaviour | pass, with notes (F4); F1's case has no test |
| 5 | Conventions | pass; no model call or external API in the suite |
| 6 | Numbers in prose | pass; 181 product and 712 kit tests match Progress. F3's "254" is old text |
| 7 | Documentation | findings (2: F2, F3); AC13 holds by search |
| 8 | Guardrails and hygiene | findings (1: F1); lint clean, cap 0, no new dependency, no secret |
| 9 | Repository footguns | pass (the list is empty) |
| 10 | Architecture | pass; no new module since round 2, no `konmari.md` yet |

**Do the tests prove the behaviour?** Yes for everything the spec asks. Round 2's two must-kill mutants (SN2, VN1) are killed, and each new line of the scheme check has a test that fails without it. The gap is F1: no test tries a URL with the right scheme and a missing slash.

**Three verifies at once** (round 2's F1): fixed. All three exited 0. Slowest suites, in seconds:

| Suite | Alone | Three at once | Old limit | Limit now |
| --- | --- | --- | --- | --- |
| spawn and the branch on origin (`hold.test.mjs`) | 52 | 119–120 | 180 | 180 |
| `npm run deliver` | 46 | 106–107 | 90 | 180 |
| `npm run queue` | 21 | 59–62 | 60 | 180 |
| `npm run spawn` and the holder | 14 | 37–38 | 60 | 60 |

Both raised limits were needed. Of the suites that keep a 60 s limit, the slowest took 38 s.

## Type check

```
type-check: FAIL (intent 1, feature)
  error: A live check is owed and not recorded. Do the steps in intents/1-stack-and-skeleton/review.md → ## Live check, then set live_checked: <stamp> in intents/1-stack-and-skeleton/metadata.yml.
  note:  42 file(s), 5085 line(s) changed outside intents/.
exit 1
```

The only error is the expected one.

`npm run sdlc:scan -- --sample-due auto --exclude 1`: `sample-due auto: nth approved auto change = 1, every 3, sampled: no`

## Mutants

53 mutants, all run by me at this HEAD: 34 survived, 19 killed. Each file was asserted changed and restored by copy. Checks that ran, by group:
- **P**: all product tests, typecheck and lint.
- **P+V**: the same, plus `verify-lib.test.mjs`.
- **V**: `verify-lib.test.mjs` alone.
- **K**: the three kit test files `intent-check-lib`, `size-budget-lib` and `verify-lib`.

The full kit suite was not run per mutant.

**Must be killed by the rework (not yet possible to run on this code)**

| Mutant | File | Change |
| --- | --- | --- |
| R10 | `src/db/config.ts:76` | in F1's new condition, the regex without `\/\/`. Today's code behaves the same way, and F1's two new cases fail on it |

**Survivors (34), no change asked**

| Mutant | File | Change | Checks | Result |
| --- | --- | --- | --- | --- |
| R5 | `config.ts:77` | the two scheme comparisons → `!parsed?.protocol.startsWith('postgres')` | P | survived; only an invented scheme like `postgresfoo:` gets through |
| C9 | `config.ts:59` | `encodeURIComponent(database)` → `database` | P | survived |
| C19 | `config.ts` | the slug's `.toLowerCase()` removed | P | survived; matters on posix only |
| C20 | `config.ts:78` | `decodeURIComponent` removed | P | survived |
| N22 | `config.ts` | `if (!value)` → `if (value === undefined)` in `port` | P | survived; an empty `CCA_DB_PORT` would be refused |
| EN2 | `src/cli/db.ts:20,23` | `(args, env)` → `(args)`, and `env, ` dropped from `spawnSync` | P | survived; live-check step 10 |
| E4 | `src/cli/db.ts` | `=== 'ENOENT'` → `=== 'NOPE'` | P | survived |
| N7 | `src/cli/db.ts:23` | `cwd: root, ` removed | P | survived; npm already starts in the root |
| DN4 | `db-commands.ts:35` | `'COMPOSE_DISABLE_ENV_FILE'` removed from the list | P | survived; no effect, set again on return |
| D3 | `db-commands.ts` | `info.status !== 0 \|\| ` removed | P | survived; the empty-version check covers it |
| D6b | `db-commands.ts:67` | "applied …" → "nothing to apply" after applying files | P | survived; live-check step 1 |
| AN1 | `admin.ts:7` | `60_000` → `5000` | P | survived; shows only under load |
| A6 | `admin.ts:10` | `'23505'` removed | P | survived; a race |
| A9 | `admin.ts` | ` WITH (FORCE)` removed | P | survived |
| A12 | `admin.ts` | `escapeIdentifier` removed in CREATE | P | survived |
| A13 | `admin.ts` | `escapeIdentifier` removed in DROP | P | survived |
| N2 | `admin.ts` | ` ORDER BY datname` removed | P | survived |
| N20 | `admin.ts` | `cause.code ?? cause.message` → `cause.message` | P | survived |
| M2 | `migrate.ts` | `advisoryLockMode: 'wait'` removed | P | survived |
| SN8 | `0002_tables.sql:188` | `BEFORE TRUNCATE` → `AFTER TRUNCATE` | P | survived; still refuses the tested cases |
| S-wf-null | `0002_tables.sql` | `workflow_id text NOT NULL` → `text` | P | survived |
| S-trig1-distinct | `0002_tables.sql` | `DISTINCT` removed | P | survived |
| N3 | `0002_tables.sql` | `edge`'s `PRIMARY KEY` removed | P | survived |
| N4 | `0002_tables.sql` | `NOT NULL DEFAULT '{}'` removed from `expected_section_ids` | P | survived |
| N5 | `0002_tables.sql` | `section.ordinal`'s `NOT NULL` removed | P | survived |
| N21 | `0002_tables.sql` | `finished_at timestamptz` → `… NOT NULL DEFAULT now()` | P | survived |
| Y5 | `compose.yaml` | image `pg16` → `pg17` | P | survived |
| VT1 | `vitest.config.ts` | both limits `180_000` → `30_000` | P+V | survived; shows only under load |
| N19 | `vitest.config.ts` | `include` → `src/db/**/*.test.ts` | P+V | survived |
| P2 | `package.json` | `vitest run` + `--passWithNoTests` | P+V | survived |
| P3 | `package.json` | `npm ci` → `npm install` | P+V | survived |
| P6 | `tsconfig.json` | `erasableSyntaxOnly` removed | P+V | survived |
| N13 | `verify-lib.mjs` | the added newline after a check's output removed | V | survived; layout only |
| N15 | `.gitignore` | `.env*` removed | K | survived |

**Killed (19)**

| Mutant | File | Change | Checks | Killed by |
| --- | --- | --- | --- | --- |
| R1 | `config.ts:77` | the scheme condition → `if (!parsed)` | P | `config.test.ts`: the three "refuses … not a postgres URL" cases |
| R2 | `config.ts:77` | the `postgres:` comparison removed | P | `db.test.ts`: works on the database DATABASE_URL names; the db entry point |
| R3 | `config.ts:77` | the `postgresql:` comparison removed | P | `config.test.ts`: accepts a postgresql: URL |
| R4 | `config.ts:76` | the `canParse` guard removed | P | `config.test.ts`: keeps an unparsable DATABASE_URL… |
| R6 | `config.ts:77` | the value added as the error's `cause` | P | `config.test.ts`: the same test |
| R7 | `config.ts:77` | the value added to the message | P | `config.test.ts`: the same test |
| V-only1 | `vitest.config.ts` | `allowOnly: false` removed | P+V | `verify-lib.test.mjs`: fails the product tests on a stray .only |
| V-only2 | `vitest.config.ts` | `allowOnly: true` | P+V | the same test |
| SN2 | `0002_tables.sql` | `UPDATE OF id` → `UPDATE` | P | `schema.test.ts`: lets the other columns … be edited |
| VN1 | `verify-lib.mjs:33` | `spawn` → `spawnProcess` in the call | V | `verify-lib.test.mjs`: fails a check that was killed |
| D6 | `db-commands.ts:67` | the "applied …" choice removed altogether | P | lint only (unused variable); D6b above is the same change without that side effect |
| N1 | `admin.ts` | `await client.end()` removed | P | the product run: unhandled connection errors |
| N6 | `verify.mjs` | `cwd: root` → `process.cwd()` | V | `verify-lib.test.mjs`: exits 0 when every check passes |
| N8 | `config.ts:17` | `SLUG_LIMIT` one higher | P | `config.test.ts`: more than 63 characters |
| N10 | `migrate.ts` | migration names returned empty | P | `migrate.test.ts`: both tests |
| N11 | `intent-check-lib.mjs` | `startsWith('prompts/')` → `includes('prompts/')` | K | `intent-check-lib.test.mjs`: still does not treat docs/prompts/check.md as code |
| N18 | `size-budget-lib.mjs` | `generated` removed from the exclusions | K | `size-budget-lib.test.mjs`: does not budget generated code |
| N23 | `db-commands.ts:67` | the result line not logged | P | `db.test.ts`: creates the database if needed, then migrates it |
| N24 | `eslint.config.js` | `src/cli/**` added to the ignored paths | P | `lint-rules.test.ts`: a computed import in an entry point |

## Verified myself vs. taken on trust

Verified:
- `npm run verify` alone in the worktree at `1a5bb5c`: exit 0 in 130 s. 8 files and 181 product tests; 712 kit tests, 0 failed, 0 skipped. Its summary:
```
verify:
PASS typecheck
PASS lint
PASS test
PASS test:kit
```
- `npm run setup:worktree` in three fresh clones: exit 0, 0 vulnerabilities reported.
- Three verifies at once in those clones, with nothing else of mine running except a loop waiting for them: exit 0, 3 of 3, 214 s each; product tests about 77 s. No throwaway database was left behind.
- F1: the runs in its table, and the proposed fix with its two test cases in a clone.
- A stray `it.only` in a clone: exit 1, "Unexpected .only modifier". Without this setting round 1 saw exit 0.
- In a clone: `db:migrate` applied both files, a second run applied nothing, `db:reset` rebuilt. `db:reset` with `DATABASE_URL` set refused, exit 1.
- `npm run verify` with `DATABASE_URL` on a closed port: exit 1, `FAIL test`, the other three PASS, names `npm run db:up`, password not shown.
- `docker port`: `127.0.0.1:5433` only.
- `main` moved by 24 commits, which touch `intents/2-…` to `intents/10-…` only; a trial merge has no conflict.

Carried from earlier rounds, for files unchanged since: the trigger behaviour under concurrency, the extra lint samples and the `.env` check (round 2); the lockfile and licence check, the kit gates compared with `main`, and AC12 (round 1).

On trust: the npm version facts in the spec.

Coordinator:
- **Coordinator, re-run:** `npm run verify` alone in the worktree at `1a5bb5c`: exit 0 in 133 s, four PASS lines, 181 product and 712 kit tests, none failed or skipped. Matches.
- **Coordinator, re-run:** `npm run check:intent`: the one expected error, 42 files, 5085 lines. Matches.
- **Coordinator, re-run:** all 34 surviving mutants, in three scratch clones at `1a5bb5c`: 34 survived. Matches. Each ran against the same groups of checks as in the reviewer's table.
- **Coordinator, re-run:** the mutants the rework had to kill: SN2, VN1, R1, R2, R3 and V-only2 were killed, by the tests named above. Matches.
- Not re-run by the coordinator: the other 13 killed mutants, the three verifies at once, and the `db:migrate` runs in F1's table.

State left behind: all mutations were in my own scratch clones and restored by copy; those clones are clean. In the worktree HEAD is still `1a5bb5c` and `git status --short` is empty. I dropped the two databases I created (`cca_a_27b56a87` and F1's `user:FAKEPW@127.0.0.1/r3probe`). No container, volume or `langfuse-*` service was stopped or changed, and nothing was committed or pushed.

# Round 2 (history)

# §1 review, round 2 — Stack and skeleton

**What changed.** The repository gets its product skeleton (PostgreSQL 16 + pgvector, migrations for ten tables, one database per worktree, lint-enforced layers, one `verify`, the kit rules and policy paths), and the rework adds the missing proofs and closes the gaps round 1 found.

**Verdict.** rework — 7 findings need rework, 1 of them your decision (F10, decided).

**You.** Nothing more to decide: the implementer fixes F1–F4, F7, F8 and F10, then `/review` runs again (`/auto 1` carries on by itself). Round 3 is the last one.

- verdict: rework
- tier: reviewed
- reviewed-commit: 85bcc6d48eadfeac19b8466adb89c1274a7531fa
- round: 2
- sampled: no
- run: auto
- live-check: owed
- diff-read: not-needed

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

# Round 1 (history)

# §1 review, round 1 — Stack and skeleton

**What changed.** The repository gets its product skeleton: a PostgreSQL 16 + pgvector server with migrations for ten tables, one database per worktree, lint-enforced layers, one `verify` that runs four checks, and the kit rules and policy paths that name them.

**Verdict.** rework — 8 findings need rework, 0 of them your decision.

**You.** Nothing to decide: the implementer fixes F1–F8, then `/review` runs again (`/auto 1` carries on by itself).

- verdict: rework
- tier: reviewed
- reviewed-commit: f0a1aa3d05d219e475650f6eb3b34222b38858e4
- round: 1
- sampled: no
- run: auto
- live-check: owed
- diff-read: not-needed

Tier: set by input 1, paths (`REVIEW-POLICY.md`, `scripts/intent-check-lib.mjs`, `eslint.config.js`, `.claude/agents/**`, `src/db/config.ts`). F1 and F2 (HIGH) would also raise it.

## Findings

Mutant names (V9, A8, …) are in the Mutants table.

**F1 · HIGH** `scripts/verify.mjs:9`, `scripts/verify-lib.mjs:19,23`, `src/cli/db.ts:13`, `src/cli/db-commands.ts:34` — no test proves that a failure reaches the exit code of `npm run verify` or `npm run db:*` (B8, B4). The code is right today. But if `process.exitCode =` is dropped from `verify.mjs` (V9), verify is green forever, and nothing notices. The same goes for a killed check (V1), a check that could not be spawned (V2), a database command that always exits 0 (E2), and a killed `docker compose` counted as success (D13).
Needs rework: add tests.
- Copy `verify.mjs` and `verify-lib.mjs` to `<tmp>/scripts/`, beside a `package.json` whose four scripts are stand-ins with one failing. Spawn it and expect exit 1. (`verify.mjs` finds its root from its own path.)
- In `runChecks`: one check killed by a signal (or a faked `null` code), and one run with a `cwd` that doesn't exist. Both must FAIL.
- Spawn `node src/cli/db.ts migrate` with `DATABASE_URL` on a closed port and expect non-zero.
- In `db.test.ts`: `status: null` from compose gives a non-zero result.

Must kill V9, V1, V2, E2, D13.

**F2 · HIGH** `src/db/admin.ts:53` (test: `src/db/admin.test.ts`, "creates a missing database once…") — nothing proves that `db:migrate` creates a missing database (B4). With the `createDatabase` call removed from `ensureDatabase`, the full verify stays green (A8). The test calls `createDatabase` itself before it looks, which hides the loss.
Needs rework: assert `listDatabases(server, name)` equals `[name]` right after the first `ensureDatabase`, before `createDatabase` is called. Must kill A8.

**F3 · MEDIUM** `src/db/migrations/0002_tables.sql:130-164` — the two triggers don't do "what one [a foreign key] would", as the comment says. B5 excepts only `edge` from "a reference to a missing row". On a throwaway database I got an `eval_case` that names a missing section in three ways:
- `UPDATE section SET id = DEFAULT`: accepted, dangling.
- `TRUNCATE section CASCADE`: accepted, dangling. A real foreign key would have cascaded to `eval_case`.
- A `DELETE` in a REPEATABLE READ or SERIALIZABLE transaction whose snapshot predates a concurrent `eval_case` insert: accepted, dangling. READ COMMITTED is correct in both orders.

Two lines are also unproven. `RETURN OLD` → `RETURN NULL` silently turns every section delete into a no-op (S-trig2-return). Dropping `FOR KEY SHARE` survives too (S-trig1-lock).
MEDIUM because no code reaches these paths yet.
Needs rework: also fire the second trigger on `UPDATE OF id`, and add a statement-level `BEFORE TRUNCATE` trigger on `section` that refuses while any eval case names a section. Test both, plus: an unreferenced section really is deleted, and a concurrent delete waits and is then rejected. Correct the comment to name the isolation limit that remains. `0002` is unmerged, so edit it in place and run `db:reset`. Must kill S-trig2-return, S-trig1-lock.

**F4 · MEDIUM** `vitest.config.ts:8-9`, `src/db/admin.ts:5` — verify goes red on correct code when parallel worktrees run it at the same time. The intent's constraint is "works … in parallel worktrees", and `CLAUDE.md` allows about three sessions. On unmodified clones:
- Three at once: 3 of 3 failed, on 30 s test and hook timeouts. `DROP DATABASE` forces a checkpoint, and the server log shows one with `sync=39.416 s`.
- Two started together: 2 of 2 failed, on the 5 s connect timeout. The message was "Cannot reach PostgreSQL … Start it with `npm run db:up`" while the server was healthy.
- One at a time: always green.

A timed-out run also leaves its throwaway database behind (B9: "dropped afterwards").
Needs rework: raise the limits. With 180 s for both Vitest timeouts and 60 s for the connect timeout, three simultaneous verifies passed 3 of 3 (product tests about 68 s each). Correct the comment beside them.

**F5 · MEDIUM** `src/cli/db.ts:9-11`, `CLAUDE.md:56` — "No `.env` file is loaded" is false for the server commands, because Docker Compose reads `.env` from the project folder. With `COMPOSE_PROJECT_NAME=other-project` and `CCA_DB_PORT=6123` in `.env`, `docker compose config` resolved to project `other-project`, volume `other-project_pgdata` and port 6123. So `db:up` and `db:down` would act on another project, and the client would still use 5433. That undoes what lines 10-11 are for, and those lines have no test either (E1).
Needs rework: set `COMPOSE_DISABLE_ENV_FILE=1` in the environment passed to docker (checked: the name and port return to `compliance-check-agent` and 5433). Build that environment in a small tested function that also drops the two `COMPOSE_*` variables and `COMPOSE_ENV_FILES` (added from the second reading). Must kill E1.

**F6 · MEDIUM** `eslint.config.js:19,48,63,71,80,85` — lint can be bypassed with ordinary code, although B11 says "Lint fails on an import that breaks either rule" and principle 1 says "no `process` or `fetch`", *Enforced*. Each of these was reported as clean:
- ``import(`../cli/db.ts`)`` with backticks, or `import('../cli/' + n)`, from `src/db/`; and the backtick form from `src/workflow/` into review.
- `global.process.env` and `global.fetch(…)` in `src/domain/` (`globalThis` is refused).
- Any import in a `.js` or `.mjs` file: `src/domain/a.mjs` importing `pg`, `src/db/g.mjs` importing cli. No other check covers such a file either: typecheck, `max-lines` and the budget all skip it.

The samples also miss parts of the rules: the type-import rule outside domain (L7), `src/review/` as an entry point (L18), the `.tsx`/`.mts` globs of the workflow and I/O blocks (L19, L21), and a `./cli/…` import from a file directly in `src/` (L23).
Needs rework: outside domain, also refuse a dynamic import whose source is not a plain string literal; add `global` to the restricted globals; extend the layer globs to `js,mjs,cjs`; add a sample for each case above. Must kill L7, L18, L19, L21, L23.

**F7 · MEDIUM** `package.json:26`, `tsconfig.json:8` — two B7 promises can be removed without anything failing: "Lint fails on any warning" (`--max-warnings 0`, P1) and "strict mode" (`"strict": true`, P4). Verify stays green without either. An unused disable comment is a real case of a warning-only report. Policy makes a removed cap a Reviewed-tier change, so it should not be able to vanish unseen.
Needs rework: assert both in `scripts/verify-lib.test.mjs`, beside the existing `package.json` assertions. Must kill P1, P4.

**F8 · MEDIUM** `src/db/schema.test.ts:120-123`, `src/db/testing.ts:26,30`, `compose.yaml` (volume mount) — three spec behaviours are right but unproven:
- A reversed range (end before start) is rejected, yet no test tries one. `end_offset <> start_offset` survives for both tables (S-section-reversed, S-citation-reversed; B5, AC5 "one test per rejected case").
- The throwaway database "is dropped afterwards" (B9). Dropping the teardown (T2) or the clean-up after a failed migration (T3) survives.
- `db:down` "keeps the data" (B2). Removing the named volume mount survives (Y4), and data would then be lost on every `down`.

Needs rework: add a reversed-range row for each table; test that `setup()` returns a teardown which removes its database, and that a failing migration removes it too; assert the `pgdata` mount in the compose tests of `config.test.ts`. Must kill S-section-reversed, S-citation-reversed, T2, T3, Y4.

**F9 · LOW** `REVIEW-POLICY.md:40` — on `main`, "model prompts" were Reviewed by meaning, wherever they are. Now the phrase is tied to `prompts/`, and the by-meaning clause keeps only "agent instructions the product ships". A prompt written inline in, say, `src/ingest/` is covered only by a generous reading. `plan.md`'s Progress says naming the paths "loosens nothing". B13 is met.
Worth a look. Restoring "model prompts and" before "agent instructions" would close it.

**F10 · LOW** `vitest.config.ts` — a stray `it.only` skips the rest of its file, and Vitest exits 0 (tried: 1 passed, 1 skipped, one of them a failing test; lint is silent). The spec's Q3 says "a skipped test must not look like a pass".
Worth a look. `allowOnly: false` closes it.

**F11 · LOW** — survivors with little behind them; no change asked: C9, C19, C20, A6, A9, A10, A12, A13, M2, D3, D6, E4, S-wf-null, S-trig1-distinct, Y5, V6, P2, P3, P6. The ones nearest to real behaviour are A10 (`db:reset` in a worktree that never migrated), A9 (a drop while a connection is open) and M2 (a second migrate waits).
Worth a look.

Nits: `DbConfig.overridden` is read only by tests. A wrong password (28P01) is reported as "Cannot reach PostgreSQL … Start it with `npm run db:up`".

## The change

- `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore` — exact-pinned toolchain and scripts, `.env*` ignored (B1, B7, B10; S1). The lockfile is generated: 190 entries, all from registry.npmjs.org with integrity hashes. One install script (`fsevents`, macOS only). Licences are MIT, Apache-2.0, ISC, BSD, BlueOak and MPL-2.0. All eight direct packages are listed with reasons in `plan.md`.
- `compose.yaml` — one pgvector server on 127.0.0.1:5433, named volume, health check over TCP (B2, B3).
- `src/db/config.ts` — turns the worktree path or `DATABASE_URL` into a connection and a database name (B3).
- `src/db/admin.ts`, `migrate.ts`, `testing.ts` — create, drop, list and reach databases; apply SQL files one transaction each; the throwaway test database (B4, B9).
- `src/cli/db.ts`, `db-commands.ts` — `up`, `down`, `migrate`, `reset` (B2, B4). The split into two files is recorded in Progress.
- `src/db/migrations/0001`, `0002` — the `vector` extension; ten tables, their constraints, two triggers (B5, B6).
- `src/domain/vocabulary.ts` — the closed lists (B12).
- `eslint.config.js`, `src/lint-rules.test.ts` — layer rules, `max-lines`, un-awaited promises, with samples (B7, B11).
- `scripts/verify.mjs`, `verify-lib.mjs` and their test — four checks side by side (B8).
- `scripts/intent-check-lib.mjs`, `size-budget-lib.mjs`, their tests, two samples in `deliver.test.mjs` — `CORE_CODE`, prompts as source, `BUDGETED` (B13).
- `REVIEW-POLICY.md`, `CLAUDE.md`, `README.md`, `OVERVIEW.md`, `docs/**`, `intents/README.md`, `sdlc.md`, the live-checker agent, a comment in `spawn-intent.mjs` — the decided stack, commands and paths (B14; `OVERVIEW.md` in the coordinator's own commit, as the plan says).

No file is without a B, an AC or a plan step.

## Read before approving

The second reading is by a fresh reviewer that saw only these hunks, the spec and the plan. It raised two objections; both are already findings (F5, F6).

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
  This is exactly B13's list. The plan gate covers everything it covered on `main`, plus prompts. Only the "core code" routing is narrower: `src/cli/`, `src/review/`, `src/ingest/`, `src/graph/`, `src/retrieve/` and `src/report/` no longer route, as the accepted spec says. All eight mutants of it were killed. Second reading: agrees: exactly B13's six paths, and other Markdown stays exempt.

- `eslint.config.js:1-88` (new file)
```js
// Lint for the product's TypeScript (src/, evals/). The kit's .mjs scripts stay
// outside: they run on Node alone and have their own tests.
// src/lint-rules.test.ts breaks each rule below on purpose: change both together.
// The layers are written down in docs/architecture.md, principles 1 and 2.
import tseslint from 'typescript-eslint';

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
    files: ['**/*.test.{ts,tsx,mts,cts}'],
    rules: { 'max-lines': 'off' },
  },
  {
    files: ['src/domain/**/*.{ts,tsx,mts,cts}'],
    rules: {
      'no-restricted-imports': domainImports(),
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'src/domain/ has no dynamic imports.' },
        { selector: 'TSImportType', message: 'src/domain/ takes types through a plain import, so that the import rule sees them.' },
      ],
      'no-restricted-globals': ['error', ...['process', 'fetch', 'globalThis'].map((name) => ({ name, message: NO_IO }))],
    },
  },
  {
    files: ['src/domain/**/*.test.{ts,tsx,mts,cts}'],
    rules: { 'no-restricted-imports': domainImports('vitest') },
  },
  {
    // Every other folder under src/ is an I/O folder.
    files: ['src/**/*.{ts,tsx,mts,cts}'],
    ignores: ['src/domain/**', 'src/workflow/**', 'src/cli/**', 'src/review/**'],
    rules: notInto('workflow|cli|review'),
  },
  {
    files: ['src/workflow/**/*.{ts,tsx,mts,cts}'],
    rules: notInto('cli|review'),
  },
);
```
  It enforces B7 and B11 for static imports, re-exports and quoted dynamic imports in TypeScript files. It is incomplete: F6 lists what gets past it. Second reading: objection, two LOW points: a dynamic import written with backticks escapes the layer rule, and `global` escapes the domain rule. Both are in F6. The rest agrees.

- `package.json:26` and `src/cli/db.ts:9-11` (the warning cap; the environment that picks the compose project)
```diff
+    "lint": "eslint --max-warnings 0 .",
```
```diff
+const env = { ...process.env };
+delete env.COMPOSE_FILE;
+delete env.COMPOSE_PROJECT_NAME;
```
  The cap is zero, as B7 asks, but no test holds it (F7). The deletions keep compose on this project's server, except when a `.env` file names another one (F5). Second reading: the lint script agrees. Objection to the environment (MEDIUM): `.env` can put back what the two lines delete, and `COMPOSE_ENV_FILES` can name another file. It is F5, with that variable added there.

- `src/db/config.ts:1-81` (new file)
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
  It meets B3. The credential is a development default for a port bound to 127.0.0.1, and a malformed `DATABASE_URL` never reaches the output (test "keeps an unparsable DATABASE_URL…", mutant C14 killed). 19 of 21 numbered mutants ran against its own test file or the database tests; the survivors C9, C19 and C20 are harmless (F11). Second reading: agrees: the longest name with the test suffix is exactly 63 characters, and no error echoes the URL.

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
  Names every path B13 asks for and keeps the by-meaning net, with one small gap (F9). Second reading: agrees: every B13 path is there and the by-meaning list remains.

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

- owed: rule 1 (`src/cli/`, `compose.yaml`) and rule 3 (a real install and a real server; Not checked, items 1-3)
- Setting: a fresh clone of the branch outside the repo, with its push URL set to `DISABLED`; `DATABASE_URL`, `CCA_DB_PORT` and `COMPOSE_*` unset. The server on 127.0.0.1:5433 is shared, so no other session may run verify meanwhile. Never touch the `langfuse-*` containers, and never use `down -v`.
- steps:
  1. [agent] In the clone → `npm run setup:worktree`, `npm run db:up`, `npm run db:migrate`, `npm run verify`, printing the exit code after each — you should see: all exit 0; migrate prints `cca_<folder>_<hash>: applied 0001_vector, 0002_tables`; verify ends with four PASS lines.
  2. [agent] Then `npm run db:migrate` again — you should see: `<database>: nothing to apply`, exit 0.
  3. [agent] `docker exec compliance-check-agent-db-1 psql -U cca -d postgres -Atc "select datname from pg_database"` before and after a `npm run verify` — you should see: the same list, with no `_test_` name left over.
  4. [agent] Insert a device: `docker exec compliance-check-agent-db-1 psql -U cca -d <the clone's database> -c "insert into device(name,class,is_active,has_software,is_sterile,version) values('x','IIb',true,true,false,'1')"`. Then `npm run db:down`, `npm run db:up`, and `select count(*) from device` the same way — you should see: count 1, so the data survived.
  5. [agent] `npm run db:reset`, then the same count — you should see: exit 0, both migrations applied again, count 0, and every other `cca_…` database still listed.
  6. [agent] `docker port compliance-check-agent-db-1` — you should see: only `5432/tcp -> 127.0.0.1:5433`, no `0.0.0.0` or `[::]`.
  7. [agent] `DATABASE_URL=postgres://cca:x@127.0.0.1:<closed port>/x npm run verify` — you should see: non-zero exit, a message naming `npm run db:up`, `FAIL test`, and the other three still reported PASS.
  8. [agent] `DATABASE_URL=postgres://cca:x@127.0.0.1:<closed port>/x npm run db:reset` — you should see: a refusal naming `DATABASE_URL`, exit 1.
  9. [agent] In a second clone without `node_modules`, `npm run test:kit` — you should see: 0 failures, exit 0.
  10. [agent] In the first clone, write `.env` with `COMPOSE_PROJECT_NAME=other-project`, run `npm run db:up`, then `docker ps`; delete `.env` — you should see: no `other-project` container. Only after F5 is fixed; before that it would start one.
  11. [owner only — machine state outside the repo] Quit Docker Desktop, run `npm run db:up`, then start Docker again — you should see: "Docker isn't running. Start Docker Desktop, then run `npm run db:up` again.", exit 1.

## Not checked

- `npm ci` in a fresh clone. I reused the worktree's `node_modules` through links, so AC1's first step is the live check's.
- `db:up` and `db:down` were never run (told not to run `db:down`). Whether data survives a `down` is unproven (F8, step 4).
- Docker Desktop stopped, or docker missing, on a real machine. Only faked in tests.
- Linux and macOS. The posix branch of `databaseName` is covered by unit tests only.
- Known vulnerabilities in the dependencies: no audit was run, and the spec leaves a scan out of scope.
- DBOS, the AI SDK, zod and OpenTelemetry with this toolchain: not installed yet (the spec's own weak point).
- `NOT NULL` on ordinary columns is untested apart from one sampled mutant (S-wf-null). B5 does not list these.
- The fixes proposed in F1, F3, F6, F7 and F8 were not tried. F4's limits and F5's variable were.

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass; divergences recorded in Progress; no unplanned scope |
| 2 | Type check | pass (PASS) |
| 3 | Behaviour against the spec | findings (3: F3, F5, F6) |
| 4 | Tests prove the behaviour | findings (6: F1, F2, F3, F6, F7, F8) |
| 5 | Conventions | findings (1: F4). No model call or external API in the suite; no secrets |
| 6 | Numbers in prose | pass; "more than the default 5 s" not re-measured |
| 7 | Documentation | findings (1: F5, `CLAUDE.md:56`); AC13 holds by search |
| 8 | Guardrails and hygiene | pass; lint clean, cap 0, no disable comment in `src/`; SQL names are escaped, values parameterised |
| 9 | Repository footguns | pass (the list is empty). Candidate: a test that performs the step it is meant to prove (F2) |
| 10 | Architecture | pass; modules match "Where this goes"; two exceptions recorded with a test each; no `konmari.md` yet |

**Do the tests prove the behaviour?** Mostly. Every constraint, foreign key, list, port rule and core path has a test that fails for the right reason. They don't prove exit codes, database creation, clean-up, or two of B7's settings.

**What can drop or write to a database**
- Only `db:reset`, the Vitest setup and teardown, and two test files drop anything.
- `reset` drops this worktree's own name and names of the exact form `<own>_test_<8 hex>`, and refuses with `DATABASE_URL` set (D7, D8, D11 killed).
- Tests create and drop only `<own>_test_<random>`. With `DATABASE_URL` set they do so on that server, and never touch the database it names (C21 killed). A `?database=` in the URL does not redirect them (checked in the driver's parser).
- `db:migrate` writes to whatever `DATABASE_URL` names, by design (B3).

**Can verify be green when a check failed, crashed or never started?** Not today, by reading and by a closed-port run. The proof is missing (F1). A stray `.only` is the one real way (F10).

**Is a kit gate weaker than on main?**
- `CORE_CODE` and `BUDGETED` are narrower exactly as B13 says, and the plan gate is wider.
- No sample became vacuous: those left outside core (`web/…`, `src/engine/…` in `intent-check-named.test.mjs`) never depended on it.
- Two exclusion cases (pytest, Go) left with their patterns, replaced by "not budgeted" cases for the same languages.

**Acceptance criteria**
- Met: AC2, AC3, AC4, AC6, AC8, AC9, AC10, AC11, AC12, AC13, AC14.
- Partly met: AC5 (reversed range, F8), AC7 (F6, F7).
- AC1: live check.

## Type check

```
type-check: PASS (intent 1, feature)
  note:  39 file(s), 4663 line(s) changed outside intents/.
exit: 0
```

`npm run sdlc:scan -- --sample-due auto --exclude 1`: `sample-due auto: nth approved auto change = 1, every 3, sampled: no`

## Mutants

167 valid mutants, 127 killed, 40 survived. Each file was asserted changed before the run. "Survived" means the full `npm run verify` was green on it. The targeted runs were in the worktree, one at a time; the full runs were in scratch clones of the same commit. Five full runs failed only on F4's timeouts and were repeated alone (A12, A13, M2, P2, Y4). For V9 the PASS lines were read as well, since its exit code proves nothing.

**Survivors a rework must kill (21)**

| Mutant | File | Change | Result |
| --- | --- | --- | --- |
| V9 | `scripts/verify.mjs:9` | `process.exitCode = await` → `await` | survived (F1) |
| V1 | `scripts/verify-lib.mjs:23` | `done(code === 0)` → `done(!code)` | survived (F1) |
| V2 | `scripts/verify-lib.mjs:19` | `done(false)` → `done(true)` | survived (F1) |
| E2 | `src/cli/db.ts:13` | `process.exitCode = await` → `await` | survived (F1) |
| D13 | `src/cli/db-commands.ts:34` | `.status ?? 1` → `.status ?? 0` | survived (F1) |
| A8 | `src/db/admin.ts:53` | `await createDatabase(url, …)` removed | survived (F2) |
| S-trig2-return | `0002_tables.sql:159` | `RETURN OLD;` → `RETURN NULL;` | survived (F3) |
| S-trig1-lock | `0002_tables.sql:141` | ` FOR KEY SHARE` removed | survived (F3) |
| E1 | `src/cli/db.ts:11` | `delete env.COMPOSE_PROJECT_NAME;` removed | survived (F5) |
| L7 | `eslint.config.js:20` | `TSImportType Literal[…]` selector line removed | survived (F6) |
| L18 | `eslint.config.js:81` | `'src/review/**'` removed from `ignores` | survived (F6) |
| L19 | `eslint.config.js:85` | workflow glob → `src/workflow/**/*.ts` | survived (F6) |
| L21 | `eslint.config.js:80` | I/O glob → `src/**/*.ts` | survived (F6) |
| L23 | `eslint.config.js:8` | `^\\.{1,2}/` → `^\\.\\./` | survived (F6) |
| P1 | `package.json:26` | `--max-warnings 0` removed | survived (F7) |
| P4 | `tsconfig.json:8` | `"strict": true` → `false` | survived (F7) |
| S-section-reversed | `0002_tables.sql:44` | `end_offset > start_offset` → `<>` | survived (F8) |
| S-citation-reversed | `0002_tables.sql:108` | `end_offset > start_offset` → `<>` | survived (F8) |
| T2 | `src/db/testing.ts:30` | `return drop;` removed | survived (F8) |
| T3 | `src/db/testing.ts:26` | `await drop();` in the catch removed | survived (F8) |
| Y4 | `compose.yaml` | the service's `volumes:` and `- pgdata:…` lines removed | survived (F8) |

**Survivors with no change asked (19, F11)**

| Mutant | File | Change |
| --- | --- | --- |
| C9 | `config.ts` | `encodeURIComponent(database)` → `database` in `withDatabase` |
| C19 | `config.ts` | slug's `.toLowerCase()` removed (matters on posix only) |
| C20 | `config.ts` | `decodeURIComponent` removed for `DATABASE_URL`'s database |
| A6 | `admin.ts` | `'23505'` removed from `ALREADY_THERE` (a race) |
| A9 | `admin.ts` | ` WITH (FORCE)` removed |
| A10 | `admin.ts` | `IF EXISTS` removed |
| A12, A13 | `admin.ts` | `escapeIdentifier` removed in CREATE; in DROP |
| M2 | `migrate.ts` | `advisoryLockMode: 'wait'` removed |
| D3 | `db-commands.ts` | `info.status !== 0 \|\| ` removed (the empty-version check covers it) |
| D6 | `db-commands.ts` | the "applied …" message → "nothing to apply" |
| E4 | `db.ts` | `=== 'ENOENT'` → `=== 'NOPE'` |
| S-wf-null | `0002_tables.sql` | `workflow_id text NOT NULL` → `text` |
| S-trig1-distinct | `0002_tables.sql` | `DISTINCT` removed |
| Y5 | `compose.yaml` | image `pg16` → `pg17` |
| V6 | `verify-lib.mjs` | `'close'` → `'exit'` |
| P2 | `package.json` | `vitest run` + `--passWithNoTests` |
| P3 | `package.json` | `npm ci` → `npm install` |
| P6 | `tsconfig.json` | `erasableSyntaxOnly` removed |

**Killed (127)**

| Mutants | Change | Killed by |
| --- | --- | --- |
| C1 / C2 / C3 / C4 | Windows lower-casing removed / hash of basename only / `.slice(0, SLUG_LIMIT)` removed / slug regex `+` removed | `config.test.ts`: ignores case on Windows / two folders with the same name / more than 63 characters / punctuation and non-ASCII |
| C5 / C6 / C7 / C8 | `_` trim removed / `.filter(Boolean)` removed / `paths.resolve` removed / random suffix constant | `config.test.ts`: punctuation / nothing usable in the name / trailing separator / each throwaway its own name |
| C10 / C11 / C12 / C13 | port always default / `n > 65535` / `n < 1` / `isInteger` removed | `config.test.ts`: takes the port; rejects 70000 / 0 / abc and 54.3 |
| C14 / C15 / C16 / C21 | `canParse` check / "names no database" check / `DATABASE_URL` branch removed / `worktreeDatabase` taken from the URL | `config.test.ts`: the matching `resolveDbConfig` tests |
| C17 / C18 | default port 5434 / another password | the global setup fails the run |
| A2 / A5 / A11 | server statements run on `url` / `'42P04'` removed / `starts_with(…) OR true` | `admin.test.ts`: creates a missing database once… |
| A3 / A4 / T1 | the `db:up` hint removed / whole URL in the message / `assertReachable` removed from the setup | `admin.test.ts`: an unreachable server (both tests) |
| A1, A7, E3, E5 | connect timeout / the 3D000 filter / `drop` wiring / `capture` removed | lint only (unused variable): the behaviour itself is untested |
| P5 | `src` and `evals` removed from tsconfig `include` | lint, in the full verify |
| M1 | `singleTransaction: true` | `migrate.test.ts`: keeps earlier files and nothing of a failing one |
| D1, D2, D4, D16 | `--wait`; missing-docker check; empty-version check; early return removed | `db.test.ts`: db up |
| D12, D17, D15 | `down -v`; `-f compose.yaml` removed; usage returns 0 | `db.test.ts`: stops the server without removing the volume; starts the server; unknown command |
| D5, D9, D10 | `ensure` removed; `assertReachable` removed; catch returns 0 | `db.test.ts`: db migrate |
| D7, D8, D11, D14 | hex filter; leftovers; `DATABASE_URL` guard; migrate after the drop removed | `db.test.ts`: db reset |
| S-`<name>_fk` ×10 | each `CONSTRAINT … REFERENCES …` removed | `schema.test.ts`: `<table>.<column>` naming a missing row |
| S-verdict, -routing, -decision, -edited, -expected, -source, -edge-loose, -unique | that constraint removed (edge: `'mentions'` allowed) | `schema.test.ts`: the matching "the database rejects" row |
| S-verdict-extra, S-edge-cites, W1 | `'unsure'` added; the `cites` triple removed; `'partly_met'` removed from `VERDICTS` | `schema.test.ts`: lists equal the ones in src/domain |
| S-score, -low, -high, -excl | range removed; no lower bound; no upper bound; bounds excluded | `schema.test.ts`: judge score rows |
| S-section-start, -end; S-citation-start, -end | `start_offset >= 0` removed; `>` → `>=` | `schema.test.ts`: negative offset; empty range |
| S-tsv-simple, S-tsv-index, S-ext | `'simple'`; index removed; extension removed | `schema.test.ts`: search |
| S-tenant-device, S-verdict-notnull | `tenant_id` removed; verdict `NOT NULL` | `schema.test.ts`: default tenant; no verdict, score or routing |
| S-trig1, -upd, -cmp, S-trig2 | no INSERT; no UPDATE; only "none found" rejected; `WHERE false` | `schema.test.ts`: eval_case.expected_section_ids |
| Y1, Y2, Y3 | `127.0.0.1:` / project name / `-h 127.0.0.1` removed | `config.test.ts`: compose.yaml agrees with the defaults |
| L1–L6 | `workflow`, `cli`, `review` dropped from the I/O rule; `review`, `cli` from the workflow rule; `ImportExpression` selector removed | `lint-rules.test.ts`: the matching "report …" sample |
| L8–L11, L12 ×3 | `zod.*`; `..` lookahead; dynamic import; type import; `process`, `fetch`, `globalThis` removed | `lint-rules.test.ts`: the matching domain sample |
| L13, L14, L15, L16 | floating promises; max 501; test exemption; Vitest exemption removed | `lint-rules.test.ts`: un-awaited promise; over 500 lines; long test file; domain test importing Vitest |
| L17, L20, L22, L24 | `src/cli/**` not ignored; domain glob `.ts` only; nested path; recommended set removed | `lint-rules.test.ts`: entry point; `.tsx` in domain; nested I/O file; whole file fails |
| P7 | `globalSetup` removed | `migrate.test.ts`, `admin.test.ts` |
| V3, V4, V5, V7, V8 | always passed; `every` → `some`; stderr dropped; `test` removed from `CHECKS`; always 0 | `verify-lib.test.mjs`: one of four fails; a command that does not exist; runs typecheck, lint… |
| K-domain, -db, -workflow, -agent, -validate, -prompts, -source, -wide | each core folder removed; prompts not core; prompts not source; `^src/` restored | `intent-check-lib.test.mjs`: the product path rules |
| B1–B7 | `evals`; `.mts`; `.tsx`; `scripts/`; `__tests__`; test files; `.js` allowed | `size-budget-lib.test.mjs`: isBudgeted |

## Verified myself vs. taken on trust

Verified:
- `npm run verify` in the worktree, before and after the mutation work, exit 0 both times: `PASS typecheck`, `PASS lint`, `PASS test` (6 files, 132 tests), `PASS test:kit` (705 tests, 0 failed, 0 skipped). First run 2 min 54 s; later solo runs mostly 127–167 s, so "about 2 minutes" is fair.
- `npm run check:intent`: PASS, exit 0.
- Progress counts, by running the archived commits: 32, 96, 129 and 131 product tests at `2c01fbe`, `273bb7c`, `c5d6caf` and `5c7a45e`. All match.
- AC12: `npm run test:kit` in a clone without `node_modules`: 705 pass, exit 0.
- AC9: verify with a closed port: exit 1, names `npm run db:up`, the other three PASS. `db:migrate` against it exits 1. `db:reset` with `DATABASE_URL` refuses, exit 1.
- AC14: `docker port` shows `127.0.0.1:5433` only.
- F3's three routes, F4's runs (3 of 3 and 2 of 2 failed; 3 of 3 passed with raised limits), F5 by `docker compose config`, F6 by linting samples, F10 by a throwaway test file.
- AC13: the remaining `§1` mentions outside `intents/1-*`, the brief and tests are history or the dated grid. None leaves a decision to §1.

Coordinator:
- **Coordinator, re-run:** `npm run verify` alone in the worktree at `f0a1aa3`: exit 0 in 178 s, four PASS lines, 132 product and 705 kit tests, none failed or skipped. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 39 files, 4663 lines. Matches.
- **Coordinator, re-run:** all 40 surviving mutants, in three scratch clones: 40 survived. Matches. Each ran against the checks that can see its file (typecheck, lint and all product tests; `verify-lib.test.mjs` for `scripts/verify*`; both for `package.json` and `tsconfig.json`), not the whole kit suite, whose other tests don't read those files.
- Not re-run by the coordinator: the 127 killed mutants and the scenarios behind F3 to F6 and F10.

Mutated and restored: 11 tracked files in the worktree, by copy. `git status --short` is empty and HEAD is still `f0a1aa3`. My clones' leftover test databases, and one of this worktree's left by mutant T2, are dropped. I stopped only my own processes. No container, volume or `langfuse-*` service was touched. Nothing was committed or pushed.

On trust: the implementer's fresh-clone run of live-check steps 1 to 4; that creating a database took over 5 s under load; the npm version facts quoted in the spec.
