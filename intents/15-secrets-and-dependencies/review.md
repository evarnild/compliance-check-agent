<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §15 review, round 2 — Check for secrets and vulnerable dependencies in `npm run verify`

**What changed.** The rework closes round 1's findings: the secrets check finds more ways to write a key, reads UTF-16 files and what merges write, and the dependency check compares with the commit where the branch left `main`.

**Verdict.** rework — 6 findings need rework, 1 of them your decision.

**You.** Decide F28: does an unquoted name in TypeScript or JavaScript count as a secret? The other five go back to the implementer.

verdict: rework
tier: reviewed
reviewed-commit: af94e7be61513a0cd0dddb51717a7ef62d1c4f24
round: 2
sampled: no
run: auto
live-check: not-needed
diff-read: not-needed

## Findings

Closed from round 1: F1 to F13, F16, F20 to F23. Still open as "Worth a look": r1 F14, F15, F17, F18, F19.

I found no wrong result for a secret in a merge, a UTF-16 file, a renamed file or a file with a `.gitattributes` line. What needs rework is missing tests (F24, F25), three small faults in the patterns (F26, F27, F32), and false alarms on ordinary code (F28), which the second reading raised to a decision.

**F24 · MEDIUM** `scripts/secrets-io.mjs:102,145,156` — Three lines of the new way to read merges and UTF-16 files can be broken without a test failing. The code is right today; I showed the effect of each breakage in a temporary repository.
- Line 156, `redact(file)`: without it, a key in the name of a UTF-16 file is printed whole (B3). The tests cover a key in the name of an ordinary file only.
- Line 145, the filter for a deleted file: without it, a merge that deletes a UTF-16 file makes the check crash, which holds back every push of that branch.
- Line 102, all parents: with the first parent only, a value that came from the merged branch and is already on origin is reported as the merge's.

Needs rework: add three cases to `check-secrets.test.mjs`: a UTF-16 file with a made-up key in its name; a merge that deletes a UTF-16 file both sides changed; a merge that takes over a value which only the second parent's UTF-16 file has.

**F25 · LOW** `scripts/secrets-lib.mjs:15,49,53`, `scripts/secrets-io.mjs:36` — Seven smaller parts have no test row.
- The separators: `:=` counts; `=>`, `=~` and `::` don't.
- An address with a port, a `#` and then a colon and an `@`. The same case with `?` has a row.
- The fallback rule stops at a comma or a semicolon.
- A big-endian UTF-16 file with an odd number of bytes. Without the rounding on line 36 the check can't read it.

Needs rework: one row or case for each.

**F26 · LOW** `scripts/secrets-lib.mjs:7` — A key straight after a Unicode escape or a colour code is still missed. This is F2's cause in two more forms.
- After `\u0027` or `\u0026` a GitHub-style key gave no finding. Windows PowerShell 5.1 writes `'` and `&` that way in JSON; I ran it to confirm.
- After a terminal colour code, which ends in `m`, it gave no finding either, both raw and as JSON writes it.

Needs rework: let a start also follow `\u` with four hexadecimal digits, and a colour code (`\x1b[…m`, or the same with `\u001b`). I tried this on a copy: the cases are found, the two secrets test files pass, and the sweep below stays clean. Add rows.

**F27 · LOW** `scripts/secrets-lib.mjs:53` — A long run of spaces or tabs after a name and `:` is slow: 0.2 s for 10,000 characters, 2.5 s for 40,000, four times as long for each doubling. A few hundred thousand would hold up a push for minutes. Other long lines are fine: TypeScript's own 9 MB file takes 1.9 s.

Needs rework: the fallback pattern reads the same spaces twice. Make its middle `(?:[ \t]*IS[^\n;,]*?|[ \t]*)` in place of the optional group followed by `[ \t]*`. On a copy, 40,000 spaces then took under 0.1 s and the tests passed. Add a case with a time limit. Also from the second reading: one line that repeats a short number assigned to such a name, without a comma or semicolon, takes 0.5 s at 48 KB and grows four times for each doubling, because the middle reads to the end of the line from every name. Limit that middle to 1,000 characters.

**F28 · MEDIUM** `scripts/secrets-lib.mjs:22-29` — Ordinary code can be a false alarm, as the implementer says.
- An unquoted name of 12 characters or more counts: an annotation with the type `AuthorizationToken`, a key set to the variable `voyageApiKey`, PowerShell's `$env:…`.
- This follows B2 as amended: only `(`, a name and a dot, or a name and `[` make a value code.
- How often: never in the files or history of `main`, §3, §14 and this branch. In the AI SDK packages that §3 installs, eight source lines, in packages of about 1,100 files. In compilers and linters, whose names end in `Token`, hundreds.
- Text between two code spans is also still a finding when it starts with a full stop, a semicolon or a bracket. A3 names only a space and a comma. The first draft of this report hit it once, and rewording the line was enough.

  - The second reading objects: a key set to a variable, as in a call that creates a model provider, a type in angle brackets and a variable that copies another all count. In the type files of the installed packages the findings rose from 6 to 128 with this rework. The coordinator repeated six such lines: each is a finding. The next intents write this kind of code, and only the maintainer may accept a finding, so an agent would have to rename or stop.

Needs decision: B2 lists what makes a value code, and a bare name isn't on the list.
  - a) In TypeScript and JavaScript files, don't look at unquoted values: there an unquoted value is always code. Quoted values and known key forms still count there, and every other file stays as strict as now. **Recommended.**
  - b) Treat an unquoted value of letters only as code in every file. A password of letters only in a `.env` or YAML file then gets through.
  - c) Leave it, and rename or reword when it happens.

**F32 · MEDIUM** `scripts/secrets-lib.mjs:17` — From the second reading: a quoted value assigned through square brackets, such as `config["…"] = "…"` or `process.env['…'] = '…'` with one of B2's names, is no finding. The same line with `||=` is found. The coordinator repeated both forms: missed.
Needs rework: let the name in `NAMED` be followed by a closing bracket too, as the fallback pattern does. Add a row for each form.

**F29 · LOW** `scripts/secrets-lib.mjs:17-19,55,61` — Some rarer ways to write a literal still pass.
- The quoted value stands on the line after the `=`.
- The type is a union, such as `string | null`.
- The value is the default in `${NAME:-…}` without quotes, which the plan's stand-in rule lets through.
- An escaped quote stands within its first 12 characters.
- Two parameters are joined by `&`, and the first value looks like code: the second is then not read.

  - A comma stands before the fallback, as in a call with two arguments.
  - An address has a raw `#` or `?` in its password. Such an address is not valid, and the limit keeps query strings from being false alarms.

Keys of the listed companies are found in most of these anyway, by their own form. Worth a look.

**F30 · LOW** `scripts/check-dependencies.mjs:37` — If this computer's `main` is behind `origin/main` and the branch started from the newer one, `main`'s own upgrades count as "added here". I reproduced it: exit 1. `git pull` on `main` cures it. It can happen with two computers. Worth a look.

**F31 · LOW** `scripts/accepted-lib.mjs:28`, `scripts/secrets-io.mjs:99` — Two small points of display. An unknown field in the accepted-findings file is named in the error, so a password with no known form, typed as a field name, would be shown. And a file in a folder whose name ends in a space and `b` is shown without that folder. Worth a look.

## The change

- `scripts/secrets-lib.mjs` — finds the kinds of B2 and returns kind, line and fingerprint. New: AWS's secret access key, unquoted, inline and fallback assignments, code and Markdown exceptions, keys after an escape, hiding by position (B2, B3; A2, A3).
- `scripts/secrets-io.mjs` — reads files and unpushed commits, and says whether a push may go on. New: UTF-16 files, and the whole file where Git's log shows no lines (B1, B4; A2).
- `scripts/check-secrets.mjs` — the command `npm run check:secrets` (B1, B3).
- `scripts/accepted-lib.mjs`, `accepted-findings.json` — the form of accepted findings, the 90 days, four values. New: a date in the future is an error (B8).
- `scripts/dependencies-lib.mjs`, `scripts/check-dependencies.mjs` — ask npm and decide between failure, warning and "not checked". New: the base is where the branch left `main`, npm is always asked online, ranges with spaces, the right fixing version, no quote from a broken lockfile (B5 to B7).
- `scripts/push-branch.mjs`, `scripts/deliver.mjs` — ask the secrets check right before their push (B4). Unchanged in the rework.
- `scripts/verify-lib.mjs`, `scripts/verify.mjs`, `package.json` — six checks side by side. New: the warning count comes from the standard output alone (B9).
- `CLAUDE.md`, `README.md`, `REVIEW-POLICY.md` — the checks, who may accept a finding, the Reviewed tier (B10). The rework changed one sentence of `CLAUDE.md`, on what the lockfile is compared with; it matches the code.
- Tests and two recorded npm files (AC1 to AC7); `intents/15-…/` — amendments, progress, status.

## Read before approving

F24 to F27 will add tests and change two of these patterns.

- `scripts/push-branch.mjs:50-51` and `scripts/deliver.mjs:275-276`
  ```js
  const blocked = pushBlock(root, `refs/heads/${found.branch}`);
  if (blocked) refuse(blocked);
  …
  const blocked = pushBlock(root, 'refs/heads/main');
  if (blocked) throw new Stop('push', blocked);
  ```
  Nothing is pushed on a finding or an error (B4). Unchanged since round 1. Removing the refusal in `push-branch` fails its test. Second reading: agrees (round 1; unchanged).

- `scripts/secrets-io.mjs:210-219`
  ```js
  export function pushBlock(root, ref, today = utcToday()) {
    try {
      const tip = reading(ref, () => read(root, 'rev-parse', '--verify', `${ref}^{commit}`).trim());
      const lines = report(scanCommits(root, tip), readAccepted(root, { tip, today }));
      if (!lines.length) return null;
      return [`nothing was pushed: the secrets check found something in the commits to send.`, ...lines, ADVICE].join('\n');
    } catch (error) {
      return `nothing was pushed: the secrets check could not run ${redact(error.message)}`;
    }
  }
  ```
  An error holds the push back, and its message is cleaned; tests prove both now (F3). Accepted findings come from the commit being sent. Second reading: agrees: the refusal never held the value.

- `scripts/secrets-io.mjs:33-38`
  ```js
  function decode(bytes) {
    const [a, b] = bytes;
    if (a === 0xff && b === 0xfe) return bytes.subarray(2).toString('utf16le');
    if (a === 0xfe && b === 0xff) return Buffer.from(bytes.subarray(2, bytes.length - (bytes.length % 2))).swap16().toString('utf16le');
    return bytes.includes(0) ? null : bytes.toString('utf8');
  }
  ```
  UTF-16 after its mark is text, in both byte orders; any other file with a zero byte is skipped (B1, A2). Switching off either order fails a test; the rounding is unproven (F25). Second reading: agrees.

- `scripts/secrets-io.mjs:82-87,101-104,111-117`
  ```js
  const endFile = () => {
    if (binary) {
      blocks.length = section;
      if (ids) unread.push({ commit, file, ...ids });
    }
    ids = null;
  …
      const [, parents, blob] = /^index ([0-9a-f,]+)\.\.([0-9a-f]+)/.exec(text);
      ids = { parents: parents.split(','), blob };
    } else if (!columns && text.startsWith('Binary files ')) {
      binary = true;
  …
      if (marks.includes('-') || marks.startsWith('\\')) continue;
      if (marks === '+'.repeat(columns)) {
        const added = text.slice(columns).replace(/\r$/, '');
        binary ||= added.includes('\0');
        if (block) block.text += `\n${added}`;
        else blocks.push((block = { commit, file, start: line, text: added }));
      } else block = null;
  ```
  A file whose lines the log doesn't give is put aside and read whole, so neither a merge nor an attribute hides it (F4, F7). The parents' part is unproven (F24). Second reading: agrees: real repositories with UTF-16 files, merges and a `-diff` attribute were all read.

- `scripts/secrets-io.mjs:144-158`
  ```js
  function scanUnread(root, unread) {
    const present = unread.filter((u) => !NONE.test(u.blob));
    const read = (ids) => blobs(root, [...new Set(ids.filter((id) => !NONE.test(id)))]);
    const texts = new Map([...read(present.map((u) => u.blob))].map(([id, bytes]) => [id, decode(bytes)]));
    const readable = present.filter((u) => texts.get(u.blob) !== null);
    const parents = read(readable.flatMap((u) => u.parents));
    return readable.flatMap(({ commit, file, blob, parents: before }) => {
      const had = new Set();
      for (const id of before) {
        const text = NONE.test(id) ? null : decode(parents.get(id));
        if (text !== null) for (const f of findSecrets(text)) had.add(`${f.kind} ${f.fingerprint}`);
      }
      return found(texts.get(blob), (line) => `commit ${commit.slice(0, 7)}, ${redact(file)}:${line}`).filter((f) => !had.has(`${f.kind} ${f.fingerprint}`));
    });
  }
  ```
  Reports what the file holds and no parent does. A parent's own value is not lost: that parent is on origin, or is read itself. Two lines are unproven (F24). Second reading: agrees.

- `scripts/secrets-io.mjs:162,175`
  ```js
  const range = [tip, ...(hasOrigin(root) ? ['--not', '--remotes=origin'] : []), '--'];
  …
  const diff = log('-p', '-c', '-U0', '--root', '-M', '--text', '--full-index', '--no-textconv', '--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/', '--format=%x00%H');
  ```
  Decides which commits are read: all that no origin branch holds, or all without a remote. Removing `-c` or the origin part fails a test. Second reading: agrees.

- `scripts/secrets-lib.mjs:7,9,13,15,17,19,49`
  ```js
  const ESCAPED = '(?<=\\\\[nrt])|(?<=%[0-9A-Fa-f]{2})';
  const START = `(?:(?<![A-Za-z0-9_-])|${ESCAPED})`;
  const NAME = '(?:api[_-]?key|secret[_-]?access[_-]?key|secret(?:[_-]?key)?|token|password|passwd)';
  const IS = '(?::=|=(?![=>~])|:(?![:=]))';
  const NAMED = `${NAME}(?:\\\\*["'\`])?(?:[ \\t]*:[ \\t]*string)?[ \\t]*${IS}[ \\t]*`;
  const QUOTED = '(?<quote>\\\\*["\'`])(?<value>(?:(?!\\k<quote>)[^\\n]){12,})\\k<quote>';
  …
      new RegExp(`(?:(?<![A-Za-z0-9+.-])|${ESCAPED})[a-z][a-z0-9+.-]*:\\/\\/[^\\s:@/?#'"\`]*:(?<value>[^\\s/?#'"\`]{3,})@`, 'gi'),
  ```
  What is found (B2). These lines fixed F1, F2, F5 and F21, and each fix has a row that fails without it. See F25 and F26. Second reading: objects: an assignment through square brackets is missed (F32); notes rarer forms (F29).

- `scripts/secrets-lib.mjs:22-29,53,55,71-72`
  ```js
  function unquoted(raw) {
    let value = raw;
    // Not past a stand-in: the brace of `${NAME}` is its own.
    while (!PLACEHOLDER.test(value) && /[,;)\]}\\]$/.test(value)) value = value.slice(0, -1);
    // A call, or a name followed by a property or a lookup.
    const code = value.includes('(') || /^[A-Za-z_$][\w$]*(?:\??\.|\[)/.test(value);
    return value.length >= 12 && !code ? value : null;
  }
  …
  ['assigned-secret', new RegExp(`${NAME}(?:\\\\*["'\`\\]])*(?:[ \\t]*${IS}[^\\n;,]*?)?[ \\t]*(?:\\|\\||\\?\\?)=?[ \\t]*${QUOTED}`, 'gi')],
  ['assigned-secret', new RegExp(`${NAMED}(?<value>[^\\s"'\`]+)`, 'gi'), unquoted],
  …
  const notLiteral = match.groups?.quote?.endsWith('`') && (value.includes('${') || /^[\s,]/.test(value));
  if (value !== null && !PLACEHOLDER.test(value) && !notLiteral) yield { kind, value, index: match.index };
  ```
  The two exceptions of A3 and the code rule of A2, no wider than the spec says: a space or comma first counts in other quotes, and `[` counts unless it follows a name. Each has a neighbour row that fails when the rule is widened. See F27 and F28. Second reading: objects: ordinary names count as secrets (F28), and one kind of line is slow (F27).

- `scripts/accepted-lib.mjs:33`, and `accepted-findings.json`
  ```js
  if (dayOf(entry.date) > dayOf(today)) return `has a "date" in the future (today is ${today}, UTC)`;
  ```
  A mistyped year fails the check (B8, A2); today passes and tomorrow doesn't, both tested. The file is unchanged since round 1: four secrets, resting on `spec_accepted` and AC8. Second reading: agrees.

- `scripts/check-dependencies.mjs:19,36-37` and `scripts/dependencies-lib.mjs:28,35,106`
  ```js
  const AUDIT = ['audit', '--json', '--package-lock-only', '--offline=false', '--include=dev', '--include=optional', '--include=peer'];
  …
  const onMain = tryGit(root, 'rev-parse', '--abbrev-ref', 'HEAD') === 'main';
  const ref = onMain ? 'refs/remotes/origin/main' : tryGit(root, 'merge-base', 'HEAD', 'refs/heads/main');
  …
  .replace(/(<=|>=|<|>|=)\s+/g, '$1')
  …
  return bounds.some((b) => !b) || bounds.every((b) => HOLDS[b.operator](compare(v, b.bound)));
  …
  .filter((part) => versions.some((p) => inRange(p.version, part)))
  ```
  What npm is asked, what counts as "before" (B6, A2), and ranges: a form that can't be read counts as in it. Undoing any of the five fails a test. See F30. Second reading: agrees; the npm option by reading only.

- `REVIEW-POLICY.md` — three hunks, unchanged since round 1 and only adding: the Reviewed row names the six scripts and `accepted-findings.json`, the verify sentence names the two checks, and pass 8 tells the reader to look for what they can't find (B10). Second reading: agrees (round 1; unchanged).

## Live check

not needed — no path of rule 1 or 2 is touched, and I asked npm for real in this round.

## Not checked

- A real npm answer that holds a vulnerability for this repository: there is none today.
- A connection to npm that hangs: only the stand-in in the tests, with a shorter limit.
- Whether Voyage keys start with `pa-` (the spec's own weak point).
- npm's version notice in a real run; a stand-in covers it.
- `deliver` was not run by me beyond its own test. `push-branch` ran only in its tests' temporary repositories.
- Symbolic links, SHA-256 repositories, and any system other than Windows.

## Earlier rounds

- r1: rework — F1 to F5, F9 to F12, F16, F20 to F23 fixed; F6 a, F7 a, F8 a, F13 a (eric@laptop-ddhcbne9), fixed; F14, F15, F17 to F19 noted, no work

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: every changed file belongs to a subtask, A2 or A3 |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | findings (F26, F27, F28, F32); F29 to F31 noted |
| 4 | Tests prove the behaviour | findings (F24, F25) |
| 5 | Conventions | pass: npm is faked in tests, made-up keys are joined from pieces |
| 6 | Numbers in prose | pass: 308 and 802 tests match. `check:secrets` 1.9 s and `check:dependencies` 2.5 to 2.8 s here, with other work running; both under AC9's 5 s. 1,000 commits took 1.2 s against "under 1 s". The 57 breakages have no list to repeat |
| 7 | Documentation | pass; r1 F19 stays open for the grid |
| 8 | Guardrails and hygiene | pass: lint green, cap unchanged, no dependency added, no warnings from the new checks, no new accepted entry |
| 9 | Repository-specific footguns | pass: the list is empty |
| 10 | Architecture | pass: patterns and rules in the pure files, reading in the others (principles 3, 4, 9); the size budget passes |

**Do the tests prove the behaviour?** Mostly. Every fix of round 1 has a test that fails without it, and so do both exceptions of A3. Three lines of the new merge and UTF-16 reading don't (F24), nor do seven small parts (F25).

## Type check

```
type-check: PASS (intent 15, feature)
  note:  25 file(s), 1969 line(s) changed outside intents/.
```

## Mutants

101 tried: 87 killed, 14 survived. Each ran the kit test files that cover its module, on copies outside the repository; a mutant that didn't change the file was not counted.

| Mutant | Result |
| --- | --- |
| N33 `secrets-io.mjs:156` `redact(file)` → `file` | survived; F24 must kill |
| N31 `secrets-io.mjs:145` `unread.filter(…)` → `unread` | survived; F24 must kill |
| N36 `secrets-io.mjs:102` `parents.split(',')` → its first entry only | survived; F24 must kill |
| N4 `secrets-lib.mjs:15` without `:=` | survived; F25 must kill |
| N5b `secrets-lib.mjs:15` `=(?![=>~])` → `=(?![=~])` | survived; F25 must kill |
| N5c `secrets-lib.mjs:15` `=(?![=>~])` → `=(?![=>])` | survived; F25 must kill |
| N6 `secrets-lib.mjs:15` `:(?![:=])` → `:(?![=])` | survived; F25 must kill |
| N17b `secrets-lib.mjs:49` user part without `#` | survived; F25 must kill |
| N19e `secrets-lib.mjs:53` `[^\n;,]*?` → `[^\n]*?` | survived; F25 must kill |
| N25b `secrets-io.mjs:36` without the rounding to an even length | survived; F25 must kill |
| N21b `secrets-lib.mjs:94` without the second sort key | survived; no difference, the end is kept as a maximum |
| N28 `secrets-io.mjs:175` without `--full-index` | survived; Git takes the short ids too |
| N30 `secrets-io.mjs:175` without `--text` | survived; such a file is now read whole instead |
| N34 `secrets-io.mjs:87` without `ids = null` | survived; a file with content always has its own `index` line |
| M1 to M14 and M16 to M21 of round 1, and `ghu_` alone | killed (21) |
| `secrets-lib.mjs`: 35 more (AWS name, both escapes, `==`, a type, 11 and 13 characters, trimming, call, dot, `?.`, `[`, `?` and `#`, last `@`, both fallbacks, `??=`, backtick space and comma, other quotes, template, hiding order and repeats, escaped quotes) | killed |
| `secrets-io.mjs`: 14 more (both UTF-16 orders, "Binary files", zero byte, dropped blocks, what a parent has, names shown, accepted from the tip, unread files, origin, `-c`) | killed |
| `dependencies-lib.mjs`: 5; `check-dependencies.mjs`: 5; `accepted-lib.mjs`: 4; `verify-lib.mjs`: 2; `push-branch.mjs`: 1 | killed |

M15 of round 1 no longer exists: an unquoted value now ends at the first space, and a row covers a comment after it.

## Verified myself vs. taken on trust

Verified:
- `npm run verify`: exit 0, all six PASS, product tests 308 passed, kit tests 802 passed. `check:dependencies` asked npm for real: "no known vulnerabilities".
- `npm run check:intent`: PASS, exit 0.
- The check over `main`, `feat/14-block-unsafe-git`, `feat/3-ingest-and-retrieval` and this branch, whole history and current files: 16 and 14 findings in each, all of them the four accepted values.
- A temporary repository with 15 made-up keys in odd places, all found: `binary`, `-diff` and external-diff attributes, `working-tree-encoding`, UTF-16 with Windows line ends, a rename, an odd length, a merge that adds to a file a parent already had, a merge message, and Git's big-file limit. A value already on origin was not reported again from the commits.
- About 35 made-up texts and 25 kinds of long line against the real patterns (F26 to F29).
- npm set to offline, to no audit, and to leave out development tools: each still asked. At an unreachable local address: "not checked", `warnings: 1`, exit 0.
- `npm run sdlc:scan -- --sample-due auto --exclude 15`: `sampled: no`.
- The worktree is clean at af94e7b. I edited no tracked file there; breakages ran on copies, now deleted. I pushed, committed and merged nothing.

- **Coordinator, re-run:** `npm run verify` in the worktree at `af94e7b`: exit 0, six PASS, 308 product and 802 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 25 files, 1969 lines. Matches.
- **Coordinator, re-run:** all 101 breakages, with the reviewer's scripts in new clones: 87 killed, the same 14 survive. Matches.
- **Coordinator, re-run:** F26, F27, F28 and F32 against the real patterns: all as described.

On trust:
- The implementer's own timings and the 57 breakages in `## Progress`.
