# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with
code in this repository.

## Project overview

compliance-check-agent: A prototype AI agent that checks a medical device's technical documentation against regulatory requirements and produces one cited, verified finding per requirement.

The repository holds the
AI-native SDLC kit (from ai-sdlc-kit, first built for heraklios) and the
product so far: the database, its migrations, the layers and the checks, and
the loading of the documents and retrieval of passages from them. Nothing judges
a requirement yet; the steps are in `docs/brief.md`.

The stack is TypeScript (strict) on Node.js 22.18 or later, PostgreSQL 16 +
pgvector, DBOS Transact, Vercel AI SDK + zod, Vitest and OpenTelemetry. Product
code runs directly on Node, with no build step. DBOS, the AI SDK, zod and
OpenTelemetry are installed by the step that first uses each.

## Commands

```
npm run setup:worktree # install the locked dependencies (npm ci); spawn runs it
npm run db:up          # start PostgreSQL 16 + pgvector (Docker Compose), 127.0.0.1:5433
npm run db:migrate     # create this worktree's database if needed, apply pending migrations
npm run db:reset       # drop and rebuild this worktree's database (refuses with DATABASE_URL set)
npm run db:down        # stop the server, keep the data
npm run ingest         # load the fixture files into this worktree's database, embedding only new texts
npm run eval:retrieval # ingest, then recall@5 and MRR of the configured route; -- --compare measures every candidate
npm run verify        # THE check before a change is done: typecheck, lint, test, test:kit
npm run typecheck     # tsc, strict, no output
npm run lint          # ESLint, fails on any warning (product code; the kit's .mjs stay outside)
npm run test          # Vitest, src/**/*.test.ts; needs db:up
npm run check:intent  # does this branch's change match its intent? (intents/README.md)
npm run size:baseline  # measure the size budget; --write rewrites scripts/size-baseline.json (a shrinking change runs it)
npm run sdlc:scan     # the evidence behind docs/sdlc-grid.md
npm run whoami        # who this clone is: <handle>@<computer> (maintainers.yml + git config compliance-check-agent.computer); -- --hash prints this clone's line to add
npm run queue         # the intent queue, generated from metadata.yml (--next-id, --json); nobody edits it
npm run inbox         # everything that waits on a maintainer, ranked, with the words that move it (--json)
npm run hold -- <id>  # take an intent over (its holder, on main and on its branch); -- --check only reports (intents/README.md, "The holder")
npm run push-branch -- <id>  # push the intent's own branch to origin: never forced, never main, never another branch; the one push an agent may make
npm run spawn -- <id> # parallel session for an intent (see "Parallel sessions")
npm run sessions      # what every worktree/session is doing (--json for data, --log for the event tail)
npm run deliver -- <id>  # merge a reviewed intent, bookkeep, push, remove worktree and branch (the /deliver skill)
npm run test:kit      # node --test over scripts/*.test.mjs
```

The kit needs Node ≥ 22 and nothing else: its scripts and `npm run test:kit`
work without `npm install`. The product needs Node ≥ 22.18, the dependencies
and Docker.

- **`verify` is one command** and runs all four checks side by side, even when
  one fails. It needs the database server: without it the product tests fail and
  name `npm run db:up`. They are never skipped. Keep it one command.
- **The database.** All worktrees share one server; each has its own database,
  named after its folder (`src/db/config.ts`). `DATABASE_URL` overrides the
  connection (a `postgres://` or `postgresql://` URL), `CCA_DB_PORT` the port (set it the same in every worktree: the
  server is shared). No `.env` file is loaded. Tests run in a throwaway database
  that is dropped afterwards. `db:down` stops the server for every worktree.
- **Models and keys.** `CCA_EMBEDDING_MODEL` and `CCA_RERANKER` override the
  default choice in `src/domain/model-catalog.ts`, which lists the known names.
  The default was not chosen by a comparison, which has not been run, and it
  misses the recall target: `docs/retrieval.md`.
  Keys come from `VOYAGE_API_KEY` and `ANTHROPIC_API_KEY` only, read in
  `src/models/providers.ts`; no `.env` file is loaded. The `ollama:` model needs
  Ollama on this computer and no key. `ingest` and `eval:retrieval` call models,
  so they are not part of `verify`, and tests can't reach the network. A command
  names what is missing before its first call. Reports go to `evals/reports/`.
  Before `eval:retrieval -- --compare`, the Voyage account needs a payment
  method: without one it allows 3 requests and 10,000 tokens a minute.
- **Migrations** are plain SQL files in `src/db/migrations/`, forward only, each
  in its own transaction. Add a new file; don't edit an applied one.
- **Shipping.** `npm run deliver` runs verify in the main checkout, which may
  lack dependencies, or hold old ones. For an intent that adds or changes them
  (§1 is the first), run it with
  `SDLC_SHIP_VERIFY="npm run setup:worktree && npm run verify"`.

## How work flows

`sdlc.md` is the step-by-step version for the owner: intent → spec → plan →
build → review → merge, and what each type requires. If it disagrees with the
rules below or with `intents/README.md` and `REVIEW-POLICY.md`, those win.

- The queue is generated, never hand-kept: `npm run queue` lists every
  intent with its status (from its branch while unmerged, else `main`).
  `OVERVIEW.md` is the short, owner-edited snapshot. Each work item's detail
  lives in `intents/<id>-<slug>/`: intent, spec (features), plan, review
  report, metadata. Read `intents/README.md` for the types, the gates and
  branch naming (`feat/2-…`, `fix/2-…`).
- No code before the plan's gate is recorded in `metadata.yml`.
- `/intent` drafts an intent, `/spec` a feature's spec, `/build-plan` a
  plan, `/review` runs `REVIEW-POLICY.md` and writes `review.md`,
  `/live-check` runs an owed live check with a fresh agent, `/grid`
  refreshes `docs/sdlc-grid.md`, `/spawn` and `/sessions` run parallel work
  (below), `/konmari <id>` tidies a reviewed change before the live check,
  `/drain` (coordinator only) runs `/auto`'s steps for every intent that can
  move, and `/deliver <id>` merges a reviewed intent when a maintainer asks
  (`REVIEW-POLICY.md` → "Merging").
- The `compliance-check-agent-implementer` agent builds an approved plan, and the
  `compliance-check-agent-reviewer` agent does the adversarial passes for `/review`, and the
  `compliance-check-agent-live-checker` agent runs an owed live check.
- `/auto <id>` (coordinator only) carries one accepted intent through the
  steps above: spec (a feature stops once, for the maintainer's `spec_accepted`),
  plan, spawn, implement, review, and rework, for at most three review
  rounds. The maintainer's `/auto <id>` is a request to record that intent's
  `plan_approved` and nothing else (`intents/README.md` → "Who edits what").
  It stops for the maintainer's questions, a "Needs decision:" finding, an
  `escalate` verdict whose report says `diff-read: needed` (the maintainer reads
  the diff; the next `/auto <id>` goes on), a spec or plan amendment, running out of rounds, the live check, a
  CRITICAL finding, any red it cannot trace, a re-check mismatch or a live check mismatch, a plan that exists unapproved, an open `blocked_by`
  blocker or a broken record (before it spawns), a ship dry-run that
  is blocked, a worktree held by another session, a fourth open session or an
  agent error, and ends at "ready:
  `/deliver <id>`"; it never ships, and never records `spec_accepted` or
  `live_checked` without the maintainer's yes; the `/auto` authorisation covers neither. A stop shows in `npm run sessions` as `auto · r<n> · <reason>`.
  A maintainer's `/drain` (or `/drain <id> …`) message is the same request for each intent whose `intent_accepted` is recorded and which is not merged at that message (narrowed to the ids the message names, if any): `auto_authorized` and `plan_approved`, that run only, recorded as `# <who>: "<the message>"`. An intent accepted later needs a new `/drain`. `/drain` (`.claude/skills/drain/SKILL.md`, coordinator only) runs `/auto`'s steps for every intent that can move, at most three runs and one heavy step at a time, and ends with `npm run inbox`: every stop that waits on a maintainer, with the words that move it. It leaves out an intent another person holds.
- An agent records a gate (`metadata.yml`) only on a maintainer's request in
  the current conversation, as `YYYY-MM-DDTHH:MMZ by-agent <handle>@<computer>`
  (the person is `npm run whoami`, never taken from a message); a subagent never
  does (`intents/README.md` → "Who edits what"). Old `YYYY-MM-DD` and
  `YYYY-MM-DD by-agent` values stay valid. Each intent has a `holder:` on
  `main`; `/spawn` and `/auto` refuse one another person holds (`npm run hold`).
- Merges into `main` are local. An agent merges, pushes, deletes a branch
  or removes a worktree only when a maintainer explicitly asks for that action
  in the current conversation, never on its own initiative, and only after
  the preconditions in `REVIEW-POLICY.md` → "Merging". One exception:
  an agent may push the intent's own branch through `npm run push-branch -- <id>`
  (never forced, never `main`, never another branch, never a raw `git push`).
  Three callers push, nobody else: `npm run spawn` once the worktree exists; the
  coordinator after each commit it makes on an intent branch (`/auto`'s run
  start, round starts, `review.md`, stops and the ship stop; `/review`'s and
  `/live-check`'s commits; the end of `/konmari`); and the implementer after
  each `## Progress` commit and its `in-review` commit. The reviewer, live
  checker and KonMari agents push nothing. A `rejected` or `refused` push stops
  the caller; `origin not reached` and `skipped` (no remote named `origin`) do
  not.
- **Never `git checkout` a branch in the main checkout.** It belongs to the
  coordinator session. Implementers and reviewers work in their own
  worktrees.
- A change owes a **live check** when `REVIEW-POLICY.md` → "Live checks"
  says so. A fresh `compliance-check-agent-live-checker` agent runs the steps
  (`/live-check <id>`, which `/auto` calls) and records evidence on a private
  page; a maintainer approves it. `live_checked: <stamp>` means "I read the
  live-check result, did the owner-only steps, and approve it", and is
  recorded, by that maintainer or by an agent on their request, before the
  merge. The agent's run is the check's evidence; the maintainer's approval
  is the gate.

## Parallel sessions

Several intents can run at once, each in its own worktree with its own
Claude Code session. One session, in the main checkout, is the
**coordinator**.

```
npm run spawn -- <id>           # worktree ../compliance-check-agent-wt/<id>-<slug> on the intent's branch,
                                # npm run setup:worktree if defined, port 5200+(id mod 100), CLAUDE.local.md brief
npm run spawn -- <id> --remove  # after merge; refuses if unmerged, dirty or holding a link
npm run sessions                # every worktree: status, gates, ±main, dirty, session state
npm run sessions -- --log 30    # the raw event tail
```

- **State lives in three places, each with one owner.** Intent status and
  gates are in `metadata.yml` on the intent's branch; `npm run sessions`
  reads it from each worktree. Git facts (ahead/behind, uncommitted files)
  come from git. What each session is doing is in
  `.git/compliance-check-agent-sessions.jsonl`, written by the hooks in
  `.claude/settings.json` on start, prompt, turn end, notification and end.
  That file is never committed, and no agent writes to it by hand. It holds
  **no prompt text**: a prompt is logged by its length only. Events are
  filed under the session's project directory, so a session that `cd`s into
  another worktree still shows as itself. A permission prompt or question
  shows as `needs you`. Claude Code's idle "waiting for your input"
  reminder shows as `idle`, but never hides a prompt still waiting on you:
  only your next prompt, the turn ending or the session ending clears it.
- **Branches are pushed while in progress.** An intent's own branch is on
  `origin` after spawn and after each coordinator write and implementer phase
  (`npm run push-branch -- <id>`, above). `npm run queue` and `npm run sessions`
  run `git fetch --prune origin` first (15 s cap; `--no-fetch` skips) and read
  `origin/<b>` beside the local branch: each intent shows its holder, `here` or
  `elsewhere`, and `unpushed`, `behind origin`, `diverged` or `stale`; the other
  computer's intents appear as `elsewhere` rows with no session detail. `/spawn`,
  `/auto` and `push-branch` refuse an intent held
  elsewhere (`npm run hold -- <id>` takes it over, through the branch).
  `npm run deliver` also deletes `origin/<b>`.
- **Only the coordinator** runs `/spawn`, `/sessions`, `/review`,
  `/live-check`, `/auto` and `/drain`, and sends "main moved, rebase" notices. A maintainer merges (or
  asks the coordinator to, per "Merging"), one branch at a time, running
  `npm run verify` on `main` after each merge.
- **A spawned session** works only on its branch and its intent. Its
  `CLAUDE.local.md` (gitignored, written by spawn) says which intent, branch
  and port it has. It never edits the queue (it is generated), never
  merges, and sets `status: in-review` when done.
- **`/spawn` launches the implementer itself** when `metadata.yml` already
  records the gate the type needs (`plan_approved` for feature/fix/refactor,
  `intent_accepted` for adjustment/experiment): a background
  `compliance-check-agent-implementer` agent working in the worktree. With a gate missing
  it hands over instead. On completion the coordinator reports and offers
  `/review`; outside an `/auto <id>` run (`.claude/skills/auto/SKILL.md`) it
  never runs it unprompted, and it never records a gate or merges.
- **A launched implementer is not a session in `npm run sessions`.** Hooks
  run per session and file events under `CLAUDE_PROJECT_DIR`, so the
  implementer files none under the worktree (its row shows `no events`) and
  the coordinator's row reflects only the coordinator's own session.
  Progress shows in the worktree's `status`, `dirty` and `ahead` columns
  (the implementer commits early), and `in-review` means it finished.
- Who the maintainers are is `maintainers.yml`; this clone's person is
  `npm run whoami`. Keep it to about three intent sessions (or launched implementers) at
  once. Merges and reviews are serial, so more sessions mostly add rebases.
- Spawned worktrees live outside the repo on purpose, so the project's
  tools never pick up a nested checkout. Each worktree installs its own
  dependencies with `npm run setup:worktree`, which spawn runs.

## Architecture

The principles, how each is checked and the recorded exceptions are in
`docs/architecture.md`; this section is the module map.

```
src/domain/     pure logic: vocabulary.ts (the domain's closed lists), the fixture
                files' forms (fixtures.ts), applicability rules (applicability.ts),
                the document splitter (markdown.ts), the cross-checks (fixture-checks.ts),
                the model catalog, rank fusion, the metrics and the retrieval report
src/db/         connection config, database admin, migrations, test set-up
src/models/     the only place that builds a provider or reads a key
src/ingest/     reads the fixture files, loads them, saves embeddings
src/retrieve/   keyword and vector search, reranking, the route for a requirement
src/report/     measures retrieval over the seed cases
src/testing/    test helpers, fake models, and the block on the network
src/cli/        entry points: db, ingest, eval-retrieval (logic in *-commands.ts)
prompts/        versioned prompts
fixtures/       the FlowSure 300 device file and six documents; requirements.json,
                24 requirements from MDR Annex I
evals/cases/    flowsure-300.json, one seed case per requirement
scripts/        the SDLC kit, and verify.mjs
compose.yaml    the database server
```

Later steps add the brief's other folders: `src/graph/`, `agent/`, `validate/`
(I/O folders), `src/workflow/`, `src/review/` (the expert's page) and the rest
of `evals/`.

- **Layers.** Entry points (`src/cli/`, later `src/review/`) → `src/workflow/`
  → I/O folders (`src/db/` and the rest) → `src/domain/`. Imports only go that
  way; skipping a layer downwards is fine. `src/domain/` imports nothing outside
  itself except `zod`. `eslint.config.js` enforces both, and
  `src/lint-rules.test.ts` proves each rule fires.
- **Pure and I/O.** Domain logic is pure functions in `src/domain/`. Model
  calls, storage and channels live in the I/O folders.
- **Fixtures.** A document is `# Title`, a `Version: x.y` line, then `##`
  sections; a case names a section by document title and heading. A verdict
  follows from the case's elements: all supported is `met`, some `partly_met`,
  none `missing`; a rule that doesn't match the device is `not_applicable`.
  `npm run verify` fails when the files stop fitting
  (`src/domain/fixture-checks.ts`). Changes under `fixtures/` and `evals/cases/`
  count as code for the gates. The documents never hint at what they leave out.
- **Lists.** Verdicts, routings, review decisions, eval-case sources and edge
  triples live in `src/domain/vocabulary.ts`. The migrations repeat them as
  check constraints, and `src/db/schema.test.ts` fails when they differ.
- **TypeScript that Node can run.** Import with the `.ts` extension, use
  `import type` for types, and no `enum`, `namespace` or parameter properties
  (`erasableSyntaxOnly`).
- **The paths the policy names:** core code is `CORE_CODE` in
  `scripts/intent-check-lib.mjs`; live-check and Reviewed-tier paths are in
  `REVIEW-POLICY.md`.

## Conventions that already apply

- Model calls and external APIs are faked or recorded in tests, never called
  live from the suite.
- No secret, token or real user data is committed, including in fixtures
  and logs.
- No new dependency arrives without a line in the intent's `plan.md` saying
  why.
