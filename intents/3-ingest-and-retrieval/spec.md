<!-- generated-by: compliance-check-agent/spec@0.5.0 -->
# §3 spec — Ingest and hybrid retrieval, measured first

Accepted intent: [intent.md](intent.md)

Written against `main` at `20bb2ee`. §1 and §2 are merged; nothing else is in
review. The behaviours are written as if every recommendation below is taken; a
line that depends on one is marked *(Q<n>)*.

The spec decides **what** gets built. It does not repeat existing sources: it
points at them and records the decisions that have no other home.

## Decisions

What you decide: nothing open; Q1-Q5 are answered below.

### Open questions

**Q1. Which embedding models are compared?** (B7, B14)
a) two from Voyage AI, `voyage-4-large` and `voyage-4-lite`, and one that runs on your computer, `qwen3-embedding:0.6b` through Ollama · b) the local one only: no account, no key · c) Voyage only
Recommend a: Anthropic has no embedding model, so this needs a provider beyond the brief's stack or a local model, and the comparison shows whether paying is worth it. It needs a Voyage account and key, and a 640 MB download. → taken: a

**Q2. Which rerankers are compared?** (B10, B14)
a) Voyage's `rerank-3` and Claude Haiku 5.5, each against no reranking · b) Claude Haiku 5.5 only · c) `rerank-3` only
Recommend a: the brief allows "an LLM or a reranker", and either may turn out not to earn its place. It needs an Anthropic key too, which step 5 needs anyway. → taken: a

**Q3. What result is good enough?** (B15)
a) recall@5 of at least 0.95, and not below keyword search alone; the command fails otherwise · b) at least 0.90 · c) no target, report only
Recommend a: keyword search alone already reaches 0.91 (see "Weak points"), so 0.90 would prove nothing about the rest. If no route reaches 0.95, the build stops and you decide. → taken: a

**Q4. What happens to a document's old version when it changes?** (B5)
a) it stays in the database with its sections, marked as replaced, and is no longer searched · b) it is overwritten
Recommend a: later findings cite sections, and an audit has to show the text as it was. The cost is one more column and a filter in every search. → taken: a

**Q5. Who runs the measurement that calls the providers?** (B14)
a) you, with one command in your own terminal, where you set the keys; the build pauses for it once, and I read the report it writes · b) an agent, after you set the keys in this session's environment and say it may call both providers
Recommend a: the keys then stay out of every agent session. It is a few minutes of your time. → taken: a

### Weak points

- **The set is small.** 33 sections and 17 cases with evidence. One missed
  section moves recall@5 by 0.015 to 0.059, so a small difference between two
  models means nothing. The report says so.
- **The top 20 hardly selects.** It covers more than half of the sections. In my
  trial, keyword search's top 20 already held every expected section. This shows
  that the route works here, not that it would on a full technical file.
- **I tuned on the test itself.** In that trial (`main` at `20bb2ee`, temporary
  tables), searching heading and body gave recall@5 0.907 and MRR 0.804; the body
  alone gave 0.828 and 0.739. B2 and B8 rest on it, and there is no second set to
  confirm them on.
- **Requiring every word finds nothing.** With PostgreSQL's usual reading of a
  sentence as "all these words", keyword search returned no section for any case.
  Hence "any of the words" in B8.
- **Taken on trust:** that Voyage serves `rerank-3` through the official package,
  whose list ends at `rerank-2.5` but accepts other names. The first call shows it.

### Answers and amendments

- 2026-12-23T09:53Z eric@laptop-ddhcbne9: "accept 3", in answer to "Do you accept all five
  recommendations, and may I record spec_accepted for §3?" — Q1 a, Q2 a, Q3 a, Q4 a, Q5 a
- **A1.** 2026-12-23T11:10Z eric@laptop-ddhcbne9: "/auto 3, all recommended", in answer to review
  round 1 (F3 a, F4 a, F5 a, F6 a). B13: the first five sections in the report. B14: a
  route that fails, and what "price" means. No code for F4: Eric adds a payment method to
  the Voyage account before the comparison.
- **A2.** 2026-12-23T12:03Z eric@laptop-ddhcbne9: "C:/Program Files/Git/auto 3 not measured but still go to delivery". §3 ships without the paid
  comparison. B14: `--compare` is built and tested with fakes, but no winner is named yet; the
  default stays `ollama:qwen3-embedding:0.6b` without a reranker. It misses Q3's target, and
  `docs/retrieval.md` says so. AC12 is not met by §3: it waits until Eric runs the comparison.

## Sources that apply

| Source | What it settles |
| --- | --- |
| `docs/brief.md` → "The workflow", 1 | "store text and offsets, compute embeddings and the full-text vector. Skip unchanged documents by hash." |
| `docs/brief.md` → "The workflow", 3 | "vector top 20 plus keyword top 20, merged with reciprocal rank fusion (k = 60), then rerank to the top 5 with an LLM or a reranker. Keep retrieval scores for the eval." |
| `docs/brief.md` → "Stack" | "Vercel AI SDK for model calls and structured outputs, with zod schemas"; "One config switch." |
| `docs/brief.md` → "Rules for the build" | "Ask Eric before adding a dependency beyond the stack above" |
| `src/db/migrations/0002_tables.sql` | "Step 3's migration adds column and index"; "Whether they count characters or bytes is fixed by step 3"; a section that an eval case names can't be deleted |
| `src/domain/markdown.ts` | the only splitter; it gives sections without offsets today |
| §1 review, round 4, F1 and F2 | the `DATABASE_URL` gap |
| [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) | Claude Haiku 5.5: $0.10 per million input tokens, $0.50 output |
| [Voyage pricing](https://docs.voyageai.com/docs/pricing) | per million tokens: `voyage-4-large` $0.12, `voyage-4-lite` $0.02, `rerank-3` $0.05; the first 200 million tokens of each are free |
| [Voyage FAQ](https://docs.voyageai.com/docs/faq) | what is sent may be used for training unless the account opts out, which needs a payment method |

## Behaviour

**Loading**

- **B1.** `npm run ingest` loads the FlowSure 300 device, documents, requirements
  and seed cases into this worktree's database. It first runs §2's checks and
  stops on any problem. Everything is written in one transaction: a failure leaves
  the database's device, documents, requirements and cases as they were.
- **B2.** A document is read as text with LF line ends and no byte order mark. Its
  hash is of that text, so that Windows and Linux checkouts agree. Each section
  stores its body and where it starts and ends in that text: `text.slice(start,
  end)` gives the body exactly.
- **B3.** What is searched, by both searches, is the heading and the body
  together. What is returned and cited is the body.
- **B4.** A second run on unchanged files writes nothing, calls no model, needs no
  key and says so.
- **B5.** A changed document becomes a new version with new sections *(Q4)*. The
  old one stays, marked as replaced, and is not searched. A document whose file is
  gone is marked the same way. When the earlier text comes back, its version is
  used again. Seed cases are pointed at the current sections in the same
  transaction, and seed cases that left the file are removed. Cases from expert
  review are never touched.
- **B6.** A requirement is known by its source, reference and version. The same
  one with other text or another rule is updated; a new version is a new row.

**Embeddings**

- **B7.** Embeddings are kept per model and text, with 1024 numbers each, which
  all three candidates supply *(Q1)*. A text that already has one for that model is
  never sent again, whichever document or requirement it belongs to. Finished
  batches are kept when a later one fails.

**Retrieval**, for one requirement and one device

- **B8.** Keyword search takes the requirement's paraphrase and finds current
  sections that contain any of its words, by English stems, best match first, at
  most 20.
- **B9.** Vector search takes the same paraphrase and finds the 20 nearest current
  sections by cosine distance. The two lists are merged by reciprocal rank fusion:
  each list gives a section 1 / (60 + its place, from 1).
- **B10.** A reranker orders the whole merged list and the first five are returned
  *(Q2)*; with reranking off, the first five of the merged list. It can only order:
  a reply that names an unknown section, names one twice or leaves one out is
  refused, asked for once more, and then fails. There is no silent fallback to the
  merged order.
- **B11.** Each passage comes with its document, heading, body, offsets, and its
  place and score in every stage it passed. Equal scores are ordered by document
  title, then position, so that a result can be repeated.
- **B12.** Only the given device's sections are searched.

**Measuring**

- **B13.** `npm run eval:retrieval` loads first (B1), then reports recall@5 and MRR
  over the 17 cases with expected sections, for keyword, vector, merged, and merged
  plus reranked. It prints them, and writes a report to `evals/reports/` with the
  models, the scores per case, the sections missed, the tokens, the cost and the
  time. For each case it also lists each route's first five sections, with the place and
  score each had in every stage *(A1)*.
  - Recall@5 for a case is the share of its expected sections among the five.
  - MRR uses the place of the first expected section in the stage's whole list, or
    0 when there is none.
  - Both are averaged over the cases, each counting the same.
- **B14.** `npm run eval:retrieval -- --compare` does it for every candidate
  *(Q1, Q2)* and names the winner by a rule fixed here, before the numbers exist:
  highest recall@5, then MRR, then lowest price: what the route's models cost for the
  measured set, that is, embedding all its texts once and the route's own reranking
  requests *(A1)*. A route whose reranker fails is marked "failed" with its fixed message
  and is asked nothing more; it can't win. The others finish, the report is written, and
  the command exits 1 *(A1)*. The winner becomes the default once
  the comparison has been run; until then `docs/retrieval.md` states the default, its numbers
  and that the comparison is still to be done *(Q5, A2)*.
- **B15.** The command exits 1 when the configured route's recall@5 is below 0.95
  or below keyword search alone *(Q3)*. `npm run verify` holds keyword search, which
  needs no model, to at least 0.90 on the real files.

**Models, keys and cost**

- **B16.** The embedding model and the reranker are set in one place, and
  environment variables can override both. An unknown name is refused, with the
  known ones listed.
- **B17.** Keys come from `VOYAGE_API_KEY` and `ANTHROPIC_API_KEY` only. When a key
  or Ollama is needed and missing, the command stops before its first call and says
  which. Keys, headers and request bodies never appear in output, errors or reports.
- **B18.** Each run prints its tokens and dollars per model, from a dated price
  list. Free allowances are not deducted, so the figure is an upper bound.

**Carried over from §1**

- **B19.** `DATABASE_URL` is refused, with the fixed error, when its database name
  contains a character that the `pg` driver doesn't decode: `@`, `#`, `/`, `?`, `:`,
  `&`, `=`, `+`, `$`, `,` or `;`. The comment in `src/db/config.ts` says so. The
  intent names `@` and `#`; the driver uses `decodeURI`, which leaves all eleven.

## Interpretations

- **Offsets count JavaScript string positions** (UTF-16 units), from 0, end
  excluded, in the document's text for a section. PostgreSQL counts an emoji as
  one, JavaScript as two, so offsets are never cut in SQL.
- **"Top 20 plus top 20"** can hold the same section twice: the merged list has 20
  to 40 entries on a large file, and at most 33 here.
- **"The top 5" is fewer** when fewer sections are found.
- **A requirement's text is the query as it stands.** Splitting it into elements
  would use the seed cases' answers.

## Acceptance criteria

- **AC1** (B1, B2, B6): after a load, the database holds the device, 6 documents,
  33 sections, 24 requirements and 24 cases, and every section's text is found at
  its offsets. *Database test on the real files, with fake embeddings.*
- **AC2** (B2): the same document with CRLF and a byte order mark has the same hash,
  sections and offsets. *Unit test.*
- **AC3** (B4, B7): a second load writes nothing and makes no model call; after one
  section changes, only its text is embedded. *Database test counting calls.*
- **AC4** (B5): a changed, a removed and a restored document behave as B5 says, and
  the cases follow. *Database tests.*
- **AC5** (B1, B7): a model failure halfway leaves the documents and cases as they
  were and keeps finished embeddings. *Database test.*
- **AC6** (B8, B12, B15): keyword search on the real files reaches recall@5 0.90,
  and never returns a replaced section or another device's. *Database tests.*
- **AC7** (B9, B11, B13): fusion, tie order, recall and MRR give hand-computed
  results. *Unit tests.*
- **AC8** (B10): each kind of bad reranker reply is asked for once more, then fails.
  *Unit tests with a fake model.*
- **AC9** (B14, B15): the winner rule and both exit codes hold. *Unit tests.*
- **AC10** (B16, B17): an unknown model, a missing key and a provider error give
  their message, and no key appears in it. *Unit tests with a planted key.*
- **AC11** (B19): each of the eleven characters is refused, and so is
  `jdbc:postgresql://h/db`. *Unit tests.*
- **AC12** (B13, B14, B18): the comparison runs against the real models, one is
  chosen, the target is met and the cost is printed. *Live check; the runs that need
  keys are the owner's (Q5).* Put off *(A2)*: §3 ships without it.
- **AC13:** `npm run verify` passes with no key set and no network call to a
  provider. *Test: the suite's models are fakes that throw on a real address.*

## Non-functional

- **Boundaries:** offsets, fusion, metrics, the winner rule and reply checks are pure
  and live in `src/domain/`. Loading and embedding live in `src/ingest/`, searching
  and reranking in `src/retrieve/`, commands in `src/cli/`. The reranking prompt is a
  versioned file in `prompts/`.
- **Data:** only the invented documents and our paraphrases leave the computer, to
  Voyage and Anthropic. Section text is passed to the model as material to rank,
  marked off from the instructions.
- **Model use:** a full comparison sends about 0.2 million tokens. At the prices
  above that is under $0.05, before any free allowance. A run on unchanged files
  sends only the reranking.
- **Autonomy:** none. The commands read, rank and report.
- **Dependencies:** `ai`, `@ai-sdk/anthropic` and `@ai-sdk/openai-compatible` (for
  Ollama) are the brief's stack. `@ai-sdk/voyage`, from the same maintainers, is
  beyond it *(Q1, Q2)*.
- **Review tier:** Reviewed. The change ships a prompt, sends text to outside
  services and reads credentials.

## Out of scope

- The check, the judge, routing and validators (steps 5 and 6), and applicability in
  the product (step 4).
- DBOS (step 7). Loading is safe to run again, which is what step 7 needs.
- Azure OpenAI, a second device, other languages, formats other than Markdown.
- Splitting long sections: the longest is 146 words.
- Documents that try to steer the reranker. B10 limits the harm to a bad order.

## Assumptions I made

- **No vector index yet.** With 33 sections PostgreSQL reads them all, which is exact
  and fast. An index gives approximate results and pays off at thousands.
- **Embeddings get a table of their own,** by model and text, in place of the
  brief's column on `section`. The brief allows "close equivalents"; a column holds
  one model at a time and would be paid for again at every change.
- **Scores go into the report, not into a table.** No run or finding exists yet to
  attach them to. Steps 5 and 7 store what a finding used.
- **"Applicable" comes from the seed cases** until step 4.
- **The four cases expected to be `missing` aren't measured:** they have no section to
  find.
- **Each worktree embeds for itself,** since each has its own database. That is about
  6,000 tokens per model.
- **Two loads at once** wait for each other.
