<!-- generated-by: compliance-check-agent/build-plan@0.5.0 -->
# §3 plan — Ingest and hybrid retrieval, measured first

Intent: [intent.md](intent.md) · Spec: [spec.md](spec.md)

Approved before any code exists. If the plan turns out wrong mid-execution,
stop, fix the plan, and re-approve — don't push through.

## Decisions

What you decide: nothing open: approve or say what to change.

### Gaps

None.

### Weak points

- **The build pauses once.** The models can only be chosen from real numbers, and
  you run that measurement (spec, Q5). S1 to S7 are built and tested with fakes
  first; S8 needs your report.
- **The spec's token estimate is too low.** B14 compares every candidate, which
  makes nine routes (three embedding models, each with two rerankers and none).
  That is about 0.7 million tokens, not 0.2, and about $0.06 at list prices, of
  which about $0.04 is Anthropic's. Voyage's part falls within its free allowance.
- **If no route reaches 0.95,** S8 stops and you decide (spec, Q3).
- **Taken on trust:** `rerank-3` through `@ai-sdk/voyage`, whose list ends at
  `rerank-2.5` but which passes any name on. The measurement shows it.

### Answers and amendments

- **A1.** 2026-12-23T11:10Z eric@laptop-ddhcbne9: "/auto 3, all recommended", in answer to review
  round 1 (F3 a, F4 a, F5 a, F6 a). S6 follows the spec's A1. For the price, embedding tokens are
  estimated from the texts' length (4.5 characters per token), because a rerun embeds nothing;
  reranking tokens are the counted ones. Before S8, Eric adds a payment method to the Voyage
  account: without one it allows 3 requests and 10,000 tokens a minute.
- **A2.** 2026-12-23T12:03Z eric@laptop-ddhcbne9: "/auto 3 not measured but still go to delivery". S8 shrinks to
  `docs/retrieval.md` for the present default, from a run on this computer, and the matching
  sentences in README.md and CLAUDE.md. No paid run, no change of the default, no report file.

## Goal

The FlowSure 300 set is in the database with exact offsets, each applicable
requirement gets five passages by the brief's route, and one command says how often
the right ones are among them. The models are chosen from that number.

## Risks

- **Tests that pass on anything.** Fake embeddings make vector search meaningless.
  Database tests therefore use hand-set vectors with a known order, and only keyword
  search is held to a number on the real files.
- **Offsets that drift by one,** through CRLF, a byte order mark or trimming. Tests
  compare `slice(start, end)` with the body, on both line ends.
- **A key in the output.** The SDK's errors carry the request, the headers of the
  reply and its body. Only a fixed message, the provider, the model and the HTTP
  status are printed.
- **A live call from the suite.** A setup file makes `fetch` throw and removes the
  keys, so a forgotten fake fails instead of spending money.
- **Paid twice.** Embeddings are saved per batch before the main transaction.
- **An answer leaking into the search.** Queries use the paraphrase only. Elements,
  reasons and expected sections never reach `src/retrieve/`.
- **New unique constraints** may clash with rows that §1's tests insert.

## Verified against the codebase

Re-read on `main` at `c932114`.

- `src/domain/markdown.ts:21` — `parseDocument`, the only splitter; it already strips
  a byte order mark, splits on `\r?\n`, joins with LF and trims (S1)
- `src/domain/fixture-checks.ts:53`, `src/ingest/fixtures.test.ts:72` — its callers;
  they read `title`, `sections`, `heading`, `text` and `problems` only (S1)
- `src/db/migrations/0002_tables.sql` — `section.tsv` is generated from `text`;
  `document` has no replaced mark; the triggers keep a section that a case names (S2)
- `src/db/schema.test.ts:228-240` — tests the full-text column, and that there is no
  `embedding` column on `section`, which stays true (S2)
- `src/db/migrate.test.ts:49` — lists the migrations by name (S2)
- `src/db/admin.ts:12` — `connected`, not exported (S3)
- `src/ingest/fixtures.ts:15` — `loadFixtures(root)` returns sources and problems (S3)
- `src/db/config.ts:71-81` — the `DATABASE_URL` checks and the comment to correct (S7)
- `src/db/config.test.ts:149` — accepts `%40` in a database name; this case turns
  into a refusal (S7)
- `node_modules/pg-connection-string/index.js:67` — `decodeURI(pathname)` (S7)
- `src/cli/db-commands.ts` — the pattern for a command: logic with its effects passed
  in, and a thin entry point (S6)
- `vitest.config.ts` — `globalSetup` only, no `setupFiles` yet (S4)
- `eslint.config.js` — any folder under `src/` that isn't `domain`, `workflow`, `cli`
  or `review` is an I/O folder; `src/domain/` may import only its own files and `zod`
  (S1-S6)

Read in the published packages, not in this repository (S4, S5):

- `ai` 7.1.18: `embedMany({ model, values, providerOptions, maxRetries })` gives
  `embeddings` and `usage.tokens`; `rerank({ model, query, documents })` gives
  `ranking` with `originalIndex` and `score`; `ai/test` has `MockEmbeddingModelV4`,
  `MockRerankingModelV4` and `MockLanguageModelV4`.
- `@ai-sdk/voyage` 2.0.100: `rerank` reports no usage of its own; the token count is
  in `response.body.usage.total_tokens`.
- Claude Haiku 5.5 thinks adaptively at effort `medium` by default, and takes no
  `temperature`, `top_p` or `top_k`.

## Where this goes

- **Modules touched:** `src/domain/markdown.ts`, `src/db/admin.ts`,
  `src/db/config.ts`, their tests, `vitest.config.ts`, `package.json` and the
  lockfile, `CLAUDE.md`, `README.md`, `docs/architecture.md` (the folder list).
- **New modules:**
  - `src/domain/model-catalog.ts`: the known models, their prices with a date, the
    default choice, and the cost of a number of tokens.
  - `src/domain/fusion.ts`: merges ranked lists by reciprocal rank fusion.
  - `src/domain/rerank-reply.ts`: whether a reranker's reply is a full ordering.
  - `src/domain/retrieval-metrics.ts`: recall@5, MRR, the winner rule and the target.
  - `src/domain/retrieval-report.ts`: turns a measurement into the Markdown report.
  - `src/db/migrations/0003_retrieval.sql`.
  - `src/models/providers.ts`: the only file that builds a provider or reads a key.
  - `src/ingest/embeddings.ts`: makes the embeddings that are missing, and saves them.
  - `src/ingest/load.ts`: brings the database in line with the files.
  - `src/retrieve/search.ts`: keyword and vector search in SQL.
  - `src/retrieve/rerank.ts`: orders passages with either kind of reranker.
  - `src/retrieve/retrieve.ts`: the whole route for one requirement.
  - `src/cli/ingest.ts`, `src/cli/eval-retrieval.ts`, each with its `-commands.ts`.
  - `src/testing/no-network.ts`: the test setup file.
  - `prompts/rerank-v1.md`; `docs/retrieval.md` (S8).
- **Why there:** principles 1, 3 and 9: everything that decides is pure and tested
  without a database or a model. `src/models/` is an I/O folder of its own, because
  ingest and retrieval both need it now and the check does in step 5.
- **Budget lines:** none.

## Subtasks

0. **Re-read.** On the branch's base, re-read every entry under "Verified against
   the codebase". Note a moved line in `## Progress`; a changed meaning stops
   (`spec or plan amendment needed`).
1. **Offsets and pure logic** (B2, B9-B11, B13-B15). `parseDocument` also returns the
   normalised text, and `start` and `end` per section. Fusion, metrics, the winner rule
   and the reply check. The two interpretations about offsets and lists become comments.
2. **Migration** (B3, B5-B7).
   - `document.replaced_at timestamptz`; one current document per device and title, and
     one row per device, title and hash.
   - `section.tsv` rebuilt from heading, line end and body, with its index.
   - `section.search_md5` and `requirement.query_md5`, generated: PostgreSQL can only
     generate a column from an immutable function, which `md5(text)` is.
   - `embedding (model, kind, text_md5, embedding vector(1024))`, with `kind` `document`
     or `query`, and those three as its key. The database refuses any other length.
   - unique: a requirement's source, reference and version; a device's tenant and name; a
     seed case's requirement and device.
3. **Loading** (B1, B4-B7). Under a session advisory lock: read the files and stop on
   problems; work out what changes; embed what is missing, batch by batch, each saved
   at once; then one transaction for the rest. Export a connection helper from `src/db/`.
4. **Models, keys, cost** (B7, B16-B18). Add `ai` 7.1.18, `@ai-sdk/anthropic` 4.0.127,
   `@ai-sdk/openai-compatible` 3.0.111 (Ollama's own `/v1` address) and
   `@ai-sdk/voyage` 2.0.100, pinned: the first three are the brief's stack, the last is
   Voyage's provider from the same maintainers (spec, Q1 and Q2). Names are
   `voyage:voyage-4-large`, `voyage:voyage-4-lite`, `ollama:qwen3-embedding:0.6b`; and
   `none`, `voyage:rerank-3`, `anthropic:claude-haiku-5-5`. `CCA_EMBEDDING_MODEL` and
   `CCA_RERANKER` override the default. Voyage gets `inputType` `document` or `query`;
   qwen3 gets its documented instruction in front of a query. Haiku runs at effort `low`.
   Until S8 the default is `ollama:qwen3-embedding:0.6b` with `none`: free, and it needs
   no key. The setup file blocks `fetch`.
5. **Searching and reranking** (B3, B8-B12). Keyword: the words of
   `plainto_tsquery('english', …)` joined by OR, ranked by `ts_rank`. Vector: cosine
   distance to the stored embeddings of the configured model. Both filter on the device
   and on `replaced_at IS NULL`. Ties go by title, then position. The prompt numbers the
   sections, marks them off as material, and asks for all the numbers in order; the reply
   is a `zod` schema and then goes through the pure check.
6. **Commands and report** (B1, B4, B13-B15, B17, B18). `npm run ingest` and
   `npm run eval:retrieval [-- --compare]`. The report is
   `evals/reports/retrieval-<UTC date and time>.md`. All keys that a run needs are
   checked before its first call. With `--compare`, each embedding model is searched
   once and its merged list is reranked by each reranker.
7. **`DATABASE_URL`** (B19). Refuse a database name whose `decodeURI` and
   `decodeURIComponent` forms differ. Correct the comment.
8. **The choice** (B14, B15). **Stop here and report.** The coordinator pulls the local
   model and tries that route, then stops the run for the maintainer, who runs
   `npm run eval:retrieval -- --compare` in this worktree. With the report: commit it, set
   the default to the winner, write `docs/retrieval.md` (the choice, its numbers, what
   they can't show), and update `CLAUDE.md` and `README.md`.

## Tests

- **S1:** slices equal bodies with LF, CRLF, a byte order mark, blank lines around a
  body and an emoji. Fusion against sums worked out by hand, with a section in one list
  and in both, and a tie. Recall with 1, 2 and 4 expected sections; MRR with none found.
  The winner rule decided by each of its three steps. The target just met, just missed,
  and met but below keyword search. Reply check: unknown, repeated, missing, complete.
- **S2:** each new constraint refuses its bad row by name; 1023 numbers are refused; a
  word that is only in the heading is found.
- **S3:** AC1 on the real files. A second load: no call, and no row changed (`xmin`
  compared). One section changed: only its text is embedded. Changed, removed and
  restored documents, with the cases' sections after each. A case from expert review
  survives a load. A model that fails on its second batch leaves the first batch saved and
  everything else as it was. Two loads at once.
- **S4:** unknown names, a missing key, and a provider error with a planted key in its
  headers, body and URL: the message has none of it. The cost of a known number of
  tokens. A test that a real `fetch` in the suite throws.
- **S5:** the real files reach keyword recall@5 0.90. Hand-set vectors give a known order.
  Neither search returns a replaced section or a second device's. A bad reply is asked
  for once more, then fails; a good second one counts. Only the paraphrase reaches the
  model, checked on the recorded call.
- **S6:** the output and exit code of each command, through its passed-in effects: target
  met, missed, key missing, nothing changed.
- **S7:** each of the eleven characters, `jdbc:postgresql://h/db`, and names that must still
  work (`my%20db`, `caf%C3%A9`).

## Validation

- `npm run verify` green, with no key set
- `npm run check:intent` PASS
- Live check: owed (rule 1), draft steps:
  1. [agent] `npm run db:migrate`, then `npm run ingest` twice on an empty database: the
     counts of AC1, then "nothing to do" with no model call.
  2. [agent] Change one sentence in a scratch copy of the documents and load it: one new
     version, one text embedded.
  3. [agent] Each command with a needed key missing: it stops before any call and names
     the variable.
  4. [agent] `npm run eval:retrieval` with the free local route: four stages, tokens, cost.
  5. [owner only — it needs your keys] The chosen route, if it needs one: it meets the
     target. If the committed comparison was made with the same code, that report counts.

## Assumptions I made

- **A device is known by its tenant and name,** and updated in place. The spec doesn't
  say; there is one device.
- **Requirements that left the file stay in the table.** Findings will point at them, and
  only cases decide what is measured.
- **`md5` is enough as a key** for texts we wrote ourselves; it guards against repeats, not
  against an attacker.
- **Prices are the list prices of 2026-12-23,** as linked in the spec.

## Progress

<!-- The implementer appends here, one entry per phase: date, commits, what
shipped, test counts, anything that diverged from the plan. Nothing above
this line is the implementer's to edit. -->

- **S0-S1** (2026-12-23, 62a723c): re-read on the branch base (80d53c7): no line moved. `parseDocument` returns the normalised text and each section's `start`/`end`; `fusion.ts`, `retrieval-metrics.ts`, `rerank-reply.ts`. Status set to `in-progress`. Verify green (150 s), 146 domain tests. Choices: the reply check works on 0-based positions; the metrics compare averages with a 1e-9 tolerance; of two candidates equal in recall, MRR and price, the first listed wins.

- **S2** (2026-12-23, dab1710): migration `0003_retrieval.sql` as planned, `EMBEDDING_KINDS` in `vocabulary.ts`, `src/domain/search-text.ts` (heading, line end, body). Verify green. `schema.test.ts`: the second copy of the valid eval case is now an expert review, since there is one seed case per requirement and device; no assertion or constraint loosened.

- **S3** (2026-12-23, cb16be1): `src/ingest/load.ts` and `embeddings.ts`, `src/domain/load-content.ts`, `connected` exported from `admin.ts`, the `Embedder` type in `src/models/embedder.ts`, test helpers in `src/testing/`. Verify green. Choices: every statement writes only what differs (no diff in code); paraphrases are embedded at load for all requirements, so retrieval makes no embedding call; batches of 16; `load` takes several embedders, so a comparison embeds all models before its one transaction.

- **S4** (2026-12-23, 77af938): `ai` 7.1.18, `@ai-sdk/anthropic` 4.0.127, `@ai-sdk/openai-compatible` 3.0.111, `@ai-sdk/voyage` 2.0.100, pinned. `model-catalog.ts`, `src/models/providers.ts` and `provider-error.ts`, `src/testing/no-network.ts`. Verify green. Choices: "lowest price" is the sum of the list prices per million tokens of a route's models; the provider addresses are set in code, so no shell variable (such as `ANTHROPIC_BASE_URL`) can send a key elsewhere; an unknown model name is not echoed; 5 retries, for Voyage's low rate limit without a payment method; Ollama is asked at 127.0.0.1:11434.

- **S5** (2026-12-23, bde5d1f): `src/retrieve/search.ts`, `rerank.ts`, `retrieve.ts`, `prompts/rerank-v1.md`. Verify green; keyword recall@5 on the real files is held to 0.90 by a test. Choices: the vector score is the cosine similarity; an LLM reranker gives no score, so its stage has a place and a null score; vector search fails, naming `npm run ingest`, when an embedding is missing rather than leaving the section out; 8000 output tokens at most; the reranker gets heading and body.

- **S6** (2026-12-23, 92dd3a0): `npm run ingest`, `npm run eval:retrieval [-- --compare]`, `src/report/measure.ts`, `src/domain/retrieval-report.ts`; CLAUDE.md, README.md, architecture.md. Verify green. Keyword search on the real files: recall@5 0.907, MRR 0.804. Choices: the measurement is in `src/report/`, so that no expected section reaches `src/retrieve/`; reports are named `retrieval-<date>T<time>Z.md` without colons; with `--compare` the exit code still judges the configured route, and the winner line says whether the winner reaches the target; the three models are all embedded before the one load transaction. Smoke run of both entry points without keys: each stopped before any call, naming what was missing.

- **S7** (2026-12-23, d5af659): `DATABASE_URL` is refused when `decodeURI` and `decodeURIComponent` read its database name differently; comment corrected. The 13 new cases failed before the change. Verify green. Also refused with the same fixed error: a `%` that is not UTF-8, which used to throw Node's `URIError`.

- **After S7** (2026-12-23, 4bc6adc): the reranker's reply schema asks for plain numbers; `.int()` put safe-integer bounds into the schema sent to Anthropic. Spot checks by mutation, restored by copy: without the advisory lock, and without the replaced-document filter, the tests fail. Verify green, 450 product tests, 738 kit tests. **Stopped before S8.** Beyond the plan's module list: `src/report/measure.ts`, `src/domain/{load-content,search-text,retrieval-report}.ts`, `src/models/{embedder,provider-error}.ts`, `src/cli/{model-run,model-deps}.ts`. For S8: setting another default also means updating the tests that expect `ollama:qwen3-embedding:0.6b` with `none` (`model-catalog.test.ts`, `model-commands.test.ts`, `eval-retrieval.test.ts`).

- **Rework after review round 1** (2026-12-23, 98d08a8, 8e43f56, 6b6db51, 125f1ef), per A1. Verify green: 485 product tests, 738 kit tests. 66 mutants, the review's 14 among them, all killed; three first survived and got an assertion each. The whole `--compare` ran twice against a stubbed `fetch` in a throwaway database. S8 stays open.
  - F1: tests for `measure` with several rerankers and their exact queries, the target against keyword search, "does not reach", and tokens after a failed run.
  - F2: tests for the Anthropic address, the five retries, the one transaction, the seed filter, the vector count and the empty reply (that branch is reachable: a reply cut off before any text).
  - F3: a failed reranker marks its route and is asked nothing more for that embedding model; the report and screen name it, it can't win, exit 1. Its keyword, vector and merged scores still show, and the first five of the cases it finished.
  - F4: comment on `MAX_RETRIES`, README.md and CLAUDE.md say the Voyage account needs a payment method.
  - F5: a route's price is the estimated embedding of every section and measured paraphrase plus its own reranking tokens; `listPrice` is gone.
  - F6: the report has the first five per case and route, one table per case and embedding model.
  - F7: a request whose tokens nobody counted is printed as missing from the total, also for embeddings; a reply naming an unknown position is counted from its body. A failed attempt that a retry then got past is not listed.

- **Rework after review round 2** (2026-12-23, be4d7ba), tests and `src/testing/` only. Verify green: 488 product tests, 738 kit tests. S8 stays open.
  - F14: `arrangingRanker` records the documents. For each case, the documents and the LLM's whole prompt are compared with the text built from the shipped files in the merged list's order. " EXPECTED" after each expected section, given to the ranker only and to the LLM only: both killed.
  - F11: one assertion each for `r2-cli-no-usage-in-report`, `r2-missed-cell`, `r2-case-cell` and `r2-price-other-device`; all four killed.

- **S8, as A2 shrinks it** (2026-12-23, 22bdc7b), documentation only. `docs/retrieval.md` for the present default, linked from README.md and CLAUDE.md. One local `npm run eval:retrieval`, no key set: keyword 0.907 / 0.804, vector 0.863 / 0.838, merged 0.922 / 0.941 (recall@5 / MRR), target missed, exit 1; the report was deleted. No paid run, no change of the default, no report file. Verify green: 488 product tests, 738 kit tests. `docs/architecture.md` and the code comments needed no change. AC12 is not met (A2).
