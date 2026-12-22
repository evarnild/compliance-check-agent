<!-- generated-by: compliance-check-agent/konmari@0.1.1 -->
# §12 KonMari record

outcome: nothing to tidy
base: 652887f6aa0c97f3b248b725e837c47347faf89e

## Tidied
- none

## Looked at and left
- "Recorded and not stale" is written in `coversReview` (`scripts/deliver.mjs`) and in `queueData` (`scripts/queue-lib.mjs`). It is the same test, but each is one line that joins two shared functions, and the comparison itself is written once, in `isApprovalStale`. A shared helper would add a third exported name beside `isRecorded` and `isApprovalStale` without saving lines, so it is not clearly simpler.
- `checkLiveCheck` (`scripts/intent-check-lib.mjs`) does not use that same test: it needs "empty", "malformed" and "stale" apart, for its messages.
- `queueData` parses the gate twice, through `isRecorded` and `parseGate`. The recorded test must stay, because `isApprovalStale` is false for an empty gate too.
- The names: `owedSince` (the time, from a review header), `approvalLimit` (the queue's guards and git read around it), `reviewedAt` (the value passed on) and `coversReview` (deliver's yes or no) are four different things, and each comment says which.
- `commitTime` has its own try/catch, though `queue-io.mjs` has a `tryGit`: that one is private to `queueIo`, and the catch here is two lines.
- The sandbox set-up in the new `check-intent.test.mjs` block resembles the blocks above it. No moved symbol forces an edit to a test file.

## Proposed refactor intents
- none
