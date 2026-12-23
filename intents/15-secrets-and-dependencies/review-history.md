<!-- generated-by: compliance-check-agent/review@0.5.0 -->

# Round 1 (history)

# §15 review, round 1 — Check for secrets and vulnerable dependencies in `npm run verify`

**What changed.** `npm run verify` now also looks for secrets and for vulnerable dependencies, and `push-branch` and `deliver` refuse to send a commit in which the secrets check finds something.

**Verdict.** rework — 17 findings need rework, 4 of them your decision.

**You.** Answer F6, F7, F8 and F13 (for example "F6 a, F7 a, F8 a, F13 a"); the other thirteen go back to the implementer.

- verdict: rework
- tier: reviewed
- reviewed-commit: 078b8fcb2b8fb321b4d242ee64b50dd9bfa529d6
- round: 1
- sampled: no
- run: auto
- live-check: not-needed
- diff-read: not-needed

## Findings

**F1 · HIGH** `scripts/secrets-lib.mjs:11,33` — AWS's secret access key is missed in every usual form.
- B2 lists AWS keys. Only the key ID (`AKIA…`, `ASIA…`) is found, and the ID is not the secret half.
- Four forms gave no finding, each with a made-up 40-character value: `AWS_SECRET_ACCESS_KEY=` unquoted, the same name with a quoted value, `aws_secret_access_key = ` as the credentials file writes it, and a quoted `secretAccessKey:` property.
- Cause: the name lists allow `secret` or `secret_key`, but not `secret_access_key`.

Needs rework: accept `secret[_-]?access[_-]?key` as a name, quoted and unquoted, in either case, and for this name also with spaces around `=`. Add one row to the test table per form.

**F2 · HIGH** `scripts/secrets-lib.mjs:7` — A key straight after an escaped line break or a percent code is missed.
- The "not inside a longer word" rule sees the `n` of a literal `\n`, or the last digit of `%20` or `%3D`, as part of a word.
- Anthropic, GitHub and Voyage keys after `\n` in a JSON text all passed. So did a GitHub key after `%20` and an Anthropic key after `%3D`.
- The intent names this case: §3 "writes reports and error messages that are committed".

Needs rework: also allow a start right after `\n`, `\r`, `\t` (as written in text) or `%` with two hexadecimal digits. I tried that rule on the GitHub and Anthropic patterns: it finds these cases, and `risk-…` still passes. Add test rows.

**F3 · HIGH** `scripts/check-secrets.test.mjs`, `scripts/push-branch.test.mjs` — No test proves that error messages are cleaned of a secret.
- B3 says "errors included", and the plan promises a test for "a crash".
- Removing `redact` survived in all five places that clean an error or what was being read: `secrets-io.mjs:25` (both calls), `secrets-io.mjs:157`, `check-secrets.mjs:16` and `check-dependencies.mjs:65`.
- The crash the tests use (a broken accepted-findings file) has a message that never holds the value.

Needs rework: add tests in which the failing message or file name does hold a made-up key, for `check:secrets`, `push-branch` and `check:dependencies`.

**F4 · MEDIUM** `scripts/secrets-io.mjs:117-118` — A `-diff` or `binary` line in `.gitattributes` still hides what a merge commit writes.
- The comment says such a line "can't hide a file". That holds for ordinary commits only: for merges, Git ignores `--text`.
- I made a merge that writes a made-up key into a `*.hid -diff` file. `pushBlock` returned null, so the push would go ahead.
- This repository has no `.gitattributes` today, hence MEDIUM.

Needs rework: read the log without the repository's attributes. `git --attr-source=<empty tree>` showed the key in my trial; it needs Git 2.41 or later. Add a merge case to the `.gitattributes` test.

**F5 · MEDIUM** `scripts/secrets-lib.mjs:27` — An address password with an `@` among its first characters is missed.
- The value stops at the first `@`. A password shaped like one letter, `@`, then more text counts as one character, and A1's minimum of 3 drops it.
- With the `@` later on, it is found, but the fingerprint covers only the first part, and `redact` leaves the rest visible.

Needs rework: let the value run to the last `@` before the next `/`, quote or space. On this branch and on §3's, that gives no new finding. Add test rows for both shapes.

**F6 · MEDIUM** `scripts/secrets-lib.mjs:29-34`, `scripts/secrets-lib.test.mjs` ("an unquoted value under a lower-case name") — Many ordinary ways to assign a secret pass.
- B2 says "a literal text of 12 characters or more assigned to a name like `api_key`, `secret`, `token` or `password`". Without quotes, only names in capitals at the start of a line count, and a test fixes that. `## Progress` doesn't mention it.
- These passed: `api_key: value` and `password: value` in YAML; `PGPASSWORD=value psql …` and `docker run -e NAME=value`; `API_KEY = value`; JSON inside JSON, with escaped quotes; and a fallback such as `process.env.X || "value"`.

Needs decision:
a) find these forms too, but not an unquoted value that is code: one that holds `(`, or starts with a name and a dot (F12) · b) keep today's rule and write its limits into B2
Recommend a: I tried patterns for the lower-case, inline and escaped forms on this branch and on §3's. The only hit was the development password in `compose.yaml`, which is already accepted. I did not try the fallback form. → taken: a (eric@laptop-ddhcbne9, 2026-12-23T11:10Z)

**F7 · MEDIUM** `scripts/secrets-io.mjs:44,93` — A text file saved as UTF-16 is skipped as binary.
- Any zero byte makes a file binary, and UTF-16 text is full of them. Windows PowerShell 5.1 writes UTF-16 with `>`, so a saved log can be one.
- A key in such a file passed both the file scan and the commit scan. So did a key in a log with a single zero byte.
- The plan states this rule ("without those holding a NUL byte"), so changing it changes the plan.

Needs decision:
a) read files that start with a UTF-16 mark as text, in both scans; other files with a zero byte stay skipped · b) keep it and name it as a weak point
Recommend a: such files are text to whoever writes them, and the repository is public. → taken: a (eric@laptop-ddhcbne9, 2026-12-23T11:10Z)

**F8 · MEDIUM** `scripts/check-dependencies.mjs:30-36` — A branch that is behind `main` can fail for a dependency it never touched.
- The check compares with `main` as it is now. When `main` has upgraded a vulnerable package, an older branch still has the old version, which then counts as "added here".
- Reproduced with an untouched lockfile: exit 1 with "added here", and offline exit 1 with "package-lock.json changed".
- B6 says "the lockfile of `main`", so the code follows the spec. The intent says it "must not fail without a cause in the change".

Needs decision:
a) compare with the commit where the branch left `main` · b) keep it, so that a branch must be rebased
Recommend a: it is what "the change adds" means, and after a merge `main`'s newer lockfile counts anyway. → taken: a (eric@laptop-ddhcbne9, 2026-12-23T11:10Z)

**F9 · MEDIUM** `scripts/check-dependencies.mjs:18` — With npm set to offline, the check says "no known vulnerabilities" although nobody was asked.
- With `npm_config_offline=true`, npm answers with an empty list and exit 0. The check printed "no known vulnerabilities" and passed.
- B7 asks for "not checked" when npm can't be reached.

Needs rework: add `--offline=false` to the arguments of `npm audit`. With it and an unreachable address, npm gave its error answer, which the check reads as "not checked". The test that lists the arguments covers it.

**F10 · MEDIUM** `scripts/secrets-lib.test.mjs`, `scripts/check-secrets.test.mjs` — Several parts of the patterns and of the commit reading can be removed without a test failing.
- Patterns: GitHub's `gho_`, `ghu_`, `ghs_`, `ghr_`; AWS `ASIA`, and the end of an AWS key; OpenAI `svcacct` and `admin`; Slack `xapp-`; `passwd`; the `PRIVATE KEY BLOCK` form; a private key without its END line; the unquoted limit at 11 characters; an unquoted value followed by a comment.
- Reading: a line that one parent of a merge already has; line numbers after a removed line; joining neighbouring lines. Without the joining, every private key in a commit would share one fingerprint, so accepting one would accept all.
- Also: a nested repository folder, and the two rules in `dependencies-lib.mjs` for a folder that isn't in the lockfile and for a range that covers no installed version.

Needs rework: one test row or case for each of these.

**F11 · LOW** `scripts/verify-lib.mjs:31` — A notice from npm can hide the warning count.
- The count is read only when `warnings: <n>` is the last output. By its source, npm prints its "new version available" notice to the error output when it exits, at most weekly.
- A stand-in with such a notice gave `PASS check:dependencies` without the count, which B9 wants to prevent.

Needs rework: look for the count at the end of the check's standard output only, and add a case with later error output.

**F12 · LOW** `scripts/secrets-lib.mjs:33` — An unquoted reference in code counts as a secret.
- A line that sets the property `VOYAGE_API_KEY` to `process.env.VOYAGE_API_KEY` is a finding. B2 says "a literal text". §3's branch has no such line today, but code of this kind is likely.

Worth a look. The second reading objects as well: a line that sets it to `z.string().min(1)` is also a finding and holds back the push. Settled with F6.

**F13 · LOW** `scripts/accepted-lib.mjs:58-61` — A vulnerability accepted with a date in the future never expires until 90 days after that date. A typing mistake in the year is enough. The second reading objects: B8 says 90 days.
Needs decision:
a) a date in the future is a malformed entry, so the check fails and says so · b) such an entry just does not count
Recommend a: the mistake is named where it is. → taken: a (eric@laptop-ddhcbne9, 2026-12-23T11:10Z)

**F14 · LOW** `scripts/push-branch.mjs:50-60`, `scripts/deliver.mjs:275-279` — The check reads one commit, and the push then sends the branch by name. A commit made in between (well under a second here) would go out unread. Sending the checked commit's hash would close it. Worth a look.

**F15 · LOW** `scripts/secrets-io.mjs:49-54,104-123` — A key in a file name, or in a commit's author name, is not a finding. B1 speaks of files and messages only. Worth a look.

**F16 · LOW** `scripts/dependencies-lib.mjs:23-37` — A range written with a space or a comma (`< 2.0.0`) is read wrongly, although the comment says an unknown form counts as in it. It matters only when several versions of a package are installed. The recorded answers have no such range. The second reading showed the effect: with an old 2.0.0 and a new 1.5.0 installed, a high finding for `< 2.0.0` became a warning.
Needs rework: join an operator with the version after it, and count any other form as in the range, as the comment says. Add cases.

**F17 · LOW** `accepted-findings.json` — The development password is accepted as an assigned text, not as an address password. The first full development address in a file will be a finding and will need your words. Worth a look.

**F18 · LOW** `scripts/secrets-lib.mjs:15-35` — Other secrets of the listed companies pass: Slack webhook addresses, Google client secrets (`GOCSPX-…`), a password in an address's query part, and GitHub app tokens that hold a web token (that last form is from memory). Worth a look.

**F19 · LOW** `docs/sdlc-grid.md:21,40-45` — It still says the secret and dependency check is owed. The next `/grid` should correct it. Worth a look.

**F20 · LOW** `scripts/secrets-lib.mjs:64-68` — `redact` can leave a part of a value visible. In a quoted password that holds a token, the token is hidden first; the longer value then no longer matches, and its beginning and end stay. Found by the second reading, repeated by the coordinator.
Needs rework: hide by position or longest value first (B3). Add a case.

**F21 · LOW** `scripts/secrets-lib.mjs:27` — An address with a port and an `@` in its query, a local address with a mail address as a parameter for example, counts as an address password. Found by the second reading, repeated by the coordinator.
Needs rework: end the value at `?` and `#` as well (B2). Add a row.

**F22 · MEDIUM** `scripts/check-dependencies.mjs:48,65`, `scripts/dependencies-lib.mjs` (`lockedPackages`) — For a broken `package-lock.json`, the error quotes about ten characters of the file, and `redact` can't recognise a cut-off value. Found by the second reading, repeated by the coordinator.
Needs rework: catch it and say "package-lock.json is not valid JSON", as `accepted-lib.mjs` does (B3).

**F23 · LOW** `scripts/dependencies-lib.mjs:91` — The version that fixes a finding can be too old. For the range `<1.2.6 || >=2.0.0 <2.0.3` with 2.0.1 installed it says "fixed in p@1.2.6". Found by the second reading, repeated by the coordinator.
Needs rework: take the bound of the part that holds the installed version (B5). Add a case.

## The change

- `scripts/secrets-lib.mjs` — finds the kinds of B2 in a text and returns the kind, line and fingerprint, never the value (B2, B3).
- `scripts/secrets-io.mjs` — reads tracked and new files, and the messages and added lines of commits that aren't on origin; answers whether a push may go on (B1, B4).
- `scripts/check-secrets.mjs` — the command `npm run check:secrets` (B1, B3).
- `scripts/accepted-lib.mjs`, `accepted-findings.json` — the form of accepted findings, the 90 days, and the four values of AC8 (B8).
- `scripts/dependencies-lib.mjs`, `scripts/check-dependencies.mjs` — ask npm about the lockfile and decide between failure, warning and "not checked" (B5 to B7).
- `scripts/push-branch.mjs`, `scripts/deliver.mjs` — ask the secrets check right before their push (B4).
- `scripts/verify-lib.mjs`, `scripts/verify.mjs`, `package.json` — six checks side by side, with the warning count in the closing list (B9).
- `CLAUDE.md`, `README.md`, `REVIEW-POLICY.md` — describe the checks, who may accept a finding, and the Reviewed tier (B10).
- Tests, and two recorded npm files under `scripts/test-support/` (AC1 to AC7).
- `intents/15-…/` — amendment A1, progress and status.

## Read before approving

The new modules are Reviewed paths from this change on. The parts that decide are quoted; the second reader read the whole files. F1 to F12 will change several of these hunks.

- `scripts/push-branch.mjs:50-51`
  ```js
  const blocked = pushBlock(root, `refs/heads/${found.branch}`);
  if (blocked) refuse(blocked);
  ```
  Exit 1 before the push. Removing it fails the push-branch test. See F14. Second reading: agrees.

- `scripts/deliver.mjs:275-276`
  ```js
  const blocked = pushBlock(root, 'refs/heads/main');
  if (blocked) throw new Stop('push', blocked);
  ```
  The same for `main`, after the merge and the bookkeeping. Removing it fails the deliver test. Second reading: agrees.

- `scripts/secrets-io.mjs:150-159`
  ```js
  export function pushBlock(root, ref) {
    try {
      const tip = reading(ref, () => read(root, 'rev-parse', '--verify', `${ref}^{commit}`).trim());
      const lines = report(scanCommits(root, tip), readAccepted(root, tip));
      if (!lines.length) return null;
      return [`nothing was pushed: the secrets check found something in the commits to send.`, ...lines, ADVICE].join('\n');
    } catch (error) {
      return `nothing was pushed: the secrets check could not run ${redact(error.message)}`;
    }
  }
  ```
  An error holds the push back. Accepted findings come from the commit being sent, not from a folder; tests cover both. The cleaning of the error is unproven (F3). Second reading: agrees.

- `scripts/secrets-io.mjs:104-107,117-120`
  ```js
  export function scanCommits(root, tip) {
    const range = [tip, ...(hasOrigin(root) ? ['--not', '--remotes=origin'] : []), '--'];
  …
    // --text: a `.gitattributes` line can't hide a file. Renames and prefixes are fixed, whatever the config says.
    const diff = log('-p', '-c', '-U0', '--root', '-M', '--text', '--no-textconv', '--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/', '--format=%x00%H');
    const lines = addedBlocks(diff).flatMap(({ commit, file, start, text }) =>
      found(text, (line) => `commit ${short(commit)}, ${redact(file)}:${start + line - 1}`),
  ```
  Decides which commits are read. With 16 different Git settings switched on, it found the same keys each time. Not right for merges with attributes (F4). Second reading: agrees.

- `scripts/secrets-io.mjs:69-76,88-97`
  ```js
  const endFile = () => {
    if (binary) blocks.length = section;
  …
      if (marks.includes('-') || marks.startsWith('\\')) continue;
      if (marks === '+'.repeat(columns)) {
        const added = text.slice(columns).replace(/\r$/, '');
        binary ||= added.includes('\0');
        if (block) block.text += `\n${added}`;
        else blocks.push((block = { commit, file, start: line, text: added }));
      } else block = null;
  ```
  Only a line that no parent has counts in a merge. A zero byte drops the whole file (F7). Parts are unproven (F10). Second reading: agrees with the plan; names UTF-16 files as a limit (F7).

- `scripts/secrets-lib.mjs:7,11,27,40`
  ```js
  const START = '(?<![A-Za-z0-9_-])';
  const NAME = 'api[_-]?key|secret(?:[_-]?key)?|token|password|passwd';
  ['address-password', /(?<![A-Za-z0-9+.-])[a-z][a-z0-9+.-]*:\/\/[^\s:@/'"`]*:(?<value>[^\s@/'"`]{3,})@/gi],
  const PLACEHOLDER = /^(?:\$[A-Za-z_]\w*|\$\{.*\}|<.*>|\*+|x+)$/i;
  ```
  Decides what is found and what passes as a stand-in. F1, F2, F5 and F6 are here. The limit of 3 characters (A1) is proven on both sides. Second reading: objects (F1, F2, F6, F12, F20, F21).

- `scripts/accepted-lib.mjs:54-61`
  ```js
  export const secretAccepted = (entries, { kind, fingerprint }) =>
    entries.some((e) => e.type === 'secret' && e.kind === kind && e.fingerprint === fingerprint);
  …
      (e) => e.type === 'vulnerability' && e.advisory === advisory && e.package === name && dayOf(today) - dayOf(e.date) <= VULNERABILITY_DAYS,
  ```
  Kind and fingerprint must both match, and day 91 no longer counts; both are tested. See F13. Second reading: objects: a date in the future (F13).

- `accepted-findings.json` — four entries, all secrets: one `assigned-secret` and three `address-password`, each with a reason, `2026-12-23` and Eric as the person. They rest on `spec_accepted` and AC8. No other entry. Second reading: agrees; recomputed the four fingerprints.

- `scripts/dependencies-lib.mjs:99-104`
  ```js
  const inIt = at.filter((p) => inRange(p.version, a.range));
  const versions = [...new Map((inIt.length ? inIt : at).map((p) => [p.version, p])).values()];
  const added = versions.filter((p) => !base?.has(`${p.name}@${p.version}`));
  const ok = vulnerabilityAccepted(accepted, a, today);
  …
  const status = ok ? 'accepted' : BLOCKING.has(a.severity) && added.length ? 'FAIL' : 'warning';
  ```
  Implements B6; a test covers every combination of severity, new or old, and accepted or not. Second reading: objects: spaced ranges (F16), and the fixing version (F23).

- `scripts/check-dependencies.mjs:18,32-33`
  ```js
  const AUDIT = ['audit', '--json', '--package-lock-only', '--include=dev', '--include=optional', '--include=peer'];
  …
  const onMain = tryGit(root, 'rev-parse', '--abbrev-ref', 'HEAD') === 'main';
  const ref = onMain ? 'refs/remotes/origin/main' : 'refs/heads/main';
  ```
  What npm is asked, and what counts as "before". See F8 and F9. Second reading: objects: npm offline (F9), and the lockfile error (F22).

- `REVIEW-POLICY.md`, three hunks. The Reviewed row adds: "the checks for secrets and vulnerable dependencies (`scripts/secrets-lib.mjs`, `scripts/secrets-io.mjs`, `scripts/check-secrets.mjs`, `scripts/dependencies-lib.mjs`, `scripts/check-dependencies.mjs`, `scripts/accepted-lib.mjs`) and what they accept (`accepted-findings.json`)". The verify sentence adds "and `check:secrets` and `check:dependencies`". Pass 8 adds:
  ```
  `check:secrets` and `check:dependencies` cover only part of this: still read
  for what they can't find (a secret or user data of no known form, a package
  that was taken over). Report their warnings, and check that a new entry in
  `accepted-findings.json` rests on a maintainer's words.
  ```
  This is B10, and it only adds. Second reading: agrees.

## Live check

not needed — no path of rule 1 or 2 is touched, and the one outside service was asked for real (AC10, and `verify`'s own call in this round).

## Not checked

- A real npm answer that holds a vulnerability for this repository: there is none today. The recorded answers are for a made-up project.
- A connection that hangs. The 30-second limit was tested only with a stand-in and a shorter limit; changing the constant itself fails no test.
- Whether Voyage keys start with `pa-` (the spec's own weak point).
- npm's version notice in a real `npm run`: I read npm 10.9.3's source and used a stand-in.
- Symbolic links, SHA-256 repositories, files above Git's text limit, and any system other than Windows.
- `deliver` and `push-branch` were run by their tests in temporary repositories only.

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: every changed file belongs to a subtask |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | findings (F1, F2, F4, F5, F6, F9, F11); B6 against the intent: F8 |
| 4 | Tests prove the behaviour | findings (F3, F10) |
| 5 | Conventions | pass: npm is faked in tests, made-up keys are joined from pieces |
| 6 | Numbers in prose | pass, one not reproduced: test counts 308 and 782 match; `check:secrets` took about 0.4 s without `npm run`; the "42 breakages, 40 caught" have no list to repeat |
| 7 | Documentation | pass for `README.md`, `CLAUDE.md`, `sdlc.md`, the skills and the agents; F19 for the grid |
| 8 | Guardrails and hygiene | pass: lint green, cap unchanged, no dependency added, no warnings from the new checks, the four accepted entries rest on `spec_accepted` |
| 9 | Repository-specific footguns | pass: the list is empty |
| 10 | Architecture | pass: pure and reading halves as planned (principles 3, 4, 9); the size budget passes in `check:intent` |

**Do the tests prove the behaviour?** Partly. The main paths are proven: each kind once, both pushers, the severity table, expiry, the closing list. Error cleaning and many alternatives are not (F3, F10).

## Type check

```
type-check: PASS (intent 15, feature)
  note:  25 file(s), 1499 line(s) changed outside intents/.
```

## Mutants

94 tried: 58 killed, 36 survived. Each ran the kit test files that cover its module, on copies outside the repository, and each was checked to have changed the file.

| Mutant | Result |
| --- | --- |
| M1 `secrets-io.mjs:25` `redact(what)` → `what` | survived; F3 must kill |
| M2 `secrets-io.mjs:25` `redact(error.message)` → `error.message` | survived; F3 must kill |
| M3 `secrets-io.mjs:157` `redact(error.message)` → `error.message` | survived; F3 must kill |
| M4 `check-secrets.mjs:16` `redact(error.message)` → `error.message` | survived; F3 must kill |
| M5 `check-dependencies.mjs:65` `redact(error.message)` → `error.message` | survived; F3 must kill |
| M6 `secrets-lib.mjs:19` `gh[pousr]_` → `ghp_` | survived; F10 must kill |
| M7 `secrets-lib.mjs:20` `(?:AKIA\|ASIA)` → `(?:AKIA)` | survived; F10 must kill |
| M8 `secrets-lib.mjs:20` without `(?![0-9A-Z])` | survived; F10 must kill |
| M9 `secrets-lib.mjs:18` `proj\|svcacct\|admin` → `proj` | survived; F10 must kill |
| M10 `secrets-lib.mjs:22` without the `xapp-` form | survived; F10 must kill |
| M11 `secrets-lib.mjs:11` without `passwd` | survived; F10 must kill |
| M12 `secrets-lib.mjs:25` without `(?: BLOCK)?` | survived; F10 must kill |
| M13 `secrets-lib.mjs:25` without the next line when there is no END line | survived; F10 must kill |
| M14 `secrets-lib.mjs:33` limit 12 → 11 | survived; F10 must kill |
| M15 `secrets-lib.mjs:33` without the trailing comment | survived; F10 must kill |
| M16 `secrets-io.mjs:91` `marks === '+'.repeat(columns)` → `marks.includes('+')` | survived; F10 must kill |
| M17 `secrets-io.mjs:90` without `marks.includes('-')` | survived; F10 must kill |
| M18 `secrets-io.mjs:94` neighbouring lines never joined | survived; F10 must kill |
| M19 `secrets-io.mjs:42` without the `isFile` line | survived; F10 must kill |
| M20 `dependencies-lib.mjs:98` version `unknown` → `0.0.0` | survived; F10 must kill |
| M21 `dependencies-lib.mjs:100` `inIt.length ? inIt : at` → `inIt` | survived; F10 must kill |
| `dependencies-lib.mjs:60` without the check that `via` is listed | survived; another line also gives null in the tested case |
| `secrets-io.mjs:41` without the symbolic-link line | survived; hard to test on Windows |
| `secrets-io.mjs`: without `--no-replace-objects`, `--no-textconv`, `--no-color`, the two prefixes, `--no-show-signature` or `core.quotepath=false` (six mutants) | survived; they guard against unusual Git settings |
| `secrets-io.mjs`: without `-U0`, `--root`, `-M` or `--no-ext-diff`, or always with `--not --remotes=origin` (five mutants) | survived; no difference, or almost none, with Git's defaults |
| `secrets-lib.mjs:60` without the sort | survived; order of the output only |
| `check-dependencies.mjs:16` limit 30 s → 300 s | survived; see Not checked |
| `secrets-lib.mjs`: 13 mutants (the start rule; the Anthropic and Voyage lengths; address limit 2 and 4; quoted limit 11 and 13; unquoted limit 13; stand-ins; stars; templates; fingerprint length; line ends) | killed by `secrets-lib.test.mjs` or `check-secrets.test.mjs` |
| `secrets-io.mjs`: 19 mutants (files, new files, ignored files, zero bytes, messages, `--text`, `-c`, origin's commits, names shown, line numbers, accepted findings from the tip, push held back) | killed by `check-secrets.test.mjs`, `push-branch.test.mjs` or `check-dependencies.test.mjs` |
| `accepted-lib.mjs`: 6; `dependencies-lib.mjs`: 8; `check-dependencies.mjs`: 6 (one mutant each for kind, day 90, date, empty text, package, `high`, base, `--include=dev` and the like) | killed by their own test files or `check-dependencies.test.mjs` |
| `verify-lib.mjs`: 3; `check-secrets.mjs`: 2 exit codes; `push-branch.mjs` and `deliver.mjs` without the refusal | killed by their own test files |

## Verified myself vs. taken on trust

Verified:
- `npm run verify`: exit 0 in 3 min 57 s, all six checks PASS, product tests 308 passed, kit tests 782 passed. Its `check:dependencies` asked npm for real: "no known vulnerabilities".
- `npm run check:intent`: PASS, exit 0.
- 40 made-up texts against the real patterns; the results are in F1, F2, F5, F6, F12, F17 and F18.
- Real temporary repositories: UTF-16, one zero byte, odd file names, a rename, a file without a last line end, attributes, a merge, and 16 Git settings. Odd names, renames and `binary` files in ordinary commits were found.
- The whole history up to this branch's tip: only the four accepted values. §14's and §3's branches: no finding, so no false alarm there today.
- npm offline, npm at an unreachable local address, and a branch behind `main` (F8, F9).
- `npm run sdlc:scan -- --sample-due auto --exclude 15`: `sampled: no`.
- The worktree is clean at 078b8fc. I edited no tracked file: mutants ran on copies in the scratchpad, which I deleted. I pushed, committed and merged nothing.

- **Coordinator, re-run:** `npm run verify` in the worktree at `078b8fc`: exit 0, six PASS, 308 product and 782 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 25 files, 1499 lines. Matches.
- **Coordinator, re-run:** the 36 surviving mutants, each in a clone against the test files that cover its module: all 36 survive. Matches.
- **Coordinator, re-run:** F1, F2, F5, F6 (two forms), F7, F9, F12, F16 and F20 to F23: as described.

On trust:
- The coordinator's two runs for AC10.
- The implementer's timings through `npm run`, and the 42 breakages in `## Progress`.
