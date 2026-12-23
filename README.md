# compliance-check-agent

A prototype AI agent that checks a medical device's technical documentation against regulatory requirements and produces one cited, verified finding per requirement.

Run with the AI-native SDLC from the start.

So far there is a PostgreSQL 16 + pgvector database with its migrations,
TypeScript (strict) on Node.js, one command that checks it all, and the first
part of the agent: it loads the documents and finds the five passages for a
requirement, by keyword and vector search, merged and reranked. Model calls go
through the Vercel AI SDK. The agent is built in the steps of
[`docs/brief.md`](docs/brief.md); DBOS Transact and OpenTelemetry are added by
the step that first uses each.

The data the agent will be measured on is in the repository, all of it invented
apart from the law:

- [`fixtures/flowsure-300/`](fixtures/flowsure-300/): a fictional Class IIb
  infusion pump, FlowSure 300, and six documents of its technical file, with
  gaps planted on purpose;
- [`fixtures/requirements.json`](fixtures/requirements.json): 24 requirements
  from Annex I of EU MDR 2017/745, paraphrased, each with an applicability rule;
- [`evals/cases/flowsure-300.json`](evals/cases/flowsure-300.json): the expected
  verdict and evidence sections for each.

`npm run verify` fails when the three stop fitting together.

See [`sdlc.md`](sdlc.md) for how a change moves from intent to merge,
[`OVERVIEW.md`](OVERVIEW.md) for the snapshot, and `npm run queue` for what is
queued.

## Set-up

You need Node.js 22.18 or later and Docker. From a fresh clone:

```
npm run setup:worktree   # install the locked dependencies
npm run db:up            # start the database (127.0.0.1:5433)
npm run db:migrate       # create this checkout's database and its tables
npm run verify           # typecheck, lint, product tests, kit tests
```

`npm run db:down` stops the server and keeps the data; `npm run db:reset`
rebuilds this checkout's database from the migrations. `CCA_DB_PORT` changes the
port and `DATABASE_URL` the whole connection (a `postgres://` URL). The password in `compose.yaml` is
a development default, and the port is reachable from this machine only.

## Loading and measuring

```
npm run ingest                      # load the files; a second run does nothing
npm run eval:retrieval              # recall@5 and MRR of the configured route
npm run eval:retrieval -- --compare # every embedding model with every reranker
```

Run `npm run db:migrate` first. `CCA_EMBEDDING_MODEL` is one of
`ollama:qwen3-embedding:0.6b`, `voyage:voyage-4-large` and
`voyage:voyage-4-lite`; `CCA_RERANKER` is `none`, `voyage:rerank-3` or
`anthropic:claude-haiku-5-5`. The local model needs [Ollama](https://ollama.com)
running and `ollama pull qwen3-embedding:0.6b`. The others need
`VOYAGE_API_KEY` or `ANTHROPIC_API_KEY` in the shell; only the invented
documents and our paraphrases are sent. Each run prints its tokens and dollars.
`eval:retrieval` writes a report to `evals/reports/` and exits 1 when the
configured route's recall@5 is below 0.95 or below keyword search alone, or when
a reranker failed; a comparison then finishes the other routes and names the
failed one.

The default is `ollama:qwen3-embedding:0.6b` with no reranker, because it is
free and needs no key, not because a comparison chose it: none has been run
against Voyage or Anthropic. It misses the 0.95 target.
[`docs/retrieval.md`](docs/retrieval.md) has its numbers and how to run the
comparison.

Before a comparison, add a payment method to the Voyage account: without one it
allows 3 requests and 10,000 tokens a minute, too few for `--compare`.

## Commands

```
npm run verify        # the one check before a change is done
npm run check:intent  # does this branch match its intent?
npm run queue         # every intent by status, generated from metadata.yml
npm run inbox         # what waits on you, and the words that move it
```

The kit (`scripts/`) needs Node ≥ 22 and nothing else.
