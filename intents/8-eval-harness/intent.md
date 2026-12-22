<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §8 — The full eval harness and report

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 8, and "Evals"

## Problem

The brief's goal is to "show how the agent is verified, not just that it runs", and
the eval report is one of its two deliverables. So far only retrieval and the judge
have been measured, each alone. Nobody can say how often the whole agent is right,
what it wrongly accepts, or whether a new prompt or model made it better or worse.

## Outcome

- `npm run eval` runs the workflow on FlowSure 300 and saves a dated report with the
  brief's figures: retrieval, verdicts, validation, routing, judge, cost and
  latency.
- It fails when more wrong findings are auto-accepted than allowed (default 0), and
  names each one.
- `npm run eval -- --compare <a> <b>` puts two runs side by side, down to the
  requirements whose verdict changed.
- A committed report on the seed set shows zero auto-accepted errors, or says
  plainly that it doesn't.

## Constraints

- **Figures** (brief → "Evals"): recall@5 and MRR; accuracy, a confusion matrix and
  Cohen's kappa; share failing validation; share auto-accepted and share of those
  that are wrong; the judge's true-positive and true-negative rates; cost and
  latency per run and per requirement.
- **Honest numbers:** every rate is shown with its counts. With 24 cases, one
  finding is 4 points, and the report says so.
- **The cases are fixed.** They aren't changed to improve a result; a case that is
  really wrong is corrected through its own change, confirmed by Eric.
- **Boundaries:** the calculations are pure and tested against examples worked out by
  hand.
- **Not part of `verify`:** the eval costs money and needs a key. `verify` tests the
  harness with recorded runs.
- **Cost:** printed before a paid run starts, as an estimate, and after it.
- **Out of scope:** hosted dashboards, a second eval device, tuning the agent beyond
  what reaching the target needs.

## Type-specific questions

### Feature
- **Users:** Eric, who presents the report; anyone who changes a prompt or a model.
- **What exists today:** the seed cases (§2), the retrieval report (§3) and the judge
  trial (§6), all accepted intents.
- **Open design questions:**
  1. Models don't answer the same way twice. Is one run enough, or are several run
     and their spread shown?
  2. When is a comparison a real difference and not noise?
  3. How are `not_applicable` cases counted? Code decides them, so including them
     flatters the agent's accuracy.
  4. Is a finding right when the verdict is right but the evidence isn't the
     expected section?
  5. How is the judge's true-negative rate measured if the agent makes few mistakes
     on this set? §6 plans findings made wrong on purpose.
  6. Do cases that come from expert edits count beside the seed cases, or apart?
  7. If the target isn't reached, what may be changed: the prompt, the threshold,
     the model?

## Assumptions I made

- **It is blocked by §7.**
- **Improving the agent on these cases is a kind of training on the test.** The
  report will say which changes were made after seeing results.
- **Running it means a real spend,** on Eric's keys.
