<!-- generated-by: compliance-check-agent/review@0.5.0 -->

# Round 1 (history)

# §2 review, round 1 — Fixtures (FlowSure 300 documents, MDR requirements, seed eval cases)

**What changed.** The repository gains six invented device documents, 24 paraphrased MDR requirements and 24 expected answers, with checks in `npm run verify` that they fit together, and both data folders now count as code at the Reviewed tier.

**Verdict.** rework — 6 findings need rework, 2 of them your decision.

**You.** Answer F1 and F2, for example `/auto 2, all recommended`; the implementer then fixes all six and round 2 runs.

- verdict: rework
- tier: reviewed
- reviewed-commit: c1ea2daf76ac9c39fec647282c25be5a0d31d605
- round: 1
- sampled: no
- run: auto
- live-check: owed
- diff-read: not-needed

## Findings

No expected verdict is wrong, no planted gap is filled, and all 24 cases pass their checks. The findings are about evidence that has two homes, one unfaithful paraphrase, and tests and docs that fall short.

**F1 · MEDIUM** `evals/cases/flowsure-300.json:233, :330, :492` (17.1, 18.1, 21.2) — three elements have a second section that really supports them, against the plan's "each fact has one home".
- **17.1, single faults handled.** Expected: Software description / Fault handling. Device description / Safety architecture also says that a single fault in "the control electronics" is detected and delivery stops. The paraphrase covers all "electronic programmable systems, including software".
- **18.1, single fault.** Expected: Safety architecture. Fault handling says the same for faults in the software: "delivery is stopped and an alarm is raised".
- **21.2, inadequate delivery signalled.** Expected: Labelling / Alarms. Safety architecture ("raises its highest-priority alarm … cannot keep pumping at a wrong rate") and Fault handling ("a calculated rate falls outside its plausible range … an alarm is raised") also signal it.

An agent citing the other section would be right and scored wrong. The plan's own content table puts single faults in both sections, so rewording alone can't fix it.
Needs decision:
a) Split the single-fault element of 17.1 and 18.1 in two, "in the electronics" → Safety architecture and "in the software" → Fault handling, so both sections are expected. For 21.2, take the alarm wording out of those two sections. This changes the plan's Elements table, not the file format or any verdict. · b) Let an element list several accepted sections. This changes B6, the form and the checks. · c) Accept the overlap and record it for steps 3 and 8 to allow for.
Decided a (eric@laptop-ddhcbne9: "/auto 2, all recommended").
Recommend a: both sections are real evidence, and it needs no new format. Under a), Safety architecture would still describe *preventing* wrong delivery, but the element asks for it to be *signalled*.
After a) or b), the blind labels for the changed cases need redoing (coordinator), because `labels.md` describes the old text.

The labeller's fourth case, 3 "hazards identified" in Software risk management, is **not** a defect. That section covers how a software item could contribute to a hazard and is the home of 17.2; only Hazard analysis covers the device's hazards.

**F2 · MEDIUM** `fixtures/requirements.json:98` (18.1) — the paraphrase adds a duty the law doesn't have (AC4). It says "a single fault **is detected** and the risks it would cause are removed or reduced". The official 18.1 says only: "in the event of a single fault condition, appropriate means shall be adopted to eliminate or reduce as far as possible consequent risks." The element "single fault detected and its risk reduced" judges the added part too. The verdict stays `met`.
Needs decision:
a) Drop detection from the paraphrase and the element; this changes the plan's Elements table. · b) Keep it and record it as an interpretation in the spec.
Decided a (eric@laptop-ddhcbne9: "/auto 2, all recommended").
Recommend a: the requirement should ask no more than the law does, and it fits in the same edit as F1.

**F3 · MEDIUM** `src/domain/fixtures.ts:11, :18, :40`, `src/domain/fixture-checks.ts:23-24`, `scripts/intent-check-lib.mjs:194` — seven lines behave correctly, but nothing fails when they are broken. The worst is #23: if `section` became optional, an element whose author forgot it would count as *supported*.
Needs rework: add one test for each; no product code changes.
- #13: a text field holding only spaces is refused.
- #18: an unknown key inside an element is refused (plan, subtask 1: "an unknown key fails").
- #23: an element without the `section` key is refused.
- #24: a device flag that is not true or false is refused.
- #51: words are counted across line breaks.
- #53: with two documents sharing a heading, listing the right heading under the wrong document is refused.
- #108: `fixtures/tests/sample.md` counts as code before plan approval, as the `prompts/tests/` test already does.

**F4 · LOW** `src/domain/markdown.ts:17` — a heading typed without its space is not noticed. With `##Cleaning and inspection` or `##Label` in the real labelling document, `checkFixtures` returns no problem: the section merges into the one before it and stays under 200 words. It is only caught when a case names that section. This is the one plausible mistake I found that gets past B8.
Needs rework: report a line that starts with one to six `#` directly followed by other text, with a test (this also kills mutant #30).

**F5 · LOW** `intents/README.md:61-62`, `docs/architecture.md:24-25` — two documents are now incomplete. The first names only `prompts/` as code whatever its extension. The second still lists `src/ingest/` as a later folder.
Needs rework: name `fixtures/` and `evals/cases/` in the first; move `src/ingest/` next to `src/db/` in the second.

**F6 · LOW** `fixtures/requirements.json:11` (4) — the paraphrase leaves out "and, where appropriate, training to users". I judge this acceptable: the duty is conditional, no element judges it, and nothing stated is false. It does make the case easier, since with training included `met` would be arguable. Bear it in mind when you confirm case 4.
Worth a look.

**F7 · LOW** `fixtures/flowsure-300/intended-use.md`, Contra-indications — the pump must not be used where "an interruption of a few minutes would put the patient in immediate danger". 18.2 and 18.3 apply only "where the patient's safety depends on" the power supply, so a careful reader could argue they don't apply. The spec's Interpretations already let "active" stand in for that condition, so `met` follows the spec.
Worth a look.

**F8 · LOW** `fixtures/requirements.json` — no test holds the applicability rules to the spec's Rule column, so a wrong rule that still matches this pump goes unseen (mutants #114, #115). All 24 match the spec today. Spec Q4 accepts that data can change without a test failing, which is why these files are at the Reviewed tier.
Worth a look.

**F9 · LOW** `fixtures/flowsure-300/device-description.md`, Pumping mechanism and performance (21.1) — the section gives the accuracy in figures, but no document says it is enough for safety, which the element "kept accurately enough" and the paraphrase ask. A strict reader of B7 could answer `partly_met`. The second reader raised it, and the blind labeller noted the same.
Needs rework: add one sentence there stating that this accuracy is sufficient for the safe delivery of the fluids and medicines the pump is intended for. The verdict stays `met`.

### The labeller's other remarks

| Remark | My judgement |
| --- | --- |
| 4: no document says the list of residual risks is complete | No defect. The three largest contributors in Overall residual risk all appear in the instructions' warnings. |
| 14.1: FS-series sets, contra-indications | No defect. The restriction to FS-series sets is only in the Device description, not on the label or in the instructions, which is the gap. The contra-indications restrict uses, not combinations. |
| 23.4(z): "Report other problems … as well" | Not a hint. It names a second kind of report, not another recipient. |
| 4: "fixed order of priority" stops at two steps | Not a hint. No gap is planted in 4, and the third step is evidenced in the instructions. |
| Three sentences close to the requirement's wording | No defect. Manufacturers write this way, and none concerns a gap. |
| Elements narrower than their paraphrase | No defect. For each one listed, judging the whole paraphrase gives the same verdict. |

## The change

- `fixtures/flowsure-300/` — a device file and six documents (B1-B3).
- `fixtures/requirements.json` — 24 requirements with reference, version date, paraphrase and rule (B4, B5).
- `evals/cases/flowsure-300.json` — one expected answer per requirement, with the section behind each element (B6, B7).
- `src/domain/applicability.ts`, `fixtures.ts`, `markdown.ts`, `fixture-checks.ts` — the file forms, rule matching, the document splitter and every cross-check (B2, B4-B8).
- `src/ingest/fixtures.ts` — reads the files and runs the checks (B8).
- The five `*.test.ts` files beside them — AC1, AC2, AC3, AC8.
- `scripts/intent-check-lib.mjs` and its test, `REVIEW-POLICY.md` — both data folders count as code, at the Reviewed tier (B10, AC7).
- `package.json`, `package-lock.json` — `zod` 4.6.7, justified in the plan (subtask 1).
- `CLAUDE.md`, `README.md` — describe the files (plan, subtask 5).
- `intents/2-fixtures/` — Progress, status and `labels.md` (B9).

## Read before approving

- `scripts/intent-check-lib.mjs:187-194`

  ```diff
  -// extension: it decides what the model does.
  +// extension: it decides what the model does. So are the fixtures and the seed
  +// cases: the product is measured against them.
   const isPrompt = (p) => p.startsWith('prompts/');
  -const isSource = (p) => isPrompt(p) || (!isIntentArtefact(p) && !p.startsWith('docs/') && !p.endsWith('.md') && !isTest(p));
  +const isEvalData = (p) => p.startsWith('fixtures/') || p.startsWith('evals/cases/');
  +const isSource = (p) => isPrompt(p) || isEvalData(p) || (!isIntentArtefact(p) && !p.startsWith('docs/') && !p.endsWith('.md') && !isTest(p));
  ```

  A change under either folder now needs the plan's approval first, Markdown included; `evals/reports/` stays documentation. Right by B10. The kit tests fail when either path is dropped or widened; the one untested part is #108 (F3).
  Second reading: agrees.

- `REVIEW-POLICY.md:40`, Reviewed row. The hunk is one very long table line; this is the only text added, between "(`prompts/`);" and "the model calls":

  ```diff
  + the eval data every number is measured against (`fixtures/`, `evals/cases/`), which counts as code for the gates whatever the file type;
  ```

  It raises both folders to Reviewed and lowers nothing. Right by B10 and Q4 a.
  Second reading: agrees.

- `fixtures/requirements.json`, new file, **excerpt**. The paraphrase that is wrong (F2) and the one with an omission (F6):

  ```json
  "reference": "18.1",
  "text_paraphrase": "In a non-implantable active device, suitable means are in place so that a single fault is detected and the risks it would cause are removed or reduced as far as possible.",
  ```
  ```json
  "reference": "4",
  "text_paraphrase": "Risks are dealt with in a set order: first removed or reduced through safe design and manufacture, then, for those that remain, countered by protective measures including alarms where needed, and then addressed by safety information. Users are told about every residual risk.",
  ```

  Summary of the rest: I read the other 22 against the official text; each is faithful and states every element judged. The longest is 53 words.
  Second reading: objects to 18.1: F2. Agrees with the other 23.

- `evals/cases/flowsure-300.json`, new file, **excerpt**. The four `partly_met` cases rest on these unsupported elements (`"section": null`):

  ```json
  "text": "users' knowledge, experience and training taken into account",
  "text": "restrictions on combinations stated on label or in instructions",
  "text": "information security",
  "text": "and to the competent authority",
  ```

  Summary of the rest: 6, 17.4, 18.8 and 20.6 are `missing` with no supported element; 11.4, 11.5 and 23.3 are `not_applicable`; the other 13 are `met`. Elements and sections equal the plan's table, by script ("a documented plan" for "documented plan" is the only wording difference).
  Second reading: agrees with every verdict and reason; F2 changes the wording of one element.

- `fixtures/flowsure-300/*.md`, new files, **excerpt**. The sentences closest to a planted gap, and the overlapping ones from F1:

  > The intended users are registered nurses and physicians. *(5: names them, says nothing of their training)*

  > Every twelve months, have the pump inspected *(6: an interval, not a lifetime)*

  > It is used together with FlowSure FS-series infusion sets, which are supplied separately. *(14.1: Device description, not label or instructions)*

  > Stored settings are held in duplicate with checksums and compared before each use. *(17.2: guards against faults, not intruders)*

  > After storage below 5 degrees, leave the pump at room temperature for two hours before switching it on. *(20.6: storage, not surface temperature)*

  > Report any serious incident involving the pump, … to the manufacturer, Veltrane Medical, without delay. *(23.4(z): no authority)*

  > Either of the two can cut power to the motor on its own. Delivery then stops and the pump raises its highest-priority alarm, so that a failed part cannot keep pumping at a wrong rate. *(F1, Safety architecture)*

  > If any of these checks fails, or a calculated rate falls outside its plausible range, delivery is stopped and an alarm is raised. *(F1, Fault handling)*

  Summary of the rest: I read all six in full and found no sentence that fills or hints at a gap, and nothing that reads as a quotation from a standard. Standards are only named.
  Second reading: agrees that no gap is filled or hinted at. Objects to two overlaps (17.1 and 21.2 in Safety architecture: F1) and to 21.1's accuracy: F9.

## Live check

- owed: AC6, which the spec and plan make a live check. None of the three path or runtime rules applies: the diff touches no runtime path. Run it after the rework, on the round that passes.
- steps:
  1. [agent] No server or port is needed. From a scratch folder outside the repository, write a script that reads, in the worktree `C:/Users/eric/src/compliance-check-agent-wt/2-fixtures`: `fixtures/requirements.json`, `evals/cases/flowsure-300.json`, `fixtures/flowsure-300/*.md` and `intents/2-fixtures/labels.md`. Build one HTML page with a block per case: reference, paraphrase, applicability rule, expected verdict, reason, each element with its section and the sentence quoted from it (or "no evidence"), and the blind label with its confidence. Order: disagreements first, then medium confidence (4 and 14.1 today), then the rest. Check by script that every quote occurs in the section named. Take a screenshot.
     — you should see: 24 blocks; 13 `met`, 4 `partly_met`, 4 `missing`, 3 `not_applicable`; a blind label on each; no quote reported as not found.
  2. [owner only — a judgement the evidence can't settle] Read the page and confirm or correct each of the 24 cases, with F6 (case 4) and F7 (18.2, 18.3) in mind.
     — you should see: for each case, a verdict that you agree follows from the quoted evidence. A correction is a defect and goes through a new round.

## Not checked

- Whether any sentence matches a paid ISO or IEC standard word for word. I don't have those texts; I judged by reading.
- Whether a later consolidated MDR exists than 1 January 2026.
- Whether "FlowSure 300" or "Veltrane Medical" is a real name. I didn't search.
- Whether retrieval really returns the second sections in F1. There is no retrieval until step 3.
- That the blind labeller saw only its folder. That is its own account and the coordinator's.
- File order on a system that lists folders unsorted (mutant #101); I ran on Windows only.
- Older test counts in Progress (42 and 160), which describe earlier commits.

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | findings (1): F1; no unplanned scope |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | findings (3): F2 (AC4), F4 (B8), F9 (B7). AC1, AC2, AC3, AC5, AC7 and AC8 met; AC6 waits for the live check |
| 4 | Tests prove the behaviour | findings (1): F3. Every failure listed in B8 has its own sample asserted by message, with length bounds tested on both sides |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass: 294 and 718 tests, 164 in the three paths, 53 words, a 10-word run (21.2), 42 elements, 13/4/4/3 |
| 7 | Documentation | findings (1): F5 |
| 8 | Guardrails and hygiene | pass: `zod` is pinned and in the plan; no secret or real user data |
| 9 | Repository-specific footguns | pass: the list is empty |
| 10 | Architecture | pass: the rules are pure in `src/domain/`, reading is in `src/ingest/`; no KonMari step yet |

Tier: Reviewed, set by paths (`REVIEW-POLICY.md`, `scripts/intent-check-lib.mjs`, and the two folders this change adds).

## Type check

```
type-check: PASS (intent 2, feature)
  note:  26 file(s), 1811 line(s) changed outside intents/.
exit 0
```

Once this report is committed with `live-check: owed`, the check fails until `live_checked:` is recorded. That is expected.

## Mutants

120 tried, 103 killed, 17 survived. Each survivor passed all product tests, typecheck and lint, or, for #108, all kit tests and lint. The tests prove most of the behaviour; F3 lists where they only pass.

| Mutant | Result |
| --- | --- |
| #13 `src/domain/fixtures.ts:11` `z.string().trim().min(1)` → `z.string().min(1)` | survived; F3 must kill it |
| #18 `src/domain/fixtures.ts:40` `z.array(z.strictObject({ text,` → `z.array(z.object({ text,` | survived; F3 must kill it |
| #23 `src/domain/fixtures.ts:40` `sectionNameSchema.nullable()` → `sectionNameSchema.nullable().optional()` | survived; F3 must kill it |
| #24 `src/domain/fixtures.ts:18` `is_sterile: z.boolean()` → `is_sterile: z.any()` | survived; F3 must kill it |
| #51 `src/domain/fixture-checks.ts:23` `split(/\s+/)` → `split(' ')` | survived; F3 must kill it |
| #53 `src/domain/fixture-checks.ts:24` `JSON.stringify([s.document, s.heading])` → `JSON.stringify([s.heading])` | survived; F3 must kill it |
| #108 `scripts/intent-check-lib.mjs:194` `isEvalData(p) \|\| (` → `(isEvalData(p) && !isTest(p)) \|\| (` | survived; F3 must kill it |
| #30 `src/domain/markdown.ts:17` `(?:[ \t]+(.*))?$/` → `(.*)$/` | survived; F4 must kill it (the line may change) |
| #114 `fixtures/requirements.json`, first `"has_software": true` → `"is_active": true` | survived; accepted, F8 |
| #115 `fixtures/requirements.json`, first `"is_active": true` that closes its entry → `"has_software": true` | survived; accepted, F8 |
| #52 `src/domain/fixture-checks.ts:23` `.filter(Boolean)` removed | survived; same pass or fail: texts arrive trimmed, and an empty one fails at 0 or 1 words |
| #65 `src/domain/fixture-checks.ts` `if (parsed.title === null) continue;` → `if (parsed.title === null) parsed.title = '';` | survived; same pass or fail: a missing title is already reported |
| #70 `src/domain/fixture-checks.ts` `[...seed.expected_sections, ...named]` → `[...named]` | survived; same pass or fail: an unknown name on one side only also breaks "expected_sections differ" |
| #71 the same line → `[...seed.expected_sections]` | survived; as #70 |
| #77 `src/domain/fixture-checks.ts` `applies !== null && ` removed | survived; equivalent, since null never equals true or false |
| #78 `src/domain/fixture-checks.ts` the `return` after the applicability message removed | survived; same pass or fail: it only limits follow-on messages |
| #101 `src/ingest/fixtures.ts` `.sort()` removed | survived; the folder already lists in order here |
| `applicability.ts`: strictness, class list, each fact, all versus any (12) | killed by `applicability.test.ts` and the tests that use it |
| `fixtures.ts`: the other forms (10) | killed by `fixtures.test.ts` and `fixture-checks.test.ts`; #21 (`class`) by typecheck |
| `markdown.ts`: every other structural rule, line numbers, CRLF, byte order mark (15) | killed by `markdown.test.ts` and the tests that use it |
| `fixture-checks.ts`: every bound moved both ways, every other check removed (43) | killed by `fixture-checks.test.ts` and the real-files tests |
| `src/ingest/fixtures.ts` (7) | killed by `src/ingest/fixtures.test.ts`; #98 (`existsSync`) by lint |
| `intent-check-lib.mjs`: paths dropped, widened or loosened (6) | killed by `intent-check-lib.test.mjs` |
| Data: device facts, a reference, a rule, a heading, a verdict, a version | killed by the real-files tests |

## Verified myself vs. taken on trust

Verified myself:
- `npm run verify` in the worktree at c1ea2da: exit 0; 294 product tests in 13 files, 718 kit tests, none skipped.
- `npm run check:intent`: exit 0, PASS.
- `npx vitest run src/domain src/ingest src/lint-rules.test.ts`: 164 passed.
- `npm run sdlc:scan -- --sample-due auto --exclude 2`: `sampled: no`.
- Annex I, fetched from the Publications Office (consolidated 01.01.2026): all 24 paraphrases read against it; paraphrase lengths and shared word runs measured by script.
- All six documents, all cases and `labels.md` read in full; section lengths measured (78 to 106 words).
- F4, by running the real checks on altered copies held in memory.
- 120 mutants in three scratch clones with pushing disabled, restored by copy; all three clones ended clean.
- The worktree is clean at c1ea2da. No test database was left behind. Nothing was pushed and no gate recorded.

- **Coordinator, re-run:** `npm run verify` in the worktree at `c1ea2da`: exit 0, four PASS, 294 product and 718 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 26 files, 1811 lines. Matches.
- **Coordinator, re-run:** all 17 surviving mutants, each against all product tests, typecheck and lint (#108: all kit tests and lint), in the three clones: all 17 survive. Matches.
- **Second reading:** a fresh agent that saw the hunks, the spec and the plan, not this report. Its four objections are in F1 (two), F2 and F9.

Taken on trust:
- The blind labeller's isolation, and the check that its quotes occur in the documents.
- The implementer's account of its own 31 mutations.
