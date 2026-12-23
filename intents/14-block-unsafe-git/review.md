<!-- generated-by: compliance-check-agent/review@0.5.0 -->
# §14 review, round 4 — Block unsafe git actions with a hook

**What changed.** Before every Bash and PowerShell command, a new hook reads the text and refuses git calls that push by hand, lose work, or change the main checkout around `npm run deliver`; this round adds the one test case F17 asked for, on top of the tidy-up.

**Verdict.** rework — 1 finding needs rework (three test rows, no product code), 0 of them your decision.

**You.** Say whether F18's three test rows are added and checked in one more round, by hand.

verdict: rework
tier: reviewed
reviewed-commit: 9d64d2c40237c1fd383243c4163637927a12f739
round: 4
sampled: no
run: manual
live-check: owed
diff-read: not-needed

Short round: the maintainer approved it as a short round ("yes to 14", recorded in `metadata.yml`), outside `/auto`'s cap of three; the usual conditions don't hold, because round 3 had a HIGH finding (F17, a missing test). The new HIGH finding F18 makes the round full under the policy, so I ran all ten passes on the whole branch. What I didn't repeat is under "Not checked".

## Findings

Closed: r3 F17. `43055cf` adds exactly the row F17 asks for and changes nothing else. The row passes on the code and fails with M29. In a copy without the row, M29 survives.

Still open as "Worth a look": r1 F9, r2 F15 and r3 F16.

**F18 · HIGH** `scripts/git-guard-lib.test.mjs:208` (the code is `scripts/git-guard-lib.mjs:309` and `:323`) — No test proves that the guard goes on to the next git call after one that is allowed here, or that a later allowed call doesn't hide an earlier refused one. The code is right: the real hook refuses all three commands below. But each of these breakages leaves 325 of 325 guard tests green:

- **V1:** a call that is only refused in the main checkout ends the check in a worktree. Then `git checkout -b feat/x && git push` passes there; I saw exit 0 from the broken hook.
- **V2:** a call in another repository ends the check. Then `git -C C:/clone push; git push` passes.
- **V4:** only the last guarded call is judged. Then `git push && git checkout main` passes in a worktree; also exit 0 from the broken hook.

These are ordinary commands. It is the same kind of gap as M54 in r1 F3, which covered only a missing folder. V1, V2 and V4 also survive on round 2's code, so neither F12's fix nor the tidy-up caused this; earlier rounds didn't try them.
Needs rework: add three rows to the "from %s is refused" table, after line 208:
```js
    ['git checkout -b feat/x && git push', WT, 'push'],
    [`git -C ${OTHER} push; git push`, MAIN, 'push'],
    ['git push && git checkout main', WT, 'push'],
```
The rework must kill V1, V2 and V4, and J9 (V1 and V2 together: `continue` at lib:323 becomes `return null`). In a copy with these rows and F19's, the code passes 265 of 265 tests in that file, and each breakage is killed by the row meant for it.

**F19 · LOW** `scripts/git-guard-lib.test.mjs:215` — One more row lost its force the way M29's did. Since F12, `cd "$SOMEWHERE"; cd sub; git push` is caught by the fallback after a failed `cd`, not by the rule for relative paths. The breakage U3b (an unreadable folder read as `/`, for `cd` only) was killed by this row in round 2 and survives now. With it, `cd "$X"; cd ..; git push` passes the broken hook; the real one refuses. The risk is small: `cd` and `-C` share one line of code (lib:150), F17's row protects that line, and U3b needs an extra condition written into it.
Worth a look. If F18 is reworked, the row `['cd "$SOMEWHERE"; mkdir sub; cd sub; git push']` beside it kills U3b (tried).

**F20 · LOW** `scripts/git-guard-lib.test.mjs`, B4 and B5 tables — Rarer forms work today but have no test of their own:
- a folder written as `~name` or with `?`;
- two `-C` options where the first one matters. The row `git -C .. -C clone push` (line 169) also passes when the first is ignored;
- `cd` inside `if`, `else`, `while` or after `!`; `chdir`, `sl`, `Push-Location`, `Pop-Location`; `pushd` or `popd` alone;
- a `cd` before a bracket; `D=… git -C $D push`; `GIT_WORK_TREE=… git …`; `zsh -c`, `dash -c`; `git --namespace x push`; `git reset HEAD@{1} --hard` in PowerShell; `/cygdrive/c/…`.

Worth a look.

## The change

- `scripts/git-guard-lib.test.mjs` — this round: one row, a relative `git -C` after an unreadable folder is refused (B4, F17).
- `scripts/git-guard-lib.mjs` — since round 3, the three KonMari commits: one helper fills in a command's variables, a null check no caller could reach is gone, and a comment is corrected. No verdict changes (`konmari.md`).

Carried from r3, with "this round" now reading "round 3":

- `scripts/git-guard-lib.mjs` — round 3:
  - after a failed `cd`, a folder that can't be read stays unreadable, so the call is refused (B4 with A1, F12);
  - git is asked once per folder and command (plan S2, F14).
- `scripts/git-guard-lib.test.mjs` — round 3: cases for F12 in both shells, for `GIT_DIR` in brackets and `bash -c`, for `/tmpx`, for `/tmp` outside Windows, and for asking once (F12 to F14).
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

The hunks changed since round 3 come first. The rest is carried from r3, with line numbers corrected. I can't start a second reader, so two readings are still owed and marked below.

**Changed since round 3**

- `scripts/git-guard-lib.test.mjs:215-217` (F17's fix: line 216)
```js
    ['cd "$SOMEWHERE"; cd sub; git push'], // relative to a folder that can't be read
    ['cd "$SOMEWHERE"; git -C sub push'], // and so is a relative -C
    ['cd "$SOMEWHERE"; cd C:/nowhere; git push'], // a full path that isn't there leaves the shell in it
```
The new row is the only one that kills M29. After `-C` there is no fallback to an earlier folder, so only the rule for relative paths can refuse here. Second reading: **owed** (new this round).

- `scripts/git-guard-lib.mjs:115-135` (tidied by `7817cdf` and `858851f`: lines 121-123, 127 and 135) and `:182` (`7817cdf`)
```js
/** A path as Bash reads it: on Windows, Git Bash's `/tmp` is the temporary folder. */
function bashPath(path, ctx) {
  const p = ctx.win32 && ctx.tmp ? path.replace(/^\/tmp(?=\/|$)/, () => ctx.tmp) : path;
  return slashes(p, ctx.win32);
}

/** `text` with its `$name` and `${name}` filled in, as far as `lookup` knows them. */
const fillVariables = (text, lookup) =>
  text.replace(/\$\{((?:env:)?\w+)\}|\$((?:env:)?\w+)/gi, (all, braced, plain) => lookup(braced ?? plain) ?? all);

/** `target` as a path, absolute or still relative, or null when it cannot be read from the text. */
function readPath(target, ctx) {
  const t = fillVariables(target.replace(/^~(?=$|[\\/])/, () => ctx.home), ctx.lookup);
  if (/[$*?{}]/.test(t) || t.startsWith('~')) return null; // braces: `-C {}` under xargs
  return ctx.ps ? slashes(t, ctx.win32) : bashPath(t, ctx);
}

// A folder is known only when the whole command has been read (a later `mkdir`
// counts), so it is kept as where it was reached from: a path, null when
// unreadable, or `{ to, from, moved }`, `moved` for a `cd` as opposed to `-C`.
const step = (from, target, ctx, moved) => ({ from, moved, to: readPath(target, ctx) });
```
```js
  const expand = (value) => fillVariables(value.replace(/^~(?=$|\/)/, () => ctx.home), lookup);
```
The pattern that fills in variables stood in two places and now stands in one. A name the command doesn't set stays as written, so its `$` makes the folder unreadable. Both callers of `step` always pass text (`target ?? ctx.home` and `args[++i] ?? ''`), so the dropped null check did nothing. The `/tmp` part is F2's fix, unchanged: PowerShell has no such name, so leaving it alone there is right. A session folder given as `/tmp/…` is mapped for both tools (line 296). Second reading: agrees with the wording before the tidy-up; the temporary folder is the one `cygpath` gives here (round 2). The tidied lines were read in the KonMari check, with no finding; a fresh second reading of them is **owed**.

- `scripts/git-guard-lib.mjs:164-167` (`d0cc2c6`, a comment only)
```js
/**
 * Pushes every git call of `text` that a rule is about onto `out.calls`, as
 * `{ id, mainOnly, verb, args, dir }`, with `dir` as `step` keeps a folder.
 */
```
It matches what `readGit` records at line 282. No behaviour. Second reading: not needed for a comment.

**Carried from r3**

- `scripts/git-guard-lib.mjs:141-157` (changed in round 3: now line 154)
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
A `cd` that fails leaves the call in the folder before it. If that folder can't be read, the answer is "can't be read", and the call is refused as B4 says. `git -C <missing>` still passes, because git itself fails there. The "cannot be read" table and a PowerShell test pin it; putting `?? path` back fails both. Second reading: agrees: the unreadable folder now carries through to the refusal, and the harmless forms still pass (round 3).

- `scripts/git-guard-lib.mjs:299-326` (changed in round 3: now lines 304-306 and 317)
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
The verdict: an unreadable folder refuses, another repository passes, and a missing one passes only after `-C` or when the command creates folders. A remembered answer can't go stale within one command. The whole verdict is reached before the command starts, so nothing in it can change a folder in between. The memory is keyed by the full path, is made anew for each command, and holds what a folder is, not the verdict. If git fails, nothing is remembered and the hook refuses. New this round: the loop and its last `continue` are right, but the tests don't hold them (F18). Second reading: agrees: nothing goes stale between commands, and answers are not mixed up between folders (round 3).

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
The rules of B2 (`anywhere`) and B3 (`inMain`), with A1's three forms. `--force-create` is git's long name for `switch -C`, so refusing it follows B2. This round I broke the rules' refused and harmless forms one by one: all killed. Second reading: agrees (round 2).

- `scripts/git-guard-lib.mjs:231-233` and `:279-280`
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

- `scripts/git-guard-lib.mjs:244-264`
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
Worktrees share the common git folder, clones don't, and only the main checkout has both folders equal. No command text reaches a shell, and every error ends in a refusal (Q2 a). The repeated questions to git (r2 F14) are stopped in `judge`; this file didn't change. Second reading: agrees; its note about asking once per call is settled by F14's fix (round 2).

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
The fix for F11. `-I{}` and `HEAD^{commit}` stay words in Bash, while `{ git push; }` and PowerShell's `{git push}` are still read. Mutants N33 to N38 are killed (run again this round). Second reading: agrees (round 2).

## Live check

Decided again from the whole branch: still owed. The steps are carried from r3, word for word.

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

Carried from r3; all still true.

- Whether Claude Code runs the hook in a session, in an agent it starts and in PowerShell (AC9). I only ran the script by hand.
- Whether `onFailure: "block"` refuses when the script is missing, crashes on start or passes 10 seconds. The tests pin the setting, not its effect.
- Whether a command typed with `!` skips the hook (Q1 a depends on it).
- `npm run push-branch` and `npm run deliver` under a live hook (AC6). By reading the text, both pass.
- What happens when the session's own folder has been deleted: Claude Code may then fail to start the hook, which would block every command.
- A session started in a subfolder such as `src/`: whether Claude Code loads this `settings.json` there.
- How real PowerShell treats the PowerShell forms: those cases rest on reading. The past commands replayed in round 2 include none from PowerShell.
- Linux and macOS. The `/tmp` test names Linux as the platform but ran on Windows.
- The project's past commands were last replayed in round 2, not in round 3 or this round.

New this round:

- AC8 on a quiet computer. My two series ran beside other work; see "Verified myself".

## Earlier rounds

- r1: rework — F1 a, F5 a and F6 a decided (eric@laptop-ddhcbne9); F2, F4 to F8 and F11 fixed; F1 and F3 finished in r2's rework (F12, F13); F9 left as rare; F10 settled in the live-check steps
- r2: rework — F12, F13 and F14 fixed; F15 left as rare
- r3: rework — F17 fixed (`43055cf`); F16 left as rare

---
Evidence: what the verdict rests on.

## Passes

All ten were run on the whole branch, because F18 makes the round full.

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass: since `4633bf0` the only changes outside `intents/` are F17's row and the three commits in `konmari.md`; the plan gained only a progress entry |
| 2 | Type check | pass; the only error is the owed live check |
| 3 | Behaviour against the spec | pass: no deviation in 27 ordinary commands of my own, each judged from four places. AC9 and part of AC5 and AC6 wait for the live check |
| 4 | Tests prove the behaviour | finding (F18), with F19 and F20 worth a look: the tests prove the rules, the folder and the failures, but not that every call in a command is judged |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass: 308 product, 1063 kit and 325 guard tests reproduced, also "324 of 324 without the row, 1 of 325 fails with it" |
| 7 | Documentation | pass: the texts in `CLAUDE.md`, `sdlc.md` and `REVIEW-POLICY.md` match the code |
| 8 | Guardrails and hygiene | pass: no dependency, no secret, lint green, no warning cap raised |
| 9 | Repository-specific footguns | pass (the list is empty) |
| 10 | Architecture | pass: pure rules apart from the hook's I/O (principles 3, 6, 9), and the tidy-up removes a duplicate (5). F18 falls under principle 10. The KonMari commits stay in reach, touch no test and match `outcome: kept` |

Tier, decided again from the whole branch: Reviewed, by the path table (`.claude/settings.json`, `REVIEW-POLICY.md`, the guard's scripts) and by `review_tier: reviewed`.

## Type check

```
type-check: FAIL (intent 14, feature)
  error: A live check is owed and not recorded. Do the steps in intents/14-block-unsafe-git/review.md → ## Live check, then set live_checked: <stamp> in intents/14-block-unsafe-git/metadata.yml.
  note:  11 file(s), 1482 line(s) changed outside intents/.
exit 1
```
This is the maintainer's to clear, not rework.

## Mutants

No result below is carried. Every breakage ran on `9d64d2c`, in copies outside the repository, against the four guard test files; the slow file (`git-guard.test.mjs`) ran only for what the other three left alive. Line endings were normalised first. The harness required the text to occur exactly once and the file to change. The unbroken copy passed 325 of 325.

- **The breakages in round 3's tables:** 61 runs (M56b, N15 and N18 are in both of its scripts), 55 killed and 6 survived. These are the coordinator's survivors on `c736f91` without M29. Each survivor was also checked for its effect.
- **New breakages of the folder rules and what surrounds them, with four survivors of round 1:** 80 runs, 53 killed, 27 survived.
- **New breakages of the rules, the options, the word splitter, the hook and the settings:** 120 runs, 102 killed, 18 survived.

**Did another case lose its test like M29?** Yes, one: U3b (F19). I ran the same breakages on round 2's code with round 2's tests. U3b is the only one killed there that survives now. 11 of the 141 couldn't be applied there, because the code they change came later.

Which rows hold the rules for unreadable and missing folders:

| Rule | Breakages | What kills them |
| --- | --- | --- |
| `readPath`, lib:127-128 | `$`, `*` or braces readable; an unreadable target read as `.` or `/`; an unknown variable read as empty | `$`, `.`, `/` and empty: 7 to 11 failures each. `*`: only `cd ../clone* && git push`. Braces: only the xargs test. `~name` and `?`: nothing (F20) |
| `folderPath`, relative after unreadable, lib:150 | M29, U3 (the target alone), U3c (M29 for `-C` only) | only F17's row; U3b: nothing (F19) |
| `folderPath`, unreadable target, lib:146 | keeps the folder before it, for both, for `cd` only, for `-C` only | 11, 10 and 2 failures |
| `folderPath`, failed `cd`, lib:154 | N2, P1 to P5, and one folder too far back | the A1 table, the `cd C:/nowhere` rows and the PowerShell test |
| `step`, lib:135, 223 and 274 | forgets where it came from; `-C` as `cd`; `cd` as `-C` | 5, 1 and 10 failures. With two `-C`, the first ignored: nothing (F20) |
| `keep`, lib:308 | always false; `exists` ignored; only `exists`; N4; N5 | 29, 23, 6, 5 and 1 failures |
| `judge` after them, lib:316-322 | unreadable passes; unreadable skips B3; `worktree add` ignored; missing always refused; missing not skipped; M54 | 22, 1, 1, 7, 7 and 1 failures |
| `judge`, the last `continue`, lib:323 | V1, V2, J9 | nothing (F18) |

Survivors:

| Mutant | Result |
| --- | --- |
| V1 lib:323, a main-only call elsewhere ends the check | **survived (F18)** |
| V2 lib:323, a call in another repository ends the check | **survived (F18)** |
| V4 lib:309, only the last call is judged | **survived (F18)** |
| J9 lib:323, `continue` → `return null` (V1 and V2 together) | **survived (F18)** |
| U3b lib:150, M29 for `cd` only | survived (F19); killed in round 2 |
| N9 lib:231, `md` also creates a folder in Bash | survived; Bash has no `md`. Corrected: if someone types it anyway, a call after a failed `cd` would pass |
| N20 git-guard.mjs:67, hook passes no `exists` | survived; by reading the same verdict, with one more question to git |
| N26 lib:44, `--sort` skipped for every verb | survived; no other guarded verb has `--sort` |
| N29 lib:247, any quoted first word is read, not only git | survived; the spec speaks of git only (r2 F15) |
| N39 lib:155, a folder's path isn't remembered | survived; no difference in 588,000 cases, only slower |
| N41 git-guard.mjs:38, a file counts as a folder | survived; by reading, git then fails and the hook refuses |
| Q2 and Q5 lib:128, `~name` and `?` readable; T4 lib:274, the first of two `-C` ignored; C2 and C3 lib:222 and 227, `pushd` and `popd` alone; C7 lib:190, a bracket starts in the session's folder; C9 lib:201, a PowerShell variable set by a command read as empty; C10 lib:218, `D=…` before a command sticks; C20 and C21 lib:104-105, `chdir`, `sl`, `Push-Location`, `Pop-Location`; H5 lib:269, `GIT_WORK_TREE=` before git; Z4 lib:112, `/cygdrive/` | survived; each can let a rare form through (F20) |
| Keywords one by one, lib:103: `else`, `elif`, `if`, `while`, `until`, `!`, `time`, `builtin`, `command`; `zsh` and `dash`, lib:107; `--namespace` and `--config-env`, lib:275; `HEAD@{1}` in PowerShell, shell-words:184 | survived; same (F20) |
| O2 lib:45, `--name=value` kept whole | survived; `git switch --force-create=x` would then pass in a worktree; rare |
| Q11 and C19 lib:182 and 201, `~` or `$name` inside a variable's value; C15 lib:172, case ignored in Bash; C23 and C24 lib:255 and 260, an inner shell starts unreadable; B27 lib:82, `worktree move --force`; H9 lib:279, any `worktree` verb counts as `add`; Z3 lib:112, `/c/` mapped on Linux | survived; in the cases I tried they only refuse too much or change the message |
| H6 lib:274, `git -C` without a path; U7 lib:153, every drive root is `C:/` | survived; no difference in the cases I tried |
| M62, M63, M67, M78 (round 1's) | survived, as in round 1 |

Killed:

| Mutant | Result |
| --- | --- |
| M29 lib:150, an unreadable folder read as `/` | killed by F17's row, and only by it |
| M56b lib:161, `GIT_DIR` not inherited by brackets and `bash -c` | killed by the two `export GIT_DIR=x` rows |
| N15 lib:117, `/tmpx` read as `/tmp` | killed by the `/tmp` test |
| N18 lib:117 and N40 lib:147, `/tmp` replaced outside Windows; a path starting with `/` not absolute | killed by "outside Windows /tmp is the folder it names" |
| P1 lib:154, `?? path` put back | killed by the "cannot be read" row and the PowerShell test |
| P2 lib:154, always unreadable after a failed `cd` | killed by "`cd C:/nowhere; git push` passes" and one more row |
| P3 lib:154, also for `git -C` | killed by "`git -C C:/nowhere push` passes" |
| P4 lib:154, line removed | killed by 10 failures in the quick test files, among them the A1 table |
| P5 lib:154, only when the earlier folder is readable | killed by the same two tests as P1 |
| R1 lib:306, answers not remembered; R2 lib:317, the loop asks `folder` directly; R4 lib:305, answers kept across calls of `judge` | killed by "git is asked once per folder" |
| R3 lib:306, one answer for every folder | killed by "a missing folder that passes does not end the check" |
| M5, M36, M54, M55, M56 (round 1's other five) | killed by `git-guard-lib.test.mjs` |
| The missing folder and what creates one, lib:154, 231, 280, 308 (N2 to N8, N10 to N12) | killed by the B4 and A1 tables |
| Drive root, lib:153 (N13) | killed by `cd .. && cd clone && git push` |
| `/tmp` not mapped, mapped in PowerShell, not for the session folder, not passed by the hook (N14, N16, N17, N19) | killed by the `/tmp` test and `git-guard.test.mjs` |
| `-B`, `-C`, `--force-create`, `branch -C`, `--sort` (N21 to N25) | killed by the B2 and harmless-neighbour tables |
| Quoted git never, anywhere, only as the first word (N27, N28, N30) | killed by the B5, A1 table |
| Braces, lib:128 and shell-words:16, 203 (N31, N33 to N38) | killed by the brace tests and `shell-words.test.mjs` |
| Words copied for every word (N32) | killed by the 50,000-word test |
| Unreadable folder passes; `bash -c "mkdir"` not seen (N42, N43) | killed by the B4 tables |
| New: the B2 and B3 rules' refused and harmless forms; value letters; quoting (B8); only the first call judged | killed by the B2, B3, B4, B8 and harmless-neighbour tables |
| New: comments, here-documents, quotes, substitutions, redirections, PowerShell strings in `shell-words.mjs` | killed by `shell-words.test.mjs` and the B5 tables |
| New: the hook script (10) and `settings.json` (3) | killed by `git-guard.test.mjs` |

For the coordinator to re-run: V1, V2, V4, J9 and U3b (alive now; F18's rows must kill the first four), M29 (killed), and N9, N20, N26, N29, N39 and N41 (alive). The scripts are `run.mjs`, `new.mjs`, `new2.mjs` and `f18.mjs` in `C:/Users/eric/AppData/Local/Temp/claude/s/901103730194/scratchpad/s14-rev4/`.

## Verified myself vs. taken on trust

Verified myself this round (earlier rounds: `review-history.md`):

- **Coordinator, re-run:** `npm run verify` at `9d64d2c`: exit 0, four PASS, 308 product and 1063 kit tests, none failed or skipped. Same as the reviewer.
- **Coordinator, re-run:** `npm run check:intent`: the owed live check only, 11 files, 1482 lines.
- **Coordinator, re-run:** every breakage of rounds 2 and 3 but N1: M29 is killed by F17's row; N9, N20, N26, N29, N39 and N41 survive; all others are killed.
- **Coordinator, own script:** V1, V2, V4, J9 and U3b all survive as the tests are. With F18's three rows and F19's row the unbroken code passes, and each breakage is killed by the row meant for it.

- `npm run verify`: exit 0, 4 min 56 s, four PASS; 308 product and 1063 kit tests, no kit test failed or skipped, no lint warning.
- `npm run check:intent`: the owed live check only.
- **F17:** `43055cf` is one added line. In a copy at `d0cc2c6`, without the row, M29 survives all 324 tests. At HEAD it fails one test, the new row.
- **What changed since `4633bf0`:** outside `intents/`, only `7817cdf`, `858851f`, `d0cc2c6` and `43055cf`.
- **F18 and F19:** the real hook refuses F18's three commands and `cd "$X"; cd ..; git push`. With the breakage in, the hook gave exit 0 for V1, V4 and U3b; V2 I ran through the tests only. No refused command was run; the hook only got its text.
- **That breakages change something:** I compared `judge` with and without most of the breakages of the rules file on 588,000 generated cases, and put a specific command to 26 survivors.
- **Speed**, 15 runs each, two series beside other work, median / largest in ms: Node alone 102/131 and 93/182; `git status` 135/220 and 120/283; refused push 240/366 and 209/261. By the median the hook adds 116 to 138 ms, under AC8's 150 even here. Round 3's quieter figures stand; the code changes since then are only the tidy-up.
- `sdlc:scan --sample-due manual --exclude 14`: sampled: no.
- `main` has moved to `114b230` since round 3, with only §16's intent files. No overlap with this branch.
- The worktree is clean at `9d64d2c`. I changed no tracked file, pushed nothing and committed nothing. I ran all breakages in my own copies, which are still in the folder named above.

Taken on trust:

- Claude Code's documentation, as the spec quotes it, on `PreToolUse`, `onFailure` and `!`.
- The replay of 1,318 past commands (round 2), and the comparisons of the old and new `judge` in round 3 and the KonMari check.
- The second readings from rounds 1 to 3.

## KonMari check

Outcome: kept (`konmari.md`). Three tidy-ups in `scripts/git-guard-lib.mjs`: `7817cdf` (one helper fills in variables), `858851f` (a null check no caller can reach), `d0cc2c6` (a comment).

- **Coordinator, re-run:** `npm run verify` at `c736f91`: exit 0, four PASS, 308 product and 1062 kit tests, no lint warning. Same counts as the review.
- **Coordinator, re-run:** `npm run check:intent`: the owed live check only, 11 files, 1481 lines.
- **Coordinator, re-run:** all of round 2's breakages but N1, which is the code now, and round 3's 12, on the tidied code. Every one recorded as killed is still killed, except M29. M29 survives at `9e643e7` too, the commit before the tidy-up, and is killed at `0a16647`. So the record was wrong and the tidy-up is not the cause; it is kept, and M29 is F17. N9, N20, N26, N29, N39 and N41 survive as recorded; N40 is now killed.
- **Coordinator:** no test file, size ceiling, dependency or lint suppression changed.
- **The reviewer's read** of `9e643e7..c736f91`: behaviour is unchanged (0 differences between the old and the new `judge` in 397,548 cases), the commits stay within the reach, the judged principles are respected, and `konmari.md` is truthful as far as it was checked. No finding: keep.
