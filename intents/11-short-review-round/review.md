<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §11 review, round 3 — A shorter review round after a small fix

**What changed.** `REVIEW-POLICY.md` gets a section "Short rounds" that lets the round after a small fix read only that fix; the `/review` and `/auto` skills and both reviewer agents point to it. This rework added your decision on round 2's F4 and removed the conflict with §2.

**Verdict.** escalate — no finding needs rework; Reviewed tier: read `## Read before approving`, then approve.

**You.** Read `## Read before approving`; if you agree, type `/deliver 11`.

verdict: escalate
tier: reviewed
reviewed-commit: 9146924410f7795d05503ef0dabc07057b3681f0
round: 3
sampled: no
run: auto
live-check: not-needed
diff-read: not-needed

Tier: set by input 1, paths (`REVIEW-POLICY.md`, `.claude/skills/**`, `.claude/agents/**`, `.codex/agents/**`). `review_tier: reviewed` in the metadata agrees. This was a full round under the policy on `main`. The new rule would also have made it full, because the intent was amended.

## Findings

None.

Round 2's findings:

| r2 | Closed by | Result |
| --- | --- | --- |
| F1 copying a hunk the fix changed | `REVIEW-POLICY.md:390-392`: "copies what the fix didn't change" | closed, with F4 option a |
| F2 tier and live-check inputs outside the diff | not asked for | unchanged, worth a look |
| F3 an old `live_checked:` date still counts | not asked for; the same on `main` | unchanged, a candidate for its own intent |
| F4 tier rises in a short round | `REVIEW-POLICY.md:387-388`: "a tier higher than the previous round's … makes the round full" | closed |
| F5 conflict with §2 | the Attested row equals `main`'s again, and `:250` says "at every tier"; `git merge-tree` with `feat/2-fixtures` exits 0 | closed |

**Round 2's cases that the rework affects**

| Case | Answer from the text now | Clear and safe? |
| --- | --- | --- |
| Round 1 Attested, then you set `review_tier: reviewed` | full: every risky hunk is quoted and gets a second reading | yes, was r2 F4 |
| Round 1 Attested, then an unchanged hunk is seen to be Reviewed by meaning | full, same reason | yes, was r2 F4 |
| The fix is the first to touch a Reviewed path | full (round 2's answer was "short, with a second reading") | yes, and stricter |
| A new "Not checked" item raises the tier | full | yes |
| The previous round was already Reviewed, and so is this one | short; the changed risky hunks get a new second reading, and the others keep their recorded one | yes |
| The fix changed a quoted hunk | the old quote isn't copied; "The report" requires the hunk as the diff has it now, and the second reader gets it | yes, was r2 F1 |
| The fix changed what a live-check step shows | the old step isn't copied; `live-check:` is decided again and the step is rewritten | yes |
| The fix changed a line with an old breakage | the old row isn't copied; the changed line gets a new breakage | yes |
| The fix is the first to touch a runtime path that isn't Reviewed (`src/cli/`) | short, but `live-check:` becomes `owed` | yes, unchanged |
| The tier rises halfway through the round | the same round is completed in full | yes |
| Attested tier: "`/review` runs every pass" in the tier table | "Passes" says a short round runs fewer "at every tier" | yes: the exception is stated outside the table |
| Two short rounds in a row, with the same tier | allowed; each fix is read, and the cap counts both | yes, unchanged |

The other rows of round 2's table don't depend on the changed words, so their answers stand.

**Can an unreviewed change still reach `main` by following the text?** I found no way.
- Each commit after the previous `reviewed-commit` is a record, is read as part of the fix, or makes the round full.
- The merge check is unchanged, and it still blocks any commit after the new `reviewed-commit` that isn't a record or a listed tidy-up.
- What remains is a mistake in an earlier full round that a short round doesn't look for again. That is the trade the intent accepts.

## The change

- `REVIEW-POLICY.md` — the new section "Short rounds": when a round is short, what the reviewer, second reader and coordinator then do, what makes it full again, and what the report copies. Two sentences elsewhere allow for it (intent, "Exactly what changes", items 1 to 6; r1 F5, r2 F5).
- `.claude/skills/review/SKILL.md` — steps 0 and 3 say that a later round may be short (intent, the paragraph on pointers).
- `.claude/skills/auto/SKILL.md` — the same in step 5, items 3 and 4, and in the coordinator's re-check, step 6 (same paragraph; r1 F5).
- `.claude/agents/compliance-check-agent-reviewer.md`, `.codex/agents/compliance-check-agent-reviewer.toml` — the reviewer is told the same (same paragraph).
- `intents/11-short-review-round/` — the rule as amended twice with your words, the status and round, and the reports of rounds 1 and 2.

Five files and 55 lines outside `intents/`, within the intent's limits of 5 and 60. No script changed, and every file has a reason in the intent.

## Read before approving

Every changed hunk outside `intents/`. All are on Reviewed paths. "Changed in r3" marks the two that this rework touched. The hunk on the Attested row that round 2 quoted is gone: the row equals `main`'s.

- `REVIEW-POLICY.md:363-392` (changed in r3)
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
+- A new HIGH or CRITICAL finding, a tier higher than the previous round's, or a
+  fix that reaches further than expected, makes the round full.
+- The report says `Short round: <why it qualifies>` under the header, updates
+  `reviewed-commit`, and counts as a round like any other. It copies what
+  the fix didn't change of the previous report's `## Read before approving`,
+  live-check steps, `## Not checked` and breakages, marked "carried from r<n>".
```
  This is the amended rule. A script compared it with the intent's items 1 to 6, ignoring layout, capitals and punctuation: identical, 259 words each. "If it's unclear … it is full" comes from the intent's constraints. The last two points are what this rework changed: a rise in tier now means a full round, and no outdated hunk is copied. Second reading: agrees.

- `REVIEW-POLICY.md:249-250` (changed in r3)
```diff
 Each pass reports `pass`, `findings`, or `not run` with the reason.
+A short round runs less than all of them, at every tier ("Short rounds").
```
  "At every tier" replaces the words that stood in the Attested row, so the table is untouched and §2 merges without a conflict. Second reading: agrees.

- `REVIEW-POLICY.md:345-349`
```diff
 `verdict: attest` means "no findings needing rework — approve if you agree".
 `rework` lists what must change; the implementer fixes it and `/review` runs
-again (`round` increments). The words each verdict is written in on the
-report's `**Verdict.**` line are in the template's table.
+again (`round` increments), in full or short ("Short rounds"). The words each
+verdict is written in on the report's `**Verdict.**` line are in the
+template's table.
```
  This is where the policy describes a new round. Only "in full or short" is new; the rest is re-wrapped. Second reading: agrees.

- `.claude/skills/review/SKILL.md:37-41`
```diff
   rework`) and its text verbatim, and `review.md` keeps one line per round
   under `## Earlier rounds` (the policy's "Earlier rounds").
   `review-history.md` starts with this skill's stamp line.
+  Round n+1 may be short, which narrows steps 3 and 4: `REVIEW-POLICY.md` →
+  "Short rounds".
```
  The pointer sits where the skill describes round n+1. Step 2 (the tier) isn't narrowed, which matches "decided again" in the policy. Second reading: agrees.

- `.claude/skills/review/SKILL.md:71-73`
```diff
-Run all ten passes from `REVIEW-POLICY.md`, in order. For each, record
+Run all ten passes from `REVIEW-POLICY.md`, in order (a short round: its
+"Short rounds"). For each, record
 `pass`, `findings (n)`, or `not run — <why>`.
```
  It keeps "all ten passes" from contradicting the policy. Second reading: agrees.

- `.claude/skills/auto/SKILL.md:197-200`
```diff
 3. Delegate `/review` to `compliance-check-agent-reviewer`, telling it `run: auto` and
    that every finding needing rework must say "Needs rework:" or "Needs
-   decision:" (`REVIEW-POLICY.md` → "The report").
+   decision:" (`REVIEW-POLICY.md` → "The report"). A round after rework may be
+   short: `REVIEW-POLICY.md` → "Short rounds".
```
  It is in the step that launches each round. The cap, the stops and the resume table are unchanged. Second reading: agrees.

- `.claude/skills/auto/SKILL.md:210-216`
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
  It matches the policy's line on the second reader. "Never the report" still applies to both kinds of round. Second reading: agrees.

- `.claude/skills/auto/SKILL.md:264-265`
```diff
-Before writing each round's `review.md`, re-run in the worktree, yourself:
+Before writing each round's `review.md`, re-run in the worktree, yourself (for
+a short round, what `REVIEW-POLICY.md` → "Short rounds" lists):
```
  The list below it still applies to a full round. For a short one, the policy's list replaces it. Second reading: agrees.

- `.claude/agents/compliance-check-agent-reviewer.md:10-14`
```diff
 **`REVIEW-POLICY.md` is the policy you apply**: its tiers, its ten passes,
 and its report format. The sections below are the detailed how-to. Read the
 change's `intents/<id>-<slug>/` folder first. The intent, spec and approved
-plan are what you check the diff against (pass 1).
+plan are what you check the diff against (pass 1). A round after rework may be
+short, which narrows what you read and run: `REVIEW-POLICY.md` → "Short rounds".
```
  The agent's later instructions describe a full round, and this line comes before them. Second reading: agrees.

- `.codex/agents/compliance-check-agent-reviewer.toml:12-15`
```diff
 Do not trust the implementer's summary; re-derive the behaviour from the diff,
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
- The merge with §2 was tried against `feat/2-fixtures` at `c1ea2da`. Later commits there could still conflict.

## Earlier rounds

- r2: rework — F4 decided a (eric@laptop-ddhcbne9) and fixed, F1 fixed with it, F5 fixed, F2 and F3 no change asked
- r1: rework — F1 to F4 decided a (eric@laptop-ddhcbne9) and fixed, F5 fixed, F6 no change asked

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: rule text identical to the amended intent, five files, 55 lines, nothing extra. No plan (adjustment) |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | pass: no spec; checked against the intent's rule and constraints, and the cases above |
| 4 | Tests prove the behaviour | not run — no code changed, so there is no line to mutate |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass: the rework adds no number; round 2 checked the §1 examples, and the conditions they rest on didn't change |
| 7 | Documentation | pass: where `CLAUDE.md`, `sdlc.md` and `intents/README.md` mention rounds, they stay correct |
| 8 | Guardrails and hygiene | pass: lint passes with a cap of 0 warnings, no dependency, no secret, `git diff --check` clean |
| 9 | Repository-specific footguns | pass: the list is empty |
| 10 | Architecture | pass: the rule is written once and the other files point to it. No `konmari.md` (an adjustment has none) |

## Type check

```
type-check: PASS (intent 11, adjustment)
  note:  5 file(s), 55 line(s) changed outside intents/.
exit: 0
```

## Mutants

None: the change has no code. **The tests pass, but they don't prove this change**: it is text for agents, and the intent rules out script changes, so I don't count that as a finding.

| Mutant | Result |
| --- | --- |
| none applicable | — |

## Verified myself vs. taken on trust

Verified:
- `npm run verify` in the worktree at `9146924`: exit 0, four PASS lines (typecheck, lint, test, test:kit), 190 product and 712 kit tests, 0 kit tests failed or skipped.
- `npm run check:intent`: exit 0, PASS, 5 files, 55 lines.
- `npm run sdlc:scan -- --sample-due auto --exclude 11`: first approved auto change, `sampled: no`.
- `git merge-tree --write-tree feat/2-fixtures HEAD`: exit 0, no conflict. The same against `main` (`83649b7`): exit 0.
- All table rows in `REVIEW-POLICY.md`, `main` against this branch: no difference.
- The policy's rule against the amended intent's, compared by a script outside the repo: identical.
- The commits since round 2's `reviewed-commit` (`d17d187`): `d2adce1` touches only `REVIEW-POLICY.md` (7 lines added, 7 removed), and the other three touch only the intent's folder. `9146924` changes only `auto_round` and `auto_stopped`.
- The cases, against `REVIEW-POLICY.md` and the `auto` and `review` skills read in full, plus a search for rounds, passes and second readings in the other skills, `sdlc.md`, `CLAUDE.md`, `intents/README.md` and the reviewer agents.
- The worktree is clean at `9146924`. I changed no tracked file and pushed nothing.

- **Coordinator, re-run:** `npm run verify` in the worktree at `9146924`: exit 0, four PASS, 190 product and 712 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 5 files, 55 lines. Matches. There are no mutants to re-run.
- **Coordinator, re-run:** `git merge-tree` with `feat/2-fixtures`: no conflict. Matches.
- **Second reading:** a fresh agent that saw the hunks and the intent, not this report, agrees with every hunk.

On trust:
- Round 2's checks that the rework doesn't affect: §1's rounds 2 to 4 measured against the conditions, how the scripts read a report with the new markers, and F3.
- The round times (2 h 08, 32, 24 and 17 minutes) and the 167 breakages: round 1 checked them, and I didn't measure them again.
