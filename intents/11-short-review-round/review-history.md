<!-- generated-by: compliance-check-agent/review@0.5.0 -->

# Round 2 (history)

# §11 review, round 2 — A shorter review round after a small fix

**What changed.** `REVIEW-POLICY.md` gets a section "Short rounds" that lets the round after a small fix read only that fix; the `/review` and `/auto` skills and both reviewer agents point to it. The rework added your four decisions on round 1.

**Verdict.** rework — 2 findings need rework, 1 of them your decision.

**You.** Answer F4, for example `/auto 11, F4 a`.

- verdict: rework
- tier: reviewed
- reviewed-commit: d17d18768071ae99ac302abbe99490796edd5027
- round: 2
- sampled: no
- run: auto
- live-check: not-needed
- diff-read: not-needed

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

# Round 1 (history)

# §11 review, round 1 — A shorter review round after a small fix

**What changed.** `REVIEW-POLICY.md` gets a section "Short rounds" that lets the round after a small fix read only that fix, and the `/review` and `/auto` skills and both reviewer agents point to it.

**Verdict.** rework — 5 findings need rework, 4 of them your decision.

**You.** Answer F1 to F4, for example `/auto 11, all recommended` or `/auto 11, F1 a, F2 a, F3 a, F4 b`.

- verdict: rework
- tier: reviewed
- reviewed-commit: 33698b675fbe035df8389d22f06a9c244a2620a2
- round: 1
- sampled: no
- run: auto
- live-check: not-needed
- diff-read: not-needed

Tier: set by input 1, paths (`REVIEW-POLICY.md`, `.claude/skills/**`, `.claude/agents/**`, `.codex/agents/**`). `review_tier: reviewed` in the metadata agrees.

## Findings

The policy section carries the accepted rule word for word. F1 to F4 are gaps in the rule itself, so closing them changes what you accepted. F2, F3 and F5 come from the second reading; F1 and F4 were found by both readers.

**F1 · MEDIUM** `REVIEW-POLICY.md:379-380` — "Everything else is carried over from the previous report" also covers `live-check:` and the tier, so a short round can miss a live check that the fix has just made necessary.
- **Live check.** Round 1 says `live-check: not-needed`. The fix for a MEDIUM finding is the branch's first edit to `src/cli/` or `compose.yaml`. The round qualifies as short and, read literally, keeps `not-needed`. "Live checks" rule 1 says that diff owes one.
- **No script catches it.** `check:intent` checks the value, never against the changed paths.
- **Tier.** A fix can be the first to touch a Reviewed path. If the tier is carried over, there is no second reading. This half is weaker: "Tiers" and `/review` step 2 still say to decide it from the paths.
- **The fix's own lines.** Read literally, the documentation, hygiene and numbers passes are carried over even for the lines the fix changed.
- **"Reaches further than expected" doesn't settle it.** When the finding asks for that edit, the reach is expected.

Needs decision:
a) add: "The tier and `live-check:` are decided again from the whole branch's diff, and every pass that applies to the fix is run on it." · b) a fix that is the first to touch a runtime or Reviewed path gets a full round · c) leave it, and rely on the reviewer noticing
Recommend a: it costs a look at the list of changed files, and leaves both gates as they are today.
Decided a (eric@laptop-ddhcbne9: "/auto 11, all recommended").

**F2 · MEDIUM** `REVIEW-POLICY.md:372` — a fix that weakens a test can still get a short round. The 60 lines leave tests out, breakages are tried only for changed behaviour, and earlier results are carried over. If a fix loosens an existing assertion, breakages caught in round 1 may now get through, and nobody re-runs them.
Needs decision:
a) add the condition "They remove or loosen no existing test assertion" · b) re-run the earlier breakages that the changed tests caught · c) leave it
Recommend a: such a fix is rare, and a full round is the right answer to it.
Decided a (eric@laptop-ddhcbne9: "/auto 11, all recommended").

**F3 · LOW** `REVIEW-POLICY.md:374` — the rule protects the spec and the plan, but not `intent.md`. An adjustment has neither, so its intent is what the change is checked against, and a fix could change it and still get a short round.
Needs decision:
a) write "change neither the intent, the spec nor the approved plan" · b) leave it
Recommend a: one word. It also means §11's own next round is a full one if you choose any change here, because the intent changes with it.
Decided a (eric@laptop-ddhcbne9: "/auto 11, all recommended").

**F4 · LOW** `REVIEW-POLICY.md:379-380` — "carried over … which is named" doesn't say whether the new report repeats the carried parts or only refers to them. Three readers use only the current `review.md`: you, for `## Read before approving`; `/live-check`, for its steps; and `/konmari` step 3, for the killed breakages.
Needs decision:
a) copy `## Read before approving`, the live-check steps, `## Not checked` and the breakages into the new report, marked "carried from r<n>" · b) copy all of those except the breakages, which may be named by round · c) leave it
Recommend a: it is only copying, and no other file has to change.
Decided a (eric@laptop-ddhcbne9: "/auto 11, all recommended").

**F5 · LOW** `REVIEW-POLICY.md:39`, `.claude/skills/auto/SKILL.md` step 5, item 4 — two unchanged sentences now contradict the rule. The Attested row says "`/review` runs every pass", and step 5 gives the second reader all the hunks of `## Read before approving`.
Needs rework: add "(fewer in a short round)" to the first, and "(a short round: only the changed risky hunks)" to the second.

**F6 · LOW** — smaller points in the rule, no change asked.
- **Line count.** "At most 60 lines" doesn't say whether deleted lines count. `check:intent` counts added plus deleted. Both ways give the same answer for all three §1 fixes.
- **`plan.md`.** The implementer appends `## Progress` to it after every rework. A very literal reader could take that as changing the approved plan and run a full round.
- **KonMari.** If a live check fails after a tidy-up was kept, the next round is always full. That is safe, but saves nothing there.
- **End-to-end suite.** A short round names none. None exists yet; the change that adds one should add it here.

Worth a look.

**The implementer's open points**

| Point | Judgement |
| --- | --- |
| Does a short round decide `live-check:` again? | A finding: F1. |
| Is a live-check defect you describe one of the previous round's findings? | Not a finding. It isn't in that report, so at best it is unclear, and the round is full. A step the checker failed is written into `review.md` as a finding, so it does count. |
| The coordinator's list omits the end-to-end suite | A note for later: F6. |
| Who decides that a round is short? | Not a finding. The reviewer applies the policy and writes the `Short round:` line. The coordinator reads it before its re-check. |

**The rule on real cases**

| Case | Answer from the text | Clear and safe? |
| --- | --- | --- |
| §1 round 2 | full: round 1 had two HIGH findings, and the fix changed 116 lines outside tests | yes |
| §1 round 3 | short: round 2 had only MEDIUM and LOW, and the fix changed 21 lines outside tests | yes. The incomplete `DATABASE_URL` fix is in `src/db/config.ts`, which a short round reads |
| §1 round 4 | short: 13 lines outside tests | yes. Its F1 (`%40`) is in the fix and the code that uses it |
| Live check fails, rated HIGH | full | yes |
| Live check fails, rated MEDIUM or LOW, no tidy-up commit | short | yes |
| Live check fails after a kept tidy-up | full | yes (F6) |
| You describe the defect yourself | full, as unclear | yes |
| KonMari found nothing to tidy | `konmari.md` is a record, so it doesn't count | yes |
| The fix is the first to touch a runtime path | short, with `not-needed` carried over | **no: F1** |
| The fix is the first to touch a Reviewed path | short, tier carried over or decided again | **unclear: F1** |
| Two short rounds in a row | allowed; each fix is read, and `/auto`'s cap allows two at most | yes |
| `re-check mismatch` redo | same round, same previous report, so the same answer | yes |
| Rebase or merge of `main` before the round | full: those commits fix no finding | yes |
| A HIGH from the second reader in a short round | the round becomes full, still the same round | yes |

## The change

- `REVIEW-POLICY.md` — the new section "Short rounds": when a round is short, what the reviewer, second reader and coordinator then do, and what makes it full again. Two sentences elsewhere point to it (intent, "Exactly what changes", items 1 to 6).
- `.claude/skills/review/SKILL.md` — steps 0 and 3 say that a later round may be short (intent, the paragraph on pointers).
- `.claude/skills/auto/SKILL.md` — the same in step 5, item 3, and in the coordinator's re-check, step 6 (same paragraph).
- `.claude/agents/compliance-check-agent-reviewer.md`, `.codex/agents/compliance-check-agent-reviewer.toml` — the reviewer is told the same (same paragraph).
- `intents/11-short-review-round/metadata.yml` — status and round only.

Five files and 47 lines outside `intents/`, as the intent's blast radius says. No script changed, and no file is without a reason in the intent.

## Read before approving

Every changed hunk outside `intents/`. All are on Reviewed paths.

- `REVIEW-POLICY.md:364-387`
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
+- They add no dependency and change neither the spec nor the approved plan.
+
+In a short round:
+
+- The reviewer reads the fix and the code that uses it, checks each finding is
+  closed, tries a breakage for each changed line of behaviour, and runs
+  `verify` and `check:intent`. Everything else is carried over from the
+  previous report, which is named.
+- On the Reviewed tier, the second reader reads only the changed risky hunks.
+- The coordinator re-runs `verify`, `check:intent`, the breakages the fix had
+  to catch and those that survived this round, but not older survivors.
+- A new HIGH or CRITICAL finding, or a fix that reaches further than expected,
+  makes the round full.
+- The report says `Short round: <why it qualifies>` under the header, updates
+  `reviewed-commit`, and counts as a round like any other.
```
  This is the accepted rule. I compared items 1 to 6 with the intent by script, ignoring layout, capitals and punctuation: identical. "If it's unclear … it is full" comes from the intent's constraints. The gap is in "Everything else is carried over" (F1). Second reading: faithful to the accepted rule; objects to four points of the rule itself: F1 to F4.

- `REVIEW-POLICY.md:249-250`
```diff
 Each pass reports `pass`, `findings`, or `not run` with the reason.
+A short round runs less than all of them ("Short rounds").
```
  Without it, "Passes" would contradict the new section. Second reading: agrees; it leaves the Attested row contradicting it (F5).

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
  The pointer sits where the skill describes round n+1. It leaves out step 2 (the tier), so the tier is still decided there. Step 4 is where `live-check:` is decided, which is part of F1. Second reading: agrees; step 4, which decides `live-check:`, is narrowed too (F1).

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
  It is in the step that launches each round. The cap, the stops and the resume table are unchanged. Second reading: agrees; item 4 of the same step is left inconsistent (F5).

- `.claude/skills/auto/SKILL.md:263-264`
```diff
-Before writing each round's `review.md`, re-run in the worktree, yourself:
+Before writing each round's `review.md`, re-run in the worktree, yourself (for
+a short round, what `REVIEW-POLICY.md` → "Short rounds" lists):
```
  The list below it still applies to a full round. For a short one the policy's list replaces it. Second reading: agrees.

- `.claude/agents/compliance-check-agent-reviewer.md:12-14`
```diff
-plan are what you check the diff against (pass 1).
+plan are what you check the diff against (pass 1). A round after rework may be
+short, which narrows what you read and run: `REVIEW-POLICY.md` → "Short rounds".
```
  The agent's later instructions ("run the FULL suite", "every acceptance criterion") describe a full round, and this line comes before them. Second reading: agrees.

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

- Whether an agent really follows the rule. I walked it through the cases on paper; no short round has been run. The first real one will show it, probably on §2.
- The time saved. The intent calls "perhaps 20 minutes of §1's 41" an estimate, and I can't reproduce it.
- The Codex reviewer agent was read, not run.

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: rule text identical, five files, 47 lines, nothing extra. No plan (adjustment) |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | findings (F1 to F4). No spec; checked against the intent's rule and constraints |
| 4 | Tests prove the behaviour | not run — no code changed, so there is no line to mutate |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass: the intent's §1 figures match the git history, apart from the stated estimate |
| 7 | Documentation | findings (F5, F6). `CLAUDE.md` and `sdlc.md` describe rounds in general and stay correct |
| 8 | Guardrails and hygiene | pass: lint 0 warnings, no dependency, no secret, `git diff --check` clean |
| 9 | Repository-specific footguns | pass: the list is empty |
| 10 | Architecture | pass: the rule is written once and the other files point to it. No `konmari.md` (an adjustment has none) |

## Type check

```
type-check: PASS (intent 11, adjustment)
  note:  5 file(s), 47 line(s) changed outside intents/.
exit: 0
```

## Mutants

None: the change has no code. **The tests pass, but they don't prove this change.** No kit test pins the new text. The five test files that read these documents or parse reports pass 70 of 70 both on `main`, without the section, and on this branch. The intent rules out script changes, so I don't count that as a finding.

| Mutant | Result |
| --- | --- |
| none applicable | — |

## Verified myself vs. taken on trust

Verified:
- `npm run verify` in the worktree at `33698b6`: exit 0, four PASS lines, 190 product and 712 kit tests, 0 failed, 0 skipped.
- `npm run check:intent`: exit 0, PASS.
- `npm run sdlc:scan -- --sample-due auto --exclude 11`: first approved auto change, `sampled: no`.
- The policy's rule against the intent's, compared by script: identical.
- **The `Short round:` line and the parsers.** I put it into §1's real `review.md` and the template, before and after the header fields, and ran `parseReviewHeader`, `parseReviewFields`, `liveCheckResult`, `routeReasonStated` and `reviewPageLink` on the result:
  - on one line, or wrapped over two: every reader gives the same answer as without it;
  - wrapped so that the second line begins with a field name and a colon (`tier: …`): that field is misread. This is contrived, and any text above `## Findings` has the same weakness;
  - a line with both "ROUTE" and "reason" counts as the stated ROUTE reason, as it would anywhere else in the current round.
- The inbox and session readers use `metadata.yml` and the `## Live check` section, not the header, by reading their code.
- **Coordinator, re-run:** `npm run verify` in the worktree at `33698b6`: exit 0, four PASS, 190 product and 712 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 5 files, 47 lines. Matches. There are no mutants to re-run.
- **Coordinator:** read the policy text behind F1 to F5 and agrees. F2 and F3 were not raised by the first reviewer.
- Test files that read the changed documents: `templates-docs`, `push-rules-docs`, `gate-forms-docs` and `stops-lib`. `review-layout` tests the report parsers. No test names "Short round".
- §1's figures, from commit times and `git diff --numstat` between the reviewed commits: rounds of 2 h 08, 32, 24 and 17 minutes; 7 lines added in `config.ts` and `vitest.config.ts` before round 4; 167 mutants in round 1; the severities of rounds 1 to 3.
- The cases under Findings, against `REVIEW-POLICY.md` and the `auto`, `review`, `live-check`, `konmari`, `deliver` and `drain` skills.

On trust: the script comparison of the rule texts and the parser probe were run by the reviewer only.
