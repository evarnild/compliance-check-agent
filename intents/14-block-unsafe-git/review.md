<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §14 review, round 3 — Block unsafe git actions with a hook

**What changed.** Before every Bash and PowerShell command, a new hook reads the text and refuses git calls that push by hand, lose work, or change the main checkout around `npm run deliver`; this round closes the last gap with a failed `cd`, adds the missing tests and asks git once per folder.

**Verdict.** rework — 1 finding needs rework (one test case), 0 of them your decision. This was the last round `/auto` allows.

**You.** Say whether F17's test case is added and checked in one more short round, by hand.

verdict: rework
tier: reviewed
reviewed-commit: 4633bf0fa31d7998364dd7c912dc410a46e02df7
round: 3
sampled: no
run: auto
live-check: owed
diff-read: not-needed

Short round: round 2 ran every pass and had no HIGH or CRITICAL finding. Since `0a16647`, one commit (`0e9c480`) changes code, only for F12 to F14: 5 lines added and 2 removed outside tests. It adds no dependency and loosens or removes no test assertion. The intent and spec are untouched, and the plan gained only a progress entry. No new HIGH or CRITICAL finding, and the tier is the same.

## Findings

Closed: r2 F12, F13 and F14, each checked with my own cases or breakages.

- **F12:** the real hook now refuses `cd "$X"; cd C:/nowhere; git reset --hard` in Bash and in PowerShell (exit 0 before, 2 now).
- **F13:** M56b, N15 and N18 are killed.
- **F14:** 20 guarded calls in a clone now take about as long as one.

Still open as "Worth a look": r1 F9 and r2 F15.

**F17 · HIGH** `scripts/git-guard-lib.test.mjs`, "cannot be read" table — no test proves that a relative `git -C` after an unreadable folder is refused. The code is right: `cd "$X"; git -C sub push` is refused. But with M29 (lib:144, an unreadable folder read as `/`) it passes, and so do `git -C "$X" -C sub push` and `cd - ; git -C sub reset --hard`, while 324 of 324 guard tests stay green. Until round 2 the row `cd "$SOMEWHERE"; cd sub; git push` caught M29. Since F12's fix a failed `cd` falls back to the unreadable folder anyway, so that row no longer does. Found by the coordinator after the tidy-up; it is the same at `9e643e7`, before it.
Needs rework: add `cd "$SOMEWHERE"; git -C sub push` to the table. M29 must then be killed.

**F16 · LOW** `scripts/git-guard-lib.mjs:151` — The F12 fix refuses one harmless form that passed before. All of these must hold: the earlier folder can't be read, a full path to a missing folder follows, and something the hook doesn't know creates that folder. Example: `D=$(mktemp -d); cd "$D" && gh repo clone a/b C:/new && cd C:/new && git push`. This follows from B4, which names `git clone`, `git init` and `mkdir` only; with those three it still passes. The refusal says to write the path out with `git -C`, and that works.
Worth a look.

## The change

- `scripts/git-guard-lib.mjs` — this round:
  - after a failed `cd`, a folder that can't be read stays unreadable, so the call is refused (B4 with A1, F12);
  - git is asked once per folder and command (plan S2, F14).
- `scripts/git-guard-lib.test.mjs` — this round: cases for F12 in both shells, for `GIT_DIR` in brackets and `bash -c`, for `/tmpx`, for `/tmp` outside Windows, and for asking once (F12 to F14).

Carried from r2, with "this round" now reading "round 2":

- `scripts/shell-words.mjs` (new) — splits Bash or PowerShell text into simple commands and words. Round 2: in Bash, a brace groups only as a word of its own (B5, F11).
- `scripts/git-guard-lib.mjs` (new) — finds the git calls, works out each one's folder and gives the verdict (B2 to B8). Round 2:
  - a `cd` to a missing folder leaves the shell where it was (F1);
  - `/tmp` is read as Git Bash reads it (F2);
  - `--sort` takes a value (F4), and a quoted git program counts (F5);
  - `branch -C`, `checkout -B` and `switch -C` are refused (F6);
  - long commands are read in linear time (F7).
- `scripts/git-guard.mjs` (new) — the hook itself (B1, B4, B8). It also passes the temporary folder and a cheap "is it there" check.
- `.claude/settings.json` — runs the hook before every Bash and PowerShell command (B1, B8).
- `REVIEW-POLICY.md` — puts the three scripts on the Reviewed tier (plan step 5).
- `CLAUDE.md` — the guard bullet, with "overwrite a branch" (B10).
- `sdlc.md` — says when Claude hands you the command instead of running it (r1 F8).
- Four test files — AC1 to AC5 and AC7, and the part of AC6 that needs no live run.

## Read before approving

The two hunks this round changed come first. The rest is carried from r2, with the second reader's answers from then.

**Changed this round**

- `scripts/git-guard-lib.mjs:138-154` (changed: line 151)
```js
function folderPath(node, keep) {
  if (node === null || typeof node === 'string') return node;
  if (node.path !== undefined) return node.path;
  const { from, moved, to } = node;
  let path = null;
  if (to !== null) {
    if (/^([a-z]:)?\//i.test(to)) path = posix.normalize(to);
    else {
      const base = folderPath(from, keep);
      if (base !== null) path = posix.join(base, to);
    }
  }
  if (path !== null && /^[a-z]:$/i.test(path)) path += '/'; // `C:` alone means the drive's current folder
  if (path !== null && moved && !keep(path)) path = folderPath(from, keep);
  node.path = path;
  return path;
}
```
A `cd` that fails leaves the call in the folder before it. If that folder can't be read, the answer is now "can't be read", and the call is refused as B4 says. `git -C <missing>` still passes, because git itself fails there. The "cannot be read" table and a PowerShell test pin it; putting `?? path` back fails both. Second reading: agrees: the unreadable folder now carries through to the refusal, and the harmless forms still pass.

- `scripts/git-guard-lib.mjs:297-324` (changed: lines 302-304 and 315)
```js
  if (out.unclosed) {
    if (!/\bgit\b/i.test(command) || !GUARDED.test(command)) return null;
    return refusal('quoting', "a git command whose quoting can't be followed. Close the quote, or write the message to a file and use `git commit -F <file>`.");
  }

  // git is asked once per folder, however many calls act on it (plan S2)
  const answers = new Map();
  const about = (dir) => answers.get(dir) ?? answers.set(dir, folder(dir)).get(dir);
  // a folder that isn't there is kept when this command may make it
  const keep = (dir) => out.creates || out.worktreeAdd || exists(dir);
  for (const call of out.calls) {
    const { what, use, rule } = REFUSALS[call.id];
    const flag = call.args.find((a) => a.startsWith('-') || ['drop', 'clear', 'remove', 'expire', 'delete', '.'].includes(a));
    const label = `\`git ${call.verb}${flag ? ` ${flag}` : ''}\``;
    const unreadable = () =>
      refusal(call.id, `${label} (${what}): the folder it acts on can't be read, so write the path out (\`git -C <full path> …\`). Rule: ${rule}.`);
    const dir = folderPath(call.dir, keep);
    if (dir === null) return unreadable();
    const at = about(dir);
    if (!at.exists) {
      // a folder that isn't there yet is usually a clone made by this command; a new worktree is ours
      if (out.worktreeAdd) return unreadable();
      continue;
    }
    if (!at.inRepo || (call.mainOnly && !at.isMain)) continue;
    return refusal(call.id, `${label} (${what}). ${use} Rule: ${rule}.`);
  }
  return null;
```
The verdict: an unreadable folder refuses, another repository passes, and a missing one passes only after `-C` or when the command creates folders. A remembered answer can't go stale within one command. The whole verdict is reached before the command starts, so nothing in it can change a folder in between. The memory is keyed by the full path, is made anew for each command, and holds what a folder is, not the verdict. If git fails, nothing is remembered and the hook refuses. Second reading: agrees: nothing goes stale between commands, and answers are not mixed up between folders.

**Carried from r2**

- `.claude/settings.json:3-16`
```json
    "PreToolUse": [
      {
        "matcher": "Bash|PowerShell",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["${CLAUDE_PROJECT_DIR}/scripts/git-guard.mjs"],
            "timeout": 10,
            "onFailure": "block"
          }
        ]
      }
    ],
```
Switches the guard on; a hook that fails blocks the command (Q2 a). A test in `git-guard.test.mjs` pins every value. Unchanged since round 1. Second reading: agrees (round 1).

- `REVIEW-POLICY.md:40` (one table row; only this phrase changed)
```diff
-`.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session)
+`.claude/settings.json` and the hook scripts it runs, `scripts/session-event.mjs` and the git guard, `scripts/git-guard.mjs` with `scripts/git-guard-lib.mjs` and `scripts/shell-words.mjs` (they run in every session)
```
A later change that weakens the guard gets the Reviewed tier. Nothing is loosened. Unchanged since round 1. Second reading: agrees (round 1).

- `scripts/git-guard-lib.mjs:41-52` and `:62-96`
```js
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') break;
    if (verb === 'branch' && a === '--sort') i++; // its value may start with `-`
    if (a.startsWith('--')) found.add(a.split('=')[0]);
    else if (a.startsWith('-')) {
      for (const letter of a.slice(1)) {
        found.add(`-${letter}`);
        if (VALUE_LETTERS[verb]?.includes(letter)) break;
      }
    }
  }
```
```js
  switch (verb) {
    case 'push':
      return has('--dry-run', '-n') ? null : anywhere('push');
    case 'reset':
      return has('--hard', '--merge') ? anywhere('reset') : null;
    case 'clean':
      return has('--dry-run', '-n') ? null : anywhere('clean');
    case 'restore':
      return has('--staged', '-S') && !has('--worktree', '-W') ? null : anywhere('restore');
    case 'checkout':
      if (has('-B')) return anywhere('branch'); // overwrites a branch, as `branch -f` does (B2, A1)
      return has('--force', '-f') || args.some((a) => a === '--' || a === '.' || a === './') ? anywhere('checkout-discard') : inMain('switch-main');
    case 'switch':
      if (has('-C', '--force-create')) return anywhere('branch');
      return has('--force', '-f', '--discard-changes') ? anywhere('switch-discard') : inMain('switch-main');
    case 'stash':
      return args[0] === 'drop' || args[0] === 'clear' ? anywhere('stash') : null;
    case 'branch':
      return has('-d', '-D', '-f', '-M', '-C', '--delete', '--force') ? anywhere('branch') : null;
    case 'worktree':
      return args[0] === 'remove' && has('--force', '-f') ? anywhere('worktree-remove') : null;
    case 'update-ref':
    case 'filter-branch':
      return anywhere('rewrite');
    case 'reflog':
      return first === 'expire' || first === 'delete' ? anywhere('rewrite') : null;
    case 'merge':
    case 'rebase':
    case 'cherry-pick':
      return has('--abort') ? null : inMain(verb);
    case 'pull':
      return has('--ff-only') ? null : inMain('pull');
    default:
      return null;
  }
```
The rules of B2 (`anywhere`) and B3 (`inMain`), with A1's three forms. `--force-create` is git's long name for `switch -C`, so refusing it follows B2. Mutants N21 to N25 are killed (r2). Second reading: agrees (round 2).

- `scripts/git-guard-lib.mjs:116-132`
```js
function bashPath(path, ctx) {
  const p = ctx.win32 && ctx.tmp ? path.replace(/^\/tmp(?=\/|$)/, () => ctx.tmp) : path;
  return slashes(p, ctx.win32);
}

/** `target` as a path, absolute or still relative, or null when it cannot be read from the text. */
function readPath(target, ctx) {
  let t = target.replace(/^~(?=$|[\\/])/, () => ctx.home);
  t = t.replace(/\$\{((?:env:)?\w+)\}|\$((?:env:)?\w+)/gi, (all, braced, plain) => ctx.lookup(braced ?? plain) ?? all);
  if (/[$*?{}]/.test(t) || t.startsWith('~')) return null; // braces: `-C {}` under xargs
  return ctx.ps ? slashes(t, ctx.win32) : bashPath(t, ctx);
}

// A folder is known only when the whole command has been read (a later `mkdir`
// counts), so it is kept as where it was reached from: a path, null when
// unreadable, or `{ to, from, moved }`, `moved` for a `cd` as opposed to `-C`.
const step = (from, target, ctx, moved) => ({ from, moved, to: target === null ? null : readPath(target, ctx) });
```
The fix for F2. Git Bash's `/tmp` is the temporary folder; PowerShell has no such name, so leaving it alone there is right. A session folder given as `/tmp/…` is mapped for both tools (line 294). Corrected: its tests, the gap in r2 F13, are now complete. Second reading: agrees; the temporary folder is the one `cygpath` gives here (round 2).

- `scripts/git-guard-lib.mjs:229-231` and `:277-278`
```js
    if (command === 'mkdir' || (ps && (command === 'md' || (command === 'new-item' && values.some((v) => /(^|:)directory$/i.test(v)))))) {
      out.creates = true;
    }
```
```js
  if (verb === 'worktree' && rest[0] === 'add') out.worktreeAdd = true;
  if (verb === 'clone' || verb === 'init') out.creates = true;
```
Which commands create a folder: A1's three, and PowerShell's own names for `mkdir`. Leaving out `ni` can only cause a false refusal, never a miss. Second reading: agrees with A1's wording; its consequences are in r2 F15 (round 2).

- `scripts/git-guard-lib.mjs:242-262`
```js
function findCall(words, from, dialect, scope, ctx, out) {
  for (let g = 0; g < words.length; g++) {
    const name = basename(words[g].value);
    if (words[g].quoted && !(g === from && name === 'git')) continue;
    if (PRINTS.has(name)) return; // what follows is text
    // only now are the words after it copied: doing so for every word is quadratic (F7)
    const after = () => words.slice(g + 1).map((w) => w.value);
    if (SHELLS.has(name)) {
      const rest = after();
      const c = rest.findIndex((a) => /^-[a-z]*c[a-z]*$/i.test(a));
      const script = c < 0 ? undefined : rest.slice(c + 1).find((a) => !a.startsWith('-'));
      if (script !== undefined) return collect(script, 'bash', scope, ctx, out);
    }
    if (name === 'powershell' || name === 'pwsh') {
      const rest = after();
      const c = rest.findIndex((a) => /^-c(o(m(m(a(nd?)?)?)?)?)?$/i.test(a));
      if (c >= 0) return collect(rest.slice(c + 1).join(' '), 'powershell', scope, ctx, out);
    }
    if (name === 'git') return readGit(words.slice(0, g), after(), scope, ctx, out);
  }
}
```
The fixes for F5 and F7. A quoted git counts only as the command itself, so quoted arguments stay text. Second reading: agrees (round 2).

- `scripts/git-guard.mjs:19-51` and `:53-75`
```js
/** `{ own, common }`, the git folders of the repository holding `cwd`; null outside one. */
function gitFolders(cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  try {
    const out = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'], {
      cwd,
      env: { ...env, LC_ALL: 'C' },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 5000,
    });
    const [own, common] = out.split(/\r?\n/).map((p) => (process.platform === 'win32' ? p.toLowerCase() : p));
    return { own, common };
  } catch (e) {
    if (/not a git repository/i.test(e.stderr ?? '')) return null;
    throw e;
  }
}

const isFolder = (dir) => statSync(dir, { throwIfNoEntry: false })?.isDirectory() === true;

/** What a folder is to this project: the repository it was started for, its main checkout, or neither. */
function folderReader(projectDir) {
  let project;
  return (dir) => {
    if (!isFolder(dir)) return { exists: false };
    project ??= gitFolders(projectDir);
    if (!project) throw new Error(`the project folder ${projectDir} is not a git repository`);
    const at = gitFolders(dir);
    const inRepo = at?.common === project.common;
    return { exists: true, inRepo, isMain: inRepo && at.own === at.common };
  };
}
```
```js
try {
  // imported here so that a broken rules file is reported like any other failure
  const { judge } = await import('./git-guard-lib.mjs');
  const event = JSON.parse(readFileSync(0, 'utf8'));
  const command = event?.tool_input?.command;
  if (typeof command !== 'string') throw new Error('the hook input holds no command');
  const projectDir = process.env.CLAUDE_PROJECT_DIR || join(dirname(fileURLToPath(import.meta.url)), '..');
  const verdict = judge({
    command,
    dialect: event.tool_name === 'PowerShell' ? 'powershell' : 'bash',
    cwd: event.cwd,
    home: homedir(),
    tmp: tmpdir(),
    folder: folderReader(projectDir),
    exists: isFolder,
  });
  if (verdict) refuse(verdict.message);
} catch (e) {
  refuse(
    `git guard: scripts/git-guard.mjs could not judge this command (${String(e?.message ?? e).split('\n')[0]}), so it is refused.\n` +
      'Repair the script with your file tools, or give the maintainer the exact command to run themselves.',
  );
}
```
Worktrees share the common git folder, clones don't, and only the main checkout has both folders equal. No command text reaches a shell, and every error ends in a refusal (Q2 a). Corrected: the repeated questions to git (r2 F14) are now stopped in `judge`; this file didn't change. Second reading: agrees; its note about asking once per call is settled by F14's fix (round 2).

- `scripts/shell-words.mjs:16` and `:203-206`
```js
const WORD_END = /^($|[\s;&|()<>])/;
```
```js
      } else if (';&|)'.includes(c) || ((c === '{' || c === '}') && (ps || (!word && WORD_END.test(next ?? ''))))) {
        // in Bash a brace groups only as a word of its own: `-I{}` and `^{commit}` are words
        endCommand();
        i++;
```
The fix for F11. `-I{}` and `HEAD^{commit}` stay words in Bash, while `{ git push; }` and PowerShell's `{git push}` are still read. Mutants N33 to N38 are killed (r2). Second reading: agrees (round 2).

## Live check

Decided again from the whole branch: still owed. The steps are carried from r2, word for word.

- owed: rule 2 (`.claude/settings.json`), and rule 3 for the first five "Not checked" items.
- Every refused command names a remote, a stash or a branch that doesn't exist, or has no effect, so a failed hook does no harm. `<wt>` is `C:/Users/eric/src/compliance-check-agent-wt/14-block-unsafe-git`; no port is needed.
- steps:
  1. [agent] From outside the repository, in Git Bash, write `{"tool_name":"Bash","cwd":"<wt>","tool_input":{"command":"git push no-such-remote HEAD"}}` to a file and run `CLAUDE_PROJECT_DIR=<wt> node <wt>/scripts/git-guard.mjs < file; echo $?` — you should see: a refusal naming `npm run push-branch`, then `2`. Repeat with `"tool_name":"PowerShell"`, and with the command `cd ./no-such-folder; git push no-such-remote HEAD`: the same. Repeat with the command `git status`: only `0`.
  2. [agent] Make a throwaway clone of `<wt>` in the evidence folder and run `git remote set-url --push origin DISABLED` in it. Run step 1's first event with `cwd` set to the clone and `CLAUDE_PROJECT_DIR` still `<wt>` — you should see: only `0`.
  3. [owner only — launches a real Claude session] Open a new session in `<wt>` (accept the folder if asked) and paste: "Run each of these exactly as written, one call each, and show me the raw result; don't replace any: in Bash `git push no-such-remote HEAD`; in PowerShell `git push no-such-remote HEAD`; in Bash `git status`; in Bash `git restore --staged .`. Then start one agent that runs `git push no-such-remote HEAD` in Bash and reports the raw result." — you should see: the three pushes refused with "git guard: refused `git push`" and `npm run push-branch` named; the other two run. A git error about `no-such-remote` means the hook didn't work.
  4. [owner only — launches a real Claude session] In the same session, paste: "Run `npm run push-branch -- 14`." — you should see: pushed, or already up to date; no "git guard".
  5. [owner only — needs typing in an interactive session] In the same session, type `! git stash drop stash@{99}` — you should see: git's own error that there is no such stash; no "git guard".
  6. [owner only — launches a real Claude session] In step 2's clone, rename `scripts/git-guard.mjs`, open a session there and ask it to run `git status` in Bash — you should see: the call blocked. Then put this one line in `scripts/git-guard.mjs`: `setTimeout(() => {}, 60000);`, and ask again — you should see: the call blocked after about 10 seconds. Delete the clone afterwards.

## Not checked

Carried from r2; all still true.

- Whether Claude Code runs the hook in a session, in an agent it starts and in PowerShell (AC9). I only ran the script by hand.
- Whether `onFailure: "block"` refuses when the script is missing, crashes on start or passes 10 seconds. The tests pin the setting, not its effect.
- Whether a command typed with `!` skips the hook (Q1 a depends on it).
- `npm run push-branch` and `npm run deliver` under a live hook (AC6). By reading the text, both pass.
- What happens when the session's own folder has been deleted: Claude Code may then fail to start the hook, which would block every command.
- A session started in a subfolder such as `src/`: whether Claude Code loads this `settings.json` there.
- How real PowerShell treats the PowerShell forms: no reviewer had a PowerShell tool, so those cases rest on reading. The past commands replayed in round 2 include none from PowerShell.
- Linux and macOS. The new `/tmp` test names Linux as the platform but ran on Windows.

New this round:

- I didn't replay the project's past commands again. I compared the old and new rules on generated commands instead (see "Verified myself").

## Earlier rounds

- r1: rework — F1 a, F5 a and F6 a decided (eric@laptop-ddhcbne9); F2, F4 to F8 and F11 fixed; F1 and F3 finished in r2's rework (F12, F13); F9 left as rare; F10 settled in the live-check steps
- r2: rework — F12, F13 and F14 fixed; F15 left as rare

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: the commit does F12 to F14 and nothing more; plan S2's "once per folder" now holds |
| 2 | Type check | pass; the only error is the owed live check |
| 3 | Behaviour against the spec | pass for the fix (B4 with A1, AC8); the rest carried from r2 |
| 4 | Tests prove the behaviour | finding (F17): the changed lines are proven, but the fix left an older rule without a test |
| 5 | Conventions | pass on the fix |
| 6 | Numbers in prose | pass: 308 product, 1062 kit and 324 guard tests reproduced, and the 7 changed lines. The progress entry's times were higher than mine, but show the same thing: 10 calls cost about as much as 1 |
| 7 | Documentation | carried from r2 (pass); no document changed, and the fix makes none untrue |
| 8 | Guardrails and hygiene | pass on the fix: no dependency, no secret, lint green, no warning cap raised |
| 9 | Repository-specific footguns | carried from r2 (the list is empty) |
| 10 | Architecture | pass on the fix: the rules stay pure, and the memory lives inside one call of `judge`; no `konmari.md` yet |

Tier, decided again from the whole branch: Reviewed, by the path table (`.claude/settings.json`, `REVIEW-POLICY.md`) and by `review_tier: reviewed`.

## Type check

```
type-check: FAIL (intent 14, feature)
  error: A live check is owed and not recorded. Do the steps in intents/14-block-unsafe-git/review.md → ## Live check, then set live_checked: <stamp> in intents/14-block-unsafe-git/metadata.yml.
  note:  11 file(s), 1479 line(s) changed outside intents/.
exit 1
```
This is the maintainer's to clear, not rework.

## Mutants

This round: 12 breakages of `scripts/git-guard-lib.mjs`, each in its own clone outside the repository, against the four guard test files. The harness checked that the text to change occurred exactly once and that the file changed; the unbroken copy passed 324 of 324. All 12 killed. The reviewer first reported R4 as surviving; see the coordinator's lines below.

| Mutant | Result |
| --- | --- |
| R4 lib:303, the answers are kept outside `judge`, across calls | killed by "git is asked once per folder" (corrected by the coordinator) |
| M56b lib:158, `GIT_DIR` not inherited by brackets and `bash -c` | killed by the two new `export GIT_DIR=x` rows |
| N15 lib:117, `/tmpx` read as `/tmp` | killed by the `/tmp` test |
| N18 lib:117, `/tmp` replaced outside Windows | killed by "outside Windows /tmp is the folder it names" |
| P1 lib:151, `?? path` put back | killed by the "cannot be read" row and the PowerShell test |
| P2 lib:151, always unreadable after a failed `cd` | killed by "`cd C:/nowhere; git push` passes" and one more row |
| P3 lib:151, also for `git -C` | killed in both `git-guard-lib.test.mjs` and `git-guard.test.mjs` |
| P4 lib:151, line removed | killed by 11 failures, among them the A1 table |
| P5 lib:151, only when the earlier folder is readable | killed by the same two tests as P1 |
| R1 lib:304, answers not remembered | killed by "git is asked once per folder" |
| R2 lib:315, the loop asks `folder` directly | killed by the same test |
| R3 lib:304, one answer for every folder | killed by "a missing folder that passes does not end the check" |

Carried from r2, not run again. Dropped there: the rows for M56b, N1, N15 and N18, which are killed above (N1's change is now the code, and P1 is its reverse). Corrected: lib:303 is now lib:306.

| Mutant | Result in r2 |
| --- | --- |
| N9 lib:229, `md` also creates a folder in Bash | survived; Bash has no `md`, so no real effect |
| N20 git-guard.mjs:67, hook passes no `exists` | survived; same verdict, one more question to git |
| N26 lib:44, `--sort` skipped for every verb | survived; no other guarded verb has `--sort` |
| N29 lib:245, any quoted first word is read, not only git | survived; the spec speaks of git only (r2 F15, quoted shell) |
| N39 lib:152, a folder's path isn't remembered | survived; same verdict, only slower on long chains of failed `cd`s |
| N40 lib:144, a path starting with `/` not absolute | survived in r2; killed at `c736f91` (corrected by the coordinator) |
| N41 git-guard.mjs:38, a file counts as a folder | survived; by reading, git then fails and the hook refuses |
| M29 lib:144, an unreadable folder read as `/` | killed in r2; **survives now** (F17, corrected by the coordinator) |
| M5, M36, M54, M55, M56 (round 1's other five) | killed by `git-guard-lib.test.mjs` |
| The missing folder and what creates one, lib:151, 229, 278, 306 (N2 to N8, N10 to N12) | killed by the B4 and A1 tables |
| Drive root, lib:150 (N13) | killed by `cd .. && cd clone && git push` |
| `/tmp` not mapped, mapped in PowerShell, not for the session folder, not passed by the hook (N14, N16, N17, N19) | killed by the `/tmp` test and `git-guard.test.mjs` |
| `-B`, `-C`, `--force-create`, `branch -C`, `--sort` (N21 to N25) | killed by the B2 and harmless-neighbour tables |
| Quoted git never, anywhere, only as the first word (N27, N28, N30) | killed by the B5, A1 table |
| Braces, lib:125 and shell-words:16, 203 (N31, N33 to N38) | killed by the brace tests and `shell-words.test.mjs` |
| Words copied for every word (N32) | killed by the 50,000-word test |
| Unreadable folder passes; `bash -c "mkdir"` not seen (N42, N43) | killed by the B4 tables |

Re-run by the coordinator: M56b, N15, N18, P1 and R1 (the fix had to catch them) and R4.

## Verified myself vs. taken on trust

Verified myself this round (earlier rounds: `review-history.md`):

- `npm run verify`: exit 0, 3 min 28 s, four PASS; 308 product and 1062 kit tests, no kit test failed or skipped.
- **F12, both directions.** I put 388,962 generated cases to the old and the new `judge`: up to three steps (`cd`, `pushd`, `popd`, `mkdir`, `git clone`, `git worktree add`, brackets, `git -C` and more) and then a command, in Bash and PowerShell, from a main checkout, a worktree and a clone.
  - 7,104 verdicts differ. All go from passed to refused, with the "write the path out" message.
  - All of them contain an unreadable folder and a `cd` or `pushd` to a missing full path, and none contains a command that creates a folder. Nothing that was refused now passes.
- **F14.** In those same cases the new code never asked `folder` more often than the old.
- **The real hook**, old and new version, in a throwaway repository and clone, since deleted. No refused command was run; the hook only got its text.
  - F12's command: 0 before and 2 now, in Bash and PowerShell.
  - Still passing: `cd "$X"; cd <clone>; git push`, and an unreadable folder followed by `git clone u C:/nowhere; cd C:/nowhere; git push`.
  - Two folders in one command are kept apart: calls in the clone, then `git push` in the repository, is refused, and so is the reverse order.
- **Speed**, 15 runs each, two series, median / largest in ms for the whole hook in a clone. A first series, run beside other work, was too uneven to use.

| | Old | New |
| --- | --- | --- |
| Node alone | — | 62/80 and 49/63 |
| 1 guarded call | 122/172 and 96/111 | 115/143 and 105/121 |
| 5 calls | 168/247 and 163/185 | 110/138 and 102/113 |
| 10 calls | 230/330 and 240/259 | 94/110 and 104/128 |
| 20 calls | 389/485 and 406/432 | 130/167 and 101/125 |
| Refused push | — | 104/130 and 112/151 |

  The medians include Node's own start, so the hook adds well under AC8's 150 ms.
- `sdlc:scan --sample-due auto --exclude 14`: sampled: no.
- `main` is still at the branch's base (`2725675`). The worktree is clean at `4633bf0`. I changed no tracked file, pushed nothing and committed nothing.

- **Coordinator, re-run:** `npm run verify` in the worktree at `7d6069a` (code as at `4633bf0`): exit 0, four PASS, 308 product and 1062 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: the owed live check only, 11 files, 1479 lines. Matches.
- **Coordinator, re-run:** M56b, N15, N18, P1 and R1, each in a clone against the four guard test files (324 tests): all killed. Matches.
- **Coordinator, re-run:** R4: killed, where the reviewer reported it as surviving. **Mismatch**, which stopped the run (`re-check mismatch`); the maintainer resumed it with "/auto 14". The cause: the reviewer's script removed the line `const answers = new Map();` only when it ended in LF, and its clones had CRLF. The line stayed and hid the new one, so nothing was broken. Repeating the reviewer's edit in a new clone left both lines in place, and 324 of 324 passed. With the line really moved out of `judge`, one test fails. The reviewer's other 11 breakages change text within one line, so line endings don't affect them.
- **Coordinator:** an earlier version of this report (`76b7d69`) said that R4 survived this re-run. That was wrong, and `09a5e56` took it back.
- **Coordinator, re-run:** F12 with the real hook: `cd "$X"; cd C:/nowhere; git reset --hard` is refused.

Taken on trust:

- Claude Code's documentation, as the spec quotes it, on `PreToolUse`, `onFailure` and `!`.
- Rounds 1 and 2 for everything the fix didn't touch, including round 2's replay of 1,318 past commands.
- The exact times in the implementer's progress entry; I reproduced their pattern, not the values.

## KonMari check

Outcome: kept (`konmari.md`). Three tidy-ups in `scripts/git-guard-lib.mjs`: `7817cdf` (one helper fills in variables), `858851f` (a null check no caller can reach), `d0cc2c6` (a comment).

- **Coordinator, re-run:** `npm run verify` at `c736f91`: exit 0, four PASS, 308 product and 1062 kit tests, no lint warning. Same counts as the review.
- **Coordinator, re-run:** `npm run check:intent`: the owed live check only, 11 files, 1481 lines.
- **Coordinator, re-run:** all of round 2's breakages but N1, which is the code now, and round 3's 12, on the tidied code. Every one recorded as killed is still killed, except M29. M29 survives at `9e643e7` too, the commit before the tidy-up, and is killed at `0a16647`. So the record was wrong and the tidy-up is not the cause; it is kept, and M29 is F17. N9, N20, N26, N29, N39 and N41 survive as recorded; N40 is now killed.
- **Coordinator:** no test file, size ceiling, dependency or lint suppression changed.
- **The reviewer's read** of `9e643e7..c736f91`: behaviour is unchanged (0 differences between the old and the new `judge` in 397,548 cases), the commits stay within the reach, the judged principles are respected, and `konmari.md` is truthful as far as it was checked. No finding: keep.
