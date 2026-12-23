<!-- generated-by: compliance-check-agent/grid@0.2.0 -->
# compliance-check-agent — AI-native SDLC grid

One area: the whole repository. Owner: Eric Varnild. Refresh with `/grid` at
the start of each quarter or after a pilot change. The numbers come from
`npm run sdlc:scan`, not from memory.

Model and levels: six stages (Intent, Design, Build, Test, Deploy,
Maintain) and five levels (L0–L4). Each stage ends in an artefact the next
one reads, with humans at the gates. The kit was first built for heraklios
(github.com/evarnild/heraklios), whose `docs/sdlc-grid.md` is a worked
example.

## The grid — 2026-12-23 (five intents delivered: §1, §2, §11, §12, §13)

| Stage | Level | Evidence | Gap to next level |
| --- | --- | --- | --- |
| **Intent** | L2 | All 13 `intent.md` files carry the `/intent` stamp, and each was accepted at its gate. 97% of the changes on `main` name an intent | L3: a report or a monitor drafts an intent by itself |
| **Design** | L2 (features) | The three specs so far (§1, §2, §3) are by `/spec`; §1's and §2's were accepted before their plans, §3's waits for its gate | L3: accepting an intent starts the spec pass |
| **Build** | L1 (plans L2) | All three plans (§1, §2, §12) are by `/build-plan` and were approved before code, which `check:intent` enforces. Shared implementer and KonMari agents built and tidied the changes | L2: hooks that block unsafe actions. The hooks in `.claude/settings.json` only log; the rules on push, merge and checkout are text that agents follow |
| **Test** | L1 | `npm run verify` runs typecheck, lint, 308 product tests and 738 kit tests. The coordinator and a fresh reviewer re-run it, and reviews break the code on purpose to test the tests | Still owed at L1: an automatic dependency and secret check. L2: test files protected during fixes, and an eval suite (§3 and §8) |
| **Deploy** | L1 | All five merges have a stamped `review.md` from `/review`, all at the Reviewed tier, and went through `npm run deliver`, which checks the preconditions in code | L2: the gates enforced as hooks. Nothing stops a `git merge` or `git push` that goes around `deliver` |
| **Maintain** | L1 for the kit, L0 for the product | §12 is a fix intent that came from a review finding. §11 and §13 also came from reviews. The product has no agent behaviour yet, so there is nothing to observe | Product L1: findings from real runs written as fix intents, from step 7 on |

**Production release stays human by design**: any deployment, any merge
into `main` and any push of `main` stay manual gates at every level. Agents may push
only an intent's own branch, through `npm run push-branch`.

**Declared choices** (the scan can't see these, so keep them on refresh):
- Merges are local. The review report is a committed `review.md`, not a PR
  comment.
- The stack is TypeScript (strict) on Node.js 22, PostgreSQL 16 + pgvector, DBOS Transact, Vercel AI SDK + zod, Vitest and OpenTelemetry (decided in §1). The kit's scripts need only Node.

## The two we move — proposed 2026-12-23, for the owner to confirm

1. **Build → L2, and with it Deploy (climb).** Agents already work for hours
   without a person watching, and the rules that keep them safe are only text.
   First step: `/intent --feature` for a hook that refuses a raw `git push`, a
   `git merge` into `main` outside `deliver`, and a `git checkout` of a branch in
   the main checkout.
2. **Test (widen).** §3 brings the first API keys, and the repository is about to go
   to GitHub. First step: `/intent --feature` for a secret and dependency check in
   `npm run verify`, open since the first fill.

The moves of 2026-12-22 are done, apart from that check: Intent reached L2, and Test L1.

## Measures

Report progress and outcome together, never one without the other. Never
read throughput without the revert rate beside it.

| Date | Window | Changes on main | Per week | Reference an intent/§ | Reverts | Intents (stamped) | Attested / reviewed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-22 | repo start | 1 (the kit scaffold) | — | — | 0 | 0 (0) | — |
| 2026-12-23 | 2026-12-22 to 2026-12-23 | 58, of them 5 intents merged | 58 (2 days only) | 97% | 0 (0.0%) | 13 (13), 5 done | 0 / 5 |

The 58 changes are commits on `main`, most of them drafts, gates and bookkeeping. The
five merged intents are the real output. No follow-up fix or revert is recorded for
any of them, but the window is two days, too short to show one. All five reviews took
two to four rounds. One sampled read is due (§2) and none is done, so the checker
itself hasn't been tested yet.

## What each level means here

| Stage | L1 · by hand | L2 · codified | L3 · triggered | L4 · closed loop |
| --- | --- | --- | --- | --- |
| Intent | `intents/<id>/intent.md` written with an assistant, type declared, accepted in metadata | `/intent` drafted and validated it (stamp) | a user report or a monitor drafts the intent itself | intents drafted, deduplicated and ranked unattended |
| Design | `spec.md` written by hand for features | a `/spec` skill loads conventions and prior decisions | accepting an intent fires the spec pass | specs produced unattended; only flagged concerns reach you |
| Build | context file; plan approved before code | shared skills and agents for plan, implement, verify; hooks block unsafe actions | an accepted spec fires plan generation | approved plans implemented unattended where the checks carry it |
| Test | `npm run verify` with a fresh context; failing test first for fixes; security check | test files protected during fixes; a verification skill; an eval suite where the product uses a model | a new change fires verification automatically | verification repairs its own failures within limits |
| Deploy | written review policy; agentic review on every change | tiers applied automatically from the policy; gates enforced as hooks | a verified change fires review; you act on the report | everything up to the release gate unattended (ceiling) |
| Maintain | findings written as fix intents | scheduled evals or soak runs; deterministic checks | a failure fires diagnosis; you triage | findings written back as intents unattended |

Don't skip L1, and don't automate a stage past the point where its output
can be checked.

## Changelog

- 2026-12-22: first fill, alongside the kit scaffold.
- 2026-12-23: refresh after five deliveries. Intent L1 to L2, Design L0 to L2, Test
  (product) L0 to L1, Maintain (kit) L0 to L1; Build and Deploy stay at L1. Two new moves
  proposed. The sentence on pushes now matches `CLAUDE.md`.
