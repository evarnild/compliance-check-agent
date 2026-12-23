<!-- generated-by: compliance-check-agent/build-plan@0.5.0 -->
# §15 plan — Check for secrets and vulnerable dependencies in `npm run verify`

Intent: [intent.md](intent.md) · Spec: [spec.md](spec.md)

Approved before any code exists. If the plan turns out wrong mid-execution,
stop, fix the plan, and re-approve — don't push through.

## Decisions

What you decide: nothing open: approve or say what to change.

### Gaps

None.

### Weak points

- **The Voyage format (`pa-…`) is unconfirmed.** If Eric's key starts differently, one pattern
  changes.
- **`npm audit`'s answer has no promised format.** The check reads version 2 of it and says "not
  checked" for anything else.
- **The branch of §3 isn't covered until it is rebased** on a `main` that has this.

### Answers and amendments

- **A2.** 2026-12-23T11:10Z eric@laptop-ddhcbne9: "/auto 15, all recommended", in answer to review round 1
  (F6 a, F7 a, F8 a, F13 a). S1, S2 and S4 follow the spec's A2 where they say otherwise: the
  assignment patterns, UTF-16 files, the base lockfile, and a date in the future.
- **A3.** 2026-12-23T11:15Z eric@laptop-ddhcbne9: "/auto 15, both a", in answer to the rework's stop. S1 follows the spec's A3.
- **A4.** 2026-12-23T12:06Z eric@laptop-ddhcbne9: "/auto 15, a", in answer to review round 2 (F28). S1 and S2 follow the
  spec's A4: the file's name decides, for files and for the lines of a commit.

## Goal

`npm run verify` finds secrets in the files and in the commits not yet on GitHub, and tells which
dependencies have known vulnerabilities. No commit with a secret leaves through
`npm run push-branch` or `npm run deliver`.

## Risks

- **The secret leaks through the check itself:** in a message, an error or a failing test's
  output. Findings never hold the value beyond the function that hashes it.
- **The tests set off the check, or GitHub's scanner.** Made-up keys are joined from pieces at run
  time. This plan and the tests never contain a whole one.
- **A test that passes whatever the code does:** each pattern has a near miss beside it.
- **A test calls npm or the real remote.** The npm call is passed in as a function; repositories come
  from `scripts/test-support/two-clones.mjs`.
- **`push-branch` stops every run** if the check misfires. It refuses when the check breaks (B4), so
  its error has to say which file or commit it was reading.

## Verified against the codebase

Re-read on `main` at `10afb13`.

- `scripts/verify-lib.mjs:7` `CHECKS` — four names, each run as `npm run <name>` (S4)
- `scripts/verify-lib.mjs:27-41` — a block per check, then the closing `verify:` list of
  `PASS <name>` / `FAIL <name>` lines (S4)
- `scripts/verify-lib.test.mjs:95-115` — pins the four names and the exact closing lines (S4)
- `scripts/verify-lib.test.mjs:142-149` — the runner may import Node's own modules only (S4)
- `scripts/push-branch.mjs:34-59` — the plan of the push, then the push at `spawnSync('git', plan.args`;
  the check goes between them (S3)
- `scripts/push-branch-lib.mjs` `EXIT` — refused is 1, not reached is 3 (S3)
- `scripts/deliver.mjs:273-281` `push` — `git push origin main`, failures as `new Stop('push', …)` (S3)
- `scripts/session-io.mjs:12` `git`, and `scripts/branch-copy-io.mjs` `hasOrigin`, `tryGit` (S2, S3)
- `package.json:10-32` — the scripts (S1, S4)
- `.gitignore:15` — `.env*` is ignored (S2)
- `REVIEW-POLICY.md:40` the Reviewed tier's paths, `:55` what verify runs, `:279` pass 8's sentence on
  secrets (S5)
- `CLAUDE.md:28`, `:50-52`, `:252` and `README.md:38` — the texts that describe verify and the secrets
  rule (S5)
- `src/db/config.ts`, `src/db/config.test.ts`, `src/db/admin.test.ts` — where the four accepted
  values are today, besides §1's reviews (S2)

## Where this goes

- **Modules touched:** `scripts/verify-lib.mjs`, `scripts/push-branch.mjs`, `scripts/deliver.mjs`,
  `package.json` (two scripts), `CLAUDE.md`, `README.md`, `REVIEW-POLICY.md`.
- **New modules:**
  - `scripts/secrets-lib.mjs`: finds secrets in a text and names them without showing them (pure);
  - `scripts/secrets-io.mjs`: reads the files and the unpushed commits, for all three callers;
  - `scripts/check-secrets.mjs`: the command;
  - `scripts/dependencies-lib.mjs`: judges an `npm audit` answer against two lockfiles (pure);
  - `scripts/check-dependencies.mjs`: the command; runs `npm audit`;
  - `scripts/accepted-lib.mjs`: reads and checks the accepted findings (pure);
  - `accepted-findings.json`, at the top of the repository: the accepted findings.
- **Why there:** the kit's scripts, needing only Node, as pure and reading halves (principles 3, 4, 9).
- **Budget lines:** none. No dependency.

## Subtasks

0. **Re-read.** On the branch's base, re-read every entry under "Verified against the codebase".
   Note a moved line in `## Progress`; a changed meaning stops (`spec or plan amendment needed`).
1. **Finding and accepting (B2, B3, B8).** `secrets-lib.mjs`: the kinds of B2, one table of name and
   pattern; a value that is a placeholder (`$NAME`, `${…}`, `<…>`, only `*` or `x`) is no finding. A
   finding is `{kind, line, fingerprint}`, the fingerprint being the first 12 hexadecimal digits of the
   value's SHA-256. `accepted-lib.mjs`: entries `{type: "secret", kind, fingerprint, reason, date,
   by}` and `{type: "vulnerability", advisory, package, reason, date, by}`; every field is required and
   an unknown one is an error; a vulnerability counts again 90 days after `date`. The file starts with
   the four values the spec accepts, `by` and `date` from `spec_accepted`.
2. **Reading (B1).** `secrets-io.mjs`: `git ls-files` for tracked and new unignored files, without
   those holding a NUL byte; and the added lines and messages of `git log -p -c -U0` for the commits
   of a given tip that no `origin` branch holds, or all of them without a remote. `-c` so that a line
   first written in a merge is seen. The accepted findings come from the working tree for `verify`,
   and from the tip for a push. `npm run check:secrets` prints one line per finding and what to do.
3. **Before a push (B4).** `push-branch` and `deliver` check the commits they are about to send,
   right before the push. A finding, or an error in the check, pushes nothing: exit 1 as `refused`, or
   `Stop('push', …)`. `skipped` (no origin) stays as it is.
4. **Dependencies and `verify` (B5 to B7, B9).** `check-dependencies.mjs` runs `npm audit --json` with a
   limit of 30 seconds. `dependencies-lib.mjs` goes by advisory and package: an entry that is only
   affected through another package is not counted twice. "New" means a name and version that the base's
   lockfile doesn't have; the base is `main`, or `origin/main` when on `main`; with no base, everything
   is new. An unreachable or unreadable answer gives "not checked": a warning, or a failure when the
   lockfile differs from the base's. Each check ends its output with `warnings: <n>` when it has any,
   and `verify` shows that count in the closing list of a passed check. `CHECKS` gets both names.
5. **The texts (B10).** `CLAUDE.md`: the commands, "all four checks", the secrets convention, how a
   finding is accepted (only on a maintainer's words). `README.md:38`. `REVIEW-POLICY.md`: the Reviewed
   tier gets the new scripts and `accepted-findings.json`; `:55` and pass 8 name the checks, and the
   reader still looks for what they can't find.
6. **Try it (AC8, AC9).** Run both checks on this repository, time them five times, put the figures in
   `## Progress`. The one real call to npm is `npm run verify`'s own. Set `status: in-review`.

## Tests

`scripts/secrets-lib.test.mjs`, `scripts/check-secrets.test.mjs`, `scripts/accepted-lib.test.mjs`,
`scripts/dependencies-lib.test.mjs`, `scripts/check-dependencies.test.mjs`, and additions to
`push-branch.test.mjs`, `deliver.test.mjs` and `verify-lib.test.mjs`.

| Spec | The test that fails when the line is mutated |
| --- | --- |
| B2 (AC1) | one row per kind, and near misses: `risk-management-summary`, a lockfile hash, `$PASSWORD` in an address, an 11-character value |
| B1 (AC2) | a key in a tracked file, a new file, a message, a merge, and a commit that a later one undoes; none in an ignored file, a binary file or a commit on `origin` |
| B3 (AC3) | the value, and every 6-character piece of it, are absent from all output, for a finding, a refused push and a crash |
| B4 (AC4) | both pushers: with a secret, and with a broken accepted-findings file, origin's tip stays; without, it moves |
| B5 to B7 (AC5) | a table over severity, new or old version, accepted or not, npm answering, unreachable, or unreadable; from recorded answers |
| B8 (AC6) | accepted, expired on day 91 but not on day 90, a missing field, an unknown field |
| B9 (AC7) | the closing line with and without warnings; a failed check keeps `FAIL <name>` |

The existing assertion on the four names in `CHECKS` becomes six; no other assertion changes.

## Validation

- `npm run verify` green
- `npm run check:intent` PASS (or ROUTE with a reason recorded in review.md)
- The coordinator runs `npm run check:dependencies` against npm once, and once with an unreachable
  address, and puts the output in the review (AC10).
- Live check: `not owed` — no path of rule 1 or 2 is touched, and AC10 covers the one outside service.

## Assumptions I made

- Two checks more, side by side, don't slow `verify`: both are far quicker than the tests.
- npm's own settings decide which server is asked; the check doesn't override them.

## Progress

<!-- The implementer appends here, one entry per phase: date, commits, what
shipped, test counts, anything that diverged from the plan. Nothing above
this line is the implementer's to edit. -->

### 2026-12-23 — subtasks 0 and 1, part of 2 — STOPPED for a decision

- Commits: `f11b5b9` (WIP).
- Shipped, not wired into anything and without tests: `scripts/secrets-lib.mjs`,
  `scripts/accepted-lib.mjs`, `scripts/secrets-io.mjs`, `scripts/check-secrets.mjs`, and
  `accepted-findings.json` with the four values of AC8. `package.json`, `verify` and the two
  pushers are unchanged.
- Subtask 0: no changed meaning found in the entries read.
- Stopped: `node scripts/check-secrets.mjs` still reports 7 findings (0.6 s run). All are the
  kind `address-password`, one fingerprint, a one-letter stand-in password in made-up test
  addresses: `src/cli/db.test.ts:110,127`, `src/db/config.test.ts:87,149,151,152,158`. It is
  not one of AC8's four values, and neither spec nor plan sets a minimum password length.
  No entry was added.
- Tests: `npm run verify` green before this entry (test 308 passed; test:kit 738 passed);
  no new tests yet.
- `npm run check:intent` FAILs: `metadata.yml` has `auto_round: 0`, outside 1 to 3. Not mine
  to edit.

### 2026-12-23 — subtasks 1 to 3, with amendment A1

- Commits: `94f45ba`.
- A1: an address password counts from 3 characters. A quoted literal counts from 12 characters
  with spaces in it too. No entry was added to `accepted-findings.json`.
- Shipped: `npm run check:secrets`; `push-branch` and `deliver` run the same check right before
  their push.
- Tests: test 308 passed; test:kit 760 passed (738 before), `verify` green.
- Divergence: one new test line read as a quoted literal across two strings, and was flagged.
  The line was rewritten (the rule was not changed) and the commit amended before it was
  pushed, after that `verify` run; its test file and `check:secrets` were run again.

### 2026-12-23 — subtasks 4 and 5

- Commits: `0c756bb`.
- Shipped: `npm run check:dependencies`; `verify` runs six checks and shows a passed check's
  warning count; `CLAUDE.md`, `README.md` and `REVIEW-POLICY.md` say so. No skill text changed.
- Tests: `verify` green with six checks: test 308 passed; test:kit 782 passed.
  Recorded answers in `scripts/test-support/npm-audit.json` (a made-up project).
- AC9, five runs each through `npm run`: `check:secrets` 914, 1007, 932, 990, 1365 ms;
  `check:dependencies` 2026, 1998, 1899, 2576, 2427 ms.
- Divergences: the five timed `check:dependencies` runs asked npm each, beside `verify`'s own
  calls. An advisory is judged by the installed versions its range covers, so that an old
  vulnerable copy doesn't fail because of a new safe one.

### 2026-12-23 — subtask 6

- Commits: `fc810e5`, and the one that sets `status: in-review`.
- AC8: both checks pass on this repository with the four values accepted and no other entry.
- Breakages tried: 42, each restored from a copy. 40 were caught at once. Two survived (the
  word boundary before a key's prefix; a binary file in the file scan), got a test each and
  are caught now.
- Tests: `verify` green with six checks: test 308 passed; test:kit 782 passed. `check:intent`
  PASS. AC10 is the coordinator's.

### 2026-12-23 — rework of round 1, STOPPED for a decision (AC8)

- Commits: `d3bf065` (WIP).
- Done, with tests that failed first: F1, F2, F5, F6, F12, F20, F21, and the pattern rows of F10.
  Not started: F3, F4, F7 to F9, F11, F13, F16, F22, F23, the rest of F10, mutants, timings.
- Stopped: the widened patterns find texts that no accepted entry covers. No rule was loosened,
  no entry added, no other file edited.
  - `intents/15-secrets-and-dependencies/review.md:23`, two findings: a quoted literal that is
    really the Markdown text between two inline code spans.
  - branch `feat/3-ingest-and-retrieval`, `src/models/providers.ts:86,100` and its
    `review.md:209,223`, two values: an unquoted value that is code, a lookup in square brackets,
    so it holds no bracket of a call and no name with a dot.
  - `main` and `feat/14-block-unsafe-git`: nothing.
- Tried on a copy, restored: counting a name followed by a square bracket as code, and not
  counting a backtick literal that starts with a space or a comma, leaves no finding anywhere.
- Git: a merge shows "Binary files differ" for a zero byte or a `-diff` attribute, `--text` or
  not, so F4 and F7 can both be met by reading the blob, without `--attr-source`.

### 2026-12-23 — rework of round 1, with A2 and the two answers ("both a", to be recorded as A3)

- Commits: `d3bf065`, `0c70572`, `7d29a7a`, `2fea9a6`, `11f3ead`.
- F1: AWS's secret access key is found in the four forms.
- F2: a key or address straight after an escaped line break or a percent code is found.
- F3: tests put a made-up key into Git's own message and a ref name, for the three commands. Two
  Git calls in `check-dependencies.mjs` sent Git's error text straight to the terminal; fixed.
- F4: what a merge writes is read from the blobs where the log shows "Binary files differ".
  No `--attr-source`, so no newer Git is needed.
- F5, F21: an address password runs to the last `@` before `/`, `?`, `#`, a quote or a space.
- F6, F12: lower-case, spaced, inline, JSON in JSON and fallback assignments; unquoted code is
  no finding.
- F7: a file with a UTF-16 mark is read as text, in the files and in the commits.
- F8: a branch is compared with the commit where it left `main`.
- F9: npm is asked with `--offline=false`.
- F10: a row or case for each gap it lists.
- F11: the warning count is read from the standard output.
- F13: a date in the future is malformed, by the UTC day passed in.
- F16: an operator is joined with its version; any other form counts as in the range.
- F20: `redact` hides by position.
- F22: a broken lockfile gives a fixed message.
- F23: the fixing version comes from the part of the range that holds the installed version.
- Answers: a backtick literal that starts with a space or a comma, and an unquoted value that
  starts with a name and a square bracket, are no finding.
- F14, F15, F17, F18, F19: no work, as asked.
- Sweep, files and history, of `main` (2725675), this branch, §14 (0e9c480) and §3 (125f1ef):
  nothing beyond the four accepted values.
- Breakages: M1 to M14, M16 to M21, one in place of M15, and one or more per changed rule, 57 in
  all. 55 were caught at once; two survived for want of a test row, got one and are caught now.
- AC9, through `npm run`, computer at 22 to 34 % of 12 logical processors with other agents at
  work: `check:secrets` 1208, 1227, 1186, 1197, 1193 ms; `check:dependencies` 1758, 1790,
  1732 ms. A made-up history of 1000 commits with binary and UTF-16 files: under 1 s.
- Tests: `verify` green, six checks: test 308 passed; test:kit 802 passed. `check:intent` PASS.

### 2026-12-23 — rework of round 2, with A4

- Commits: `ca715f9`, `4bbd7cb`.
- F28 a (A4): the unquoted rule is not applied to a file ending in one of A4's eight endings, in
  the folder, in a commit's lines and in a file read whole. Messages, names, errors and `redact`
  are as before.
- F32: a quoted value assigned through square brackets is found. The unquoted rule takes the
  bracket too, outside code files.
- F26: a key or address after `\u` with four hexadecimal digits, or a colour code, is found.
- F27: the fallback pattern reads no space twice and its middle stops at 1,000 characters.
- F24, F25: a case or row for each.
- Rows that A4 turns round: none. No existing assertion changed.
- Sweep, files and history, of `main` (114b230), this branch, §14 (9d64d2c) and §3 (f84dcc7):
  nothing beyond the four accepted values. The two files with a zero byte are PNG images.
- Breakages: the review's `mut.mjs` again, 96: 87 killed; N21b, N28, N30 and N34 survive as
  before (no difference); five no longer apply because their text moved (N7, N19d, N19e, N19f,
  N33) and were tried on the new text. N31, N36, N4, N5b, N5c, N6, N17b and N25b are killed.
  Own: 33, of which 28 for A4, F26, F27 and F32 and the five moved. Two (the same spaces read
  twice) survived until the test got a longer line; all 33 are caught now.
- AC9: NOT met for the dependency check in this round. `check:dependencies` took 7634 and
  8795 ms through `npm run` (CPU 17 and 26 %, 12 logical processors), against about 1,8 s
  earlier today. With a stand-in for npm the check takes 0.3 s, so the time is the `npm audit`
  call. `check:secrets` took 2087 and 2292 ms.
- Tests: `verify` green, six checks: test 308 passed; test:kit 810 passed. `check:intent` PASS.
