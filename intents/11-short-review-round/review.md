<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §11 review, round 2 — A shorter review round after a small fix

**What changed.** `REVIEW-POLICY.md` gets a section "Short rounds" that lets the round after a small fix read only that fix; the `/review` and `/auto` skills and both reviewer agents point to it. The rework added your four decisions on round 1.

**Verdict.** rework — 2 findings need rework, 1 of them your decision.

**You.** Answer F4, for example `/auto 11, F4 a`.

verdict: rework
tier: reviewed
reviewed-commit: d17d18768071ae99ac302abbe99490796edd5027
round: 2
sampled: no
run: auto
live-check: not-needed
diff-read: not-needed

Tier: set by input 1, paths (`REVIEW-POLICY.md`, `.claude/skills/**`, `.claude/agents/**`, `.codex/agents/**`). `review_tier: reviewed` in the metadata agrees. This was a full round under the policy on `main`. The new rule would also have made it full, because the rework changed the intent.

## Findings

F1 to F5 of round 1 are closed (table below). The first reviewer found no case where an unread fix reaches `main`, and asks for no change (F1 to F3). F4 comes from the second reading, F5 from the coordinator.

**F1 · LOW** `REVIEW-POLICY.md:390-392` — "copies the previous report's `## Read before approving`" doesn't say what to do with a hunk the fix changed. Copied literally, the report would show you old code marked "carried from r1".
- **Other text settles it.** "The report" requires each hunk "as the diff has it". The second reader gets the changed risky hunks from this same section, so they must be there in their new form.
- **Live-check steps.** A stale step fails visibly when it is run. A step for new behaviour comes from deciding `live-check:` again.
- **Breakages.** A stale "killed" row can at worst make `/konmari` discard a tidy-up.

Worth a look. If the section is ever edited: "copies … what the fix didn't change".

**F2 · LOW** `REVIEW-POLICY.md:383-385` — the tier and `live-check:` are decided again "from the whole branch's diff", but not every input is in the diff. `review_tier:` is in the metadata, and "Live checks" rule 3 looks at the "Not checked" items.
- **Case.** Round 1 owes a live check only because of real model output (rule 3). A reader who looks at the diff alone would write `not-needed`.
- **Other text settles it.** `/review` step 2 still names all three tier inputs, and step 4 all three live-check rules. The "Not checked" list is copied into the new report, so the item is in front of the reviewer.

Worth a look.

**F3 · LOW** `scripts/intent-check-lib.mjs:311-323` (unchanged by this branch) — a `live_checked:` recorded before a later rework still counts afterwards.
- **Case.** You approve the live check, then ask for one more fix. The new round says `owed`, but the old date satisfies `check:intent`, and `/drain` treats the stop as answered. No rule says to clear the date.
- **Not caused by this change.** It is the same on `main` today, after a full round or a short one. The intent rules out script and gate changes.

Worth a look: a candidate for its own intent.

**F4 · MEDIUM** `REVIEW-POLICY.md:387` — if the tier rises to Reviewed in a short round, older risky hunks get no second reading. Round 1 is Attested, so nobody gave a second reading. Before round 2 you set `review_tier: reviewed`, or round 2 sees that an unchanged hunk is Reviewed "by meaning". All the conditions still hold, the round is short, and "the second reader reads only the changed risky hunks". The change then merges as Reviewed with hunks no second reader saw, which contradicts the tier table.
Needs decision:
a) add "a tier higher than the previous round's" to what makes the round full, and, for F1, "copies what the fix didn't change of the previous report's …" · b) add only the first · c) leave it
Recommend a: both are a few words in lines that change anyway, and a rise in tier is rare.
Decided a (eric@laptop-ddhcbne9: "/auto 11, F4 a").

**F5 · LOW** `REVIEW-POLICY.md:39` — the words added to the Attested row make this branch conflict with §2's, which changes the next row (tried with `git merge-tree`). Whichever merges second would stop.
Needs rework: restore the row, and say it in the line under "Passes" instead, for example "A short round runs less than all of them, at every tier ("Short rounds")". Check with `git merge-tree --write-tree feat/2-fixtures <branch>`.

**Round 1's findings**

| r1 | Closed by | Result |
| --- | --- | --- |
| F1 tier and live check carried over | `REVIEW-POLICY.md:383-386`: both decided again, and every pass that applies runs on the fix | closed |
| F2 weakened test | `:373-374`: "remove or loosen no existing test assertion" | closed |
| F3 changed intent | `:373`: "change neither the intent, the spec nor the approved plan" | closed |
| F4 carried parts | `:390-392`: copied and marked "carried from r<n>" | closed (see F1 above) |
| F5 two contradicting sentences | `:39` and `.claude/skills/auto/SKILL.md:213` | closed |
| F6 | no change asked | unchanged |

**The rule on real cases, against the new text**

| Case | Answer from the text | Clear and safe? |
| --- | --- | --- |
| §1 round 2 | full: two HIGH findings, 116 lines outside tests | yes |
| §1 round 3 | short: 21 lines outside tests; the fix raised test time limits and added tests, but removed or loosened no assertion | yes |
| §1 round 4 | short: 13 lines; refusal cases were added, none removed | yes |
| Live check fails, rated HIGH | full | yes |
| Live check fails, rated MEDIUM or LOW, no tidy-up commit | short | yes |
| Live check fails after a kept tidy-up | full: the tidy-up commits fix no finding | yes |
| You describe the defect yourself | full, as unclear | yes |
| KonMari found nothing to tidy | `konmari.md` is a record, so it doesn't count | yes |
| The fix is the first to touch a runtime path | short, but `live-check:` becomes `owed` | yes, was r1 F1 |
| The fix is the first to touch a Reviewed path | short, but the tier becomes Reviewed and the hunk gets a second reading | yes, was r1 F1 |
| Two short rounds in a row | allowed; each fix is read, and the cap still counts them | yes |
| `re-check mismatch` redo | same round, same answer | yes |
| Rebase or merge of `main` before the round | full | yes |
| Your decision amends the intent, spec or plan | full (this round is one) | yes |
| Previous round stopped early on a red `verify` | full: it didn't run every pass that applied | yes |
| The fix changed a hunk or a live-check step that the report copies | quote the new hunk, as "The report" says | yes for a careful agent: F1 |
| The live check was owed by rule 3 only | still owed, from the copied "Not checked" item | yes for a careful agent: F2 |
| A round becomes full halfway, through the reviewer | the remaining passes run in the same round | yes |
| A round becomes full halfway, through the second reader after the re-check | the same round is completed in full. If the finding needs rework, the next round is full too | yes |
| `live_checked:` recorded before a later rework | the old date still counts, in any kind of round | no, but already so on `main`: F3 |

## The change

- `REVIEW-POLICY.md` — the new section "Short rounds": when a round is short, what the reviewer, second reader and coordinator then do, what makes it full again, and what the report copies. Three sentences elsewhere now allow for it (intent, "Exactly what changes", items 1 to 6; r1 F5).
- `.claude/skills/review/SKILL.md` — steps 0 and 3 say that a later round may be short (intent, the paragraph on pointers).
- `.claude/skills/auto/SKILL.md` — the same in step 5, items 3 and 4, and in the coordinator's re-check, step 6 (same paragraph; r1 F5).
- `.claude/agents/compliance-check-agent-reviewer.md`, `.codex/agents/compliance-check-agent-reviewer.toml` — the reviewer is told the same (same paragraph).
- `intents/11-short-review-round/` — the amended rule with your words, the status and round, and round 1's report.

Five files and 57 lines outside `intents/`, within the intent's limits of 5 and 60. No script changed, and every file has a reason in the intent.

## Read before approving

Every changed hunk outside `intents/`. All are on Reviewed paths. "Changed in r2" marks the three that the rework touched.

- `REVIEW-POLICY.md:363-392` (changed in r2)
```diff
+
+## Short rounds
+
+A round after rework is **short** when all of these hold. If it's unclear
+whether they do, it is full.
+
+- The previous round ran every pass that applied, or was itself short.
+- It had no CRITICAL or HIGH finding that needed rework.
+- The commits since its `reviewed-commit` only fix its findings (records in
+  the intent's folder aside), and change at most 60 lines outside tests.
+- They add no dependency, change neither the intent, the spec nor the approved
+  plan, and remove or loosen no existing test assertion.
+
+In a short round:
+
+- The reviewer reads the fix and the code that uses it, checks each finding is
+  closed, tries a breakage for each changed line of behaviour, and runs
+  `verify` and `check:intent`. Everything else is carried over from the
+  previous report, which is named. The tier and `live-check:` are decided again
+  from the whole branch's diff, and every pass that applies to the fix is run
+  on it.
+- On the Reviewed tier, the second reader reads only the changed risky hunks.
+- The coordinator re-runs `verify`, `check:intent`, the breakages the fix had
+  to catch and those that survived this round, but not older survivors.
+- A new HIGH or CRITICAL finding, or a fix that reaches further than expected,
+  makes the round full.
+- The report says `Short round: <why it qualifies>` under the header, updates
+  `reviewed-commit`, and counts as a round like any other. It copies the
+  previous report's `## Read before approving`, live-check steps,
+  `## Not checked` and breakages, marked "carried from r<n>".
```
  This is the amended rule. I compared it with the intent's items 1 to 6 by script, ignoring layout, capitals and punctuation: identical. "If it's unclear … it is full" comes from the intent's constraints. Every commit after the previous `reviewed-commit` is either read as part of the fix or makes the round full, so the merge check's rule still holds. Second reading: agrees with the conditions; objects to one point under "In a short round": F4.

- `REVIEW-POLICY.md:39` (changed in r2)
```diff
-| **Attested** | `/review` runs every pass and writes `review.md` | read the report, not the diff; if you agree with its scope, merge | `src/**` not listed below, tests-only changes, `scripts/**` not listed below, build config |
+| **Attested** | `/review` runs every pass (fewer in a short round) and writes `review.md` | read the report, not the diff; if you agree with its scope, merge | `src/**` not listed below, tests-only changes, `scripts/**` not listed below, build config |
```
  It removes the contradiction r1 F5 named. Only the words in brackets are new; the paths and what you do are the same. Second reading: agrees.

- `REVIEW-POLICY.md:249-250`
```diff
 Each pass reports `pass`, `findings`, or `not run` with the reason.
+A short round runs less than all of them ("Short rounds").
```
  Without it, "Passes" would contradict the new section. Second reading: agrees.

- `REVIEW-POLICY.md:345-349`
```diff
 `rework` lists what must change; the implementer fixes it and `/review` runs
-again (`round` increments). The words each verdict is written in on the
-report's `**Verdict.**` line are in the template's table.
+again (`round` increments), in full or short ("Short rounds"). The words each
+verdict is written in on the report's `**Verdict.**` line are in the
+template's table.
```
  This is where the policy describes a new round. Only "in full or short" is new; the rest is re-wrapped. Second reading: agrees.

- `.claude/skills/review/SKILL.md:39-41`
```diff
   `review-history.md` starts with this skill's stamp line.
+  Round n+1 may be short, which narrows steps 3 and 4: `REVIEW-POLICY.md` →
+  "Short rounds".
```
  The pointer sits where the skill describes round n+1. Step 2 (the tier) isn't narrowed, and the policy section now says the tier and `live-check:` are decided again. Second reading: agrees.

- `.claude/skills/review/SKILL.md:71-73`
```diff
-Run all ten passes from `REVIEW-POLICY.md`, in order. For each, record
+Run all ten passes from `REVIEW-POLICY.md`, in order (a short round: its
+"Short rounds"). For each, record
 `pass`, `findings (n)`, or `not run — <why>`.
```
  It removes a contradiction with "all ten passes". Second reading: agrees.

- `.claude/skills/auto/SKILL.md:197-200`
```diff
 3. Delegate `/review` to `compliance-check-agent-reviewer`, telling it `run: auto` and
    that every finding needing rework must say "Needs rework:" or "Needs
-   decision:" (`REVIEW-POLICY.md` → "The report").
+   decision:" (`REVIEW-POLICY.md` → "The report"). A round after rework may be
+   short: `REVIEW-POLICY.md` → "Short rounds".
```
  It is in the step that launches each round. The cap, the stops and the resume table are unchanged. Second reading: agrees.

- `.claude/skills/auto/SKILL.md:210-216` (changed in r2)
```diff
    **On the Reviewed tier, launch the second reading yourself here**,
    as `/review` step 4 says (the reviewer agent cannot launch an agent): a
    fresh `compliance-check-agent-reviewer` given only the hunks of `## Read before
-   approving`, the spec and the plan, never the report; record each answer
+   approving` (a short round: only the changed risky hunks), the spec and the
+   plan, never the report; record each answer
    under its hunk ("second reading: agrees" or its objection) before you
    commit. Commit it on the branch, then `npm run push-branch -- <id>`.
```
  It closes the other half of r1 F5 and matches the policy's line on the second reader. "Never the report" still applies to both kinds of round. Second reading: agrees.

- `.claude/skills/auto/SKILL.md:264-265`
```diff
-Before writing each round's `review.md`, re-run in the worktree, yourself:
+Before writing each round's `review.md`, re-run in the worktree, yourself (for
+a short round, what `REVIEW-POLICY.md` → "Short rounds" lists):
```
  The list below it still applies to a full round. For a short one, the policy's list replaces it. Second reading: agrees.

- `.claude/agents/compliance-check-agent-reviewer.md:12-14`
```diff
-plan are what you check the diff against (pass 1).
+plan are what you check the diff against (pass 1). A round after rework may be
+short, which narrows what you read and run: `REVIEW-POLICY.md` → "Short rounds".
```
  The agent's later instructions describe a full round, and this line comes before them. Second reading: agrees.

- `.codex/agents/compliance-check-agent-reviewer.toml:14-15`
```diff
 the tests, and spec.md's acceptance criteria.
+A round after rework may be short, which narrows what you read and run:
+REVIEW-POLICY.md -> "Short rounds".
```
  The same line for the Codex version. Second reading: agrees.

## Live check

not needed — no runtime path and no `.claude/settings.json` is touched. The change is text for agents, and there is nothing to run before the merge.

## Not checked

- Whether an agent really follows the rule. I walked it through the cases on paper; no short round has been run. The first real one will show it.
- The time saved. The intent calls "perhaps 20 minutes of §1's 41" an estimate, and I can't reproduce it.
- The Codex reviewer agent was read, not run.
- A short round names no end-to-end suite (r1 F6). None exists yet; the change that adds one should add it here.

## Earlier rounds

- r1: rework — F1 to F4 decided a (eric@laptop-ddhcbne9) and fixed, F5 fixed, F6 no change asked

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | findings (F5, a conflict with §2): rule text identical to the amended intent, five files, 57 lines, nothing extra. No plan (adjustment) |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | findings (F4; F1, F2: worth a look). No spec; checked against the intent's rule and constraints |
| 4 | Tests prove the behaviour | not run — no code changed, so there is no line to mutate |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass: the intent's §1 examples still hold under the amended rule; the time saving is a stated estimate |
| 7 | Documentation | pass: `CLAUDE.md`, `sdlc.md` and `intents/README.md` describe rounds in general and stay correct |
| 8 | Guardrails and hygiene | pass: lint passes with a cap of 0 warnings, no dependency, no secret, `git diff --check` clean |
| 9 | Repository-specific footguns | pass: the list is empty |
| 10 | Architecture | pass: the rule is written once and the other files point to it. No `konmari.md` (an adjustment has none) |

F3 is about unchanged code, so it belongs to no pass of this diff.

## Type check

```
type-check: PASS (intent 11, adjustment)
  note:  5 file(s), 57 line(s) changed outside intents/.
exit: 0
```

## Mutants

None: the change has no code. **The tests pass, but they don't prove this change.** I found no script that reads the new section, and the intent rules out script changes, so I don't count that as a finding.

| Mutant | Result |
| --- | --- |
| none applicable | — |

## Verified myself vs. taken on trust

Verified:
- `npm run verify` in the worktree at `d17d187`: exit 0, four PASS lines, 190 product and 712 kit tests, 0 failed, 0 skipped.
- `npm run check:intent`: exit 0, PASS.
- `npm run sdlc:scan -- --sample-due auto --exclude 11`: first approved auto change, `sampled: no`.
- The policy's rule against the amended intent's, compared by a script outside the repo: identical.
- The rework commit `b8fb66a` touches only `REVIEW-POLICY.md` and `.claude/skills/auto/SKILL.md`. `d17d187` changes only `metadata.yml`.
- §1's three reworks, from `git diff --numstat` between the reviewed commits: 116, 21 and 13 lines outside tests and `intents/`. For the last two I also read the test, `plan.md` and `vitest.config.ts` diffs: no assertion was removed or loosened, and `plan.md` only gained Progress notes.
- **The new markers and the parsers**, on §1's real `review.md`. A `Short round:` line under the header and a "Carried from r3." line below `## Live check` change nothing that the header, `result:` and page-link readers return. A marker inside the heading (`## Live check (carried from r3)`) makes the last two return nothing. The template fixes the headings, so put the marker below them.
- F3, by reading `checkLiveCheck` in `scripts/intent-check-lib.mjs`, the matching line in `scripts/drain-lib.mjs`, and a search of the policy, `sdlc.md`, `intents/README.md` and `.claude/` for a rule that clears the date: none.
- The cases, against `REVIEW-POLICY.md`, the `auto`, `review`, `live-check` and `konmari` skills in the parts that describe rounds, and the parts of `drain`, `deliver`, `sdlc.md`, `intents/README.md` and the reviewer agents that mention rounds or `live_checked`.
- The worktree is clean at `d17d187`. I changed no tracked file, made no clone and pushed nothing.

- **Coordinator, re-run:** `npm run verify` in the worktree at `d17d187`: exit 0, four PASS, 190 product and 712 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 5 files, 57 lines. Matches. There are no mutants to re-run.
- **Coordinator:** read the policy text behind F4 and agrees with it; reproduced F5 with `git merge-tree`.

On trust:
- The round times (2 h 08, 32, 24 and 17 minutes) and the 167 breakages: round 1 checked them, and I didn't measure them again.
- F3 was not reproduced by a run.
