<!-- generated-by: compliance-check-agent/konmari@0.1.1 -->
# §1 KonMari record

outcome: kept
base: 08afa5a249a8515675e606a12a45c0486b86a4a8

## Tidied
- e892970 — `src/db/testing.ts`, `src/db/admin.test.ts`, `src/cli/db.test.ts` — the code that finds a port nothing listens on was written twice; both tests now use one `closedPort` in `src/db/testing.ts` (principle 5)

## Looked at and left
- `decodeURIComponent(new URL(url).pathname.slice(1))` is in both `ensureDatabase` (`src/db/admin.ts`) and `resolveDbConfig` (`src/db/config.ts`). The second is in the lines the maintainer decided to leave to §3, whose `%40` fix concerns both places.
- `DbConfig.overridden` is read only by tests. Removing it would change test assertions.
- `/^[0-9a-f]{8}$/` in `drop` (`src/cli/db-commands.ts`) repeats the length that `RANDOM_BYTES` sets in `src/db/config.ts`. It is a deliberate second guard before a drop, and its comment names the source.
- `insert` and `insertChanged` in `src/db/schema.test.ts` build the same SQL. No moved symbol forces an edit to that test file.
- The lists in the migration and the defaults in `compose.yaml` are recorded exceptions to principle 4.

## Proposed refactor intents
- none
