<!-- generated-by: compliance-check-agent/konmari@0.1.1 -->
# §14 KonMari record

outcome: kept
base: 9e643e78fec6898d2a8f2d9bb7397377e87bfacb

## Tidied
- 7817cdf — scripts/git-guard-lib.mjs — the replacement that fills in `$name` and `${name}` stood in `readPath` and in `collect`'s `expand`; both now call `fillVariables` (principle 5)
- 858851f — scripts/git-guard-lib.mjs — removed `step`'s check for a null target; both callers always pass text
- d0cc2c6 — scripts/git-guard-lib.mjs — corrected `collect`'s comment, which named fields that a recorded call doesn't have (`rule`, `label`)

Behaviour held:

- After each commit, the old and the new `judge` got the same 120,000 cases: 30,000 generated commands, each read as Bash and as PowerShell, on Windows and on Linux. 71,565 were refused and 48,435 passed. No difference in verdict, message or the folders asked about, in the same order. The same comparison does see a breakage: with unknown variables read as empty, 1,140 of 12,000 cases differ.
- 12 breakages, each in its own copy against the four guard test files, all killed: seven of the tidied lines and what `readPath` does with their result, and N31, M56b, P1, N15 and N18 from the reviews. The unbroken copy passed 324 of 324. The other breakages in `review.md` were not run again; their lines have the same text, up to three lines lower from line 121 on.
- `npm run verify` ran once, on the last tidy-up commit: exit 0, 308 product and 1062 kit tests, no lint warning, as before. The four guard test files ran before each commit.

## Looked at and left
- The two `~` replacements beside the shared helper: `readPath` also accepts `~\`, `expand` only `~/`. Joining them could change a verdict.
- The two patterns for `GIT_DIR` and `GIT_WORK_TREE`: one reads a variable's name, with PowerShell's `env:`; the other a whole `NAME=value` word.
- `restore` and `checkout-discard` in `REFUSALS` have the same words: one entry per refused form is the table's design, and each may change alone.
- The quote readers in `scripts/shell-words.mjs` look alike but follow different escape rules.
- `gitFolders` in `scripts/git-guard.mjs` beside `git` in `scripts/session-io.mjs`: the hook needs its own environment, a time limit and git's error text.
- `.claude/settings.json`, `CLAUDE.md`, `REVIEW-POLICY.md`, `sdlc.md` and the four test files: no real duplication found.

## Proposed refactor intents
- The kit's tests: at least eight files, such as `scripts/deliver.test.mjs` and `scripts/queue.test.mjs`, build the same `GIT_ENV` that `scripts/test-support/two-clones.mjs` exports. They could import it. Older than §14.
