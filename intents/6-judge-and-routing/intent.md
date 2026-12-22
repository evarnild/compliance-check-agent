<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §6 — The judge and routing

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 6, and "The workflow", steps 6 and 7

## Problem

After §5, a finding's citations are real, but its verdict can still be wrong: the
quoted text may exist and not prove the point. Nobody has said which findings can
be trusted without a person reading them. If all of them go to the expert, the
agent saves no work. If a wrong one is accepted, a gap in a safety file goes
unseen, and the brief calls that share "the number that matters most".

## Outcome

- Every valid finding that a model produced has a score from 0 to 1 for whether
  its cited text supports its verdict, given by a second model call with its own
  prompt.
- Every finding is routed by code to `auto_accepted` or `expert_review`, and the
  reason for the route can be read. Invalid findings always go to the expert.
- The judge is tried on findings known to be right and on findings made wrong on
  purpose, and the report says how many of each it recognises.

## Constraints

- **Routing** (brief → "The workflow", 7): `auto_accepted` "if valid, the judge
  score is at least 0.8 and the verdict is not in a configurable 'always review'
  list (default: `missing`, `partly_met`)"; otherwise `expert_review`.
- **Independent judge:** "a different prompt, and a different model if available".
  It never sees the expected verdict or the seed cases.
- **When in doubt, a person:** a judge that fails, times out or gives no usable
  score leads to `expert_review`, never to acceptance.
- **Code routes, the model only scores.** The threshold and the list are
  configuration with one home.
- **Boundaries:** routing is pure and lives in `src/domain/`; the judge's call lives
  in `src/agent/`; its prompt is a versioned file under `prompts/`.
- **Tests:** no live model call. **Cost:** one more call per finding, printed.
- **Out of scope:** the workflow (step 7), the full eval report (step 8), the
  expert's page (step 9).

## Type-specific questions

### Feature
- **Users:** the expert, whose workload this decides; Eric, who has to defend what
  is accepted without one.
- **What exists today:** columns for the score and the route. Findings to judge are
  §5's, an accepted intent.
- **Open design questions:**
  1. What does the judge see: the cited passages only, or the uncited ones too?
     Cited text alone can't show that a `missing` is wrong.
  2. Is it worth judging verdicts that are always reviewed anyway?
  3. What does the score mean, and how is the judge asked for it, so that 0.8 is
     more than a number a model likes to give?
  4. Which model judges, for each provider?
  5. How are the wrong findings made, and how many are needed for a fair picture?
  6. How is a `not_applicable` finding routed? §4 raises the same question.
  7. Where are the judge's reason, model and prompt version stored?

## Assumptions I made

- **It is blocked by §5.**
- **With the default list, only `met` findings can be accepted automatically**
  among those a model wrote. The risk is then one thing: a `met` that isn't.
- **0.8 is the brief's starting value, not a tuned one.** Tuning it on the same 24
  cases that measure it would prove nothing.
