<!-- generated-by: compliance-check-agent/spec@0.5.0 -->
# §1 spec — Stack and skeleton

Accepted intent: [intent.md](intent.md)

Written against `main` at `b681dee`. No other intent exists. The behaviours are
written as if every recommendation below is taken; a line that depends on one
is marked *(Q<n>)*.

The spec decides **what** gets built. It does not repeat existing sources: it
points at them and records the decisions that have no other home.

## Decisions

What you decide: nothing open; Q1-Q5 are answered below.

### Open questions

**Q1. When is the embedding model, and so the vector column's size, fixed?** (B6)
a) in step 3, whose migration adds the column and its index · b) now, by naming a model here
Recommend a: retrieval evals run first in step 3, so the choice can rest on numbers; §1 still proves that pgvector works. → taken: a

**Q2. Which of the brief's tables land now?** (B5)
a) all ten, without the embedding column · b) each with the step that first uses it
Recommend a: the brief already specifies them, and step 2 needs several to load its fixtures. The cost is some later `ALTER` migrations. → taken: a

**Q3. Does `npm run verify` need the database running?** (B8, B9)
a) yes; without it, verify fails and says how to start it · b) no; database tests move to a second command
Recommend a: `CLAUDE.md` says "Keep it **one** command", and a skipped test must not look like a pass. The cost is that every verify, even for a docs change, needs Docker running. → taken: a

**Q4. Which tools are added beyond the brief's stack?** (B4, B7, B10)
a) `pg` with plain SQL, `node-pg-migrate`, ESLint + `typescript-eslint`, on TypeScript 6.0 · b) the same database tools, with Biome on TypeScript 7.1 · c) Drizzle for queries and migrations, with a)'s linter
Recommend a: hybrid search needs hand-written SQL anyway, and DBOS already uses `pg`. `typescript-eslint` catches un-awaited promises, a real risk in workflow code, but supports TypeScript only below 6.1, so this holds back from the current 7.1. → taken: a

**Q5. Where does the pure logic live?** (B11)
a) a new `src/domain/` folder · b) spread over the brief's folders (`graph/`, `validate/`, `agent/`), marked file by file
Recommend a: one folder can be guarded by one lint rule. The brief's other folders stay, for code that does I/O. → taken: a

### Weak points

- DBOS, the AI SDK and OpenTelemetry are confirmed as the choice but not
  installed or tried here (see Assumptions). A conflict with TypeScript 6.0 or
  Node's type stripping would surface only in the step that adds each one.
- The tables follow the brief before any code uses them. Expect corrections.
- Docker's engine was not running on this computer when this was written, so
  nothing here has been tried against a live database.
- `docs/sdlc-grid.md` hopes §1 also adds "a dependency and secret check". This
  spec doesn't: neither is in the accepted intent.

### Answers and amendments

- 2026-12-22T12:43Z eric@laptop-ddhcbne9: "yes, all recommended, record spec_accepted for §1" — Q1 a, Q2 a, Q3 a, Q4 a, Q5 a

## Sources that apply

| Source | What it settles |
| --- | --- |
| `docs/brief.md` → "Stack", "Data model", "Repository layout" | the stack, the tables ("or close equivalents, with migrations"), the folders |
| `docs/brief.md` → "Rules for the build" | "Keep files small and functions pure where possible"; "Ask Eric before adding a dependency beyond the stack above" |
| `CLAUDE.md` → "Commands", "Architecture" | verify stays one command; the list of what §1 writes |
| `docs/architecture.md` 1, 2, 8 | the placeholders §1 fills: pure core, dependency direction, budgeted files |
| `REVIEW-POLICY.md` → "Tiers", "Live checks" | the paths §1 names |
| `scripts/intent-check-lib.mjs` `CORE_CODE`, `isSource` | what the gates treat as core code and as code |
| npm registry, 2026-12-22 | `typescript-eslint` 8.77.0 needs `typescript >=4.8.4 <6.1.0`; `node-pg-migrate` 9.0.1 needs `pg <9`; latest `typescript` is 7.1.2, latest 6.x is 6.0.3 |
| [Anthropic docs, embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings) | "Anthropic does not offer its own embedding model" |

## Behaviour

**Set-up and database**

- **B1.** `npm run setup:worktree` installs the locked dependencies. In a fresh
  clone it is the only step before the database commands, and `npm run spawn`
  runs it in each new worktree.
- **B2.** `npm run db:up` starts PostgreSQL 16 with pgvector through Docker
  Compose and returns once it accepts connections. It listens on 127.0.0.1
  only, on port 5433 unless configured otherwise. If Docker isn't running, it
  fails and says so. `npm run db:down` stops it and keeps the data.
- **B3.** All worktrees share that one server, and each has its own database,
  named after its folder. No command run in one worktree changes another's
  database. The connection can be overridden with `DATABASE_URL`.
- **B4.** `npm run db:migrate` creates the worktree's database if needed and
  applies the pending migrations in order, each a plain SQL file *(Q4)*. A
  second run applies nothing and succeeds. A failing migration leaves none of
  its own changes behind and exits non-zero. Migrations only go forward.
  `npm run db:reset` drops and rebuilds this worktree's database; it refuses
  when `DATABASE_URL` is set.
- **B5.** The migrations create the brief's ten tables: `device`, `document`,
  `section`, `requirement`, `edge`, `run`, `finding`, `citation`, `review`,
  `eval_case` *(Q2)*. The database itself rejects:
  - a verdict, routing, review decision, eval-case source or edge relation
    outside the brief's lists;
  - a judge score outside 0 to 1;
  - an offset range that is negative or empty;
  - a second run with the same `workflow_id`;
  - a reference to a missing row (`edge` excepted, see Interpretations).
- **B6.** The `vector` extension is enabled. `section` has a full-text column
  that the database derives from its text, with an index, but no embedding
  column yet *(Q1)*.

**Checks**

- **B7.** Typecheck covers all product TypeScript in strict mode. Lint fails on
  any warning, on an un-awaited promise, and on a product file over 500 lines
  *(Q4)*.
- **B8.** `npm run verify` runs typecheck, lint, the product tests and the
  kit's tests. It runs all four even if one fails, side by side where that is
  safe, names each result, and exits non-zero if any failed.
- **B9.** Database tests run in a throwaway database that is dropped afterwards;
  they never touch the worktree's own data. With no database reachable, verify
  fails and names `npm run db:up` *(Q3)*. It never skips them.
- **B10.** The kit's scripts and `npm run test:kit` still work without
  `node_modules`. Product code runs directly on Node 22.18 or later, with no
  build step.

**Boundaries and records**

- **B11.** `src/domain/` holds pure logic: it imports nothing outside itself
  except `zod`, once that is added *(Q5)*. Dependencies point one way: entry
  points (`src/cli/`, later `src/review/`) → `src/workflow/` → I/O folders
  (`src/db/`, later the brief's others) → `src/domain/`. Skipping a layer
  downwards is allowed. Lint fails on an import that breaks either rule.
- **B12.** The verdict, routing, decision, source and relation lists live once in
  `src/domain/`. A test fails if the database's lists differ from them.
- **B13.** The kit's rules name real paths:
  - `CORE_CODE`: `src/domain/`, `src/db/`, `src/workflow/`, `src/agent/`,
    `src/validate/` and `prompts/`;
  - files under `prompts/` count as code for the gates even when they are
    Markdown. Today `isSource` skips every `.md`, so a prompt could change
    before its plan is approved;
  - `BUDGETED`: TypeScript under `src/` and `evals/`, and the kit's `.mjs`
    under `scripts/`;
  - live check, rule 1: `src/cli/`, `src/workflow/`, `src/review/`, `compose.yaml`;
  - Reviewed tier: `prompts/`, `src/agent/`, `src/review/`, the file that reads
    credentials, and the lint configuration.
- **B14.** `CLAUDE.md`, `docs/architecture.md`, `REVIEW-POLICY.md`,
  `OVERVIEW.md` and `README.md` state the decided stack, the commands and these
  paths. No sentence still says §1 will decide something.

## Interpretations

- **`tenant_id`:** the brief wants multi-tenancy only as "a `tenant_id` column".
  It goes on `device` and `run`, with a default; other rows reach it through
  those. Requirements are shared law, so they have none.
- **`edge` ends:** they can point at different tables, so a foreign key can't
  guard them. The allowed combinations are checked instead; that both rows
  exist is for the code in step 4.
- **`finding.verdict` may be empty:** the brief stores a finding marked
  `invalid` even when the model's output breaks the schema, so there may be no
  verdict. `judge_score` and `routing` may be empty for the same reason.
- **`run.status` and `finding.status`:** the brief doesn't list their values, so
  the steps that write them will constrain them.
- **Offsets:** start is included, end is not, counted from 0. The unit
  (characters or bytes) matters only once text is parsed, so step 3 fixes it.

## Acceptance criteria

- **AC1** (B1, B2, B4): in a fresh clone, `setup:worktree`, `db:up`,
  `db:migrate` and `verify` succeed in that order. *Live check.*
- **AC2** (B4): migrating an empty database creates the schema, and a second run
  applies nothing. A broken migration leaves no trace. *Database test.*
- **AC3** (B3): two worktree paths give two database names, including paths with
  spaces, capitals or more than 63 characters. *Unit test.*
- **AC4** (B4): `db:reset` refuses when `DATABASE_URL` is set. *Test.*
- **AC5** (B5): one test per rejected case listed in B5, plus one valid row in
  every table. *Database test.*
- **AC6** (B6): a vector distance query works, and a full-text search finds an
  inserted section. *Database test.*
- **AC7** (B7, B11): for each lint rule named there, a sample that breaks it is
  reported. *Test that runs the linter on samples.*
- **AC8** (B8): with one check failing, verify still reports the other three
  and exits non-zero. *Test with stand-in commands.*
- **AC9** (B9): with an unreachable database, the product tests fail and the
  message names `npm run db:up`. *Test.*
- **AC10** (B12): the database's lists equal the ones in code. *Database test.*
- **AC11** (B13): a prompt change before plan approval fails `check:intent`, and
  each named core path counts as core. *Kit tests.*
- **AC12** (B10): `npm run test:kit` passes without `node_modules`. *Live check.*
- **AC13** (B14): no "§1 decides" wording is left outside `intents/`,
  `docs/brief.md` and test data. *Review, by search.*
- **AC14** (B2): the server can't be reached from another machine: the published
  port is bound to 127.0.0.1. *Live check.*

## Non-functional

- **Boundaries:** B11.
- **Data:** none beyond synthetic test rows. The database password is a
  development default in the repository; `.env` files are ignored by git.
- **Model use:** none, and no model provider is contacted.
- **Autonomy:** not applicable; there is no agent yet.
- **Speed:** the kit's tests alone took 107 s on this computer in one run, so
  verify's side-by-side checks should add little to that. This is a goal, not
  an acceptance criterion.

## Out of scope

- Steps 2 to 10 of the brief, including fixtures, embeddings and the `demo`,
  `eval` and `explain` commands.
- Hosted CI, deployment, authentication, down-migrations.
- A dependency or secret scan.

## Assumptions I made

- **Each stack dependency is installed by the step that first uses it.**
  Installing DBOS, the AI SDK, zod or OpenTelemetry now would add unused code
  that no test exercises.
- **One shared server, a database per worktree** (B3), rather than a container
  per worktree: less memory and no port juggling.
- **Port 5433,** to stay clear of a local Postgres on 5432 and of the worktree
  ports from 5200.
- **Row ids are database-generated numbers,** which are easy to type in
  `npm run explain -- <finding-id>`.
- **Full-text search uses English,** the language of the planned documents.
- **`verify` doesn't start Docker itself.** Starting services stays an explicit
  command.
