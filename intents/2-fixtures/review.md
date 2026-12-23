<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §2 review, round 3 — Fixtures (FlowSure 300 documents, MDR requirements, seed eval cases)

**What changed.** The repository gains six invented device documents, 24 paraphrased MDR requirements and 24 expected answers, with checks in `npm run verify` that they fit together, and both data folders now count as code at the Reviewed tier; this round closes round 2's F4, F5 and F6.

**Verdict.** escalate — no finding needs rework; Reviewed tier: read `## Read before approving`, then approve.

**You.** Read `## Read before approving`, then confirm or correct the 24 cases on the live-check page that the auto run prepares; after that, `/deliver 2`.

verdict: escalate
tier: reviewed
reviewed-commit: 1da4ea1bcf56f6fb06be857453b8186359336b21
round: 3
sampled: yes
run: auto
live-check: owed
diff-read: not-needed

## Findings

No finding needs rework. Round 2's F4, F5 and F6 are closed as you decided them. All 24 expected answers follow from the documents, and no planted gap is filled or hinted at.

**F1 · LOW** `fixtures/flowsure-300/software-description.md:15` (case 3) — Software risk management says "Control measures become software requirements, are traced to tests and are checked again after every change". An agent could cite it for case 3's new element, "risks controlled by measures".
- I don't judge it a second home: the section is about software items only, and requirement 3 is about the device's risks. The implementer says the same.
- Use-related risks covers use errors only.
- Overall residual risk now says that risks were reduced, but not by what.
- Risk control measures is therefore the only section that supports the whole element. Bear it in mind when you confirm case 3 and when step 8 scores extra citations.

Worth a look.

**F2 · LOW** `src/ingest/fixtures.test.ts:86` — the new test proves what its name says: 45 elements, 34 of them supported. It does not hold each element to the plan's table. If case 3's new element is moved to Overall residual risk, in both the element and the section list, every check still passes (mutant n6). Today's files match the table by script. Spec Q4 accepts this kind of gap, which is why the files are at the Reviewed tier.

Worth a look.

Still standing as "Worth a look", not re-argued: round 1's F6 (case 4, training), F7 (18.2 and 18.3, dependence on power) and F8 (rules not tested against the spec); round 2's F1 (rare heading typos), F2 (18.1 and 21.2, near-second evidence) and F3 (a pointer to round 1's three).

### Round 2's findings

| Finding | Closed? | Evidence |
| --- | --- | --- |
| F4 | yes | I went through all six documents; the table below lists every residual risk and side effect. Each is in Warnings and residual risks. |
| F5 (a) | yes | Case 3 has the element, Risk control measures is an expected section, the reason names risk control, and the plan's Elements table has the same entry. |
| F6 (a) | yes | The element is "risks controlled by measures", the paraphrase says "then controlled by measures", and "After all control measures were applied" is gone. The last sentence of that section also changed from "measure" to "reduction", which serves the same purpose. |

| Risk or side effect | Named in | In the instructions |
| --- | --- | --- |
| late detection of a blockage at low rates | Overall residual risk | yes |
| small air bubbles below the threshold | Overall residual risk | yes, under 50 microlitres |
| wrong values from a prescription | Overall residual risk | yes |
| phlebitis; infiltration or extravasation; pain or bruising at the site | Side effects | yes, all three (new) |
| fluid overload, linked to prescriptions | Side effects | yes, with the same cause (new) |
| disturbed sleep from alarm noise | Side effects | yes (new) |
| interruption by bent arms or closed clamps | Clinical data; also a hazard in Hazard analysis | yes, with the same causes (new) |

The other entries in Hazard analysis (over- and under-delivery, air, occlusion, wrong settings, contamination) are hazards. No document calls them risks that remain.

### The questions put to this round

| Question | My judgement |
| --- | --- |
| Are the new sentences true to the other documents? | Yes. They match Side effects and Clinical data, and add no figure or claim. |
| Do they fill or hint at a gap? | No. I checked 5, 6, 14.1, 17.2, 17.4, 18.8, 20.6 and 23.4(z) against all six documents, by reading and by word search. |
| Is paraphrase 3 still faithful? | Yes. The law: "eliminate or control the risks referred to in point (c) in accordance with the requirements of Section 4", and Section 4 opens with "Risk control measures". "Controlled by measures" adds no duty. |
| Does case 8 keep its support? | Yes. Overall residual risk still says every known risk and side effect "has been reduced as far as possible". Benefit-risk conclusion is unchanged. |
| Are the 24 cases right? | Yes: verdicts, reasons, sections and elements. 13 `met`, 4 `partly_met`, 4 `missing`, 3 `not_applicable`; 45 elements, 34 supported. All rules match the spec's Rule column. |
| Does it merge with `main` (a423dfb)? | Yes, without conflict. On the merged tree typecheck, lint, 308 product tests and 738 kit tests pass. |
| Does §12's rule work with this branch? | Yes. In a scratch clone with a trial approval, `main`'s check refused one dated 08:40Z, older than the reviewed commit (08:47Z), and accepted 08:47Z and 10:00Z. No text on this branch contradicts the rule. |

## The change

- `fixtures/flowsure-300/` — a device file and six documents (B1-B3). This round: two sentences added to Warnings and residual risks, two sentences reworded in Overall residual risk.
- `fixtures/requirements.json` — 24 requirements with reference, version date, paraphrase and rule (B4, B5). This round: two words in paraphrase 3.
- `evals/cases/flowsure-300.json` — one expected answer per requirement, with the section behind each element (B6, B7). This round: case 3's new element, section and reason.
- `src/domain/applicability.ts`, `fixtures.ts`, `markdown.ts`, `fixture-checks.ts` — the file forms, rule matching, the document splitter and every cross-check (B2, B4-B8). Unchanged this round.
- `src/ingest/fixtures.ts` — reads the files and runs the checks (B8). Unchanged this round.
- The five `*.test.ts` files beside them — AC1, AC2, AC3, AC8. This round: one test for the number of elements.
- `scripts/intent-check-lib.mjs` and its test, `REVIEW-POLICY.md` — both data folders count as code, at the Reviewed tier (B10, AC7). Unchanged this round.
- `package.json`, `package-lock.json` — `zod` 4.6.7, justified in the plan (subtask 1).
- `CLAUDE.md`, `README.md`, `intents/README.md`, `docs/architecture.md` — describe the files and rules (plan, subtask 5; round 1 F5).
- `intents/2-fixtures/` — the plan amended twice on your decisions (F5 a, F6 a), Progress, and `labels.md` redone (B9).

## Read before approving

- `scripts/intent-check-lib.mjs:187-194` (unchanged since round 1)

  ```diff
  -// extension: it decides what the model does.
  +// extension: it decides what the model does. So are the fixtures and the seed
  +// cases: the product is measured against them.
   const isPrompt = (p) => p.startsWith('prompts/');
  -const isSource = (p) => isPrompt(p) || (!isIntentArtefact(p) && !p.startsWith('docs/') && !p.endsWith('.md') && !isTest(p));
  +const isEvalData = (p) => p.startsWith('fixtures/') || p.startsWith('evals/cases/');
  +const isSource = (p) => isPrompt(p) || isEvalData(p) || (!isIntentArtefact(p) && !p.startsWith('docs/') && !p.endsWith('.md') && !isTest(p));
  ```

  A change under either folder needs the plan's approval first, Markdown included; `evals/reports/` stays documentation. Right by B10. Dropping either path fails the kit tests (c7, c8).
  Second reading: agrees.

- `REVIEW-POLICY.md:40`, Reviewed row (unchanged since round 1). The hunk is one very long table line; this is the only text added, between "(`prompts/`);" and "the model calls":

  ```diff
  + the eval data every number is measured against (`fixtures/`, `evals/cases/`), which counts as code for the gates whatever the file type;
  ```

  It raises both folders to Reviewed and lowers nothing. Right by B10 and Q4 a. It merges cleanly with §11's and §12's edits to the same file.
  Second reading: agrees.

- `fixtures/requirements.json:6`, new file, **excerpt**: the one paraphrase changed this round.

  ```diff
     "reference": "3",
  -    "text_paraphrase": "A documented, continuously updated risk management system is run with a written plan for the device. Known and foreseeable hazards are identified and analysed, risks in intended use and foreseeable misuse are evaluated and then controlled, and information from production and post-market surveillance is fed back into the assessment.",
  +    "text_paraphrase": "A documented, continuously updated risk management system is run with a written plan for the device. Known and foreseeable hazards are identified and analysed, risks in intended use and foreseeable misuse are evaluated and then controlled by measures, and information from production and post-market surveillance is fed back into the assessment.",
  ```

  Two more to know, unchanged this round: 4 leaves out training (round 1's F6), and 18.1 was corrected in round 1's rework.

  ```json
  "reference": "4",
  "text_paraphrase": "Risks are dealt with in a set order: first removed or reduced through safe design and manufacture, then, for those that remain, countered by protective measures including alarms where needed, and then addressed by safety information. Users are told about every residual risk.",
  "reference": "18.1",
  "text_paraphrase": "In a non-implantable active device, suitable means are in place so that, if a single fault occurs, the resulting risks are removed or reduced as far as possible.",
  ```

  Paraphrase 3 asks what the law asks in 3(a) to (e). Summary of the rest: I read all 24 against the official text again; each is faithful and states every element judged. The longest is 53 words.
  Second reading: agrees.

- `evals/cases/flowsure-300.json`, new file, **excerpt**. Everything changed this round, all in case 3:

  ```diff
  -    "reason": "Plan, hazard analysis, evaluation including misuse, and feedback from production and the market are all described.",
  +    "reason": "Plan, hazard analysis, evaluation including misuse, risk control, and feedback from production and the market are all described.",
  ```
  ```diff
  +      {
  +        "document": "Risk management summary",
  +        "heading": "Risk control measures"
  +      },
  ```
  ```diff
  +      {
  +        "text": "risks controlled by measures",
  +        "section": {
  +          "document": "Risk management summary",
  +          "heading": "Risk control measures"
  +        }
  +      },
  ```

  The two cases split in round 1's rework, shortened here to text → section (unchanged this round):

  ```text
  17.1 "repeatable, reliable performance"        → Software description / Verification and validation
       "single faults in the electronics handled" → Device description / Safety architecture
       "single faults in the software handled"    → Software description / Fault handling
  18.1 "risks of a single fault in the electronics removed or reduced" → Device description / Safety architecture
       "risks of a single fault in the software removed or reduced"    → Software description / Fault handling
  ```

  The four `partly_met` cases (5, 14.1, 17.2, 23.4(z)) rest on these unsupported elements (`"section": null`), unchanged:

  ```json
  "text": "users' knowledge, experience and training taken into account",
  "text": "restrictions on combinations stated on label or in instructions",
  "text": "information security",
  "text": "and to the competent authority",
  ```

  Summary of the rest: 6, 17.4, 18.8 and 20.6 are `missing` with no supported element; 11.4, 11.5 and 23.3 are `not_applicable`; the other 13 are `met`. No verdict has changed in any round.
  Second reading: agrees.

- `fixtures/flowsure-300/*.md`, new files, **excerpt**. Every sentence changed this round:

  `labelling-and-instructions.md:19`, Warnings and residual risks, added at the end:

  > Intravenous therapy through a pump can cause phlebitis, infiltration or extravasation, and pain or bruising at the insertion site. A prescription for too much fluid can overload the patient, an infusion can be interrupted, for example by a bent arm or a closed clamp, and alarm noise can disturb the patient's sleep.

  `risk-management-summary.md:23`, Overall residual risk, first and last sentence:

  ```diff
  -After all control measures were applied, the team assessed the remaining risks together.
  +The team assessed the remaining risks together.
  -No further practicable measure was identified for any of them.
  +No further practicable reduction was identified for any of them.
  ```

  The sentence case 8 rests on, unchanged:

  > Every known and foreseeable risk, including the undesirable side effects of intravenous infusion through a pump, has been reduced as far as possible without harming the pump's performance.

  The home of case 3's new element, unchanged:

  > Control measures are chosen in a fixed order of priority. First, the team removes or reduces the risk by changing the design, … Second, where a risk cannot be designed out, a protective measure is added, … Each measure is verified and checked for new hazards it might introduce. *(Risk control measures)*

  The sentences closest to a planted gap, unchanged:

  > The intended users are registered nurses and physicians. *(5: names them, says nothing of their training)*

  > Every twelve months, have the pump inspected *(6: an interval, not a lifetime)*

  > It is used together with FlowSure FS-series infusion sets, which are supplied separately. *(14.1: Device description, not label or instructions)*

  > Stored settings are held in duplicate with checksums and compared before each use. *(17.2, 18.8: guards against faults, not intruders)*

  > After storage below 5 degrees, leave the pump at room temperature for two hours before switching it on. *(20.6: storage, not surface temperature)*

  > Report any serious incident involving the pump, … to the manufacturer, Veltrane Medical, without delay. *(23.4(z): no authority)*

  Summary of the rest: I read all six documents again in full. Sections are 78 to 141 words. Nothing reads as a quotation from a standard.
  Second reading: agrees.

## Live check

- owed: AC6, which the spec and plan make a live check. None of the policy's three rules applies: the diff touches no runtime path.
- steps:
  1. [agent] No server or port is needed. From a scratch folder outside the repository, write a script that reads, in the worktree `C:/Users/eric/src/compliance-check-agent-wt/2-fixtures`: `fixtures/requirements.json`, `evals/cases/flowsure-300.json`, `fixtures/flowsure-300/*.md` and `intents/2-fixtures/labels.md`. Build one HTML page with a block per case: reference, paraphrase, applicability rule, expected verdict, reason, each element with its section and the sentence quoted from it (or "no evidence"), and the blind label with its confidence. Order: disagreements first (none today), then the closest calls (3, 4, 5, 6, 14.1, 18.8, 20.6, 21.2, from `labels.md`, and 18.1, 18.2, 18.3, from the reviews), then the rest. On those cases, show the note from `labels.md` or from step 2 below. Check by script that every quote occurs in the section named. Take a screenshot.
     — you should see: 24 blocks; 13 `met`, 4 `partly_met`, 4 `missing`, 3 `not_applicable`; 45 elements, 34 with a quote and 11 with "no evidence"; a blind label on each case, all equal to the expected verdict; no quote reported as not found.
  2. [owner only — a judgement the evidence can't settle] Read the page and confirm or correct each of the 24 cases. Bear in mind:
     - 3: Software risk management also speaks of control measures, for software only (this round's F1).
     - 4: the paraphrase leaves out training (round 1's F6).
     - 18.1 and 21.2: other sections come close to being second evidence (round 2's F2).
     - 18.2 and 18.3: whether the patient's safety depends on the power supply (round 1's F7).

     — you should see: for each case, a verdict that you agree follows from the quoted evidence. A correction is a defect and goes back to rework.

result: pass pending owner

- Step 1 [agent]: pass, at `f9b30e7` (the tidied code). 24 blocks; 13 `met`, 4 `partly_met`, 4 `missing`, 3 `not_applicable`; 45 elements, 34 with a quote, 11 "no evidence"; 24 labels equal to the expected verdicts; no quote not found; exit code 0.
- Step 2 [owner only]: open.
- **Coordinator, re-run:** step 1 with the checker's script into a separate folder: exit 0, the same counts, an identical page. A check of my own finds every paraphrase, reason and document paragraph in the page in full. Step 1 is the only step an agent can do, so there was no second one to re-run.
- Two points the checker raised are added to the page as notes for step 2. 4: the regulation's text on safety information also names contra-indications (confirmed in the text of Annex I); the paraphrase doesn't. 17.4: the documents neither describe a network nor say there is none.
- Page (private): https://claude.ai/artifact/8ZGVErfsCt8gU5oZSNGUSB
- Committed copy: [result](live-check/result.md), [top of the page](live-check/step-1-top.png), [closest calls](live-check/step-1-look-closely.png). The screenshots were taken before the two notes were added.

## Not checked

- Whether any sentence matches a paid ISO or IEC standard word for word. I don't have those texts; I judged by reading.
- Whether a later consolidated MDR exists than 1 January 2026. I used the copy fetched in round 2.
- Whether "FlowSure 300" or "Veltrane Medical" is a real name. I didn't search.
- Which sections retrieval will really return for 3, 18.1 and 21.2. There is no retrieval until step 3.
- That the blind labellers saw only their folders. That is their own account and the coordinator's.
- File order on a system that lists folders unsorted (round 1's mutant #101); I ran on Windows only.
- The full mutant list on code unchanged since round 2. I re-ran eight representatives.
- Whether a throwaway test database was left on the server. My query was refused and I didn't pursue it.
- Older test counts in Progress (42, 160, 164, 177), which describe earlier commits.

## Earlier rounds

- r1: rework — F1 decided a, F2 decided a (eric@laptop-ddhcbne9), both fixed; F3, F4, F5 and F9 fixed; F6, F7 and F8 stay "Worth a look"
- r2: rework — F4 fixed; F5 decided a, F6 decided a (eric@laptop-ddhcbne9), both fixed; F1, F2 and F3 stay "Worth a look"

---
Evidence: what the verdict rests on.

## Passes

A full round, because the approved plan was amended.

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: the rework does what the two amendments say and nothing more |
| 2 | Type check | FAIL only on the owed live check, as expected; not rework |
| 3 | Behaviour against the spec | pass: B1 to B10 hold; AC1-AC5, AC7 and AC8 met; AC6 waits for the live check. F1 is "Worth a look" |
| 4 | Tests prove the behaviour | pass: the checks and the new count test fail when broken. Wording and the choice of section are judged by reading (F2) |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass: 308 and 719 tests, 178 in the three paths, 45 and 34 elements, 51 words in paraphrase 3 and 53 at most, 13/4/4/3 |
| 7 | Documentation | pass |
| 8 | Guardrails and hygiene | pass: no new dependency this round, no secret or real user data |
| 9 | Repository-specific footguns | pass: the list is empty |
| 10 | Architecture | pass: no product code changed this round; the rules are pure in `src/domain/` and reading is in `src/ingest/`. No KonMari step yet |

Tier: Reviewed, set by paths (`REVIEW-POLICY.md`, `scripts/intent-check-lib.mjs`, and the two folders this change adds).

## Type check

```
type-check: FAIL (intent 2, feature)
  error: A live check is owed and not recorded. Do the steps in intents/2-fixtures/review.md → ## Live check, then set live_checked: <stamp> in intents/2-fixtures/metadata.yml.
  note:  27 file(s), 1893 line(s) changed outside intents/.
exit 1
```

`main`'s copy of the check, run on the branch, gives the same.

## Mutants

18 run this round: 13 killed, 5 survived. Each survivor passed all product tests, typecheck and lint. All five are wording or a choice of section, which AC4, AC5 and Q4 leave to reading. No rework is expected to kill any of them.

| Mutant | Result |
| --- | --- |
| n6 `flowsure-300.json`, case 3: `Risk control measures` → `Overall residual risk`, in both `expected_sections` and the new element | survived; accepted, F2 |
| n7 `flowsure-300.json:47` `risks controlled by measures` → `risks controlled` | survived; accepted: prose |
| n8 `requirements.json:6` `then controlled by measures` → `then controlled` | survived; accepted: prose (AC4) |
| n9 `labelling-and-instructions.md:19`, the two new sentences removed | survived; accepted: prose, as Progress says |
| n10 `risk-management-summary.md:23` `The team assessed the remaining risks together.` → `After all control measures were applied, the team assessed the remaining risks together.` | survived; accepted: prose |
| n1 case 3: section dropped from `expected_sections` | killed by `src/ingest/fixtures.test.ts`, "pass every check" |
| n2 case 3: element dropped, section kept | killed by "pass every check" and the new test |
| n3 case 3: element and section dropped together | killed by the new test **alone** |
| n4 case 3: element's section null, section dropped | killed by "pass every check" and the new test |
| n5 n4, and the verdict changed to `partly_met` | killed by the new test and "expect the planned number of each verdict" |
| c1 `applicability.ts` `flags.every(` → `flags.some(` | killed by `applicability.test.ts` |
| c2 `fixtures.ts` `section` optional | killed by `fixtures.test.ts`, "refuses an element that does not say whether it has a section" |
| c3 `markdown.ts` the unspaced-heading branch off | killed by `markdown.test.ts`, 'reports "##Care", a heading without its space' |
| c4 `fixture-checks.ts` `supported === elements.length` → `supported > 0` | killed by `fixture-checks.test.ts` |
| c5 `fixture-checks.ts` the comparison of listed and named sections removed | killed by `fixture-checks.test.ts`, "holds the sections to the elements: one is another" |
| c6 `src/ingest/fixtures.ts` `checkFixtures` not run | killed by `src/ingest/fixtures.test.ts`, "runs the checks on what it read" |
| c7 `intent-check-lib.mjs` `evals/cases/` dropped | killed by `intent-check-lib.test.mjs` (1 failure) |
| c8 `intent-check-lib.mjs` `fixtures/` dropped | killed by `intent-check-lib.test.mjs` (2 failures) |

Carried from r2, on lines unchanged since 089e577 and not re-run by me: its accepted survivors u2, u3, u6, u7, u8, u9 and u13 (`markdown.ts`) and d5 to d8 (prose), its other kills, and round 1's nine accepted survivors.

## Verified myself vs. taken on trust

Verified myself:
- `npm run verify` in scratch clone c3 at 1da4ea1: exit 0, four PASS; 308 product tests in 13 files and 719 kit tests, none skipped. I left the worktree to the coordinator's own run.
- `npx vitest run src/domain src/ingest src/lint-rules.test.ts` in the same clone: 178 passed.
- `npm run check:intent` in the worktree, and `main`'s copy on the branch: exit 1, only the owed live check.
- `npm run sdlc:scan -- --sample-due auto --exclude 2`: "nth approved auto change = 3, every 3, sampled: yes". A full diff read by you is due after the merge.
- All six documents, all 24 cases, `labels.md`, the spec and the plan read in full; all 24 paraphrases read against the Annex I extract.
- By script: cases against the plan's Elements table (one known wording difference, "a documented plan" for "documented plan"), against the spec's planned verdicts, and against `labels.md` (24 of 24 cases, 45 of 45 elements). Rules against the spec's Rule column. Section and paraphrase lengths.
- `git merge-tree --write-tree` with `main` at a423dfb, run in a scratch clone: clean. On the extracted merged tree: typecheck and lint pass, 308 product and 738 kit tests pass.
- §12's rule with three trial approvals, committed only in a throwaway clone that I have deleted.
- 18 mutants in clones c1 and c2, restored by copy. The three clones end clean at 1da4ea1; the worktree and `main` end clean. Nothing was pushed and no gate recorded.

- **Coordinator, re-run:** `npm run verify` in the worktree at `1da4ea1`: exit 0, four PASS, 308 product tests in 13 files and 719 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: FAIL only on the owed live check, 27 files, 1893 lines. Matches.
- **Coordinator, re-run:** the five new survivors (n6 to n10) and round 2's eleven (u2, u3, u6 to u9, u13, d5 to d8): all sixteen survive, 308 tests pass each time, with typecheck and lint. Matches.
- **Coordinator:** compared the new blind labels with the cases by script: 24 of 24 verdicts, 45 of 45 elements, 34 of 34 sections, and every quote occurs in its document.
- **Second reading:** a fresh agent that read all the documents, requirements, cases and rule changes with the spec and the plan, not this report, agrees with every group and has no objection. It could not open the official MDR text (the site was down), so for the paraphrases it relied on its own knowledge of Annex I.

Taken on trust:
- From rounds 1 and 2, on unchanged lines: their other mutant results.
- The blind labellers' isolation, and the check that their quotes occur in the documents.
- The implementer's statement that the new test was seen to fail first (44, 33). Mutant n3 shows that it does fail without the element.

## KonMari check

Outcome: kept (`konmari.md`). One tidy-up, `5217193`: the device's four facts are declared once, in `deviceFactsSchema`, instead of twice.

- **Coordinator, re-run:** `npm run verify` at `27d4102`: exit 0, four PASS, 308 product tests in 13 files and 719 kit tests, no lint warning. Same counts as the review.
- **Coordinator, re-run:** `npm run check:intent`: FAIL only on the owed live check, 27 files, 1891 lines (the tidy-up removed two).
- **Coordinator, re-run:** twelve killed mutants in the two changed files, with `src/domain` and `src/ingest` tests and typecheck: c1 and c2 of this review; #13, #18, #23 (the same as c2), #24 for each of the three flags and #21 (`class` as any text) of the earlier rounds; and four more of round 1's kinds (class check, class list, strict rule, strict device). All are still killed, #21 by typecheck as before.
- **Coordinator:** no size ceiling, test file, dependency or lint suppression changed.
- **The reviewer's read** of `df0829a..27d4102`: behaviour is unchanged (same values, messages, key order and strictness), the commits stay within the reach, principles 3 to 6 are respected, and `konmari.md` is truthful. No finding.
