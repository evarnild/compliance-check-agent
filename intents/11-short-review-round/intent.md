<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §11 — A shorter review round after a small fix

**Type:** adjustment
**Originator:** Eric, who asked why §1 took so long, and said yes to this draft
**Source:** §1's review rounds (`intents/1-stack-and-skeleton/review-history.md`)

## Problem

Every fix after a review leads to another full review round, however small the
fix. §1 had four rounds. By the commit times, round 1 took 2 h 08 min, round 2
about 32 min, round 3 24 min and round 4 17 min. The fix before round 4 changed
seven lines of code and settings, plus tests, but the round still covered the
whole branch: every pass, a full report and a second reading.

Skipping the review isn't safe either. Round 2 rated a mistyped `DATABASE_URL`
as LOW. Its fix was incomplete, and round 3 found that the password could still
be printed. So a finding's severity doesn't show whether its fix is right:
someone other than the author has to read each fix.

## Outcome

- After a small fix, the next round reads only the fix and what it can affect.
- Every fix is still read by a fresh reviewer, and `npm run verify` still runs
  in full.
- A large or risky fix still gets a full round.

## Constraints

- No commit reaches `main` unreviewed. The merge check, the gates, the verdicts
  and the three-round cap don't change, and neither does any script.
- If it's unclear whether a round may be short, it is full.
- **Out of scope:** how round 1 works, although it took longest. It tried 167
  deliberate breakages. Making that faster is a separate change.

## Type-specific questions

### Adjustment
- **Exactly what changes:** `REVIEW-POLICY.md` gets a section "Short rounds":
  1. A round after rework is **short** when all of these hold:
     - the previous round ran every pass that applied, or was itself short;
     - it had no CRITICAL or HIGH finding that needed rework;
     - the commits since its `reviewed-commit` only fix its findings (records in
       the intent's folder aside), and change at most 60 lines outside tests;
     - they add no dependency, change neither the intent, the spec nor the approved
       plan, and remove or loosen no existing test assertion.
  2. In a short round, the reviewer reads the fix and the code that uses it,
     checks each finding is closed, tries a breakage for each changed line of
     behaviour, and runs `verify` and `check:intent`. Everything else is carried
     over from the previous report, which is named. The tier and `live-check:` are
     decided again from the whole branch's diff, and every pass that applies to the
     fix is run on it.
  3. On the Reviewed tier, the second reader reads only the changed risky hunks.
  4. The coordinator re-runs `verify`, `check:intent`, the breakages the fix had
     to catch and those that survived this round, but not older survivors.
  5. A new HIGH or CRITICAL finding, a tier higher than the previous round's, or a
     fix that reaches further than expected, makes the round full.
  6. The report says `Short round: <why it qualifies>` under the header, updates
     `reviewed-commit`, and counts as a round like any other. It copies what
     the fix didn't change of the previous report's `## Read before approving`,
     live-check steps, `## Not checked` and breakages, marked "carried from r<n>".

  The `/review` and `/auto` skills and the reviewer agent (Claude and Codex
  versions) each point to that section where they describe a new round.
- **Blast radius:** five files: `REVIEW-POLICY.md`,
  `.claude/skills/review/SKILL.md`, `.claude/skills/auto/SKILL.md`,
  `.claude/agents/compliance-check-agent-reviewer.md` and
  `.codex/agents/compliance-check-agent-reviewer.toml`. At most 60 lines, no core
  code. They are Reviewed-tier files, so this change gets a full review.

## Amendments

- 2026-12-22T22:11Z eric@laptop-ddhcbne9: "/auto 11, all recommended" (review round 1, F1 to F4, each option a).
  Added to the rule: a changed intent or a loosened test assertion makes the round
  full; the tier and the live check are decided again, and the fix gets every pass
  that applies; the report copies the carried parts.

- 2026-12-22T22:23Z eric@laptop-ddhcbne9: "/auto 11, F4 a" (review round 2). Added: a tier higher than the
  previous round's makes the round full; the report copies only what the fix
  didn't change.

## Assumptions I made

- **It is an adjustment, not a feature.** The rule is written out above, so
  accepting this intent accepts the rule. If you'd rather settle it in a spec,
  it becomes a feature.
- **60 lines** is my choice. It matches the kit's limit for an adjustment. By it,
  §1's rounds 3 and 4 would have been short, and round 2 full because round 1 had
  HIGH findings.
- **The saving is modest, and an estimate:** perhaps 20 minutes of §1's 41 in
  rounds 3 and 4. It adds up over the nine steps that remain.
- **It should merge before §2's first review,** so that §2 benefits. §2 doesn't
  depend on it, so it isn't recorded as a blocker.
