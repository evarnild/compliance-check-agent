<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §10 — Explain, tracing and cost, and the demo

**Type:** feature
**Originator:** Eric
**Source:** `docs/brief.md` → "How to build it", step 10, "Tracing and audit" and "Done when"

## Problem

Someone who questions a finding has to put the answer together from several tables.
In a regulated field "the model said so" isn't an answer: a finding has to be
traceable from the requirement to the decision. It is just as hard to see where a
run spends its time and money. And a visitor who opens the repository finds no short
explanation of the design and no single command that shows it working.

## Outcome

- `npm run explain -- <finding-id>` prints the brief's whole chain: "requirement →
  retrieval → check → validation → judge → routing → review", with the model and
  prompt version at each model step.
- Every step of a run emits an OpenTelemetry span with token counts and cost, and the
  costs add up to the run's total.
- `docker compose up` and `npm run demo` run the whole pipeline on FlowSure 300 in a
  few minutes.
- The README explains the design in one page with a diagram of the workflow.

## Constraints

- **Explain only reports.** It reads what was stored at the time and never
  reconstructs or asks a model. If something wasn't stored, it says so.
- **No secrets, and no document text by default, in spans.** Keys never appear.
- **Tracing never breaks a run:** if nothing receives the spans, the run goes on.
- **Tracing to the console,** "or Langfuse if it is quick to add".
- **Prices** have one home, with the date they were taken.
- **Numbers in the README** come from a committed eval report.
- **Tests:** no live model call.
- **Out of scope:** dashboards, alerts, long-term storage of traces, a public or
  hosted demo.

## Type-specific questions

### Feature
- **Users:** the expert and an auditor, who ask why; Eric, who demonstrates it; a
  visitor to the repository.
- **What exists today:** the earlier intents each store a part of the chain. Nothing
  shows it as a whole.
- **Open design questions:**
  1. Is everything the chain needs stored by then? What is missing has to be added
     where it arises, and older runs will lack it.
  2. Console only, or Langfuse too? An instance already runs in Docker on this
     computer, for something else.
  3. Can the demo run without an API key, on recorded answers, and does it say so
     clearly?
  4. How does the demo handle the expert's part, which waits for a person?
  5. How is cost worked out for a provider that reports none, such as Ollama?
  6. Will the repository be public? The brief leaves that to Eric, and it decides who
     the README is written for.

## Assumptions I made

- **It is blocked by §9,** because the chain ends with the review.
- **The README page and `npm run demo` belong here.** The brief requires them under
  "Done when" but gives them no build step, and this is the last one.
- **Each earlier step stores its own part of the chain,** as the brief demands of
  every finding. This intent shows it and doesn't replace that work.
