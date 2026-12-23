<!-- generated-by: compliance-check-agent/review@0.5.0 -->

# Round 1 (history)

# §12 review, round 1 — An old live-check approval no longer covers a later fix

**What changed.** An approval in `live_checked:` that is older than the commit the current review covers no longer counts, in `check:intent`, `deliver`, the queue, the inbox and the drain.

**Verdict.** rework — 1 finding needs rework, 0 of them your decision.

**You.** Nothing to decide: the code is right and proven, and two sentences in other texts need correcting (F1); the auto run sends that to the implementer, then a short round 2.

- verdict: rework
- tier: reviewed
- reviewed-commit: 3435d8caf51506aac1c8240381b264c8e30128e6
- round: 1
- sampled: no
- run: auto
- live-check: not-needed
- diff-read: not-needed

## Findings

**F1 · LOW** `sdlc.md:96-97`, `.claude/skills/drain/SKILL.md:96-104` — Two texts still state the old rule, and the plan doesn't mention either file.
- `sdlc.md` says "`check:intent` blocks the merge until the date is there". With an old date there, it now still blocks.
- The drain skill says a `live check owed` stop is resumed "once `live_checked` is" recorded, that "A recorded gate drops its stop from the inbox", and that the stop stays "while their gate is missing". With an old approval recorded, the stop stays in the inbox and `canMove` is false (I ran this case).
- Nothing merges wrongly because of this: the code decides, and `REVIEW-POLICY.md` wins over `sdlc.md`.

Needs rework: in `sdlc.md`, say "until an approval that isn't older than the reviewed commit is there". In the drain skill, say once that a `live_checked` older than the reviewed commit counts as not recorded (`REVIEW-POLICY.md` → "Live checks"). No code or test changes.

**F2 · LOW** `intents/12-stale-live-check/plan.md`, "Where this goes" — "the kit's `.mjs` files are outside the budget" is false: `docs/architecture.md` principle 8 covers them, and `isBudgeted('scripts/intent-check-lib.mjs')` returns true. It has no effect here: no changed script is over 500 lines. `intent-check-lib.mjs` is now at 490, so the next intent that adds to it will meet the limit.
Worth a look.

**F3 · LOW** `scripts/deliver.mjs:118-121` — When the review says `not-needed` and an old approval is recorded, `deliver --live-checked "<words>"` merges and drops the new words without a message (I ran this case). `main` does the same for any recorded approval, and a `not-needed` review asks for none, so the outcome is right. Only the silence is unhelpful.
Worth a look.

**F4 · LOW** `scripts/intent-check-lib.mjs:93` (not in this diff) — `parseGate` accepts impossible day-only dates. `live_checked: 2026-13-45` passes `check:intent` and sorts as later than the commit. Named stamps are validated. It passed before this change too.
Worth a look.

## The change

- `scripts/intent-check-lib.mjs` — `isApprovalStale` holds the one rule: compare to the minute in UTC, or by UTC day for a day-only date; the same minute or day counts. `checkChange` takes the commit's time, and `checkLiveCheck` fails an owed live check whose approval is older, with a message naming both and the next step (plan step 1).
- `scripts/session-io.mjs` — `commitTime` reads a commit's committer time, or null when the value names no commit. `owedSince` gives that time only for a review that says `owed` (step 1).
- `scripts/check-intent.mjs` — passes that time to the check (step 1).
- `scripts/deliver.mjs` — an old approval no longer counts as recorded, so `--live-checked` replaces it (step 2).
- `scripts/queue-io.mjs`, `scripts/queue-lib.mjs` — `live_checked` in the queue's data is false for an old approval. The inbox and drain read that value and needed no change (step 3).
- `REVIEW-POLICY.md`, `intents/README.md` — state the rule (step 4).
- Six test files — new cases for each of the above. One existing test got new data.
- `intents/12-stale-live-check/` — progress and status.

## Read before approving

**1. The rule** — `scripts/intent-check-lib.mjs:118-128`

```diff
+/**
+ * Is the recorded approval `gate` (a `parseGate` result) older than
+ * `reviewedAt`, the ISO UTC time of the code it should cover? To the minute, or
+ * by UTC day when the gate has no time; the same minute or day counts as
+ * current. No recorded gate or no `reviewedAt`: false, as the age can't be judged.
+ */
+export function isApprovalStale(gate, reviewedAt) {
+  if (gate?.state !== 'recorded' || !reviewedAt) return false;
+  const approved = gate.time ? `${gate.date}T${gate.time}` : gate.date;
+  return approved < reviewedAt.slice(0, approved.length);
+}
```

Both sides are ISO UTC text cut to the same length, so text order is time order. Six mutants of these lines die, including `<` to `<=`.
Second reading: agrees.

**2. Passing the time through** — `scripts/intent-check-lib.mjs:215-220, 270`

```diff
+ * @param {string|null} [input.reviewedAt] ISO UTC commit time of the review's `reviewed-commit`, or null
...
-export function checkChange({ branch, metadata, intentDir, intentFiles, diff, review = null, blockers = [], maintainers = null }) {
+export function checkChange({ branch, metadata, intentDir, intentFiles, diff, review = null, reviewedAt = null, blockers = [], maintainers = null }) {
...
-  checkLiveCheck({ review, metadata, intentDir }, errors);
+  checkLiveCheck({ review, reviewedAt, metadata, intentDir }, errors);
```

The library stays pure: the caller reads git. A caller that passes no time gets the old behaviour.
Second reading: agrees.

**3. The new failure** — `scripts/intent-check-lib.mjs:318-342`

```diff
- * blocks the merge until a maintainer records `live_checked: <stamp>` (or an agent on their request). Unlike
+ * blocks the merge until a maintainer records `live_checked: <stamp>` (or an agent on their request), one
+ * that is not older than the reviewed commit (`isApprovalStale`). Unlike
...
-function checkLiveCheck({ review, metadata, intentDir }, errors) {
+function checkLiveCheck({ review, reviewedAt, metadata, intentDir }, errors) {
   // A malformed value is reported with the other gates, so it is not also "owed".
-  const recorded = parseGate(metadata.live_checked).state !== 'empty';
+  const gate = parseGate(metadata.live_checked);
+  const recorded = gate.state !== 'empty';
...
+  } else if (state === 'owed' && isApprovalStale(gate, reviewedAt)) {
+    errors.push(
+      `A live check is owed, and the approval in live_checked: (${metadata.live_checked}) is older than the reviewed commit ${review['reviewed-commit']} (committed ${reviewedAt.slice(0, 16)}Z): it does not cover that code. Run the live check again (${intentDir}/review.md → ## Live check), then set live_checked: to the new approval in ${intentDir}/metadata.yml.`,
+    );
   }
```

The existing "owed and not recorded" branch is unchanged, and the new one only adds an error. The message is what the intent asks for, and a test holds its full text.
Second reading: agrees.

**4. The check's caller** — `scripts/check-intent.mjs:20, 170`

```diff
+import { owedSince } from './session-io.mjs';
...
-const result = checkChange({ branch, metadata, intentDir, intentFiles, diff, review, blockers, maintainers });
+const result = checkChange({ branch, metadata, intentDir, intentFiles, diff, review, reviewedAt: owedSince(process.cwd(), review), blockers, maintainers });
```

`review` is the branch's or the working tree's, as before. Both modes fail the intent's reproduction.
Second reading: agrees.

**5. Reading the commit's time** — `scripts/session-io.mjs:16-36` (not a Reviewed path; quoted because the rule depends on it)

```diff
+/**
+ * The committer time of commit `rev` as ISO UTC, or null when `rev` is empty or
+ * names no commit. `rev` is free text from a file, hence `--end-of-options`.
+ */
+export function commitTime(root, rev) {
+  if (!rev) return null;
+  try {
+    const [seconds] = git(root, 'rev-list', '--timestamp', '-1', '--end-of-options', rev, '--').split(' ');
+    return seconds ? new Date(Number(seconds) * 1000).toISOString() : null;
+  } catch {
+    return null;
+  }
+}
+
+/**
+ * The time a live-check approval must not be older than: that of the review
+ * header's `reviewed-commit` when it says `live-check: owed`, else null.
+ */
+export function owedSince(root, header) {
+  return header?.['live-check'] === 'owed' ? commitTime(root, header['reviewed-commit']) : null;
+}
```

No shell is used, and a value starting with `-` can't become an option: `--all`, `--output=pwned`, `-` and `^<hash>` all gave null and wrote no file. Where null lets an old approval pass the check, `deliver` refused the branch in every case I tried.
Second reading: agrees.

**6. Deliver** — `scripts/deliver.mjs:28, 31, 117-121, 142`

```diff
-import { parseGate, parseMetadata, parseReviewHeader } from './intent-check-lib.mjs';
+import { isApprovalStale, parseGate, parseMetadata, parseReviewHeader } from './intent-check-lib.mjs';
...
-import { appendEvent, findIntentDir, git, mainCheckout, readIntentMetadataFromBranch } from './session-io.mjs';
+import { appendEvent, findIntentDir, git, mainCheckout, owedSince, readIntentMetadataFromBranch } from './session-io.mjs';
...
+/** Whether `live_checked:` holds an approval that covers what the branch's review asks one for. */
+function coversReview(root, loc) {
+  const gate = parseGate(loc.metadata.live_checked);
+  return gate.state === 'recorded' && !isApprovalStale(gate, owedSince(root, readReview(root, loc.branch, loc.dir).header));
+}
...
-      liveCheckRecorded: parseGate(loc.metadata.live_checked).state === 'recorded',
+      liveCheckRecorded: coversReview(root, loc),
```

This decides only whether your new words get recorded; the merge itself is still guarded by `check:intent`. With the branch gone, `readReview` gives no header, so a run resumed after the merge is unaffected.
Second reading: agrees.

**7. The policy** — `REVIEW-POLICY.md:196-202`

```diff
 - **Enforced.** `npm run check:intent` fails while the current review says
-  `owed` and `live_checked:` holds no date. A live check does not
-  change the verdict.
+  `owed` and `live_checked:` holds no date, or one older than the report's
+  `reviewed-commit` (the commit's time: to the minute in UTC, by UTC day for a
+  day-only date; the same minute or day counts). An older approval doesn't
+  count, so a later round that owes a live check needs a new one; `npm run
+  deliver`, the queue, the inbox and the drain read it the same way. A live
+  check does not change the verdict.
```

Each clause matches what I saw the commands do.
Second reading: agrees.

## Live check

- not needed — no runtime path and no `.claude/settings.json` in the diff, and nothing under "Not checked" that only a live run can show. The real commands ran in a throwaway repository.

## Not checked

- `npm run verify` as one command, and the 190 product tests: left to the coordinator's run in the worktree. I ran its typecheck, lint and kit-test parts.
- An ambiguous short hash that matches several commits. A too-short one (3 characters) gives null and `deliver` refuses it; a unique 4-character one works.
- The drain and `/auto` as agents following their skill texts. I called `canMove`, the queue and the inbox directly.
- Clocks that are really wrong on two computers (the plan's accepted weak point). With a commit dated 2030, `deliver --live-checked` commits the new approval on the branch, then stops, and `main` doesn't move.
- The repository's own `origin`: nothing was pushed or fetched.

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass; both divergences are right (below); F3 worth a look |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | pass: every outcome in `intent.md` met, and its reproduction fails now |
| 4 | Tests prove the behaviour | pass: 32 mutants, 29 killed, 3 equivalent |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass for the counts; F2 (a false statement about the budget) |
| 7 | Documentation | findings (1): F1 |
| 8 | Guardrails and hygiene | pass: lint and types clean, no dependency, no secret, no value reaches a shell |
| 9 | Repository-specific footguns | pass (the list is empty) |
| 10 | Architecture | pass: one rule with one home, pure part in the library, git in `session-io.mjs` |

**The tests prove the behaviour**; they don't merely pass.

**Divergences.**
- `owedSince` judging only an `owed` review follows the intent's constraint that `not-needed` asks for no approval. Without it the queue would disagree with the check (mutant S8).
- `rev-list --timestamp` gives the committer time in seconds, as the plan asks. The author-time mutant dies.

**The changed existing test** (`deliver.test.mjs`, "does not re-record"): only its data changed, from 2026-10-01 to tomorrow's date. That is the only line removed from any test file. It still proves that a valid approval isn't replaced.

**Tier:** Reviewed, by the path table (policy, check and deliver scripts) and by `review_tier`.

## Type check

```
type-check: PASS (intent 12, fix)
  note:  13 file(s), 366 line(s) changed outside intents/.
```
Exit 0, in working-tree mode; branch mode printed the same.

## Mutants

| Mutant | Result |
| --- | --- |
| S1 `session-io.mjs:21` delete `if (!rev) return null;` | survived (whole kit suite); equivalent: git refuses an empty value and Node an undefined one, and both end as null |
| S2 `session-io.mjs:23` delete `'-1', ` | survived (whole kit suite); equivalent here: the first line is still `rev`'s. Keep `-1`: without it, output past Node's 1 MB default limit (about 20,000 commits) would throw and give null |
| Q1 `queue-io.mjs:76` `if (!isRecorded(metadata.live_checked) \|\| TERMINAL_STATUSES…` → `if (TERMINAL_STATUSES…` | survived (whole kit suite); equivalent: `queueData` tests `isRecorded` itself, so the guard only saves a git read |
| L1 `isApprovalStale` without the recorded guard | killed by intent-check-lib.test |
| L2 without the `reviewedAt` guard | killed by intent-check-lib.test |
| L3 `gate?.` → `gate.` | killed by intent-check-lib.test |
| L4 the gate's time ignored | killed by intent-check-lib.test |
| L5 `<` → `<=` | killed by intent-check-lib.test |
| L6 `reviewedAt` not cut to length | killed by intent-check-lib.test |
| L7 `checkChange` doesn't pass `reviewedAt` | killed by intent-check-lib.test |
| L8 `state === 'owed'` dropped from the new branch | killed by intent-check-lib.test |
| L9 the new branch never taken | killed by intent-check-lib.test |
| L10 message without the commit's time | killed by intent-check-lib.test |
| C1 `check-intent.mjs` doesn't pass the time | killed by check-intent.test |
| S3 no `--end-of-options` | killed by check-intent.test |
| S4 no trailing `--` | killed by check-intent.test |
| S5 seconds read as milliseconds | killed by check-intent.test |
| S6 no null for "no commit found" | killed by check-intent.test |
| S7 a bad `rev` throws | killed by check-intent.test |
| S8 `owedSince` ignores the state | killed by queue.test |
| S9 `header?.` → `header.` | killed by the whole suite (survives check-intent.test alone) |
| S10 author time instead of committer time | killed by check-intent.test |
| D1 deliver ignores staleness | killed by deliver.test |
| D2 deliver doesn't require a recorded gate | killed by deliver.test |
| D3 deliver reads the review from `main` | killed by deliver.test |
| Q2 no finished-intent guard | killed by queue.test |
| Q3 no guard for a missing `review.md` | killed by queue.test |
| Q4 review always read from `main` | killed by queue.test |
| Q5 folder name always `main`'s | killed by queue.test |
| Q6 `reviewedAt` always null | killed by queue.test |
| QL1 the queue ignores staleness | killed by queue-lib.test |
| QL2 the queue doesn't require a recorded gate | killed by queue-lib.test |

The three survivors match the implementer's #9, #11 and #20. F1's fix is text only, so no mutant is expected from the rework.

## Verified myself vs. taken on trust

Verified myself:
- **The defect and the fix.** On the same scratch branch, `main`'s `check-intent.mjs` reports PASS (exit 0) and this branch's reports FAIL (exit 1) with the new message.
- **The real commands in a throwaway repository** (`check-intent`, `queue --json`, `inbox --json`, `canMove`, `deliver`), reviewed commit at 10:15:40Z on 2026-12-22:
  - Old, so refused everywhere and still waiting in the inbox: 2026-10-02; the minute before; the day before; day 22 against a commit at 23:30-05:00; an approval before a commit dated 2030.
  - Counts everywhere: the same minute; the same day; day 22 against 01:00+02:00 on the 23rd; an approval at 11:00Z with later review, evidence and KonMari commits on top; `not-needed` with an old date.
  - Other values of `reviewed-commit` with an old approval: a full, 4-character or upper-case hash, a range, a branch name and `HEAD` are judged by their commit and fail. Missing, empty, unknown, 3 characters, in backticks, with a note after it, `^{tree}`, `-`, `--all`, `--output=pwned` and `^<hash>` count as today, and the `deliver` dry run refused each one.
  - Malformed approvals (`yes`, 25:99Z, a time with no person) fail the check and don't count in the queue. A person missing from `maintainers.yml` fails the check, but the queue shows the approval as recorded; that person check is not part of this change.
  - An intent on origin only: `live_checked` false, `canMove` false.
- **Deliver, there.** With an old approval and no words: exit 1, `main` and the branch unchanged. With `--live-checked`: delivered, and the new words replaced the old. Its dry run changed nothing. Resumed after a red `verify` that followed the merge: completed without touching the approval.
- **Rebase.** The rebased commit has a new committer time, so the approval is old for it. The old hash is no longer an ancestor, which `deliver`'s precondition refuses.
- **Suites.** Whole kit suite in a clone: 731 pass, 0 fail. check-intent.test 27 (26 at phase 1, one added in phase 5) and deliver.test 42 pass. `npm run typecheck` and `npm run lint` in the worktree: exit 0.
- **§2.** `git merge-tree` with `feat/2-fixtures` as it stands: no conflict.
- **Sampling.** `npm run sdlc:scan -- --sample-due auto --exclude 12`: 2nd approved auto change, every 3rd, `sampled: no`.
- **Clean state.** Mutants ran only in three scratch clones (push URL `DISABLED`), restored by copy; the clones, the worktree and the main checkout end with an empty `git status --short`. Nothing pushed and no gate recorded in this repository.

- **Coordinator, re-run:** `npm run verify` in the worktree at `3435d8c`: exit 0, four PASS, 190 product and 731 kit tests. Matches the implementer's run.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 13 files, 366 lines. Matches.
- **Coordinator, re-run:** the three surviving mutants (S1, S2, Q1), each against the whole kit suite: all survive, 731 pass. Matches.
- **Second reading:** a fresh agent that saw the hunks, the intent and the plan, not this report, agrees with every hunk. It noticed the drain skill's wording too (F1).

Taken on trust:
- The full `npm run verify` with the 190 product tests (the coordinator's run).
- That the test was written before the fix. The commit contains both; I confirmed only that it fails without the fix (mutants L9, C1).
- The implementer's own mutant count (25 tried, 22 killed). I made my own list.
