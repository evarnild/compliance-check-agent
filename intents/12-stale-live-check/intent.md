<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §12 — An old live-check approval no longer covers a later fix

**Type:** fix
**Originator:** eric, on a finding of §11's review
**Source:** `intents/11-short-review-round/review-history.md`, round 2, F3

## Problem

You approve a live check, and `live_checked:` gets a date. Then something is
still fixed, and a new review round says the live check is owed again. The old
date still counts, so the change can be merged although nobody approved a live
check of what is merged. The approval is supposed to mean "I read the live-check
result, did the owner-only steps, and approve it" (`REVIEW-POLICY.md` → "Live
checks"), and that result was of older code.

## Outcome

- When the current review says `live-check: owed`, an approval given before the
  commit that review covers doesn't count: `npm run check:intent` fails, and so
  the merge stops. The message says that the approval is older than the reviewed
  code and what to do.
- An approval given after that commit counts as today, also when only the review,
  the evidence or a KonMari tidy-up is committed on top.
- The other places that read the approval agree with the check: a new approval
  through `/deliver` replaces an old one, and `/drain` and `npm run inbox` keep
  showing the live check as waiting for you.

## Constraints

- Review rounds, tiers and when a live check is owed stay as they are. A review
  that says `not-needed` asks for no approval, whatever the old date.
- No agent records an approval. The fix only stops an old one from counting.
- Every valid gate form stays valid, the old day-only dates included. A day has no
  time, so an approval from the same day as the reviewed commit counts.
- `scripts/intent-check-lib.mjs` stays pure: reading git happens in the scripts
  that call it.
- Merged intents are not checked again, and their records don't change.

## Type-specific questions

### Fix
- **What broke:** `checkLiveCheck` (`scripts/intent-check-lib.mjs:311`) asks only
  whether a date is there: `state === 'owed' && !recorded`. Expected: a date that
  covers the reviewed code. Two other places read it the same way:
  - `scripts/deliver.mjs:330` records your new words only when no date is there, so
    a second approval through `/deliver` would be dropped without a message;
  - `gateClearsStop` (`scripts/drain-lib.mjs:55`) treats the live-check stop as
    answered.
- **Since when:** the kit's first commit (`99c2fad`). No intent introduced it, so
  `follows_up:` is empty.
- **Impact:** none so far. It hasn't happened: §1's fixes all came before its live
  check. §2 is the next intent that owes one.
- **Reproduction:** run in a scratch repository. `live_checked: 2026-10-02`, then a
  code commit from 2026-12-22, then a round 2 report on that commit with
  `live-check: owed`. `npm run check:intent` reports PASS; it should fail.
- **The test that will fail first:** `scripts/check-intent.test.mjs`: that same
  case, asserting exit 1 and a message that names the old approval.

## Assumptions I made

- **Every new round that owes a live check needs a new approval**, even if the fix
  was only a word in a document. The simpler rule is the safer one, and `/live-check`
  runs again for such a round anyway.
- The approval is compared with the time of the review's `reviewed-commit`. The
  alternative, telling agents to empty the field when a new round starts, is less
  text but depends on an agent remembering it. The plan settles the details.
- A fix, not an adjustment: a merge check lets something through that it shouldn't,
  so it should carry a failing test. It also touches more than five files.
- Tier Reviewed: it changes the kit's enforcement scripts.
- Not blocked by §2. Both change `scripts/intent-check-lib.mjs`, but in different
  parts of the file.
