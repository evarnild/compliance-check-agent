<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §9 — The expert review page

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 9, and "What the prototype does"

## Problem

Findings routed to `expert_review` go nowhere. By default that is every `missing`
and `partly_met`, so the findings that matter most to a manufacturer are the ones
nobody can act on. And when a person does know better than the agent, that knowledge
is lost instead of making the next measurement stricter.

## Outcome

- An expert opens a page in the browser and sees each finding waiting for review: the
  requirement, the verdict and reason, the cited passages in their context, the
  score, and why it was sent to them.
- They accept, edit or reject it, with a comment. The decision is stored with their
  name and the time, and the waiting run carries on, even if everything was
  restarted in between.
- An edited verdict becomes an eval case marked `expert_review`.

## Constraints

- **Part of the same workflow** (brief → "The workflow"): it waits for decisions
  "with DBOS messages or events, without holding a process".
- **Nothing is overwritten:** the agent's own finding stays readable beside the
  expert's decision.
- **Text is untrusted:** documents, model output and comments are shown as text and
  can never run as code in the page.
- **Local only:** the brief leaves out authentication, so the page listens on
  127.0.0.1 and nowhere else. Another site open in the same browser must not be able
  to submit a decision.
- **Minimal:** "a minimal web page". A web framework is a new dependency and needs
  Eric's yes.
- **Database:** §1's lists hold (`accept`, `edit`, `reject`), and an eval case must
  name sections that exist.
- **Out of scope:** user accounts and roles, several experts on one finding, editing
  documents or requirements, deployment.

## Type-specific questions

### Feature
- **Users:** the regulatory expert; Eric, who shows it in the demo.
- **What exists today:** a `review` table. The workflow that waits is planned in §7.
- **Open design questions:**
  1. What can an edit change: the verdict only, or the citations and reason too? The
     table stores only an edited verdict, but an eval case needs the right sections.
  2. What does `reject` lead to: no finding, a new check, or a gap in the report?
  3. Does a new eval case replace the seed case for that requirement, or stand beside
     it? Two cases could contradict each other.
  4. Can a decision be changed afterwards?
  5. When does the run count as finished: after the last decision, or may its report
     be written before?
  6. How is the reviewer's name known without a login?
  7. Can accepted findings be looked at too, as a sample against wrong acceptance?

## Assumptions I made

- **A web page, not the command line.** The brief asks for "a minimal web page" and
  also lists the choice as an open question; its build order settles it.
- **It is blocked by §7, not §8.** The two can be built side by side.
- **It gets a live check with your eyes on it,** since how it reads matters.
