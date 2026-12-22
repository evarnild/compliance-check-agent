<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §2 — Fixtures: device documents, requirements and seed eval cases

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 2

## Problem

The agent has nothing to check and nothing to be measured against. Steps 3 to 8
of the brief all need the same three things: a device's documentation, the
requirements that may apply to it, and the right answer for each requirement.
None of them exists.

The brief wants the prototype to "show how the agent is verified, not just that
it runs". That rests on the answers being right. If an expected verdict is
wrong, or was only guessed, every later number is wrong with it, including the
one the brief says "matters most": the share of auto-accepted findings that are
wrong.

## Outcome

- The repository holds 4–6 short documents for the fictional Class IIb infusion
  pump FlowSure 300, and 20–30 requirements from Annex I of EU MDR 2017/745,
  each with its official reference, a short paraphrase and an applicability rule.
- Every requirement has exactly one seed case: an expected verdict and the
  sections that support it. All four verdicts occur. At least one requirement
  has no evidence, one is only partly covered and one doesn't apply, each
  planted on purpose and recorded as such.
- Eric has confirmed the expected verdicts, and `npm run verify` fails when the
  three sets stop fitting together, for example when a case names a section or a
  requirement that doesn't exist.

## Constraints

- **Sources:** only the public text of the MDR. Requirements are "a short
  paraphrase of each plus its official reference, not long quotes". No text from
  ISO or IEC standards; naming a standard is fine.
- **Data:** everything about the device and its maker is invented. No real
  customer, patient or product data.
- **Accuracy:** each reference and paraphrase is checked against the official
  text, not written from memory, and the version used is recorded.
- **No answers in the documents:** they read like real documentation. Planted
  gaps are recorded with the eval cases, never hinted at in the text the agent
  reads.
- **Database:** §1's tables, lists and constraints hold. A verdict list lives
  once, in `src/domain/`.
- **Cost:** no model call in the code or the tests.
- **Dependencies:** none beyond the stack without Eric's yes.
- **Out of scope:** splitting documents into sections, embeddings and retrieval
  (step 3); evaluating the applicability rules (step 4); the eval harness (step
  8); a second device.

## Type-specific questions

### Feature
- **Users:** Eric, who shows the prototype and confirms the answers; the later
  steps, which read these files; whoever reads the eval report.
- **What exists today:** nothing but the description in `docs/brief.md`. §1 adds
  the tables, and is still in review.
- **Open design questions:**
  1. How does a seed case name a section? The table stores section ids, but
     sections get their ids when step 3 ingests the documents, and §1's database
     rejects a case that names a section that isn't there yet.
  2. So does this step load anything into the database, or only provide files
     that step 3 loads?
  3. What form does an applicability rule take, so that it is data here and code
     can evaluate it in step 4? The brief names four facts: device class, active,
     has software, sterile.
  4. Which requirements are chosen? They should cover each verdict, each
     applicability fact, and some evidence that is spread over two documents.
  5. How are the expected verdicts confirmed? The model that drafts the documents
     must not be the only judge of what they prove.
  6. What separates `partly_met` from `met` and `missing`? Without a written
     rule, the cases and the later judge will disagree.
  7. Which review tier do these files get, and do they count as code for the
     gates? Today a Markdown document or an eval case could change without either
     noticing.

## Assumptions I made

- **This is the next intent** because the brief orders the steps and calls this
  one "feature, with spec".
- **It is blocked by §1:** the tests, the verdict list and the tables it must fit
  arrive with that merge. Its spec and plan can be written before then.
- **Documents are Markdown,** as the brief suggests, and in English.
- **An agent drafts, Eric confirms.** That needs no regulatory expert: the
  prototype claims only that its answers follow from its own documents.
- **One case per requirement,** as the brief says, also for the ones that don't
  apply.
- **"FlowSure 300" is not a real product.** I haven't checked the name.
