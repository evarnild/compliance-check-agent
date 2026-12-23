<!-- generated-by: compliance-check-agent/review@0.5.0 -->

# Round 1 (history)

# §13 review, round 1 — Five gaps in the short-round rule's wording

**What changed.** `REVIEW-POLICY.md` → "Short rounds" now answers the five questions §12's reviewer had to guess at.

**Verdict.** rework — 2 findings need rework, 1 of them your decision (decided a).

**You.** Nothing now: F1 and F2 are decided, the implementer fixes both, and round 2 follows.

- verdict: rework
- tier: reviewed
- reviewed-commit: d96ec1bbc1f436085dc20f9627b0b18fb06a192c
- round: 1
- sampled: yes
- run: auto
- live-check: not-needed
- diff-read: not-needed

## Findings

**F1 · LOW** `REVIEW-POLICY.md:385-387` — "in a skill or the policy" is narrower than the intent's answer 2 ("a changed sentence that agents follow"). Read literally, it leaves out `.claude/agents/**`, `CLAUDE.md` and `sdlc.md`. The effect is small: a reviewer who looks for a breakage there finds none and compares the text anyway. The intent's own problem statement uses the same words. "Such as in a skill or the policy" would close it.
The second reader objects to the same words: after a fix in an agent file or `CLAUDE.md`, the reviewer would have to guess again.
Needs rework: name the places, "in a skill, an agent file, `CLAUDE.md` or the policy". Don't drop the list, or the rule could be read to cover the product's `prompts/`, which count as code.

**F2 · LOW** `REVIEW-POLICY.md:385-387` — from the second reading. "Gets no breakage" is too absolute. The intent's reason, "No test can catch a change to one", is false: some kit tests check such sentences, for example `scripts/templates-docs.test.mjs:158` (the policy and `/review`), `scripts/stops-lib.test.mjs` (`/auto`) and `scripts/push-rules-docs.test.mjs` (skills and agent files). If a fix corrects a sentence and adds a test for it, a short round would skip the breakage that shows whether the test proves anything.
Needs decision:
a) add "unless a test checks it", in the policy and in the intent's answer 2 · b) leave it
Recommend a: three words keep the breakage where one is possible.
Decided a — 2026-12-23T09:03Z eric@laptop-ddhcbne9: "/auto 13, all recommended".

## The change

- `REVIEW-POLICY.md`, "Short rounds" (the intent's "Exactly what changes", 1 to 5):
  - The 60 lines are added plus removed (5).
  - A changed sentence that agents follow is compared with the code or rule it describes, not broken on purpose (2).
  - A carried item that is no longer true is dropped or corrected, and the report says which (4).
  - Open "Worth a look" findings get one line with their round (1).
  - The pass table always has ten rows, and "Verified myself" holds only this round's work (3).
- `intents/13-short-round-wording/metadata.yml` — status `in-review` and `auto_round: 1`; records only.

## Read before approving

**1. How the 60 lines are counted** — `REVIEW-POLICY.md:375-377`

```diff
 - The commits since its `reviewed-commit` only fix its findings (records in
-  the intent's folder aside), and change at most 60 lines outside tests.
+  the intent's folder aside), and change at most 60 lines outside tests. Added
+  and removed lines both count, as in `npm run check:intent`.
```

True of the code: `checkShape` sums `d.added + d.deleted` (`scripts/intent-check-lib.mjs:415`). The intent says "as `npm run check:intent` counts them", but that command counts the whole branch, tests included. Copying the phrase would have clashed with "outside tests" and "since its `reviewed-commit`". The new sentence borrows only the added-plus-removed part, so the different wording is right. This is the one line that affects which rounds may be short, as the intent allows.
Second reading: agrees.

**2. No breakage for a sentence** — `REVIEW-POLICY.md:383-390`

```diff
 - The reviewer reads the fix and the code that uses it, checks each finding is
   closed, tries a breakage for each changed line of behaviour, and runs
-  `verify` and `check:intent`. Everything else is carried over from the
+  `verify` and `check:intent`. A changed sentence that agents follow, in a skill
+  or the policy, gets no breakage: the reviewer compares it with the code or
+  rule it describes, and says so. Everything else is carried over from the
   previous report, which is named. The tier and `live-check:` are decided again
   from the whole branch's diff, and every pass that applies to the fix is run
   on it.
```

Answer 2, beside the breakage rule it qualifies. It replaces the breakage with a named check, so the sentence is still reviewed. Product prompts (`prompts/`) are not named, so they aren't exempted. F1 is about the words "in a skill or the policy".
Second reading: objects twice: the list of places is too narrow (F1), and "gets no breakage" is too absolute (F2).

**3. Carried items, old findings, the pass table** — `REVIEW-POLICY.md:397-406`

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

Answers 4, 1 and 3, almost in the intent's words. "Instead" makes the first sentence an exception to the copying rule just before it, so the two don't conflict. `review-history.md` is where the earlier round's full text goes ("Earlier rounds").
Second reading: agrees.

## Live check

- not needed — no runtime path and no `.claude/settings.json` in the diff, and no "Not checked" item that only a live run can show.

## Not checked

- How a future reviewer agent acts on the new text. I replayed one past round; the next real short round is the first test.
- Rounds with a carried live check, or a short round after another short round: §12's round 2 had neither.
- Whether a full round also skips breakages for sentences. Pass 4 doesn't say, and the intent covers short rounds only.

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | findings (2): F1, F2. All five answers are there; no other condition for a short round changed. An adjustment has no plan |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | pass: no spec; checked against "Exactly what changes" |
| 4 | Tests prove the behaviour | not run: text only, no line of code to break |
| 5 | Conventions | pass: the rule stays in one place, and the files that point to it needed no edit |
| 6 | Numbers in prose | pass: "about 15 lines" is 14 (12 added, 2 removed) |
| 7 | Documentation | pass: no contradiction found in the texts listed below |
| 8 | Guardrails and hygiene | pass: no dependency, code or secret in the diff; lint is part of the coordinator's `verify` |
| 9 | Repository-specific footguns | pass (the list is empty) |
| 10 | Architecture | pass: no code; no KonMari step for an adjustment |

**Tests:** the kit suite passes, but it doesn't prove these sentences: none of its document tests that I found checks them. My reading is the evidence. (Some do check other sentences of this kind: F2.)

**Tier:** Reviewed, from the path table (`REVIEW-POLICY.md`); `review_tier` says the same.

**Contradictions looked for, none found:**
- **`/auto` step 6** puts the coordinator's re-runs under "Verified myself". They are run in this round, so "only what this round ran" holds.
- **The template's heading** is "Verified myself vs. taken on trust". The new rule limits the first half and doesn't mention the second, so trust items may still be carried.
- **`/konmari` step 3** re-applies killed mutants from the latest `review.md`. Breakages are still copied there, so it still finds them.
- **"Passes"** asks for `pass`, `findings` or `not run`. "Carried from r<n>" is added to that result and doesn't replace it.
- **The pointers** in the reviewer agents (`.claude/`, `.codex/`), `/review` and `/auto` only name the section or repeat its second-reader rule.

**Replay of §12's round 2:** nothing in that report would have to differ.
- F2 to F4 are in one line with their round.
- All ten passes are listed, with 3, 4 and 10 marked as carried.
- The drain sentence was compared with the code, and the report says so.
- The untrue "Not checked" item was dropped, and the report says so.
- "Verified myself" points to `review-history.md`.
- Its "6 lines (added plus removed)" is right: `7af6662` has 3+1 and 1+1 outside `intents/`.

So two reviewers would now act the same way on the five points, except for the cases in F1 and F2.

## Type check

```
type-check: PASS (intent 13, adjustment)
  note:  1 file(s), 14 line(s) changed outside intents/.
```
Exit 0.

## Mutants

None: the change is text and has no code to break.

| Mutant | Result |
| --- | --- |
| none | not applicable |

## Verified myself vs. taken on trust

Verified myself:
- **The diff and commits.** `main` is still the branch's base (`49017af`). Three commits: the text, and two that change only `metadata.yml`.
- **`npm run check:intent`** in the worktree: PASS, exit 0.
- **`npm run test:kit`** in the worktree: 731 tests, 731 passed, 0 failed.
- **The counting code**: `scripts/intent-check-lib.mjs:413-418` and `scripts/check-intent.mjs:79-94`.
- **The texts around the rule**: the whole policy, the review template, the `/review` skill, `/auto` steps 5 and 6, the parts of `/konmari` about review rounds, the opening of both reviewer agents, and §12's round 2 report.
- **Sampling.** `npm run sdlc:scan -- --sample-due auto --exclude 13`: 3rd approved auto change, every 3rd, `sampled: yes`.
- **Clean state.** I edited no file, pushed nothing and recorded no gate. `git status --short` is empty in the worktree and the main checkout.

- **Coordinator, re-run:** `npm run verify` in the worktree at `d96ec1b`: exit 0, four PASS, 190 product and 731 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 1 file, 14 lines. Matches. There are no mutants to re-run.
- **Coordinator:** read the three tests F2 names and agrees that they check sentences agents follow; that raised the verdict from the reviewer's `escalate` to `rework`.
- **Second reading:** a fresh agent that saw the hunks and the intent, not this report. Its two objections are F1's rework and F2.

Taken on trust:
- The full `npm run verify`: the coordinator runs it, and I didn't repeat it.
- That §12's reviewer named these five gaps in its hand-back; that message isn't in the repository.
