<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §13 — Five gaps in the short-round rule's wording

**Type:** adjustment
**Originator:** the reviewer of §12's round 2; Eric asked for this draft
**Source:** §12's round 2, the first short round (`intents/12-stale-live-check/review.md`). The reviewer named the gaps in its hand-back, not in the report, so they are listed here.

## Problem

`REVIEW-POLICY.md` → "Short rounds" worked in its first use, but the reviewer had
to guess five times. None of the guesses mattered in §12. In another round, two
reviewers could guess differently, and the third gap could make a carried result
look like a fresh one.

1. It doesn't say where the previous round's open "Worth a look" findings go.
2. It asks for a breakage "for each changed line of behaviour", but not whether a
   sentence that agents follow, in a skill or the policy, is behaviour. No test
   can catch a change to one.
3. It lists what the report copies, but not what the pass table and "Verified
   myself" say about work that wasn't repeated.
4. It doesn't say what to do with a carried item that this round made untrue. In
   §12, "Not checked" said `verify` hadn't been run; round 2 ran it.
5. "At most 60 lines" doesn't say whether removed lines count.

## Outcome

- Each of the five questions has one answer in "Short rounds".
- Which rounds may be short doesn't change, except that the 60 lines have one
  meaning.

## Constraints

- No script, gate, verdict, tier or round cap changes.
- The rule stays in one place: the skills and the reviewer agents point to it and
  need no edit.
- **Out of scope:** whether a small, decided change to the plan should still make
  the round full, as it did for §2's round 3.

## Type-specific questions

### Adjustment
- **Exactly what changes:** `REVIEW-POLICY.md` → "Short rounds" says that:
  1. earlier findings that are still open as "Worth a look" are named in one line
     under `## Findings`, with their round (`r1 F2 to F4`), and not argued again;
  2. a changed sentence that agents follow (in a skill, an agent file, `CLAUDE.md`
     or the policy) gets no breakage unless a test checks it: the reviewer
     compares it with the code or rule it describes, and says so;
  3. the pass table lists all ten passes, each one not run on the fix marked
     "carried from r<n>"; "Verified myself" lists only what this round ran, and
     points to `review-history.md` for the rest;
  4. a carried item that this round made untrue is dropped or corrected, and the
     report says which;
  5. the 60 lines are added plus removed, as `npm run check:intent` counts them.
- **Blast radius:** one file, `REVIEW-POLICY.md`, about 15 lines, no core code. It
  is a Reviewed-tier file, so the change gets a full first review.

## Amendments

- 2026-12-23T09:03Z eric@laptop-ddhcbne9: "/auto 13, all recommended" (review round 1, F1 and F2). Answer 2 names the
  places, and keeps the breakage when a test checks the sentence. The Problem's "No
  test can catch a change to one" was wrong: a few kit tests check such sentences.
  Answer 5 is worded "Added and removed lines both count, as in
  `npm run check:intent`", since that command also counts tests and the whole branch.

## Assumptions I made

- **The five answers are what §12's reviewer did,** except the fifth, which didn't
  matter there. I chose added plus removed because it is the stricter reading and
  matches how the kit counts an adjustment's 60 lines.
- **It is an adjustment, not a fix:** nothing went wrong, and accepting this intent
  accepts the five answers.
- **It isn't urgent.** It blocks nothing. §2 is in its last round, so the first
  round that could benefit is one of §3's.
