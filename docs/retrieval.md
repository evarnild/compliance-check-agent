# Retrieval: the default route and what it scores

## The default

Embeddings from `ollama:qwen3-embedding:0.6b`, no reranker. It is set in
`DEFAULT_CHOICE` in `src/domain/model-catalog.ts`.

It is the default for now because it is free and needs no key. It was chosen
before any comparison, not as the result of one.

## What it scores

One local run of `npm run eval:retrieval` on 2026-12-23, with the FlowSure 300
files:

| Stage | recall@5 | MRR |
| --- | --- | --- |
| keyword | 0.907 | 0.804 |
| vector | 0.863 | 0.838 |
| merged (keyword and vector) | 0.922 | 0.941 |

With no reranker, the merged list is the result. Its recall@5 of 0.922 misses the
target of 0.95, so the command exits 1. It is not below keyword search alone, the
other half of the target.

## What the numbers can't show

- The set is small: 17 cases with expected sections, 33 sections. One section
  found or missed moves recall@5 by 0.015 to 0.059, so a small difference between
  two routes means nothing.
- The search text (heading and body) was picked by trying it on these same cases,
  and there is no second set to confirm it.

## The comparison that has not been run

`npm run eval:retrieval -- --compare` measures every embedding model with every
reranker. It is built and tested with fakes, but has never run against Voyage or
Anthropic. Nothing is known here about how their models do, and no winner is
named.

To run it:

1. Add a payment method to the Voyage account. Without one it allows 3 requests
   and 10,000 tokens a minute, too few for the comparison.
2. Have the database up and migrated (`npm run db:up`, `npm run db:migrate`) and
   Ollama running with `qwen3-embedding:0.6b` pulled.
3. In your own terminal, not an agent's, set `VOYAGE_API_KEY` and
   `ANTHROPIC_API_KEY`.
4. Run `npm run eval:retrieval -- --compare`.

The plan expects about 0.7 million tokens and about $0.06 at list prices, of
which about $0.04 is Anthropic's; Voyage's part falls within its free allowance.
This is an estimate made before any run. The command prints what it used.

The report, in `evals/reports/`, names the winner: the highest recall@5, then
MRR, then the lowest price. Then:

- the winner becomes `DEFAULT_CHOICE`, with the tests that expect the present
  default changed to match;
- its numbers, and the date, go into this file.

The command's exit code still judges the route that was configured for that run,
not the winner. The report says whether the winner reaches the target. If no
route reaches it, what to do next is the maintainer's decision.
