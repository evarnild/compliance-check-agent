# compliance-check-agent overview

A short orientation, edited rarely and by the owner. Nothing here tracks
status.

- **The queue** (what is in flight, queued, shipped or stopped, with type,
  status, gates and merge hash) is generated: `npm run queue`. It reads
  each `intents/<id>-<slug>/metadata.yml` (from the intent's branch while
  that branch is unmerged, else from `main`). `npm run queue -- --next-id`
  prints the id a new intent takes. Nobody edits a queue by hand.
- **Work items** live in `intents/<id>-<slug>/`; see
  [`intents/README.md`](intents/README.md). A new idea is a draft intent
  (`/intent`), which the queue lists under Queued once it is committed.
- **How a change moves** from intent to merge: [`sdlc.md`](sdlc.md).

## Snapshot

- 2026-12-22: repository created with the AI-native SDLC kit (ai-sdlc-kit).
- §1 set the stack and the skeleton: strict TypeScript on Node.js 22,
  PostgreSQL 16 + pgvector, and one `npm run verify` for product and kit. The
  modules and conventions are in `CLAUDE.md` → "Architecture". No agent
  behaviour exists yet.

## Next

- Step 2 of [`docs/brief.md`](docs/brief.md) → "How to build it": the fixtures
  (the FlowSure 300 documents, the requirements and the seed eval cases). Start
  it with `/intent --feature`.
