<!-- generated-by: compliance-check-agent/build-plan@0.5.0 -->
# §1 plan — Stack and skeleton

Intent: [intent.md](intent.md) · Spec: [spec.md](spec.md)

Approved before any code exists. If the plan turns out wrong mid-execution,
stop, fix the plan, and re-approve — don't push through.

## Decisions

What you decide: nothing open: approve or say what to change.

### Gaps

None.

### Weak points

- **Shipping needs an install on `main`.** `npm run deliver` runs verify in the
  main checkout after the merge, and that checkout has no `node_modules`. Ship
  §1 with `SDLC_SHIP_VERIFY="npm run setup:worktree && npm run verify"`. Any
  later intent that changes dependencies needs the same; `CLAUDE.md` will say so.
- The migrations have not been tried on a live database: Docker's engine was off
  when this was written. Versions, lint rules and direct running were tried in a
  scratch folder (see Verified).
- A killed test run can leave its throwaway database behind. `db:reset` removes
  this worktree's leftovers.

### Answers and amendments

None.

## Goal

A fresh clone gets installed dependencies, a migrated Postgres 16 + pgvector
database and one `npm run verify` that covers product and kit. The stack, layers
and policy paths are written down, and lint, tests or the kit enforce them.

## Risks

- **Tests that pass whatever the code does.** Constraint tests must assert the
  Postgres error code and the constraint's name, not merely "it threw". Lint-rule
  tests assert the rule id.
- **The kit's own tests use paths that narrowing changes.** They use
  `src/core/…` as core code, and budget `.py`, `.go` and `server/` files. Move
  the samples to paths that still mean the same thing; don't delete cases to get
  to green. Some "no route" cases would pass vacuously on a path that is no
  longer core.
- **Deleting the wrong database.** `db:reset` and test clean-up drop only names
  derived from this worktree, and reset refuses with `DATABASE_URL` set.
- **Two servers.** Without a fixed Compose project name, each worktree folder
  would start its own container on the same port.
- **False readiness.** The Postgres image briefly runs a socket-only server while
  it initialises, so the health check must use TCP (`pg_isready -h 127.0.0.1`).
- **Windows:** `npm` is `npm.cmd` and needs a shell; git checks files out with
  CRLF; drive-letter case varies between shells.

## Verified against the codebase

Re-read on `main` at `9369cf2`.

- `scripts/intent-check-lib.mjs:182` — `CORE_CODE = [/^src\//]` (S6)
- `scripts/intent-check-lib.mjs:190` — `isSource` excludes every `.md` (S6)
- `scripts/intent-check-lib.test.mjs:31,32,125,151,164,244,423,424` — samples
  under `src/core/` (S6)
- `scripts/size-budget-lib.mjs:30,33` — `BUDGETED`, `BUDGET_EXCLUDE` (S6)
- `scripts/size-budget-lib.test.mjs:24` — budgets `server/`, `tools/`, `app/`,
  `.py` and `.go` samples (S6)
- `scripts/spawn-intent.mjs:89` — spawn runs `npm run setup:worktree` if defined (S1)
- `scripts/deliver.mjs:218` — `SDLC_SHIP_VERIFY || 'npm run verify'`, with a shell (S7)
- `package.json` — `verify` is `npm run test:kit`; no dependency (S1, S5)
- Placeholder wording: `CLAUDE.md:12,33,171,179`, `OVERVIEW.md:19` and its
  "Next", `README.md:8`, `REVIEW-POLICY.md:31,40,55,95`, `sdlc.md:201`,
  `intents/README.md:33,60`, `docs/architecture.md:15-28`,
  `docs/sdlc-grid.md:21,31,37`, `package.json:6`, `scripts/spawn-intent.mjs:8`,
  `scripts/intent-check-lib.mjs:173`, `scripts/size-budget-lib.mjs:24`,
  `.claude/agents/compliance-check-agent-live-checker.md:36` (S7)
- Tried in a scratch folder with the versions in S1: install, `tsc`, running a
  `.ts` file with plain `node`, and `ESLint.lintText` reporting an un-awaited
  promise, a forbidden import, a dynamic import and an over-long file (S1, S4)
- Docker Hub lists the tag `pgvector/pgvector:0.8.7-pg16` (S2)

## Where this goes

- **Modules touched:** `scripts/intent-check-lib.mjs`,
  `scripts/size-budget-lib.mjs` and their tests; a comment in
  `scripts/spawn-intent.mjs`; `package.json`, `.gitignore`; the documents in S7.
- **New modules:**
  - `src/domain/vocabulary.ts`: the allowed verdicts, routings, review decisions,
    eval-case sources and edge triples.
  - `src/db/config.ts`: turns the environment and the worktree path into a
    connection, including the database name.
  - `src/db/admin.ts`: creates and drops databases, and checks that one is reachable.
  - `src/db/migrate.ts`: applies the SQL files in `src/db/migrations/`.
  - `src/db/testing.ts`: the Vitest global setup that makes and drops the
    throwaway database.
  - `src/cli/db.ts`: the `up`, `down`, `migrate` and `reset` commands.
  - `scripts/verify-lib.mjs`, `scripts/verify.mjs`: run the checks side by side
    and report each one. They use Node only, like the rest of the kit.
- **Why there:** principles 1 to 3. The lists are domain knowledge. The database
  name is infrastructure, so it stays beside the connection.
- **Budget lines:** none.

## Subtasks

0. **Re-read.** On the branch's base, re-read every entry under "Verified against
   the codebase". Note a moved line in `## Progress`; a changed meaning stops
   (`spec or plan amendment needed`).
1. **Toolchain** (B1, B7, B10). Exact versions, with a lockfile:
   - `pg` 8.23.1: the Postgres driver; DBOS uses it too.
   - `node-pg-migrate` 9.0.1: ordered, locked migrations from SQL files.
   - dev: `typescript` 6.0.3 (the newest that `typescript-eslint` supports),
     `eslint` 10.17.0 and `typescript-eslint` 8.77.0 (lint, un-awaited promises),
     `vitest` 5.1.2 (tests), `@types/node` 22.x and `@types/pg` 8.23.1 (types).

   Add `tsconfig.json` (strict, `noEmit`, `erasableSyntaxOnly`,
   `allowImportingTsExtensions`, `verbatimModuleSyntax`), the scripts
   `setup:worktree` (`npm ci`), `typecheck`, `lint` (`--max-warnings 0`) and
   `test`, `engines.node` `>=22.18`, and `.env*` in `.gitignore`. Vitest covers
   `src/**/*.test.ts` only.
2. **Server and configuration** (B2, B3). `compose.yaml`: fixed project name
   `compliance-check-agent`, the image above, a named volume, a TCP health check,
   port `127.0.0.1:${CCA_DB_PORT:-5433}:5432`, a development password.
   `config.ts`: the name is `cca_<folder slug>_<short hash of the full path>`,
   with the path lower-cased on Windows, at most 63 characters even with the test
   suffix. `up` runs `docker compose up -d --wait`; when Docker isn't running it
   says so and exits non-zero. `down` keeps the volume.
3. **Vocabulary, migrations, database tests** (B4, B5, B6, B9, B12).
   - Each migration runs in its own transaction, under the tool's lock.
   - `0001` enables `vector`. The next one creates the ten tables with generated
     number ids and named constraints, following the spec's Interpretations.
     `section.tsv` is generated with the `english` configuration and has a GIN
     index. The embedding column is absent, with a comment pointing to step 3.
   - Edge triples allowed: device `applies_to` requirement, finding `checks`
     requirement, finding `cites` section.
   - The throwaway database is `<name>_test_<random>`, migrated once per run and
     dropped at the end. Tests isolate themselves with a rolled-back transaction.
   - `reset` drops this worktree's database and its `_test_` leftovers, then
     migrates. It refuses with `DATABASE_URL` set.
   - An unreachable server fails the whole test run and names `npm run db:up`.
4. **Lint boundaries** (B7, B11). In `eslint.config.js`: `src/domain/` imports
   only `./` siblings and `zod`, with no dynamic import and no `process` or
   `fetch`; I/O folders don't import `workflow`, `cli` or `review`; `workflow`
   doesn't import `cli` or `review`; `max-lines` 500 outside tests;
   `no-floating-promises`. Domain test files may import Vitest.
5. **One verify** (B8). `verify` runs `typecheck`, `lint`, `test` and `test:kit`
   at the same time, buffers each one's output, prints it when that check ends
   and finishes with one line per check. `test:kit` alone is unchanged.
6. **Kit rules** (B13). Narrow `CORE_CODE` and `BUDGETED` to the spec's lists.
   Make files under `prompts/` count as source whatever their extension. Update
   the kit's samples (see Risks) and run `npm run size:baseline`.
7. **Records** (B14). Write `CLAUDE.md` → "Commands" and "Architecture",
   `docs/architecture.md` principles 1, 2 and 8, the paths in `REVIEW-POLICY.md`,
   and `README.md`'s set-up section. Remove the placeholder wording listed under
   Verified, `OVERVIEW.md` excepted: the implementer may not edit it, so the
   coordinator does that in its own commit before the review. Note the
   `SDLC_SHIP_VERIFY` point in `CLAUDE.md`.

## Tests

| Test | Proves | Fails when |
| --- | --- | --- |
| `src/db/config.test.ts` | AC3; overrides by `DATABASE_URL` and `CCA_DB_PORT` | the hash, the truncation or an override is dropped |
| `src/db/migrate.test.ts` | AC2: schema created; the second run applies nothing; a bad second file leaves the first applied and nothing of its own | per-file transactions are lost |
| `src/db/schema.test.ts` | AC5, AC6, AC10: a valid row per table; each rejection by error code and constraint name; vector distance; text search; lists equal to `vocabulary.ts` | a constraint is removed or a list drifts |
| `src/db/admin.test.ts` | B9, AC9: the message names `npm run db:up`; a Vitest child process with a closed port exits non-zero | an unreachable database becomes a skip |
| `src/cli/db.test.ts` | AC4: reset refuses with `DATABASE_URL`, and nothing is dropped; the message when Docker is off (faked) | the guard is removed |
| `src/lint-rules.test.ts` | AC7: each rule reports its bad sample by rule id, and a good sample is clean | a rule is loosened |
| `scripts/verify-lib.test.mjs` | AC8: stand-in commands; one failure leaves three reported, exit non-zero | the run stops early or hides a failure |
| `scripts/intent-check-lib.test.mjs` | AC11: a `prompts/x.md` change before approval fails; each core path counts as core; an ordinary `.md` is still not code | a path is dropped |
| `scripts/size-budget-lib.test.mjs` | B13: `src/` and `evals/` TypeScript and `scripts/` `.mjs` are budgeted; tests aren't | the pattern is wrong |

## Validation

- `npm run verify` green
- `npm run check:intent` PASS (or ROUTE with a reason recorded in review.md)
- AC13: a search for `§1` outside `intents/1-*`, `docs/brief.md` and tests finds
  no sentence that leaves a decision to §1
- Live check: owed (rule 1, as §1 itself defines it, and rule 3: a real server)
  1. In a fresh clone, run `setup:worktree`, `db:up`, `db:migrate`, `verify`: all
     exit 0; a second `db:migrate` applies nothing. `agent`
  2. In a clone without `node_modules`, `npm run test:kit` passes. `agent`
  3. `docker port` shows the database on 127.0.0.1 only. `agent`
  4. With `DATABASE_URL` pointing at a closed port, `verify` exits non-zero, names
     `npm run db:up` and still reports the other three checks. `agent`
  5. With Docker Desktop stopped, `db:up` says so. `owner only — machine state
     outside the repo`

## Assumptions I made

- `CCA_DB_PORT` is the name of the port setting.
- `.env` files are ignored by git but not loaded; nothing needs one yet.
- `max-lines` leaves tests out, as the kit's size budget does.
- The kit's `.mjs` scripts stay outside ESLint and the typecheck, as today.

## Progress

<!-- The implementer appends here, one entry per phase: date, commits, what
shipped, test counts, anything that diverged from the plan. Nothing above
this line is the implementer's to edit. -->

### 2026-12-22 — subtask 0, re-read
No commit. Every "Verified against the codebase" line matched; `main` differed
from `9369cf2` only in the plan and the gate.

### 2026-12-22 — subtask 1, toolchain (efd23f0)
The listed packages at the listed versions, `@types/node` 22.20.8. `tsconfig`,
Vitest config, scripts, `engines`, `.env*` ignored. No tests yet.

### 2026-12-22 — subtask 2, server and configuration (2c01fbe)
`compose.yaml`, `src/db/config.ts`, `db:up` / `db:down`. Product tests: 32.
Divergence: the logic of `src/cli/db.ts` is in `src/cli/db-commands.ts`, so
that tests can import it without running the command. `up` passes
`-f compose.yaml` and drops `COMPOSE_FILE` / `COMPOSE_PROJECT_NAME`.

### 2026-12-22 — subtask 3, vocabulary, migrations, database tests (273bb7c)
Ten tables, `db:migrate` / `db:reset`, the throwaway database. Product tests: 96.
Divergences: `eval_case.expected_section_ids` is an array, which can't carry a
foreign key, so two triggers reject a missing section and the deletion of an
expected one (B5). `edge` has a composite primary key and no id, as the brief
lists none.

### 2026-12-22 — subtask 4, lint boundaries (c5d6caf)
Layer rules, `max-lines`, `no-floating-promises`, each with a breaking sample.
Product tests: 129. Additions: `typescript-eslint`'s recommended set; in
`src/domain/`, `globalThis` and `import('…')` types are refused too.

### 2026-12-22 — subtask 5, one verify (873bb58)
`scripts/verify.mjs` and `verify-lib.mjs`, 8 kit tests. Divergence: Vitest's
test and hook timeouts are 30 s, because creating a database took more than the
default 5 s while the other checks ran. One verify takes about 2 minutes here.

### 2026-12-22 — subtask 6, kit rules (5c7a45e)
`CORE_CODE`, `BUDGETED`, prompts as source; the baseline stays `{}`. Kit
tests: 705. Divergences: two "core code" samples in `scripts/deliver.test.mjs`
(not listed under Risks' files) moved to `src/domain/`; lint globs cover
`.tsx`, `.mts` and `.cts` as the budget does (product tests: 131); the Python
and Go exclusions left `BUDGET_EXCLUDE` with their languages.

### 2026-12-22 — subtask 7, records (de40023, b226742)
The documents in S7. Product tests: 132; kit tests: 705. The Reviewed tier
keeps a shorter "by meaning" clause beside the named paths, so that naming them
loosens nothing. `b226742` fixes a leak found on re-reading: a malformed
`DATABASE_URL` would have been printed, password included.
Run by hand in a fresh clone (not the official live check): steps 1 to 4
behaved as written; step 5 is the owner's. Left for the coordinator:
`OVERVIEW.md` still says the stack is to be confirmed by §1 (AC13).
These entries were written together at the end, not after each phase.

### 2026-12-22 — rework after review round 1 (e75e60d)
- F1: tests for the exit codes of `verify` and `db:*`; `runChecks` takes its
  `spawn`, so that a killed check can be faked.
- F2: the database is listed right after the first `ensureDatabase`.
- F3: `0002_tables.sql` edited in place (unmerged), then `db:reset`. The section
  trigger also fires on `UPDATE OF id`; a `BEFORE TRUNCATE` trigger was added.
  The comment names the limit that remains (REPEATABLE READ and SERIALIZABLE).
  New `src/db/triggers.test.ts` for the concurrent delete.
- F4: Vitest timeouts 180 s, connect timeout 60 s. A closed port still fails at
  once. Three simultaneous verifies were not repeated here.
- F5: `dockerEnv` in `db-commands.ts` drops the four `COMPOSE_*` variables,
  whatever their case, and sets `COMPOSE_DISABLE_ENV_FILE=1`.
- F6: a non-literal `import()` is refused outside `src/domain/`, `global` is
  restricted, the layer globs cover `js`, `mjs` and `cjs`.
  `docs/architecture.md` says so.
- F7: `--max-warnings 0` and `strict` are asserted.
- F8: reversed ranges, the setup's two clean-ups (`src/db/testing.test.ts`) and
  the `pgdata` mount are tested.

The 21 survivors listed in `review.md` were each applied again, and a test fails
for every one. Product tests: 175; kit tests: 711. Divergences: none from the
plan's scope. `max-lines` stays on TypeScript only, and ESLint does not read
`.jsx` files.

### 2026-12-22 — rework after review round 2
- F1: the six `npm run deliver` suite limits and the `npm run queue` one are
  180 s. No assertion changed. Three simultaneous verifies were not repeated.
- F2: `schema.test.ts` edits the heading of a named section. Kills SN2
  ("lets the other columns … be edited").
- F3: the comment in `0002` names "a delete, id change or truncate"; `db:reset`
  run for this worktree.
- F4: the killed-check test uses a command that would pass. Kills VN1
  ("fails a check that was killed …").
- F7: "model prompts and" is back in the by-meaning list of `REVIEW-POLICY.md`.
- F8: `allowOnly: false`; by hand, a temporary `it.only` gave exit 1. One
  assertion in `verify-lib.test.mjs` holds the setting.
- F10: `resolveDbConfig` accepts only `postgres:` and `postgresql:`. The three
  refusal cases failed before the change. Removing the condition fails them;
  removing `postgres:` or `postgresql:` fails "accepts a … URL". `CLAUDE.md`
  and `README.md` name the form.
Product tests: 181; kit tests: 712. No divergence from the plan.

### 2026-12-22 — rework after review round 3
- F1 (decided a): `DATABASE_URL` must begin `postgres://` or `postgresql://`,
  in any case, and have no unencoded `@` in its path; otherwise the same fixed
  error. The five new refusal cases failed before the change. Mutants: without
  the slashes, "refuses postgres:/h/db" fails; without the `@` rule, the
  `postgres:///…` and `postgres://u:12/…` cases; without `postgres` or
  `postgresql`, the "accepts …" cases for it; case-sensitive, the two
  upper-case scheme cases.
- F2: the `.only` comment and `allowOnly` moved above the checkpoint note.
  Removing `allowOnly` fails "fails the product tests on a stray .only".
Product tests: 190; kit tests: 712. No divergence from the plan.
