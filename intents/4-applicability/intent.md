<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §4 — Applicability rules and edges

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 4, and "The workflow", step 2

## Problem

Not every requirement applies to every device: FlowSure 300 isn't supplied
sterile, so the sterility requirements don't concern it. The product can't work
that out yet. Without it, the agent would pay a model to check requirements that
don't apply, and could report them as `missing`, which is a false alarm to a
manufacturer.

Leaving the decision to the model is ruled out by the brief: "No requirement or
verdict logic in prompts that belongs in code (applicability, counting, version
checks)". By plan, §2 stores each rule as data and §3 takes the answer from the
seed cases, which only exist for the eval device.

## Outcome

- For a stored device, the product decides in code which stored requirements
  apply. On FlowSure 300 the result equals the confirmed seed cases: 21 apply and
  3 don't.
- Each applicable requirement has an `applies_to` edge from the device. Each of
  the others has a `not_applicable` finding whose reason names the rule and the
  device fact that decided it, in words a reader understands.
- Running it again on the same device and requirements changes nothing. After a
  device fact or a rule changes, no outdated edge is left to be used.
- Retrieval works from the stored edges, no longer from the seed cases.

## Constraints

- **In code, not in prompts:** no model call. The same input always gives the same
  answer.
- **Never a silent guess:** a rule that can't be read, or that names an unknown
  fact, stops the step with an error. It never counts as "applies" or "doesn't".
- **Boundaries:** deciding is pure logic in `src/domain/`; reading and writing the
  database are not. §2's rule form and matcher are reused, not copied.
- **Database:** §1's lists and constraints hold, and migrations only go forward.
  §1 leaves it to this step to make sure both ends of an edge exist.
- **Device facts:** the four §2 settled on: class, active, has software, sterile.
- **Cost:** none.
- **Out of scope:** new device facts, rules that combine facts with "or" or "not",
  letting a user edit rules, a second real device, the check itself (step 5), the
  workflow (step 7).

## Type-specific questions

### Feature
- **Users:** the check step, which works through the applicable requirements; the
  expert, who reads why a requirement was left out; Eric.
- **What exists today:** §1's `edge` and `finding` tables. The rule form, the
  matcher and the 24 rules are planned in §2; loading them is planned in §3.
- **Open design questions:**
  1. Which run does a `not_applicable` finding belong to? Every finding needs one,
     and a run needs a workflow id, a model and a prompt version. The workflow
     arrives in step 7, and no model is involved here.
  2. What does `finding.status` contain? This is the first step to write one, and §1
     left the list of values to whoever does.
  3. What replaces an edge that no longer holds? Edges carry no version or date, so
     they are either replaced or need one.
  4. Is a `not_applicable` finding ever sent to the expert, or always accepted? A
     wrong rule would hide a requirement without anyone looking.
  5. How is the brief's `finding→requirement` edge treated? The finding row already
     names its requirement, so the edge would say the same thing twice.
  6. Is there a command to run this step alone, or is it only called by others?

## Assumptions I made

- **It is blocked by §3,** and through it by §2 and §1: the device and the
  requirements must be in the database before edges can join them.
- **The type is feature,** although the logic is small: it adds behaviour, and
  questions 1 to 4 change what is stored.
- **The seed cases are the reference, not the input.** The product's answer is
  compared with them, so a wrong rule shows up as a difference.
- **The rules are tested on invented devices too.** FlowSure 300 alone can't show
  that every fact works, since only sterility rules anything out for it.
