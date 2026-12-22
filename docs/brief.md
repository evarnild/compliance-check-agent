# Handover: compliance-check agent prototype

> Saved on 2026-12-22 from <https://claude.ai/artifact/Xy4gP8GnmizM2fkcT6xwHJ>
> (private to its owner). This is the starting brief, not a record of decisions:
> where an accepted intent or spec differs, that wins.

This brief is for Claude Code. It describes a prototype to build in a new repository. Read all of it before you write the first intent.

## Why this exists

Eric is preparing for an engineering-manager role at a company that builds AI for medical-device compliance. Their product turns regulations and standards into structured requirements, keeps a versioned traceability graph over every artefact, and runs AI agents that check a manufacturer's documentation against those requirements. Their stack: TypeScript on Node.js, PostgreSQL with pgvector, DBOS for durable workflows, Mastra and the Vercel AI SDK, Azure OpenAI, OpenTelemetry.

The goal is a small, working prototype of one such agent, built on the same kind of stack. It must show how the agent is verified, not just that it runs. A short demo and the eval report are the deliverables.

## What the prototype does

Given a device's technical documentation and a set of applicable requirements, it produces one finding per requirement:

- a verdict: `met`, `partly_met`, `missing` or `not_applicable`
- a short reason
- the cited passages from the documentation, each with document, section and character offsets
- a judge score and a routing decision: `auto_accepted` or `expert_review`

An expert can then accept, edit or reject each finding routed to review. Every expert decision is stored and can be turned into an eval case.

## Scope

In scope:

- One fictional device (a Class IIb infusion pump called "FlowSure 300") with 4–6 short documents written for this prototype: device description, intended use, risk management summary, labelling and instructions for use, software description, clinical evaluation summary. Plant some gaps on purpose (a requirement with no evidence, one only partly covered, one not applicable).
- About 20–30 requirements, drawn from the General Safety and Performance Requirements in Annex I of EU MDR 2017/745 (EU law, public text). Store a short paraphrase of each plus its official reference, not long quotes.
- Applicability by simple, explicit rules in code (device class, active device, has software, sterile or not).
- A command-line run, plus a minimal web page for the expert review.
- An eval set and an eval report.

Out of scope:

- Real customer data, ISO or IEC standard texts (copyrighted), authentication, multi-tenancy beyond a `tenant_id` column, deployment, production hardening.

## Stack

- TypeScript, Node.js 22, strict mode
- PostgreSQL 16 with pgvector, run with Docker Compose
- DBOS Transact (TypeScript) for the workflow; checkpoints in the same Postgres
- Vercel AI SDK for model calls and structured outputs, with zod schemas. Providers: Anthropic as the default, Azure OpenAI as an option, Ollama for local runs. One config switch.
- Mastra is optional: use it only if it makes the agent or evals simpler; say why in the plan if you do
- Postgres full-text search for the keyword side (BM25-like), pgvector for the semantic side
- Vitest for tests, a separate `npm run eval` for the eval harness
- OpenTelemetry tracing to the console, or Langfuse if it is quick to add

Keep it small: no graph database. The "knowledge graph" is plain Postgres tables with typed edges.

## Data model

Use these tables or close equivalents, with migrations:

- `device` (id, name, class, is_active, has_software, is_sterile, version)
- `document` (id, device_id, title, version, sha256)
- `section` (id, document_id, heading, ordinal, text, start_offset, end_offset, embedding vector, tsv tsvector)
- `requirement` (id, source, reference, version, text_paraphrase, applicability_rule)
- `edge` (from_type, from_id, relation, to_type, to_id): device→requirement `applies_to`, finding→requirement `checks`, finding→section `cites`
- `run` (id, device_id, workflow_id, model, prompt_version, started_at, finished_at, cost_usd, status)
- `finding` (id, run_id, requirement_id, verdict, reason, judge_score, routing, status, created_at)
- `citation` (id, finding_id, section_id, start_offset, end_offset, quote)
- `review` (id, finding_id, reviewer, decision, edited_verdict, comment, decided_at)
- `eval_case` (id, requirement_id, device_id, expected_verdict, expected_section_ids, source: `seed` or `expert_review`)

## The workflow

One DBOS workflow per run, with each step as a DBOS step so a crash resumes at the last finished step and no LLM call is paid twice:

1. **Ingest:** parse the documents into sections (Markdown files are enough), store text and offsets, compute embeddings and the full-text vector. Skip unchanged documents by hash.
2. **Applicable requirements:** evaluate each requirement's applicability rule in code against the device. Store `applies_to` edges, and a `not_applicable` finding with the rule as reason for the rest.
3. **Retrieve evidence** per applicable requirement: vector top 20 plus keyword top 20, merged with reciprocal rank fusion (k = 60), then rerank to the top 5 with an LLM or a reranker. Keep retrieval scores for the eval.
4. **Check** each requirement: one bounded LLM call with the requirement and the 5 passages. The output schema includes the verdict, the reason and citations with offsets. Allow at most two tool calls to fetch more sections. Run the checks through a DBOS queue with a concurrency limit (default 4).
5. **Validate**, deterministically, in code:
   - every cited section exists and belongs to the device's documents
   - every quote matches the section text exactly at the given offsets
   - the requirement version matches
   - the schema is valid
   - `met` must have at least one citation; `missing` must have none

   A failed check marks the finding `invalid` and routes it to expert review with the reason.
6. **Judge:** a second LLM call scores from 0 to 1 whether the verdict is supported by the cited text. Use a different prompt, and a different model if available.
7. **Route:** `auto_accepted` if valid, the judge score is at least 0.8 and the verdict is not in a configurable "always review" list (default: `missing`, `partly_met`); otherwise `expert_review`.
8. **Report:** write a Markdown report per run: one table row per requirement, links to the cited sections, totals, cost and duration.

Expert review is part of the same workflow: it waits for the expert's decisions with DBOS messages or events, without holding a process. An expert edit creates an `eval_case` with source `expert_review`.

Use a workflow ID derived from the device and document hashes, so a re-submitted run doesn't run twice.

## Evals

- The seed eval set has one case per requirement for FlowSure 300, with the expected verdict and expected evidence sections, written together with the documents.
- `npm run eval` runs the workflow on the eval device and prints, then saves to `evals/reports/<date>.md`:
  - retrieval: recall@5 of the expected sections, and MRR
  - verdict: accuracy against expected, a confusion matrix, and Cohen's kappa
  - validation: share of findings that fail the deterministic checks
  - routing: share auto-accepted, and the share of auto-accepted findings that are wrong (this is the number that matters most)
  - judge: true-positive and true-negative rates of the judge against the expected verdicts
  - cost and latency per run and per requirement
- A model or prompt switch is just a config change. `npm run eval -- --compare <a> <b>` puts two runs side by side.
- Fail the eval command if auto-accepted errors exceed a threshold (default 0).

## Tracing and audit

- Every finding stores the model, the prompt version (prompts are versioned files under `prompts/`), the retrieved passages, the judge score and the review decision.
- Every step emits an OpenTelemetry span with token counts and cost.
- `npm run explain -- <finding-id>` prints the full chain: requirement → retrieval → check → validation → judge → routing → review.

## Repository layout

```
src/
  db/            migrations, queries
  ingest/        parsing, embeddings
  graph/         applicability rules, edges
  retrieve/      hybrid search, fusion, rerank
  agent/         check, judge, schemas (zod)
  validate/      deterministic checks
  workflow/      DBOS workflow and queue
  review/        minimal web page and API
  report/        run report
evals/           seed cases, harness, reports
fixtures/        FlowSure 300 documents, requirements
prompts/         versioned prompt files
```

## How to build it

If the repository is scaffolded with Eric's ai-sdlc-kit, every item below is one intent through the kit's gates: intent, spec for features, plan, build, review, deliver. Otherwise, keep the same order and write a short plan before each step.

1. Repo, Docker Compose with Postgres and pgvector, migrations, CI-free `npm run verify` (typecheck, lint, tests)
2. Fixtures: the FlowSure 300 documents, the requirements, the seed eval cases (feature, with spec)
3. Ingest and hybrid retrieval, with retrieval evals (recall@5, MRR) running first
4. Applicability rules and edges
5. The check step with the zod schema, and the validators, with unit tests for each validator
6. The judge and routing
7. The DBOS workflow, queue and idempotent workflow IDs; a test that kills the process mid-run and checks it resumes without repeating LLM calls
8. The full eval harness and report
9. Expert review page; a review edit creates an eval case
10. `explain`, tracing and cost

## Done when

- `docker compose up` and `npm run demo` run the whole pipeline on FlowSure 300 in a few minutes
- `npm run eval` produces a report, with zero auto-accepted errors on the seed set
- the crash-and-resume test passes
- every finding can be explained end to end with `npm run explain`
- the README explains the design in one page, with a diagram of the workflow

## Rules for the build

- No requirement or verdict logic in prompts that belongs in code (applicability, counting, version checks)
- Never let a finding cite text that isn't in the document; the validator is the last word
- Missing evidence is `missing`, never a guess
- Keep files small and functions pure where possible; side effects only inside DBOS steps
- Ask Eric before adding a dependency beyond the stack above

## Open questions for Eric

- Default model: Claude Sonnet, or something cheaper for the check and stronger for the judge?
- Web page or command line only for the expert review in the first version?
- Should the repo be public on his GitHub?
