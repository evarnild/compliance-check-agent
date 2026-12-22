<!-- generated-by: compliance-check-agent/build-plan@0.5.0 -->
# §12 plan — An old live-check approval no longer covers a later fix

Intent: [intent.md](intent.md)

Approved before any code exists. If the plan turns out wrong mid-execution,
stop, fix the plan, and re-approve — don't push through.

## Decisions

What you decide: nothing open: approve or say what to change.

### Gaps

None.

### Weak points

- **The comparison is with the reviewed commit, not with the live-check run.** An
  approval of the *old* result, given after the fix was committed and before the
  new check ran, would still count. That window is short, and the coordinator
  asks for the approval only after the new run.
- **It trusts the clocks** of the computers that commit and that record the
  approval. Both are UTC; a clock that is minutes wrong could misjudge an approval
  given minutes after the commit.
- **No `reviewed-commit`, or one git can't find:** the age can't be judged, so the
  approval counts as today. `npm run deliver` refuses such a branch anyway
  (`checkPreconditions`).

### Answers and amendments

None.

## Goal

An approval in `live_checked:` counts only if it isn't older than the commit the
current review covers. `check:intent`, `deliver`, the queue, the inbox and the
drain all use the same rule, so a later fix that owes a live check again needs a
new approval.

## Risks

- **Two rules that drift apart.** The comparison is written once, and every reader
  calls it.
- **Units.** A stamp has minutes, a commit has seconds: an approval at 10:15Z for a
  commit at 10:15:40 must count. Compare to the minute, in UTC, whatever the
  commit's own time zone; a day-only date is compared by UTC day.
- **Tests that pass by accident.** Sandbox commits are made "now", so an old fixed
  date and a fixed commit time are both set explicitly (`GIT_COMMITTER_DATE`).
- **An existing test relies on the defect** (`deliver.test.mjs:583`): its approval
  from 2026-10-01 covers a commit made today. Its data gets a current stamp; its
  assertions stay.
- **A value from a file reaches git.** `reviewed-commit` is free text: pass it after
  `--end-of-options`, never through a shell.

## Verified against the codebase

Re-read on `main` at `93c459c`.

- `scripts/intent-check-lib.mjs:311` — `checkLiveCheck`: `state === 'owed' && !recorded` (S1)
- `scripts/intent-check-lib.mjs` `parseGate` — returns `date`, and `time` (HH:MM) for a named stamp only (S1)
- `scripts/check-intent.mjs` — reads `review` with `parseReviewHeader`, then calls `checkChange({ … review … })` (S1)
- `scripts/session-io.mjs:12` — `git(cwd, ...args)`, the shared git half; imports only libraries, so `check-intent.mjs` can import it (S1)
- `scripts/deliver.mjs:136` — `liveCheckRecorded: parseGate(loc.metadata.live_checked).state === 'recorded'` (S2)
- `scripts/deliver.mjs:330` — `opts.liveChecked !== null && !loc.state.liveCheckRecorded` (S2)
- `scripts/deliver.mjs` `readReview` — the committed review's header (S2)
- `scripts/deliver-lib.mjs` `markLiveChecked` — replaces the value, so an old one is overwritten (S2)
- `scripts/deliver.test.mjs:583` — "does not re-record a live check that is already on the branch" (S2)
- `scripts/queue-lib.mjs` `queueData` — `live_checked: isRecorded(e.metadata.live_checked)` (S3)
- `scripts/queue-io.mjs` `readEntry` — the entry, with `found.ref` and `found.dir` of the copy that speaks (S3)
- `scripts/drain-lib.mjs:55` `gateClearsStop` — reads the queue's `live_checked`; the inbox calls it too (S3)
- `REVIEW-POLICY.md:196` — "**Enforced.** … `live_checked:` holds no date" (S4)
- `intents/README.md:89` — the live-check row of the gates table (S4)

## Where this goes

- **Modules touched:** the files above. `drain-lib.mjs` and `inbox-lib.mjs` need no
  change: they read `live_checked` from the queue's rows.
- **New modules:** none.
- **Why there:** the rule is pure and sits beside `parseGate` in
  `intent-check-lib.mjs`; reading the commit's time is git and sits in
  `session-io.mjs`.
- **Budget lines:** none (the kit's `.mjs` files are outside the budget).

## Subtasks

0. **Re-read.** On the branch's base, re-read every entry under "Verified against
   the codebase". Note a moved line in `## Progress`; a changed meaning stops
   (`spec or plan amendment needed`).
1. **The rule and the check.** Failing test first (see Tests).
   - `intent-check-lib.mjs`: export a pure `isApprovalStale(gate, reviewedAt)`.
     `gate` is `parseGate`'s result, `reviewedAt` an ISO UTC time or null. True
     only for a recorded gate older than `reviewedAt`, to the minute, or by day when
     the gate has no time. Null, empty and malformed give false.
   - `checkChange` takes `reviewedAt = null` and passes it on. `checkLiveCheck` adds
     an error when the state is `owed` and the approval is stale. The message names
     the approval's stamp, the reviewed commit and its time, says that the approval
     is older than the code it should cover, and says to run the live check again
     and then set `live_checked:` to the new approval.
   - `session-io.mjs`: `commitTime(root, rev)` returns the committer time as ISO UTC,
     or null when `rev` is empty or names no commit.
   - `check-intent.mjs`: pass the time of the review's `reviewed-commit`.
2. **Deliver.** `liveCheckRecorded` is true only when the approval isn't stale, so
   `--live-checked` replaces an old one, and without it the run stops at
   `check:intent` with the new message.
3. **Queue, inbox, drain.** `readEntry` adds `reviewedAt` (from the `review.md` of
   the copy that speaks, read only when `live_checked` is recorded and the intent is
   not finished). `queueData`'s `live_checked` is true only when recorded and not
   stale.
4. **Text.** `REVIEW-POLICY.md` "Enforced" and the `intents/README.md` gates row say
   that an approval older than the reviewed commit doesn't count, so a later round
   that owes a live check needs a new one.

## Tests

| Test | Proves | Fails when |
| --- | --- | --- |
| `check-intent.test.mjs`, **the failing-first test**: approval 2026-10-02, reviewed commit later, review says `owed` | exit 1, the message names the old approval, in branch mode and in working-tree mode | `reviewedAt` is not passed, or the check ignores it |
| same, approval after the commit, with a commit on top that only records it | exit 0 | the tip is compared instead of the reviewed commit |
| same, `not-needed` with an old approval | exit 0 | the check runs whatever the state |
| `intent-check-lib.test.mjs`: `isApprovalStale` at the minute before, the same minute and the minute after; the day before and the same day; both named forms; null, empty and malformed | each bound | `<` becomes `<=`, or minutes and days are mixed up |
| `check-intent.test.mjs`: a reviewed commit with a +02:00 committer date on either side of the approval | UTC is used | local time is compared |
| same, `reviewed-commit` missing, unknown, and starting with `-` | counts as today, no crash | `commitTime` throws or treats it as an option |
| `deliver.test.mjs`: old approval, `--live-checked "new words"` | delivered, the new words replace the old | the old one still counts |
| same, old approval, no `--live-checked` | stops at the preconditions, `main` unchanged | the merge goes through |
| `deliver.test.mjs:583`, with a current stamp as data | a valid approval is not recorded twice | a valid one is judged stale |
| `queue.test.mjs`: `--json` for a stale and for a current approval | `live_checked` false and true | `readEntry` doesn't pass the time |
| `queue-lib.test.mjs`: `reviewedAt` before, after and absent | the pure half | the flag ignores it |
| `inbox-lib.test.mjs` or `inbox-io.test.mjs`: a live-check stop with an old approval | stays in the inbox, and `canMove` is false | the two halves disagree |

No existing assertion is removed or loosened.

## Validation

- `npm run verify` green
- `npm run check:intent` PASS
- Live check: not owed — only the kit's scripts and text change, no runtime path and
  no hook; the end-to-end tests run the real commands in throwaway repositories.

## Assumptions I made

- The committer date is used, not the author date: a rebase or amend makes new code
  to review, and it moves the committer date.
- `/auto`, `/live-check` and `/deliver` need no new text: they point to the policy,
  and the check gives the message.
- §2 adds a line near `intent-check-lib.mjs:187` and to the policy's tier table. No
  conflict is expected; whichever merges second is tried with `git merge-tree`.

## Progress

<!-- The implementer appends here, one entry per phase: date, commits, what
shipped, test counts, anything that diverged from the plan. Nothing above
this line is the implementer's to edit. -->

### Phase 0: re-read (2026-12-22)
- Commits: this one.
- Every entry under "Verified against the codebase" means what the plan says; no line moved
  in a way that matters. No code yet.

### Phase 1: the rule and the check (2026-12-22)
- Commits: "§12: an approval older than the reviewed commit fails check:intent".
- Failing test first: `check:intent` passed the old approval (`expected 0 to be 1`).
- Shipped: `isApprovalStale`, `checkChange`'s `reviewedAt`, the message, `commitTime` and
  `owedSince` in `session-io.mjs`, and `check-intent.mjs` passing the time.
- Tests: check-intent.test.mjs 26 pass, intent-check-lib.test.mjs green.
- Divergence: `owedSince` gives a time only when the header says `live-check: owed`, so every
  reader asks nothing of an old approval on a `not-needed` review (intent, Constraints).
  `commitTime` uses `rev-list --timestamp`, which user config cannot change.

### Phase 2: deliver (2026-12-22)
- Commits: "§12: deliver records a new approval over one older than the reviewed commit".
- Shipped: `liveCheckRecorded` is true only for an approval that isn't stale.
- Tests: two new cases (ids 62, 63); line 583's test got a current date as data, assertions
  unchanged. deliver.test.mjs 42 pass.

### Phase 3: queue, inbox, drain (2026-12-22)
- Commits: "§12: the queue, inbox and drain ignore an old approval".
- Shipped: the queue entry's `reviewedAt` (from the speaking copy's review.md, only for a
  recorded approval of an unfinished intent that owes a live check) and `live_checked`
  false for a stale approval. `drain-lib.mjs` and `inbox-lib.mjs` unchanged.
- Tests: 3 cases in queue.test.mjs, 1 in queue-lib.test.mjs, 1 in inbox-io.test.mjs
  (inbox and `canMove` together); they and the related files pass.

### Phase 4: text (2026-12-22)
- Commits: "§12: the policy says an approval older than the reviewed commit doesn't count".
- Shipped: `REVIEW-POLICY.md` "Enforced" and the gates row in `intents/README.md`.

### Phase 5: mutants and the end checks (2026-12-22 to 2026-12-23)
- Commits: "§12: tests for the mutants that survived ..." and the in-review commit.
- 25 mutants, one per new behavioural line: 22 killed. Three are equivalent: the empty-rev
  guard in `commitTime` (git refuses it anyway, also null), `-1` (the first line is still
  `rev`'s) and the queue's recorded-only guard (saves a git read; the flag is the same).
- Tests: `npm run verify` green, `npm run check:intent` PASS.

### Review round 1 rework (2026-12-23)
- Commits: this one.
- F1: `sdlc.md` and section 3 of the drain skill now state the new rule. Text only; no code
  or test changed. F2 to F4 ask for no change.
- Tests: `npm run verify` and `npm run check:intent`, run before this commit.
