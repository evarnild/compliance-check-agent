<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §12 review, round 2 — An old live-check approval no longer covers a later fix

**What changed.** An approval in `live_checked:` that is older than the commit the current review covers no longer counts, in `check:intent`, `deliver`, the queue, the inbox and the drain; since round 1, `sdlc.md` and the drain skill say so too.

**Verdict.** escalate — no finding needs rework; Reviewed tier: read `## Read before approving`, then approve.

**You.** Nothing to decide: the auto run goes on to the KonMari step and the ship dry run; then read `## Read before approving` and type `/deliver 12`.

verdict: escalate
tier: reviewed
reviewed-commit: 3034d138da5ecf09f9a708c1d7c74d3ede962153
round: 2
sampled: no
run: auto
live-check: not-needed
diff-read: not-needed

Short round: round 1 (reviewed at `3435d8c`) ran every pass and had one finding needing rework, a LOW. The only fix since, `7af6662`, changes 6 lines (added plus removed) in two text files, plus a Progress entry. It adds no dependency and touches no code or test, nor the intent or the approved plan. The other two commits only record the review.

## Findings

None new. r1's F1 is closed: `sdlc.md:96-97` and `.claude/skills/drain/SKILL.md:97-99` state the new rule.

r1's F2 (the plan's budget sentence), F3 (`deliver` drops unneeded approval words silently) and F4 (impossible day-only dates are accepted) stay "Worth a look", unchanged.

## The change

New in this round:
- `sdlc.md` — says `check:intent` blocks the merge until an approval that isn't older than the reviewed commit is there (r1 F1).
- `.claude/skills/drain/SKILL.md` — says a `live_checked` older than the reviewed commit counts as not recorded, and points to the policy (r1 F1).
- `intents/12-stale-live-check/` — a Progress entry, the round number and round 1's report.

Carried from r1:
- `scripts/intent-check-lib.mjs` — `isApprovalStale` holds the one rule: compare to the minute in UTC, or by UTC day for a day-only date; the same minute or day counts. `checkChange` takes the commit's time, and `checkLiveCheck` fails an owed live check whose approval is older, with a message naming both and the next step (plan step 1).
- `scripts/session-io.mjs` — `commitTime` reads a commit's committer time, or null when the value names no commit. `owedSince` gives that time only for a review that says `owed` (step 1).
- `scripts/check-intent.mjs` — passes that time to the check (step 1).
- `scripts/deliver.mjs` — an old approval no longer counts as recorded, so `--live-checked` replaces it (step 2).
- `scripts/queue-io.mjs`, `scripts/queue-lib.mjs` — `live_checked` in the queue's data is false for an old approval. The inbox and drain read that value and needed no change (step 3).
- `REVIEW-POLICY.md`, `intents/README.md` — state the rule (step 4).
- Six test files — new cases for each of the above. One existing test got new data.

## Read before approving

Hunks 1 to 7 and their second readings are carried from r1; those files haven't changed since. Hunk 8 is new.

**1. The rule** — `scripts/intent-check-lib.mjs:118-128` (carried from r1)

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

**2. Passing the time through** — `scripts/intent-check-lib.mjs:215-220, 270` (carried from r1)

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

**3. The new failure** — `scripts/intent-check-lib.mjs:318-342` (carried from r1)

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

**4. The check's caller** — `scripts/check-intent.mjs:20, 170` (carried from r1)

```diff
+import { owedSince } from './session-io.mjs';
...
-const result = checkChange({ branch, metadata, intentDir, intentFiles, diff, review, blockers, maintainers });
+const result = checkChange({ branch, metadata, intentDir, intentFiles, diff, review, reviewedAt: owedSince(process.cwd(), review), blockers, maintainers });
```

`review` is the branch's or the working tree's, as before. Both modes fail the intent's reproduction.
Second reading: agrees.

**5. Reading the commit's time** — `scripts/session-io.mjs:16-36` (carried from r1; not a Reviewed path, quoted because the rule depends on it)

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

No shell is used, and a value starting with `-` can't become an option: `--all`, `--output=pwned`, `-` and `^<hash>` all gave null and wrote no file. Where null lets an old approval pass the check, `deliver` refused the branch in every case r1 tried.
Second reading: agrees.

**6. Deliver** — `scripts/deliver.mjs:28, 31, 117-121, 142` (carried from r1)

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

**7. The policy** — `REVIEW-POLICY.md:196-202` (carried from r1)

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

Each clause matches what r1 saw the commands do.
Second reading: agrees.

**8. The drain skill** — `.claude/skills/drain/SKILL.md:97-99` (new in this round)

```diff
   closed session, `blocked by <n>` once every blocker is merged, `spec drafted`
-  once `spec_accepted` is recorded, `live check owed` once `live_checked` is,
+  once `spec_accepted` is recorded, `live check owed` once `live_checked` is
+  (one older than the reviewed commit counts as not recorded,
+  `REVIEW-POLICY.md` → "Live checks"),
   and `ready for /deliver` for its dry run, **once per drain** (note `main`'s
```

This matches the code: the queue gives `live_checked` false for an old approval, so `gateClearsStop` doesn't clear the stop. The two later sentences in the same bullet ("A recorded gate drops its stop", "while their gate is missing") are right once "recorded" is read this way.
Second reading: agrees.

## Live check

- not needed — decided again on the whole branch's diff: no runtime path (`src/`, `compose.yaml`) and no `.claude/settings.json`, and nothing under "Not checked" that only a live run can show. The drain sentence describes what tested code decides, and round 1 ran the real commands in a throwaway repository.

## Not checked

Carried from r1. Its item about `npm run verify` as one command is dropped: this round ran it.
- An ambiguous short hash that matches several commits. A too-short one (3 characters) gives null and `deliver` refuses it; a unique 4-character one works.
- The drain and `/auto` as agents following their skill texts, the new drain sentence included. r1 called `canMove`, the queue and the inbox directly.
- Clocks that are really wrong on two computers (the plan's accepted weak point). With a commit dated 2030, `deliver --live-checked` commits the new approval on the branch, then stops, and `main` doesn't move.
- The repository's own `origin`: this review pushed and fetched nothing.

## Earlier rounds

- r1: rework — F1 fixed; F2 to F4 worth a look, no change asked

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: the fix does what r1's F1 asked and nothing more |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | pass, carried from r1: no code changed. Both new sentences match the code |
| 4 | Tests prove the behaviour | pass, carried from r1: 32 mutants, 29 killed, 3 equivalent. The fix has no line of code to break |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass: the fix adds none; r1's F2 stays worth a look |
| 7 | Documentation | pass: F1 closed; no other text I found in the Markdown files contradicts the rule |
| 8 | Guardrails and hygiene | pass: lint and types clean, no dependency, no secret in the fix |
| 9 | Repository-specific footguns | pass (the list is empty) |
| 10 | Architecture | pass, carried from r1: the fix adds no code; the skill points to the policy for the details |

**The tests prove the behaviour**; they don't merely pass (carried from r1). The two new sentences are text, which no test checks for this rule.

**Tier:** Reviewed, decided again on the whole branch: the policy, the check and deliver scripts, and now `.claude/skills/**`; `review_tier` says the same. It is not higher than r1's.

## Type check

```
type-check: PASS (intent 12, fix)
  note:  15 file(s), 372 line(s) changed outside intents/.
```
Exit 0, in working-tree mode; branch mode printed the same. r1 had 13 files and 366 lines; the difference is this fix.

## Mutants

None new: the fix changes no code. The whole table is carried from r1, and nothing in it was run again.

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

## Verified myself vs. taken on trust

Verified myself in this round:
- **The short-round conditions.** I read every commit since `3435d8c`. `git diff` over `scripts`, `src`, `REVIEW-POLICY.md` and `intents/README.md` since then is empty, and so is the one over `intent.md`. `plan.md` only gained lines, below its Progress marker. `main` is still the branch's base (`8448c7b`).
- **F1 is closed.** I read both sentences with the text around them, and searched the repository's Markdown files for `live_checked` and the live-check stop. `sdlc.md:127-128` ("any owed live check is recorded") is a short summary that points to the policy, and doesn't contradict it.
- **The drain sentence against the code.** For a commit at 10:15:40Z, I combined the real `parseGate`, `isApprovalStale` and `gateClearsStop`. An approval from 2026-10-02, one from 10:14Z and an empty one don't clear the stop; one from 10:15Z does.
- **`npm run verify`** in the worktree at `3034d13`: exit 0, four PASS, 190 product and 731 kit tests, 0 failed.
- **`npm run check:intent`**: PASS, exit 0, in both modes.
- **§2.** `git merge-tree` with `feat/2-fixtures` as it stands: no conflict.
- **Sampling.** `npm run sdlc:scan -- --sample-due auto --exclude 12`: 2nd approved auto change, every 3rd, `sampled: no`.
- **Clean state.** No tracked file edited; the worktree and the main checkout end with an empty `git status --short`. Nothing pushed and no gate recorded.

Carried from r1, not repeated: the runs of the real commands in a throwaway repository, the mutants and the hunks' second readings. The details are in `review-history.md`, round 1.

- **Coordinator, re-run:** `npm run verify` in the worktree at `3034d13`: exit 0, four PASS, 190 product and 731 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 15 files, 372 lines. Matches. No mutant to re-run: the fix changes no code, and older survivors are not repeated in a short round.
- **Second reading:** a fresh agent that saw only the two changed texts, the intent and the plan agrees with both.

Taken on trust:
- That the test was written before the fix (carried from r1). r1 confirmed that it fails without the fix.
- The implementer's statement that `verify` and `check:intent` ran before the rework commit. The Progress entry gives no result; my own runs on the commit after it are green.

## KonMari check

Outcome: nothing to tidy (`konmari.md`). There is no tidy-up commit; the only commit after round 2's report is the record itself.

- **Coordinator, re-run:** `npm run verify` at `f0ef877`: exit 0, four PASS, 190 product and 731 kit tests, no lint warning. Same as the review.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 15 files, 372 lines. Same as the review.
- **Coordinator:** `git diff 652887f..f0ef877` touches only `konmari.md`, so there was no killed mutant to re-apply, no size baseline to compare and no tidy-up for a reviewer to read.
