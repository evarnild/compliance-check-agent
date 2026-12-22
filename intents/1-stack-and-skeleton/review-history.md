<!-- generated-by: compliance-check-agent/review@0.5.0 -->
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
