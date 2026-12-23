<!-- generated-by: compliance-check-agent/konmari@0.1.1 -->
# §2 KonMari record

outcome: kept
base: df0829a93921a066ef84dc5234088e17ade1c732

## Tidied
- 5217193 — `src/domain/applicability.ts`, `src/domain/fixtures.ts` — the device's four facts were declared twice, as the `DeviceFacts` interface and again in `deviceSchema`; both now come from one `deviceFactsSchema`, with the same keys in the same order, and `DEVICE_CLASSES` is no longer exported (principle 4)

## Looked at and left
- `ruleSchema` names the same four facts as `deviceFactsSchema`, but its form differs: each is optional, and `class` is a list. Deriving one from the other would be harder to read. The same goes for the list of flags in `appliesTo`.
- The two range checks in `checkDocuments` (sections, words) look alike but word their messages differently. A shared helper would be longer than the two lines.
- `say` in `checkDocuments` and in `checkCase` puts a different prefix before the message.
- `{ reference; entry }` is written twice in the parameters of `checkPairs`. A named type would save nothing.
- `Section` and `ParsedDocument` in `src/domain/markdown.ts` are exported but not imported yet. They describe what `parseDocument` returns, and the plan says step 3 reuses it.
- The test files build similar samples (`fixtures.test.ts`, `fixture-checks.test.ts`). No moved symbol forces an edit there.
- `isEvalData` in `scripts/intent-check-lib.mjs` follows its neighbour `isPrompt`.

## Proposed refactor intents
- none
