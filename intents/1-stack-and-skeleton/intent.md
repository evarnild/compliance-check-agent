<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §1 — Stack and skeleton

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 1; `OVERVIEW.md` → "Next"

## Problem

The repository holds only the SDLC kit. The brief describes a compliance-check
agent built in ten steps, and none can start: there is no database to store
documents, requirements or findings in, no compiler or linter, and no product
tests. `npm run verify` proves only that the kit works.

The kit is also waiting on this step. The stack is "intended", not decided.
Core code, layers, live-check paths and Reviewed-tier paths are placeholders,
so reviews of product code have nothing specific to hold it to. Until they are
filled in, every `src/` change is reviewed at the Reviewed tier
(`REVIEW-POLICY.md` → "Prerequisites").

## Outcome

- From a fresh clone with Node 22 and Docker, the documented commands install
  the dependencies, start PostgreSQL 16 with pgvector and apply the migrations.
  Applying them a second time changes nothing.
- `npm run verify` is still one command. It runs typecheck, lint, product tests
  and the kit's tests, and fails when any of them fails.
- The stack is recorded as decided, and no "§1 decides" placeholder is left
  open: `CLAUDE.md` → "Architecture", `docs/architecture.md` principles 1 and 2,
  `CORE_CODE`, `BUDGETED`, the size baseline, the live-check paths, the
  Reviewed-tier paths, and `setup:worktree` if a worktree needs it.

## Constraints

- **Stack** (brief → "Stack"): TypeScript strict, Node.js 22, PostgreSQL 16 +
  pgvector by Docker Compose, DBOS Transact, Vercel AI SDK + zod, Vitest,
  OpenTelemetry. "Ask Eric before adding a dependency beyond the stack above";
  each dependency gets its reason in `plan.md`. No graph database.
- **Data:** no real customer data, no ISO or IEC text. No secret is committed;
  the local database password is a development default, and the port is not
  exposed beyond the machine.
- **Cost:** no model call, in the code or the tests.
- **Data model:** the brief's tables "or close equivalents, with migrations",
  with a `tenant_id` column as the only multi-tenancy.
- **Kit:** its scripts keep running on Node alone, without `npm install`, and
  its tests stay green. Narrowing `CORE_CODE` must not weaken a gate.
- **Machines:** works on Windows 11, the only registered computer, and in
  parallel worktrees without two sessions damaging each other's database.
- **Out of scope:** fixtures and seed cases (step 2), ingest, retrieval, agent,
  workflow and web page (steps 3–10), hosted CI, deployment, authentication.

## Type-specific questions

### Feature
- **Users:** Eric; the implementer, reviewer and live-checker agents, who rely
  on `verify` and on the written boundaries.
- **What exists today:** the kit, its tests, and `docs/brief.md`. No product
  code, dependency, lockfile or database.
- **Open design questions:**
  1. Does `verify` need a running database? Requiring one tests migrations
     every time; not requiring one keeps `verify` runnable without Docker, but
     must not let skipped database tests look like passed ones.
  2. What size is `section.embedding`? pgvector indexes need a fixed dimension,
     which depends on the embedding model. The brief names none, and Anthropic,
     its default provider, "does not offer its own embedding model"
     ([docs](https://platform.claude.com/docs/en/build-with-claude/embeddings)).
     Choose a model now, or leave the column to step 3's migration?
  3. Do all the brief's tables land now, or each with the step that uses it?
  4. Which migration tool, query layer and linter? The brief names none, so
     each one added needs Eric's yes.
  5. Which folders are the pure core, and which import rules enforce it?
  6. How do parallel worktrees keep their databases apart?
  7. Are DBOS, the AI SDK and OpenTelemetry installed now, or when first used?

## Assumptions I made

- **The id is 1.** `npm run queue -- --next-id` prints 2, because it counts the
  "§1" that `OVERVIEW.md` reserves for this work. No §1 folder existed.
- **"CI-free" means no hosted CI:** `verify` is a local command.
- **The skeleton has no agent behaviour:** only the structure, the database and
  enough real code and tests to prove that each check works.
- **The database schema belongs to this step,** since the brief puts
  "migrations" in step 1. How much of it is question 3.
- **The brief's stack is confirmed as it stands.** Mastra, "optional" there, is
  left out until a later step gives a reason for it.
- **The brief's other open questions don't block this:** default model, web page
  or command line for review, public repository.
