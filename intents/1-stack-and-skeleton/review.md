<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §1 review, round 3 — Stack and skeleton

**What changed.** The repository gets its product skeleton (PostgreSQL 16 + pgvector, migrations for ten tables, one database per worktree, lint-enforced layers, one `verify`, the kit rules and policy paths), and this rework fixes all seven of round 2's findings except for one gap in F10.

**Verdict.** rework — 2 findings need rework, 1 of them your decision (F1, decided).

**You.** Nothing more to decide: the implementer fixes F1 (option a) and F2, then one more review runs by hand, because the auto run's three rounds are used up.

verdict: rework
tier: reviewed
reviewed-commit: 1a5bb5c5ef5d208fe109cdd1011a913cb6c077bc
round: 3
sampled: no
run: auto
live-check: owed
diff-read: not-needed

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
