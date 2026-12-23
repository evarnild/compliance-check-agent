<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §13 review, round 2 — Five gaps in the short-round rule's wording

**What changed.** `REVIEW-POLICY.md` → "Short rounds" now answers the five questions §12's reviewer had to guess at; since round 1, answer 2 names the places and keeps a breakage where a test checks the sentence.

**Verdict.** escalate — no finding needs rework; Reviewed tier: read `## Read before approving`, then approve.

**You.** Read the three hunks below; if you agree, type `/deliver 13`.

verdict: escalate
tier: reviewed
reviewed-commit: 24384343ca253e6dfd536ee5ff7453fee67e044e
round: 2
sampled: no
run: auto
live-check: not-needed
diff-read: not-needed

## Findings

None. Round 1's F1 and F2 are closed as decided:
- **F1:** the sentence names "a skill, an agent file, `CLAUDE.md` or the policy", the requested list. It doesn't cover the product's `prompts/`.
- **F2:** "gets no breakage" is gone. The comparison is always made, and a breakage is added "only if a test checks it".

## The change

- `REVIEW-POLICY.md`, "Short rounds" (the intent's "Exactly what changes", 1 to 5):
  - The 60 lines are added plus removed (5).
  - A changed sentence that agents follow is always compared with the code or rule it describes, and is broken on purpose only if a test checks it (2, as amended).
  - A carried item that is no longer true is dropped or corrected, and the report says which (4).
  - Open "Worth a look" findings get one line with their round (1).
  - The pass table always has ten rows, and "Verified myself" holds only this round's work (3).
- `intents/13-short-round-wording/`: answer 2 amended, `## Amendments` added, the round 1 report, and status and round in `metadata.yml`. Records only.

## Read before approving

**1. How the 60 lines are counted** — `REVIEW-POLICY.md:375-377` (unchanged since round 1)

```diff
 - The commits since its `reviewed-commit` only fix its findings (records in
-  the intent's folder aside), and change at most 60 lines outside tests.
+  the intent's folder aside), and change at most 60 lines outside tests. Added
+  and removed lines both count, as in `npm run check:intent`.
```

True of the code: `checkShape` sums `d.added + d.deleted` (`scripts/intent-check-lib.mjs:415`). It borrows only that part, because the command also counts tests and the whole branch, as the amendment says. This is the only changed line that affects which rounds may be short.
Second reading: agrees.

**2. Sentences are compared, and broken only if a test checks them** — `REVIEW-POLICY.md:383-390` (reworked in `fd44422`)

```diff
 - The reviewer reads the fix and the code that uses it, checks each finding is
   closed, tries a breakage for each changed line of behaviour, and runs
-  `verify` and `check:intent`. Everything else is carried over from the
-  previous report, which is named. The tier and `live-check:` are decided again
-  from the whole branch's diff, and every pass that applies to the fix is run
-  on it.
+  `verify` and `check:intent`. The reviewer compares a changed sentence that
+  agents follow, in a skill, an agent file, `CLAUDE.md` or the policy, with the
+  code or rule it describes, and says so. That sentence gets a breakage only if
+  a test checks it. Everything else is carried over from the previous report,
+  which is named. The tier and `live-check:` are decided again from the whole
+  branch's diff, and every pass that applies to the fix is run on it.
```

This says what the amended answer 2 says. The first new sentence has no condition, so a tested sentence is compared as well as broken. The second qualifies "a breakage for each changed line of behaviour" in the same bullet, so the two don't conflict. The last two sentences are only re-wrapped.
Second reading: agrees.

**3. Carried items, old findings, the pass table** — `REVIEW-POLICY.md:396-406` (unchanged since round 1)

```diff
   `reviewed-commit`, and counts as a round like any other. It copies what
   the fix didn't change of the previous report's `## Read before approving`,
   live-check steps, `## Not checked` and breakages, marked "carried from r<n>".
+  A carried item that this round made untrue is dropped or corrected instead,
+  and the report says which.
+- Earlier findings still open as "Worth a look" are named in one line under
+  `## Findings`, with their round (`r1 F2 to F4`), and not argued again.
+- The pass table lists all ten passes, each one not run on the fix marked
+  "carried from r<n>". "Verified myself" lists only what this round ran, and
+  points to `review-history.md` for the rest.
```

Answers 4, 1 and 3, almost in the intent's words. "Instead" makes the first sentence an exception to the copying rule before it.
Second reading: agrees.

## Live check

- not needed — no runtime path and no `.claude/settings.json` in the diff, and no "Not checked" item that only a live run can show.

## Not checked

- How a future reviewer agent acts on the new text. The next real short round is the first test.
- Whether a full round also skips breakages for sentences no test checks. Pass 4 doesn't say, and the intent covers short rounds only.

## Earlier rounds

- r1: rework — F1 fixed, F2 decided a (eric@laptop-ddhcbne9) and fixed

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: all five answers are there, answer 2 as amended; no other condition for a short round changed. An adjustment has no plan |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | pass: no spec; checked against "Exactly what changes" and the amendment |
| 4 | Tests prove the behaviour | not run: text only, no code to break, and I found no test that checks these sentences |
| 5 | Conventions | pass: the rule stays in one place, and the files that point to it needed no edit |
| 6 | Numbers in prose | pass: the intent's estimate "about 15 lines" is now 20 (15 added, 5 removed), within an adjustment's 60 |
| 7 | Documentation | pass: no contradiction found in "Short rounds", "The report" or the files that point to the section |
| 8 | Guardrails and hygiene | pass: no dependency, code or secret in the diff; lint is part of the coordinator's `verify` |
| 9 | Repository-specific footguns | pass (the list is empty) |
| 10 | Architecture | pass: no code; no KonMari step for an adjustment |

**Tests:** the kit suite passes, but it doesn't prove these sentences. No kit test mentions "Short rounds". My reading is the evidence.

**Tier:** Reviewed, from the path table (`REVIEW-POLICY.md`); `review_tier` says the same.

**The amended intent is true:**
- "A few kit tests check such sentences": yes, for example `scripts/templates-docs.test.mjs:158`, which matches a sentence in the policy and one in `/review`.
- "That command also counts tests and the whole branch": yes. `checkShape` leaves out only `intents/` files, and `scripts/check-intent.mjs` diffs from the merge base.
- The Problem section still has the wrong sentence, "No test can catch a change to one". The amendment corrects it by quoting it, so nobody is misled.

**The files that point to the section** (`/review`, `/auto` steps 5 and 6, both reviewer agents) only name it or repeat its second-reader rule. None says anything about breakages for sentences.

## Type check

```
type-check: PASS (intent 13, adjustment)
  note:  1 file(s), 20 line(s) changed outside intents/.
```
Exit 0.

## Mutants

None: the change is text and has no code to break.

| Mutant | Result |
| --- | --- |
| none | not applicable |

## Verified myself vs. taken on trust

Verified myself:
- **The diff and commits.** The base is still `main` (`49017af`). The rework `fd44422` changes only `REVIEW-POLICY.md`, 6 lines added and 6 removed, all in the one bullet.
- **`npm run check:intent`** in the worktree: PASS, exit 0.
- **`npm run test:kit`** in the worktree: 731 tests, 731 passed, 0 failed.
- **The code and tests the text and the amendment refer to**: `scripts/intent-check-lib.mjs:412-418`, `scripts/check-intent.mjs:77-96`, `scripts/templates-docs.test.mjs:150-205`.
- **The texts around the rule**: the whole policy, the review template, `/review` steps 0 to 4, `/auto` steps 5 and 6, and a search for every mention of short rounds outside `intents/`.
- **Sampling.** `npm run sdlc:scan -- --sample-due auto --exclude 13`: 3rd approved auto change, every 3rd, `sampled: yes`.
- **Coordinator, re-run:** the same scan after §2 was merged: 4th approved auto change, `sampled: no`. §2 is the 3rd.
- **Clean state.** I edited no file, pushed nothing and recorded no gate. `git status --short` is empty in the worktree and the main checkout.

- **Coordinator, re-run:** `npm run verify` in the worktree at `2438434`: exit 0, four PASS, 190 product and 731 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 1 file, 20 lines. Matches. There are no mutants to re-run.
- **Second reading:** a second fresh agent that saw the three hunks and the amended intent, not this report, agrees with all three.

Taken on trust:
- The full `npm run verify`: the coordinator runs it, and I didn't repeat it.
- That §12's reviewer named these five gaps in its hand-back; round 1 says that message isn't in the repository.
- The other two tests round 1's F2 names (`scripts/stops-lib.test.mjs`, `scripts/push-rules-docs.test.mjs`): I saw that they read skill and agent files, but didn't read their assertions in full.
