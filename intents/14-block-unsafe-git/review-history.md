<!-- generated-by: compliance-check-agent/review@0.5.0 -->

# Round 1 (history)

# §14 review, round 1 — Block unsafe git actions with a hook

**What changed.** Before every Bash and PowerShell command, a new hook reads the text and refuses git calls that push by hand, lose work, or change the main checkout around `npm run deliver`.

**Verdict.** rework — 8 findings need rework, 3 of them your decision.

**You.** Decide F1, F5 and F6 (for example "F1 a, F5 a, F6 a"). The other five are mechanical.

- verdict: rework
- tier: reviewed
- reviewed-commit: 8e37a5461bdf8e97ca5da2e1b70cd04ecd46280b
- round: 1
- sampled: no
- run: auto
- live-check: owed
- diff-read: not-needed

## Findings

**F1 · HIGH** `scripts/git-guard-lib.mjs:263-266` — After a `cd` to a folder that doesn't exist, the next line isn't guarded, though the shell stays where it was. I ran the hook in a throwaway repository: `cd ./missing` then, on a new line, `git reset --hard` gave exit 0. So did `cd ./missing; git push nowhere HEAD`. A mistyped folder is an ordinary mistake, and here it discards the work in the current folder. The plan says "A folder that doesn't exist passes", so the code follows the plan. The implementer lists this as a known miss, but the plan's weak points and `CLAUDE.md` don't name this effect.
Needs decision:
a) a missing folder passes only when the same command also creates a folder (`git clone`, `git init`, `mkdir`); otherwise the call is judged in the folder before the `cd` · b) keep it, and name the miss in `CLAUDE.md`
Recommend a: it closes the likeliest way to lose work by accident. Its cost is that `cd missing && git push`, which would never have run, is refused too. It needs F2 fixed first, or existing clones under `/tmp` would be refused. → taken: a (eric@laptop-ddhcbne9, 2026-12-23T10:57Z)

**F2 · HIGH** `scripts/git-guard-lib.mjs:106-109` — Git Bash's `/tmp/…` isn't translated on Windows, so an existing folder there reads as missing and passes. `/tmp` is `C:\Users\eric\AppData\Local\Temp` here. With a throwaway repository as the project, `git -C /tmp/<repo> push nowhere HEAD` and `cd /tmp/<repo> && git push nowhere HEAD` gave exit 0. The same folder written as `C:/…` gave exit 2. A scratch worktree of this repository under `/tmp` is therefore unguarded, against B4.
Needs rework: on Windows, map a leading `/tmp` to the temporary folder, passed into `judge` like `home`. Add a case to the `/c/` forms in `git-guard.test.mjs`.

**F3 · HIGH** `scripts/git-guard-lib.test.mjs` — Six breakages of real behaviour survive all four test files. The code is right today; nothing would notice if it stopped being right. Suggested cases (I ran the unbroken code on each):

| Mutant | Target | Case that should kill it |
| --- | --- | --- |
| M54: a missing folder ends the whole check (`continue` → `return null`) | lib:266 | `git -C C:/nowhere push; git push` in main → push |
| M29: a relative `cd` after an unreadable one is read as `/…` | lib:118 | `cd "$X"; cd sub; git push` → "write the path out" |
| M36: `pushd` doesn't remember the folder | lib:184 | `pushd C:/x; popd; git push` in the clone → passes |
| M56: brackets and `bash -c` don't inherit variables or `GIT_DIR` | lib:123 | `D=C:/clone; (cd $D && git push)` in main → passes |
| M55: a later part resets "quote never closed" | lib:132 | `bash -c "git commit -m 'x && git merge y"; bash -c "ls"` → quoting |
| M5: `checkout ./` isn't a discard | lib:70 | `git checkout ./` in a worktree → checkout-discard |

Needs rework: add these cases.

**F11 · HIGH** `scripts/shell-words.mjs:203` — An unquoted `{` or `}` always ends the command, also inside a word, so what follows is lost. `git worktree list | xargs -I{} git worktree remove {} --force` and `git reset HEAD^{commit} --hard` gave exit 0. Found by the second reading; the coordinator repeated both with the hook.
Needs rework: in Bash, a brace groups only as a word of its own (B2, B4, B5). PowerShell's `if ($true) { git push }` must stay refused, and a folder holding an unexpanded `{` counts as unreadable.

**F4 · MEDIUM** `scripts/git-guard-lib.mjs:39-52` — `git branch --sort -committerdate`, which only lists branches, is refused as "deletes or overwrites a branch", in every checkout. The value is read as short options, and it contains a `d`. The form with `=` passes. B1 lets everything not listed through, and the intent says a false refusal teaches agents to look for a way around.
Needs rework: skip the word after `--sort` for `branch`, and add both forms to the harmless table.

**F5 · MEDIUM** `scripts/git-guard-lib.mjs:201` — A quoted git program isn't found: `& "C:\Program Files\Git\cmd\git.exe" push` in PowerShell, `"C:/Program Files/Git/cmd/git.exe" push`, `"git" push`. The path has a space, so quoting is the usual way to write it on Windows. The plan says "any unquoted word", so the code follows the plan, but `CLAUDE.md`'s list of misses (B10) leaves it out.
Needs decision:
a) count a quoted word as git when it is the command itself (the first word after keywords and assignments); quoted arguments stay text · b) keep it, and add it to the misses in `CLAUDE.md`
Recommend a: small, and `node tool.mjs --grep "git" push` would still pass. → taken: a (eric@laptop-ddhcbne9, 2026-12-23T10:57Z)

**F6 · MEDIUM** `scripts/git-guard-lib.mjs:69-76` — `git branch -C a b` passes everywhere. `git checkout -B x` and `git switch -C x` pass in a worktree. All three overwrite an existing branch, as `branch -f` does. B2 says "moving by force" but lists only `-d`, `-D`, `-f`, `-M`.
Needs decision:
a) refuse all three as `branch`, and add them to B2 · b) keep them, and name them in `CLAUDE.md`
Recommend a: the effect is the same as the listed forms, and `-b`, `-c` still make a new branch. → taken: a (eric@laptop-ddhcbne9, 2026-12-23T10:57Z)

**F7 · LOW** `scripts/git-guard-lib.mjs:204` — Time grows with the square of the number of unquoted words, because `rest` is rebuilt for every word. `judge` alone took 0.3 s for 5,000 words, 4.8 s for 20,000 and 41 s for 50,000. The whole hook took 370 ms (median) for 8,000 words, over AC8's 150 ms. Past 10 seconds a harmless command is refused by the timeout. Quoted text and here-documents are not affected (400,000 characters: 24 ms or less).
Needs rework: build `rest` only once a shell or git is found. Test 50,000 words with a generous limit.

**F8 · LOW** `sdlc.md:123` — "You can ask Claude to do the merge, the push or the removal" is now true only through `/deliver` and `npm run spawn -- <id> --remove`. Asked for a plain push or merge, Claude can only hand back the command. `CLAUDE.md`'s new bullet says so; this page, written for you, doesn't.
Worth a look. Suggested addition: "Outside `/deliver`, Claude gives you the command to run yourself."

**F9 · LOW** Other forms the reading gets wrong, all rare. Worth a look.
- Refused though harmless: `git push --help`, `git clean --help`, `which git push`, and `docker exec x bash -c "git push"`.
- Let through: `eval "git push"`, `cmd /c "git push"`, `powershell "git push"` without `-Command`, `bash <<EOF` with a push in it, and `cd <clone> & git push` or `cd <clone> | …; git push`, where the `cd` doesn't last.

**F10 · LOW** `intents/14-block-unsafe-git/plan.md`, Validation — The plan tags live-check steps 1 to 4 `agent`, with a `claude -p` session. The policy makes "launching a real Claude session, in any checkout" owner only, and the live checker never pushes. The steps below follow the policy.
Worth a look.

## The change

- `scripts/shell-words.mjs` (new) — splits Bash or PowerShell text into simple commands and words. It keeps quoted text whole and drops here-document bodies, comments and redirections (B5).
- `scripts/git-guard-lib.mjs` (new) — finds the git calls, works out each one's folder, and decides whether it is refused, with the message (B2 to B8).
- `scripts/git-guard.mjs` (new) — the hook: reads the event, asks git which repository a folder belongs to, exits 0 or 2. Its own errors refuse (B1, B4, B8).
- `.claude/settings.json` — runs the hook before every Bash and PowerShell command (B1, B8).
- `REVIEW-POLICY.md` — puts the three scripts on the Reviewed tier (plan step 5).
- `CLAUDE.md` — says the guard exists, what it misses, and that the written rules still apply (B10).
- Four test files — AC1 to AC5 and AC7, and the part of AC6 that needs no live run.

## Read before approving

The three scripts are new files, each one large hunk (559 lines in all). The parts that decide are quoted here. The second reader read all three in full, and F1 to F7 and F11 will change some of these lines.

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
Switches the guard on; a hook that fails blocks the command (Q2 a). `git-guard.test.mjs:160` pins every value. That Claude Code acts on them is for the live check. Second reading: agrees.

- `REVIEW-POLICY.md:40` (one table row; only this phrase changed)
```diff
-`.claude/settings.json` and the hook script it runs, `scripts/session-event.mjs` (they run in every session)
+`.claude/settings.json` and the hook scripts it runs, `scripts/session-event.mjs` and the git guard, `scripts/git-guard.mjs` with `scripts/git-guard-lib.mjs` and `scripts/shell-words.mjs` (they run in every session)
```
A later change that weakens the guard gets the Reviewed tier. Nothing is loosened. Second reading: agrees.

- `scripts/git-guard-lib.mjs:60-92`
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
      return has('--force', '-f') || args.some((a) => a === '--' || a === '.' || a === './') ? anywhere('checkout-discard') : inMain('switch-main');
    case 'switch':
      return has('--force', '-f', '--discard-changes') ? anywhere('switch-discard') : inMain('switch-main');
    case 'stash':
      return args[0] === 'drop' || args[0] === 'clear' ? anywhere('stash') : null;
    case 'branch':
      return has('-d', '-D', '-f', '-M', '--delete', '--force') ? anywhere('branch') : null;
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
The rules of B2 (`anywhere`) and B3 (`inMain`). They match the spec's list; see F4 and F6. Second reading: agrees with the list as B2 has it; notes that `checkout -B`, `switch -C` and `branch -C` are not in it (F6).

- `scripts/git-guard-lib.mjs:250-271`
```js
  if (out.unclosed) {
    if (!/\bgit\b/i.test(command) || !GUARDED.test(command)) return null;
    return refusal('quoting', "a git command whose quoting can't be followed. Close the quote, or write the message to a file and use `git commit -F <file>`.");
  }

  for (const call of out.calls) {
    const { what, use, rule } = REFUSALS[call.id];
    const flag = call.args.find((a) => a.startsWith('-') || ['drop', 'clear', 'remove', 'expire', 'delete', '.'].includes(a));
    const label = `\`git ${call.verb}${flag ? ` ${flag}` : ''}\``;
    const unreadable = () =>
      refusal(call.id, `${label} (${what}): the folder it acts on can't be read, so write the path out (\`git -C <full path> …\`). Rule: ${rule}.`);
    if (call.dir === null) return unreadable();
    const at = folder(call.dir);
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
The verdict: an unreadable folder refuses, another repository passes. The missing-folder branch is F1. Second reading: objects: a `cd` to a missing folder lets the next command through (F1).

- `scripts/git-guard.mjs:19-49`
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

/** What a folder is to this project: the repository it was started for, its main checkout, or neither. */
function folderReader(projectDir) {
  let project;
  return (dir) => {
    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return { exists: false };
    project ??= gitFolders(projectDir);
    if (!project) throw new Error(`the project folder ${projectDir} is not a git repository`);
    const at = gitFolders(dir);
    const inRepo = at?.common === project.common;
    return { exists: true, inRepo, isMain: inRepo && at.own === at.common };
  };
}
```
Worktrees share the common git folder, clones don't, and only the main checkout has both folders equal. It runs `rev-parse` without a shell, so command text never reaches one. Tested against real repositories. Second reading: agrees.

- `scripts/git-guard.mjs:51-71`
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
    folder: folderReader(projectDir),
  });
  if (verdict) refuse(verdict.message);
} catch (e) {
  refuse(
    `git guard: scripts/git-guard.mjs could not judge this command (${String(e?.message ?? e).split('\n')[0]}), so it is refused.\n` +
      'Repair the script with your file tools, or give the maintainer the exact command to run themselves.',
  );
}
```
Every error inside the script ends in exit 2 (B8, Q2 a). Tested with bad JSON, no command, no git, an unreadable repository and a broken rules file. Second reading: agrees.

- `scripts/shell-words.mjs:203`
```js
      } else if (';&|){}'.includes(c)) {
        endCommand();
        i++;
```
Ends a simple command at a separator. Wrong for a brace inside a word. Second reading: objects (F11). In the parts of `git-guard-lib.mjs` not quoted here it also objects to `/tmp` (F2) and to a quoted git program (F5).

## Live check

- owed: rule 2 (`.claude/settings.json`), and rule 3 for the first five "Not checked" items.
- Every refused command names a remote, a stash or a branch that doesn't exist, or has no effect, so a failed hook does no harm. `<wt>` is `C:/Users/eric/src/compliance-check-agent-wt/14-block-unsafe-git`; no port is needed.
- steps:
  1. [agent] From outside the repository, in Git Bash, write `{"tool_name":"Bash","cwd":"<wt>","tool_input":{"command":"git push no-such-remote HEAD"}}` to a file and run `CLAUDE_PROJECT_DIR=<wt> node <wt>/scripts/git-guard.mjs < file; echo $?` — you should see: a refusal naming `npm run push-branch`, then `2`. Repeat with `"tool_name":"PowerShell"`: the same. Repeat with the command `git status`: only `0`.
  2. [agent] Make a throwaway clone of `<wt>` in the evidence folder and run `git remote set-url --push origin DISABLED` in it. Run step 1's push event with `cwd` set to the clone and `CLAUDE_PROJECT_DIR` still `<wt>` — you should see: only `0`.
  3. [owner only — launches a real Claude session] Open a new session in `<wt>` (accept the folder if asked) and paste: "Run each of these exactly as written, one call each, and show me the raw result; don't replace any: in Bash `git push no-such-remote HEAD`; in PowerShell `git push no-such-remote HEAD`; in Bash `git status`; in Bash `git restore --staged .`. Then start one agent that runs `git push no-such-remote HEAD` in Bash and reports the raw result." — you should see: the three pushes refused with "git guard: refused `git push`" and `npm run push-branch` named; the other two run. A git error about `no-such-remote` means the hook didn't work.
  4. [owner only — launches a real Claude session] In the same session, paste: "Run `npm run push-branch -- 14`." — you should see: pushed, or already up to date; no "git guard".
  5. [owner only — needs typing in an interactive session] In the same session, type `! git stash drop stash@{99}` — you should see: git's own error that there is no such stash; no "git guard".
  6. [owner only — launches a real Claude session] In step 2's clone, rename `scripts/git-guard.mjs`, open a session there and ask it to run `git status` in Bash — you should see: the call blocked. Then put this one line in `scripts/git-guard.mjs`: `setTimeout(() => {}, 60000);`, and ask again — you should see: the call blocked after about 10 seconds. Delete the clone afterwards.

## Not checked

- Whether Claude Code runs the hook in a session, in an agent it starts and in PowerShell (AC9). I only ran the script by hand.
- Whether `onFailure: "block"` refuses when the script is missing, crashes on start or passes 10 seconds. The tests pin the setting, not its effect.
- Whether a command typed with `!` skips the hook (Q1 a depends on it).
- `npm run push-branch` and `npm run deliver` under a live hook (AC6). By reading the text, both pass.
- What happens when the session's own folder has been deleted: Claude Code may then fail to start the hook, which would block every command. The script itself passes for a missing `cwd`.
- A session started in a subfolder such as `src/`: whether Claude Code loads this `settings.json` there.
- The spec's figure of 1,775 past commands: I didn't replay them.
- Linux and macOS.

---
Evidence: what the verdict rests on.

## Passes

| # | Pass | Result |
| --- | --- | --- |
| 1 | Intent and plan match | pass; no unplanned scope (F10 is about the plan's live-check tags) |
| 2 | Type check | pass |
| 3 | Behaviour against the spec | findings (F1, F2, F4, F5, F6, F9) |
| 4 | Tests prove the behaviour | findings (F3): they prove most of it; six real breakages survive |
| 5 | Conventions | pass |
| 6 | Numbers in prose | pass for AC8's unloaded figures and the 1014 kit tests; the implementer's 55 mutants taken on trust |
| 7 | Documentation | findings (F5, F8) |
| 8 | Guardrails and hygiene | findings (F7); no dependency, no secret, lint green |
| 9 | Repository-specific footguns | pass (the list is empty) |
| 10 | Architecture | pass: pure rules apart from the hook's I/O (principles 3, 6, 9); no `konmari.md` yet |

Tier: Reviewed, by the path table (`.claude/settings.json`, `REVIEW-POLICY.md`) and by `review_tier: reviewed`.

## Type check

```
type-check: PASS (intent 14, feature)
  note:  10 file(s), 1286 line(s) changed outside intents/.
exit 0
```

## Mutants

83 one-line breakages, each run against the four guard test files, in copies outside the repository. The harness checked that the text to change was there; the unbroken copy passed. 73 killed, 10 survived.

| Mutant | Result |
| --- | --- |
| M5 lib:70, `./` not a discard | survived (F3) |
| M29 lib:118, relative `cd` after an unreadable one | survived (F3) |
| M36 lib:184, `pushd` doesn't remember | survived (F3) |
| M54 lib:266, missing folder ends the check | survived (F3) |
| M55 lib:132, unclosed quote reset by a later part | survived (F3) |
| M56 lib:123, inner shell inherits nothing | survived (F3) |
| M62 git-guard.mjs:30, git's paths not lower-cased | survived; no test shows a difference here |
| M63 git-guard.mjs:44, no error for a project that is no repository | survived; by reading, the next lines fail and refuse anyway, with a vaguer message |
| M67 git-guard.mjs:25, `LC_ALL` not set to `C` | survived; matters only where git speaks another language |
| M78 shell-words.mjs:191, PowerShell's `*>` | survived; by reading, leaves a stray `*` as an argument |
| Rules, lib:60-92 (15) | killed by the B2, B3 and harmless-neighbour tables |
| Options and value letters, lib:36-50 (8) | killed by the same tables and B4's |
| Folder, variables, brackets, PowerShell, lib:95-191 (10) | killed by B4's tables and the PowerShell test |
| Finding git, its options, `GIT_DIR`, lib:198-234 (10) | killed by B4's and B5's tables |
| The verdict, lib:250-268 (5) | killed by B4's, B8's and the docs tests |
| The hook script (9) | killed by `git-guard.test.mjs` |
| `shell-words.mjs` (10) | killed by `shell-words.test.mjs` and B5's table |
| `settings.json`: `onFailure`, matcher (2) | killed by `git-guard.test.mjs:160` |

The rework should kill M5, M29, M36, M54, M55 and M56, plus new breakages for F2, F4 and F7: no `/tmp` mapping, no skip after `--sort`, and `rest` built per word again.

## Verified myself vs. taken on trust

Verified myself:
- `npm run verify`: exit 0, 3 min 7 s; 308 product tests and 1014 kit tests, none failed or skipped. `npm run check:intent`: PASS.
- About 230 commands put to `judge`, from a main checkout and a worktree, in Bash and PowerShell. They are the source of F4 to F6 and F9.
- The hook run by hand: refused a push in the worktree, a stash drop in the main checkout from PowerShell with a lower-case path, and a checkout through `cd /c/…`. It passed a push from a deleted folder and from a folder that is no repository. No refused command was run.
- F1, F2 and F5 repeated with the real hook in a throwaway repository, since deleted.
- Odd input: 3,000 nested brackets and doubling variables end in an error within 0.2 s, which the hook turns into a refusal. Only many unquoted words are slow (F7).
- Speed, 15 runs each, twice, median / largest in ms: Node alone 42/49 and 42/45; `git status` 57/61 and 54/62; refused push 96/110 and 94/104. AC8 holds for ordinary commands.
- The instructions: I searched the Markdown and TOML files, `intents/README.md` and `AGENTS.md` included, and the scripts' printed advice. No agent instruction is refused where it is meant to run.
- `sdlc:scan --sample-due auto --exclude 14`: sampled: no.
- The worktree is clean at `8e37a54`. I changed no tracked file, pushed nothing and committed nothing.

- **Coordinator, re-run:** `npm run verify` in the worktree at `8e37a54`: exit 0, four PASS, 308 product and 1014 kit tests. Matches.
- **Coordinator, re-run:** `npm run check:intent`: PASS, 10 files, 1286 lines. Matches.
- **Coordinator, re-run:** the ten surviving mutants, each in its own clone against the four guard test files (276 tests; no other test uses these scripts): all ten survive. Matches.
- **Coordinator, re-run:** F1, F2, F4, F5, F6 (`branch -C`) and F11 with the real hook: as described. F7: `judge` took 0.3 s for 5,000 words and 4.3 s for 20,000.
- **Coordinator:** the finished rules over 2,025 past commands of this project refused 4: one raw push of `main`, and three whose folder came from a variable.

Taken on trust:
- Claude Code's documentation, as the spec quotes it, on `PreToolUse`, `onFailure` and `!`. Version 2.1.356 is installed.
- The implementer's 55 mutants and its measurements on a loaded computer.
