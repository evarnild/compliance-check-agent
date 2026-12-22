<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §7 — The durable workflow

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 7, and "The workflow"

## Problem

By now each step works by itself, but someone has to run them in order. A run
makes dozens of paid model calls. If it stops halfway, it starts again from the
beginning and pays twice; if it is started twice by accident, it does everything
twice. There is also no result a person can read: findings are rows in a table.

## Outcome

- One command runs everything for a device, from its documents to routed findings,
  and writes a Markdown report: one row per requirement, links to the cited
  sections, totals, cost and duration.
- If the process is killed mid-run and started again, the run continues where it
  stopped. A test does this and shows that no finished model call is made again.
- Starting the same run twice gives one run. Changing a document, a prompt or the
  model gives a new one.
- At most four checks run at once, and the number can be configured.

## Constraints

- **DBOS Transact**, with its checkpoints "in the same Postgres". Installing it is
  this intent's job; it must work with §1's TypeScript 6.0 and direct running.
- **Side effects only inside steps** (brief → "Rules for the build"). The existing
  steps are called, not rewritten.
- **Queue:** "a concurrency limit (default 4)".
- **Waiting costs nothing:** the brief has the expert's decisions arrive in the
  same workflow, "without holding a process". The design must allow for it.
- **Worktrees:** each keeps its own database, DBOS's tables included.
- **Tests:** no live model call, the crash test included. It must be reliable on
  Windows and must stop only processes it started.
- **Data and credentials:** checkpoints store what steps return, so no key may be in
  it.
- **Out of scope:** the expert's page (step 9), eval figures (step 8), `explain` and
  tracing (step 10), running on several machines.

## Type-specific questions

### Feature
- **Users:** Eric, who runs and demonstrates it; the eval harness and the expert's
  page, which build on it.
- **What exists today:** nothing runs the steps together. They are accepted intents
  §3 to §6.
- **Open design questions:**
  1. What identifies a run? The brief derives it "from the device and document
     hashes". On that alone, a new prompt or model would count as the same run and
     never execute, and step 8 could compare nothing.
  2. What about a call that was answered just before the crash, but not saved yet?
     It may be paid twice. How small can that window be, and how is it described
     honestly?
  3. What happens to a run when one check keeps failing: the whole run, or one
     invalid finding?
  4. How are runs that §4 to §6 made before the workflow existed carried over?
  5. Does this step already wait for the expert, or end after routing and leave the
     waiting to step 9?
  6. Which statuses can a run have? §1 left the list open.
  7. Are reports committed, or only written locally?

## Assumptions I made

- **It is blocked by §6,** so that the workflow covers the brief's steps 1 to 8 at
  once.
- **The run report belongs here,** since the brief lists it as the workflow's last
  step and no other build step names it.
- **"The brief's crash test" kills a real process,** not a simulated one.
