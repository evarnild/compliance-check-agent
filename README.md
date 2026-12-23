# compliance-check-agent

A prototype AI agent that checks a medical device's technical documentation against regulatory requirements and produces one cited, verified finding per requirement.

Run with the AI-native SDLC from the start.

So far there is the skeleton: a PostgreSQL 16 + pgvector database with its
migrations, TypeScript (strict) on Node.js, and one command that checks it all.
The agent itself is built in the steps of [`docs/brief.md`](docs/brief.md).
The rest of the stack is DBOS Transact, the Vercel AI SDK with zod, and
OpenTelemetry, each added by the step that first uses it.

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
npm run verify           # typecheck, lint, product tests, kit tests, secrets, dependencies
```

`npm run db:down` stops the server and keeps the data; `npm run db:reset`
rebuilds this checkout's database from the migrations. `CCA_DB_PORT` changes the
port and `DATABASE_URL` the whole connection (a `postgres://` URL). The password in `compose.yaml` is
a development default, and the port is reachable from this machine only.

## Commands

```
npm run verify        # the one check before a change is done
npm run check:intent  # does this branch match its intent?
npm run queue         # every intent by status, generated from metadata.yml
npm run inbox         # what waits on you, and the words that move it
```

The kit (`scripts/`) needs Node ≥ 22 and nothing else.
