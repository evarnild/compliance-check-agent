<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §3 — Ingest and hybrid retrieval, measured first

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 3, and "The workflow", steps 1 and 3

## Problem

The agent will judge each requirement from five passages. If the right passage
isn't among them, a correct model still answers `missing`, and the mistake looks
like a judgement error when it was a search error. So retrieval has to be good,
and measured by itself, before a check step is built on it.

Today nothing turns a document into sections in the database, nothing searches
them, and nobody can say how often the right passage is found. The embedding
model isn't chosen either: §1 left the vector column out so that this step could
decide from measurements.

## Outcome

- One command loads the FlowSure 300 documents, requirements and seed cases into
  the database. Running it again on unchanged documents does no work and makes no
  model call.
- For each applicable requirement the system returns five passages, by the brief's
  route: vector and keyword search, merged, then reranked. Each passage's text is
  found in its document at exactly the stored offsets.
- One command reports recall@5 and MRR against the seed cases, for keyword search
  alone, vector search alone, both merged, and merged plus reranked. The embedding
  model is chosen, and the choice and its numbers are written down.

## Constraints

- **Method** (brief → "The workflow", 3): "vector top 20 plus keyword top 20,
  merged with reciprocal rank fusion (k = 60), then rerank to the top 5 with an LLM
  or a reranker. Keep retrieval scores for the eval."
- **Tests:** no live model call. `npm run verify` needs no API key; embeddings and
  reranking are recorded or faked there. The measurement command may call models.
- **Cost:** this is the first step that spends money. Each measurement run prints
  what it cost, and unchanged text is never embedded twice.
- **Credentials:** API keys come from the environment only, and never reach the
  repository, logs, error messages or recordings.
- **Data:** only the invented fixtures are sent to a model provider.
- **Providers:** one config switch, as the brief says. A dependency or provider
  beyond its stack needs Eric's yes.
- **Database:** migrations only go forward, and §1's constraints hold.
- **Carried over from §1** (its review, round 4, F1 and F2; Eric chose to leave them
  for this step): `DATABASE_URL` accepts a database name with `@` or `#` written
  `%40` or `%23`, but the `pg` driver doesn't decode them, so `db:migrate` leaves an
  empty database behind and fails. Refuse such names with the same fixed error,
  correct the comment in `src/db/config.ts`, and test that
  `jdbc:postgresql://h/db` is refused.
- **Out of scope:** the check, the judge and routing (steps 5 and 6); applicability
  in the product (step 4); DBOS (step 7); verdict metrics and the full eval report
  (step 8); formats other than Markdown.

## Type-specific questions

### Feature
- **Users:** Eric, who needs numbers he can defend; the check step, which consumes
  the passages; whoever reads the eval report.
- **What exists today:** §1's tables, without an embedding column. §2's documents,
  requirements, cases and Markdown splitter are planned, not built.
- **Open design questions:**
  1. Which embedding models are compared, and which provider supplies them?
     Anthropic, the brief's default provider, has no embedding model of its own.
  2. Is the reranker an LLM or a dedicated model, and does it earn its cost?
  3. What result is good enough to go on, and does a worse one fail the command?
  4. What text is searched and embedded: the section body, or heading and body
     together? §1's full-text column uses the body only.
  5. What is the search query: the requirement's paraphrase as it stands, or
     something derived from it?
  6. Do offsets count characters or bytes, and in the file or in the section? §1
     left this to this step, and the later quote validator depends on it.
  7. What happens when a document changes? §1's database refuses to delete a
     section that an eval case names.
  8. Where are retrieval scores kept? No table has a place for them.

## Assumptions I made

- **It is blocked by §2,** and through it by §1: without the documents and the
  confirmed cases there is nothing to load or measure.
- **Step 4 comes later,** so this step takes "applicable" from the seed cases.
- **Cases without evidence are left out of recall and MRR.** By §2's plan that
  leaves 17 of the 24: the `met` and `partly_met` ones.
- **The numbers will be coarse.** §2 plans 34 sections, so a top 20 from each
  search covers more than half of them. The result can show that retrieval works
  here, not that it would on a full technical file.
- **This step builds a retrieval report only.** Step 8 folds it into `npm run eval`.
- **Eric supplies the API keys** and accepts a small spend for the comparison.
