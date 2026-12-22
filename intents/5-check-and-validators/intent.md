<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §5 — The check step and its validators

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 5, and "The workflow", steps 4 and 5

## Problem

This is the step the prototype exists for, and nothing does it yet: reading the
passages found for a requirement and saying whether they show it is met.

A model can do that reading, but it can also cite text that isn't there, misquote,
or answer `met` with no evidence. In a compliance file, an invented citation is
worse than no answer, because it looks checked. The brief is clear on who decides:
"Never let a finding cite text that isn't in the document; the validator is the
last word".

## Outcome

- For each applicable requirement, one model call turns the requirement and its
  five passages into a stored finding: a verdict, a short reason and citations
  that point to exact text in the documents.
- Plain code checks every finding before anything uses it. One that fails is
  stored as `invalid`, marked for expert review, with the reason in words. No
  finding with a citation that doesn't match the document is ever stored as valid.
- Each validator has tests that show it catches its own fault, and the whole step
  is tested without a live model.
- One command runs the check on FlowSure 300 with a real model and prints each
  verdict beside the expected one, with the cost.

## Constraints

- **Bounded** (brief → "The workflow", 4): "one bounded LLM call with the
  requirement and the 5 passages", and "at most two tool calls to fetch more
  sections". Code enforces the limits, not the prompt.
- **The checks** (brief → "The workflow", 5): cited sections exist and belong to
  the device's documents; each quote matches exactly at its offsets; the
  requirement version matches; the output has the right form; `met` has at least
  one citation and `missing` has none.
- **No rules in prompts that belong in code.** Whether a requirement applies is
  already decided by §4. "Missing evidence is `missing`, never a guess."
- **Prompts** are versioned files under `prompts/`, and each finding can be traced
  to its prompt version, model and passages.
- **Documents are data.** Text in a document that reads like an instruction must
  not change what the step may do.
- **Answers stay hidden:** the model never sees the seed cases or their elements.
- **Boundaries:** the validators and the output form are pure and live in
  `src/domain/`; the model call lives in `src/agent/`.
- **Tests:** no live model call; answers are recorded or faked.
- **Cost and credentials:** every live run prints its cost. Keys come from the
  environment only. Only the invented fixtures are sent to a provider.
- **Out of scope:** the judge, the score and the routing rules (step 6); running
  checks in parallel and resuming after a crash (step 7); accuracy figures (step
  8); the expert's page (step 9).

## Type-specific questions

### Feature
- **Users:** the judge and the expert, who receive the findings; Eric, who has to
  show that the agent can't invent evidence.
- **What exists today:** §1's tables for findings and citations. Passages (§3) and
  applicable requirements (§4) are accepted intents, not built.
- **Open design questions:**
  1. Who works out the offsets? Models quote text better than they count
     characters. Code could find the quote and compute them, but then a quote that
     occurs twice, or not at all, needs a rule.
  2. Must `partly_met` have a citation? The brief sets a rule for `met` and
     `missing` only.
  3. Which model is the default, and is it the same for every provider? The brief
     leaves this to Eric.
  4. Is a badly formed answer retried, and how often, before it becomes `invalid`?
  5. What can the extra tool calls fetch: a section by name, its neighbours, or a
     new search? May a finding cite what they return?
  6. What does "the requirement version matches" compare? A finding doesn't store
     the version it was checked against.
  7. Where are the passages, the validator's reason and the cost of one check
     stored? No table has a place for them.
  8. Which run do these findings belong to before the workflow exists? §4 has to
     answer the same question first.

## Assumptions I made

- **It is blocked by §4,** and through it by §3, §2 and §1.
- **The model can't answer `not_applicable`.** Code has already decided that, so
  three verdicts are left for it.
- **An invalid finding is only marked for the expert here.** The full routing
  rules are step 6's, and must keep this one.
- **Verdict quality is looked at, not gated.** This step must be safe; how often it
  is right is measured in step 8, and may lead back to the prompt.
- **One prompt to start with.** Comparing prompts waits for the eval harness.
