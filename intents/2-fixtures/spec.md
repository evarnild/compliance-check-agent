<!-- generated-by: compliance-check-agent/spec@0.5.0 -->
# §2 spec — Fixtures: device documents, requirements and seed eval cases

Accepted intent: [intent.md](intent.md)

Written against `main` at `f7a078a`. §1 is in review and not merged; its tables,
lists and layers were read on its branch at `85bcc6d` and are re-read at plan time.
The behaviours are written as if every recommendation below is taken; a line
that depends on one is marked *(Q<n>)*.

The spec decides **what** gets built. It does not repeat existing sources: it
points at them and records the decisions that have no other home.

## Decisions

What you decide: nothing open; Q1-Q5 are answered below.

### Open questions

**Q1. What separates `met`, `partly_met` and `missing`?** (B6, B7)
a) each requirement is split into short checkable elements: all supported is `met`, some is `partly_met`, none is `missing` · b) one overall judgement per requirement, with a written reason
Recommend a: the expected verdict then follows from facts a reader can check one by one, and a test can recompute it. The cost is that the elements have to be written and agreed. → taken: a

**Q2. Are these 24 requirements the right ones?** (B4)
a) the list under "The requirements" · b) the list with your changes
Recommend a: it uses all four verdicts and all four device facts, and tests lookalike wording. It leans towards what an infusion pump really needs. → taken: a

**Q3. How do you confirm the expected verdicts?** (B9)
a) a fresh agent that hasn't seen them labels all 24 first, then you confirm each one, disagreements at the top · b) you confirm them straight from the draft
Recommend a: the documents and the answers have the same author, so an independent reading is what finds a planted gap that isn't really there. Either way you read 24 short cases. → taken: a

**Q4. Do these files count as code for the gates, and at which tier?** (B10)
a) yes, all of them, at the Reviewed tier · b) yes, at the Attested tier · c) no, they stay documentation
Recommend a: a changed answer moves every eval number without any test failing. The cost is a second reading whenever they change. → taken: a

**Q5. Which device facts may an applicability rule use?** (B5)
a) the brief's four: class, active, has software, sterile · b) more, such as implantable or for lay persons, which changes §1's `device` table
Recommend a: the brief names these four, and they are enough for this list. The cost is that every "doesn't apply" case here comes from sterility. → taken: a

### Weak points

- **The answers rest on invented documents.** They show what these documents
  prove, not whether a real pump would conform.
- **24 cases is a small set.** One wrong verdict moves accuracy by 4 points.
- **All three `not_applicable` cases depend on one fact** (Q5).
- **The MDR version** is the consolidated text of 1 January 2026, the most recent
  one found on the EU Publications Office's server. A later one may exist: EUR-Lex
  itself couldn't be read by a program. Its Annex I differs from the 2017
  original in section 10.4, which this list doesn't use.
- **The product name** was checked with one web search, which found no such
  device. That is not a trademark check.

### Answers and amendments

- 2026-12-22T22:41Z eric@laptop-ddhcbne9: "/auto 2, all recommended" (review round 1, F1 a and F2 a).
  17.1 and 18.1 now rest on two documents; their planned verdicts are unchanged.

- 2026-12-22T15:49Z eric@laptop-ddhcbne9: "yes, all recommended, record spec_accepted for §2" — Q1 a, Q2 a, Q3 a, Q4 a, Q5 a

## Sources that apply

| Source | What it settles |
| --- | --- |
| `docs/brief.md` → "Scope" | six document kinds; "Plant some gaps on purpose (a requirement with no evidence, one only partly covered, one not applicable)"; "a short paraphrase of each plus its official reference, not long quotes" |
| `docs/brief.md` → "Evals" | "one case per requirement for FlowSure 300, with the expected verdict and expected evidence sections" |
| `docs/brief.md` → "Rules for the build" | "Missing evidence is `missing`, never a guess" |
| §1 `0002_tables.sql`, on its branch | the columns to fill; `applicability_rule` is text; a trigger rejects a case that names a section that doesn't exist |
| §1 `src/domain/vocabulary.ts`, on its branch | the only verdict list |
| [MDR, consolidated 2026-01-01](https://publications.europa.eu/resource/celex/02017R0745-20260101) | the requirements' text |

## Behaviour

**The device and its documents**

- **B1.** `fixtures/flowsure-300/` holds a device file (name, class IIb, active,
  has software, not sterile, version) and six Markdown documents: device
  description, intended use, risk management summary, labelling and instructions
  for use, software description, clinical evaluation summary.
- **B2.** Each document has a title, a version and 4–8 sections. A section is one
  `##` heading and the text below it, about 60–200 words. There are no deeper
  headings, and no heading repeats within a document.
- **B3.** The documents read like a manufacturer's own. They never mention
  requirements they fail to cover, planted gaps, tests or verdicts. The
  manufacturer, people, studies and figures are invented. Standards may be named,
  never quoted.

**The requirements**

- **B4.** `fixtures/requirements.json` holds the 24 requirements below *(Q2)*. Each
  has its source, official reference, the consolidated version's date, a
  paraphrase of at most 60 words and an applicability rule. The paraphrase states
  every element that the case is judged on, since it is all the agent will see.
- **B5.** An applicability rule is data: a JSON object of device facts that must
  all match, for example `{"is_sterile": true}` or `{"class": ["IIb", "III"]}`.
  `{}` always applies. Only the four facts are allowed *(Q5)*. Step 4 evaluates
  the rules; this step only checks their form.

**The seed cases**

- **B6.** `evals/cases/flowsure-300.json` holds one case per requirement: the
  expected verdict, the expected sections, a one-line reason, and for each element
  the section that supports it, or none *(Q1)*. A section is named by document and
  heading. Step 3 turns those names into ids.
- **B7.** The verdict follows from the elements: all supported is `met`, some is
  `partly_met`, none is `missing` *(Q1)*. A requirement whose rule doesn't match
  the device is `not_applicable`, with no elements and no sections. What counts as
  support:
  - the documents state it as done or as a property of the device. Truth beyond
    the documents isn't judged;
  - a plan, an intention or a bare mention of the topic is not support.

**Checks**

- **B8.** `npm run verify` fails, naming the entry, when:
  - a file doesn't have the expected form, or a document breaks B2;
  - a requirement has no case or two, or a case names an unknown requirement,
    document or section;
  - a verdict isn't in the domain's list or doesn't follow from its elements;
  - a case's sections differ from the ones its elements name;
  - a `not_applicable` case and its rule disagree about this device;
  - a verdict never occurs, or two requirements share a reference.
- **B9.** Before you confirm, a fresh agent gets the documents, the requirements,
  the elements and B7's rule, but not the cases, and labels all 24. You then see
  every case with its evidence, disagreements first, and confirm or correct it
  *(Q3)*. The labels and your corrections are kept in this intent's folder.
- **B10.** Changes under `fixtures/` and `evals/cases/` count as code for the
  gates, whatever the file type, and are reviewed at the Reviewed tier *(Q4)*.

### The requirements

Planned verdicts; "2 docs" means the evidence is spread over two documents.

| MDR Annex I | Subject | Rule | Planned |
| --- | --- | --- | --- |
| 3 | risk management system | always | met |
| 4 | order of risk control; residual risks told to users | always | met, 2 docs |
| 5 | use error: ergonomics, and users' knowledge and training | always | partly_met: users' training absent |
| 6 | performance over the device's lifetime | always | missing |
| 7 | transport and storage | always | met |
| 8 | known risks acceptable against benefits | always | met, 2 docs |
| 11.4 | sterile devices stay sterile until opened | sterile | not_applicable |
| 11.5 | validated sterilisation | sterile | not_applicable |
| 14.1 | safe combination with infusion sets; connections; restrictions stated | always | partly_met: restrictions absent |
| 17.1 | software: repeatable, reliable, single fault | software | met, 2 docs |
| 17.2 | software life cycle, risk management with security, verification | software | partly_met: security absent |
| 17.4 | minimum hardware, network and IT security | software | missing |
| 18.1 | single fault condition | active | met, 2 docs |
| 18.2 | internal power: state shown, warning before critical | active | met |
| 18.3 | alarm on external power failure | active | met |
| 18.6 | immunity to electromagnetic interference | active | met |
| 18.7 | accidental electric shock | active | met |
| 18.8 | protection against unauthorised access | active | missing |
| 20.6 | temperature of accessible parts | always | missing; storage temperature is a lookalike |
| 21.1 | amount delivered set and kept accurately | active | met, 2 docs |
| 21.2 | inadequate delivery shown; accidental release prevented | active | met |
| 23.1(d) | instructions for use supplied | class IIb or III | met |
| 23.3 | information on sterile packaging | sterile | not_applicable |
| 23.4(z) | notice to report serious incidents to manufacturer and authority | always | partly_met: authority absent |

That is 13 `met`, 4 `partly_met`, 4 `missing` and 3 `not_applicable`.

## Interpretations

- **Rules are coarser than the law.** Sections 18.2, 18.3, 21.1 and 21.2 apply to
  devices with a battery, a mains supply or a delivery function, not to every
  active device. With four facts, "active" stands in for these. It gives the
  right answer for this pump, and might not for another device.
- **23.1(d)** exempts class I and IIa devices only if they are safe without
  instructions. The rule keeps just the classes for which there is no exemption.
- **14.1 always applies here,** because the pump is only used with an infusion
  set. The MDR limits it to devices used in combination.
- **`missing` is judged on the documents given,** as the brief's agent will. A
  real file would have more of them.

## Acceptance criteria

- **AC1** (B1, B2, B4, B5, B6): the shipped files pass every check. *Test on the
  real files.*
- **AC2** (B8): for each failure listed in B8, a sample with exactly that fault
  fails and the message names the entry. *Unit tests.*
- **AC3** (B4): the 24 references equal this spec's list. *Test.*
- **AC4** (B4): each paraphrase is faithful to the official text and contains every
  element judged. *Review, against the consolidated text.*
- **AC5** (B3): no document hints at a gap or quotes a standard. *Review.*
- **AC6** (B9): the independent labels exist, and you have confirmed all 24
  cases. *Live check, owner only: only you can confirm them.*
- **AC7** (B10): a change to a fixture before plan approval fails
  `check:intent`, and the policy names the paths. *Kit test; review.*
- **AC8:** the lengths in B2 and B4 hold. *Test on the real files.*

## Non-functional

- **Boundaries:** the forms and all checks are pure and live in `src/domain/`,
  using `zod`, which is in the brief's stack and arrives here. Reading the files is
  I/O and lives in `src/ingest/`.
- **Data:** invented only. Nothing is written to the database.
- **Model use:** none in code or tests. The independent labelling (B9) is a
  one-off by a Claude Code agent during the build, not part of the product.
- **Autonomy:** not applicable.

## Out of scope

- Loading anything into the database, section ids, offsets, embeddings (step 3).
- Evaluating applicability in the product (step 4), and running evals (step 8).
- Retrieval metrics' targets, a second device, other languages.
- Documents that try to manipulate the agent (prompt injection). It is worth its
  own intent once the check step exists.

## Assumptions I made

- **Files only.** §1's database refuses a case whose sections don't exist yet, so
  step 3 loads documents first and cases after.
- **A section is named by document and heading,** not by an id placed in the text:
  the documents stay natural, and a renamed heading fails the check.
- **JSON for data files:** it needs no extra dependency.
- **Your confirmation is recorded by approving the live check.** There is no
  separate "confirmed" field in the cases.
- **The check in B8 that a rule fits the device** is a small comparison used on
  the fixtures. Step 4 is expected to reuse it.
