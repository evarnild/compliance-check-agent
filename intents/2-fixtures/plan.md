<!-- generated-by: compliance-check-agent/build-plan@0.5.0 -->
# §2 plan — Fixtures: device documents, requirements and seed eval cases

Intent: [intent.md](intent.md) · Spec: [spec.md](spec.md)

Approved before any code exists. If the plan turns out wrong mid-execution,
stop, fix the plan, and re-approve — don't push through.

## Decisions

What you decide: nothing open: approve or say what to change.

### Gaps

None.

### Weak points

- **Written before §1 merged.** Everything under Verified is §1's branch, whose
  second review is still running. Subtask 0 re-reads it on the merged code.
- **One author for documents and answers.** The blind labelling (S6) and your
  confirmation are the only checks on that; no test can find a wrong answer that
  is consistent with itself.
- **"Not a hint" (AC5) and "faithful paraphrase" (AC4) are judged by reading,**
  not tested.

### Answers and amendments

- 2026-12-22T22:41Z eric@laptop-ddhcbne9: "/auto 2, all recommended" (review round 1, F1 a and F2 a).
  17.1 and 18.1 each judge a single fault in two elements, one for the
  electronics (Safety architecture) and one for the software (Fault handling), so
  that both sections are expected. 18.1 no longer asks for *detection*, which the
  law doesn't. For 21.2, only Alarms says that wrong delivery is signalled: Safety
  architecture and Fault handling no longer mention an alarm. No verdict changes.
  The blind labels are redone for the cases this touches.
- 2026-12-23T08:35Z eric@laptop-ddhcbne9: "/auto 2, F5 a" (review round 2).
  Requirement 3 also asks that risks are controlled, so case 3 gets that element,
  supported by Risk control measures, which becomes an expected section. The
  verdict stays `met`. The blind label is redone.
- 2026-12-23T08:43Z eric@laptop-ddhcbne9: "/auto 2, F6 a" (blind labels after round 2).
  That element becomes "risks controlled by measures", and requirement 3's
  paraphrase says "then controlled by measures". Overall residual risk no longer
  says that control measures were applied, so that Risk control measures is the
  element's only home; it still says that every risk was reduced (8).

## Goal

Later steps get six documents, 24 requirements and 24 confirmed answers that fit
together, and `npm run verify` keeps them that way.

## Verified against the codebase

Re-read on §1's branch at `85bcc6d` (`main` at `3052e58` has none of this yet).

- `src/domain/vocabulary.ts` — `VERDICTS`, the only verdict list (S1)
- `src/db/migrations/0002_tables.sql` — `device`, `requirement` and `eval_case`
  columns; `applicability_rule` is text (S1)
- `eslint.config.js:35-45` — `src/domain/` may import only its own files and `zod` (S1)
- `src/db/config.ts:7` — `worktreeRoot` (S2)
- `vitest.config.ts:6` — tests are `src/**/*.test.ts` (S1, S2)
- `tsconfig.json` — includes `src` and `evals`; no `resolveJsonModule`, so JSON is
  read as a file (S2)
- `package.json` — no `zod` yet (S1)
- `scripts/intent-check-lib.mjs:191-192` — `isPrompt`, `isSource` (S5)
- `scripts/intent-check-lib.test.mjs:570-594` — the product path rules, and
  `evals/reports/…md` as not code (S5)
- `REVIEW-POLICY.md:40` — the Reviewed tier's paths (S5)

## Risks

- **A fact stated twice.** If two sections support the same element, retrieval can
  find the right evidence and still score as wrong. Each fact below has one home;
  other sections may touch the topic without stating the fact.
- **A planted gap that isn't one.** One loose sentence can fill it, for example a
  service life in the cleaning section or a keypad lock among the alarms.
- **Hints.** Phrases like "not covered here" or an oddly empty section give the
  gap away. The documents simply don't mention the topic.
- **Checks that pass on anything.** Each check gets a sample with only that fault,
  and its test asserts the message, not merely that it failed.
- **Paraphrases from memory.** They are written with the official text open.
- **Answers leaking to the blind labeller.** The spec's table and the cases hold
  the planned verdicts, so it must not be able to read the repository.
- **CRLF:** git checks files out with CRLF on Windows; the Markdown reader must
  give the same result for both.

## Where this goes

- **Modules touched:** `scripts/intent-check-lib.mjs` and its test;
  `REVIEW-POLICY.md`; `CLAUDE.md`, `README.md`; `package.json` and the lockfile.
- **New modules:**
  - `src/domain/fixtures.ts`: the forms of the device, requirement and case files.
  - `src/domain/applicability.ts`: the form of a rule, and whether it matches a device.
  - `src/domain/markdown.ts`: splits a document into title, version and sections.
  - `src/domain/fixture-checks.ts`: every cross-check in B8, returning messages.
  - `src/ingest/fixtures.ts`: reads the files and runs the forms and checks.
- **Why there:** principles 1 and 3: the rules are pure logic, and only reading is
  I/O. Steps 3 and 4 will reuse the Markdown splitter and the rule matcher.
- **Budget lines:** none.

## Subtasks

0. **Re-read.** On the branch's base, re-read every entry under "Verified against
   the codebase". Note a moved line in `## Progress`; a changed meaning stops
   (`spec or plan amendment needed`).
1. **Forms and rules** (B4-B7). Add `zod` 4.6.7 (in the brief's stack; describes
   and checks the data files; it has no dependencies of its own). Strict objects:
   an unknown key fails. A rule is `{ class?, is_active?, has_software?, is_sterile? }`,
   `class` being a non-empty list. A case is
   `{ reference, expected_verdict, reason, expected_sections, elements: [{ text, section | null }] }`,
   a section being `{ document, heading }`.
2. **Reader and checks** (B2, B8). A document is `# Title`, a `Version: x.y` line,
   then `##` sections. Checks return every problem, not just the first. 60-200
   words per section, 4-8 sections, at most 60 words per paraphrase.
3. **Requirements** (B4, B5). Write the 24 from the consolidated text:
   `curl -H "Accept: application/xhtml+xml" -H "Accept-Language: en" -L https://publications.europa.eu/resource/celex/02017R0745-20260101`,
   Annex I. `source` is `MDR 2017/745 Annex I`, `version` is `2026-01-01`. Don't
   commit the downloaded text.
4. **Documents and cases** (B1-B3, B6, B7), following "Content" below.
5. **Gates and policy** (B10). `isSource` also covers `fixtures/` and
   `evals/cases/` whatever the extension; `evals/reports/` stays documentation. Add
   both paths to the Reviewed tier. Describe the files in `CLAUDE.md` and `README.md`.
6. **Blind labels** (B9). The coordinator does this after the implementer finishes
   and before the review. It copies the documents, the requirements, and the
   elements without their answers into a folder outside the repository, and gives
   a fresh agent only that folder and B7's rule. The comparison goes into
   `intents/2-fixtures/labels.md`. A disagreement that shows a clear drafting error
   goes to the implementer; the rest go to you.

### Content

Sections, one home per fact (Safety architecture and Fault handling say what happens
after a fault, but not that an alarm is raised: Alarms is the home of that):

| Document | Sections |
| --- | --- |
| Device description | Overview · Pumping mechanism and performance · Compatible infusion sets · Safety architecture · Power supply · Electrical safety and electromagnetic compatibility |
| Intended use | Intended purpose · Patient population · Intended users and setting · Contra-indications |
| Risk management summary | Risk management process · Hazard analysis · Risk control measures · Use-related risks · Overall residual risk · Production and post-production information |
| Labelling and instructions for use | Package contents · Programming an infusion · Alarms · Warnings and residual risks · Cleaning and inspection · Transport and storage · Reporting problems · Label |
| Software description | Purpose and architecture · Development life cycle · Software risk management · Verification and validation · Fault handling |
| Clinical evaluation summary | Scope and method · Clinical data · Side effects · Benefit-risk conclusion |

Elements and where each is supported ("—" is a planted gap):

| Ref | Elements |
| --- | --- |
| 3 | documented plan → Risk management process; hazards identified and analysed → Hazard analysis; risks evaluated for intended use and foreseeable misuse → Hazard analysis; risks controlled by measures → Risk control measures; production and market experience fed back → Production and post-production information |
| 4 | safe design first → Risk control measures; protective measures and alarms next → Risk control measures; users told of residual risks → Warnings and residual risks |
| 5 | ergonomics and use environment reduce use error → Use-related risks; users' knowledge, experience and training taken into account → — |
| 6 | lifetime stated → —; performance kept over it under normal stress → — |
| 7 | transport and storage conditions given → Transport and storage; performance shown to be unaffected by them → Transport and storage |
| 8 | known risks and side effects minimised → Overall residual risk; acceptable against the benefits → Benefit-risk conclusion |
| 14.1 | safe and unimpaired with the infusion sets → Compatible infusion sets; connections designed against misconnection → Compatible infusion sets; restrictions on combinations stated on label or in instructions → — |
| 17.1 | repeatable, reliable performance → Verification and validation; single faults in the electronics handled → Safety architecture; single faults in the software handled → Fault handling |
| 17.2 | development life cycle → Development life cycle; risk management → Software risk management; information security → —; verification and validation → Verification and validation |
| 17.4 | minimum hardware → —; network characteristics → —; IT security measures → — |
| 18.1 | risks of a single fault in the electronics removed or reduced → Safety architecture; risks of a single fault in the software removed or reduced → Fault handling |
| 18.2 | battery state shown → Power supply; warning before it is critical → Power supply |
| 18.3 | alarm on mains failure → Alarms |
| 18.6 | immunity adequate for the intended setting → Electrical safety and electromagnetic compatibility |
| 18.7 | shock protection in normal use, and in single fault → Electrical safety and electromagnetic compatibility |
| 18.8 | protected against unauthorised access → — |
| 20.6 | accessible parts stay at safe temperatures → — |
| 21.1 | amount can be set → Programming an infusion; kept accurately enough → Pumping mechanism and performance |
| 21.2 | inadequate delivery signalled → Alarms; accidental release prevented → Pumping mechanism and performance |
| 23.1(d) | instructions supplied with the device → Package contents |
| 23.4(z) | report serious incidents to the manufacturer → Reporting problems; and to the competent authority → — |

11.4, 11.5 and 23.3 are `not_applicable`: no elements, no sections.

Lookalikes that must not become support: storage temperatures (20.6); inspection
intervals with no lifetime (6); the user group named without their knowledge or
training (5); the controller described without minimum requirements (17.4);
"problems" reported to the manufacturer only (23.4(z)).

## Tests

| Test | Proves | Fails when |
| --- | --- | --- |
| `src/domain/markdown.test.ts` | B2: title, version, sections; LF and CRLF alike; deeper or repeated headings, missing version | a structural rule is dropped |
| `src/domain/applicability.test.ts` | B5: each fact, combinations, `{}`, class lists; unknown fact refused | a fact is ignored or "all must match" becomes "any" |
| `src/domain/fixture-checks.test.ts` | AC2: one sample per failure in B8, by message; a valid set gives no message | a check is removed or its bound moves |
| `src/ingest/fixtures.test.ts` | AC1, AC3, AC8: the real files pass; the 24 references; the planned counts 13, 4, 4, 3 | a file drifts |
| `scripts/intent-check-lib.test.mjs` | AC7: a `fixtures/` or `evals/cases/` change before approval fails, `.md` and `.json`; `evals/reports/` still doesn't | a path is dropped |

Bounds are tested at both sides: 59/60 and 200/201 words, 3/4 and 8/9 sections,
60/61 words.

## Validation

- `npm run verify` green
- `npm run check:intent` PASS (or ROUTE with a reason recorded in review.md)
- Review reads all 24 paraphrases against the official text (AC4) and all six
  documents for hints (AC5)
- Live check: owed (AC6; no runtime path is touched)
  1. Build one page with all 24 cases: paraphrase, elements, quoted evidence,
     expected verdict and the blind label, disagreements first. `agent`
  2. Read the page and confirm or correct each case. `owner only — a judgement the
     evidence can't settle`

  A correction is a defect: it goes to the implementer and through a new round.

## Assumptions I made

- A combined clause is one element when the documents would naturally state it in
  one sentence, and two when one half could be missing.
- `labels.md` is committed before the review, because later commits may only touch
  the review's own files.
- Words are counted by splitting on white space.

## Progress

<!-- The implementer appends here, one entry per phase: date, commits, what
shipped, test counts, anything that diverged from the plan. Nothing above
this line is the implementer's to edit. -->

### 2026-12-22 — subtask 0, re-read on the merged base (7f5d846)

Every "Verified against the codebase" entry holds; none changed in meaning.

- `vocabulary.ts`, `eslint.config.js:35-45`, `src/db/config.ts:7`, `tsconfig.json`,
  `intent-check-lib.mjs:191-192`, `REVIEW-POLICY.md:40` (row still on that line,
  text extended by §1's rework), `package.json` without `zod`: as written.
- `0002_tables.sql`: only a comment changed since 85bcc6d (the truncate limit).
- `vitest.config.ts:6` still sets `src/**/*.test.ts`; `allowOnly: false` was
  added below it.
- `intent-check-lib.test.mjs`: the product path rules block starts at line 570 and
  now ends past 594 (at about line 598).
- `src/db/config.ts` `resolveDbConfig` was tightened; `worktreeRoot` is untouched.

Commits: this entry. Tests: none yet.

### 2026-12-22 — subtask 1, forms and rules

`zod` 4.6.7 (pinned; exists, not deprecated, no dependencies).
`src/domain/applicability.ts` (rule form, `appliesTo`) and
`src/domain/fixtures.ts` (device, requirement and case forms), tests first.
Tests: 42 in `src/domain/`. No divergence.

### 2026-12-22 — subtask 2, reader and checks

`src/domain/markdown.ts`, `src/domain/fixture-checks.ts`,
`src/ingest/fixtures.ts`, each with its test. Every check was removed or moved in
turn (31 mutations, restored by copy); one survived (a section list of the right
length naming the wrong section), got a test, and is now caught.
Tests: 160 in `src/domain/`, `src/ingest/` and `src/lint-rules.test.ts`.

Choices the plan left open: a case names a document by its title, and two
documents with one title fail; an applicable case without elements fails; an
entry of the wrong form still counts under its reference, so one fault gives one
message. No divergence.

### 2026-12-22 — subtask 3, requirements

`fixtures/requirements.json`: the 24, written with the consolidated text of
2026-01-01 open (downloaded to the session's scratch folder, not committed).
Longest paraphrase 53 words. The longest run of words shared with the official
text is 10 (21.2). Tests: unchanged (160); the file is tested from subtask 4 on.

Paraphrase 4 leaves out the law's "where appropriate, training": no element
judges it, and a document sentence about training would touch the gap planted
under section 5.

### 2026-12-22 — subtask 4, documents and cases

`fixtures/flowsure-300/` (device file and six documents),
`evals/cases/flowsure-300.json` (24 cases), and the real-files tests in
`src/ingest/fixtures.test.ts`. Tests: 165 in `src/domain/` and `src/ingest/`
and `src/lint-rules.test.ts`.

All six documents were re-read against the elements table after writing, and
searched for the vocabulary of each planted gap. The fourth document is
`labelling-and-instructions.md`. Sentences changed on the re-read, to keep one
home per fact and the gaps open: the free-flow clamp is named only under
pumping; the intended purpose no longer says rate and volume are chosen by the
user; the benefit statement no longer claims accuracy; the usability standard is
no longer named (it covers user profiles, section 5); a warning about flammable
anaesthetics is gone (readable as a restriction on combinations, 14.1).

### 2026-12-22 — subtask 5, gates and policy

`isSource` in `scripts/intent-check-lib.mjs` counts everything under `fixtures/`
and `evals/cases/` as code (test written first and seen to fail);
`REVIEW-POLICY.md`'s Reviewed row names both (that row only, for §11's sake);
`CLAUDE.md` and `README.md` describe the files.
`npm run verify` green: typecheck, lint, 294 product tests (13 files), 718 kit
tests. Subtask 6 (blind labels) is the coordinator's and is not done.

Not changed, as the plan does not list it: `intents/README.md:61-62` names only
`prompts/` as code whatever its extension.

Correction to the subtask 4 entry: the three test paths held 164 tests, not 165.

### 2026-12-22 — rework, review round 1 (F1 a, F2 a, F3, F4, F5, F9)

- F1, F2: the 18.1 paraphrase no longer asks for detection; 17.1 and 18.1 judge
  electronics and software separately, as in the amended Elements table; Safety
  architecture and Fault handling no longer mention an alarm. F9: Pumping
  mechanism says the accuracy is sufficient for safe delivery.
- Beyond the findings, so that only Alarms says wrong delivery is signalled:
  three passing mentions of an occlusion alarm or its alarm pressure were
  reworded (Warnings and residual risks, Overall residual risk, Clinical data).
  Each keeps its fact.
- F3: a test each for mutants #13, #18, #23, #24, #51, #53, #108. F4: a heading
  without its space is reported (test seen to fail first). The eight mutants
  were applied one at a time and restored by copy; all are killed.
- F5: `intents/README.md` and `docs/architecture.md`; `CLAUDE.md` already listed
  `src/ingest/` as present.

The blind labels of the touched cases describe the old text; redoing them is the
coordinator's. Tests: 177 in `src/domain/`, `src/ingest/` and
`src/lint-rules.test.ts`.

### 2026-12-23 — rework, review round 2 (F4, F5 a)

- F4: Warnings and residual risks now also names phlebitis, infiltration or
  extravasation, pain or bruising at the insertion site, fluid overload,
  interruption of the infusion and sleep disturbed by alarm noise. No test: that
  every risk named elsewhere is also there is judged by reading.
- F5: case 3 has the element "risks controlled" (Risk control measures), and that
  section is expected. A real-files test for 45 elements, 34 supported was
  written first and seen to fail (44, 33).

Cases 3 and 4 need their blind labels redone (coordinator). Tests: 178 in
`src/domain/`, `src/ingest/` and `src/lint-rules.test.ts`.

### 2026-12-23 — rework, F6 a

Case 3's element is "risks controlled by measures" and requirement 3's
paraphrase says "controlled by measures" (51 words). Overall residual risk no
longer says that control measures were applied: its first sentence dropped that
clause, and its last now says "reduction" where it said "measure". No other
section of the six states by itself that the device's risks are controlled by
measures; Software risk management says it for software only.
