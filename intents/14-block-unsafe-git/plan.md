<!-- generated-by: compliance-check-agent/build-plan@0.5.0 -->
# §14 plan — Block unsafe git actions with a hook

Intent: [intent.md](intent.md) · Spec: [spec.md](spec.md)

Approved before any code exists. If the plan turns out wrong mid-execution,
stop, fix the plan, and re-approve — don't push through.

## Decisions

What you decide: nothing open: approve or say what to change.

### Gaps

None.

### Weak points

- **Shell text is only read roughly.** The reader handles what agents write here, not the
  whole shell language. Known misses: aliases, scripts, git's shortened options
  (`reset --har`), and `git checkout <file>` without `--` in a worktree, which looks like a
  branch name.
- **A folder that doesn't exist yet passes** only when the same command also creates one (A1), since a clone made in the same command is the
  usual reason (S2). `worktree add` in the same command is the exception.
- **The step with `!` needs Eric:** an agent can't type into an interactive session.

### Answers and amendments

- **A1.** 2026-12-23T10:57Z eric@laptop-ddhcbne9: "/auto 14, all recommended", in answer to review round 1 (F1 a, F5 a, F6 a). S1 and
  S2 follow the spec's A1 where they say otherwise: a missing folder, a quoted git program, and
  `branch -C`, `checkout -B`, `switch -C`.

## Goal

An agent's shell command that would push by hand, change `main` around `deliver`, switch the
main checkout's branch, or lose work is refused before it runs, in every session of this
project and in every agent it starts. The refusal says what to do instead.

## Risks

- **A harmless command is refused.** It costs time and teaches agents to look for ways
  around. S1's table has a harmless neighbour for every refused form.
- **A test that passes whatever the code does.** Every table row asserts the reason, not only
  "refused", and S1's rows are written before the rules.
- **The hook blocks everything.** With `onFailure: "block"`, a crash refuses each shell
  command. The settings change is therefore the last code subtask, after the script is tested
  by running it as Claude Code would.
- **A test touches the real repository.** Repositories are made with
  `scripts/test-support/two-clones.mjs`, whose git refuses to run outside the temporary folder.
- **Windows paths.** The same folder arrives as `C:\…`, `C:/…` or `/c/…`, in any letter case.

## Verified against the codebase

Re-read on `main` at `10afb13`.

- `.claude/settings.json:2-18` — five events, each running `scripts/session-event.mjs` with
  `"timeout": 10`; no `PreToolUse` (S4)
- `scripts/session-event.mjs:14-20` — reads the event as JSON from standard input, swallows
  every error and exits 0: the opposite of what this hook needs, so it gets its own script (S3)
- `scripts/session-io.mjs:12` `git(cwd, ...args)` — runs git without a shell, throws on failure (S2)
- `scripts/test-support/two-clones.mjs:14-47` — `GIT_ENV`, `inTemp`, `git`, and a bare origin with
  two clones (S2, S3)
- `scripts/expect.mjs` — the matchers the kit's tests use (S1)
- `scripts/push-rules-docs.test.mjs:131-134` — pins that `settings.json` has no `permissions` (S4)
- `REVIEW-POLICY.md:40` — the Reviewed tier names "`.claude/settings.json` and the hook script it
  runs, `scripts/session-event.mjs`" (S5)
- `CLAUDE.md:109-126` — the push, merge and checkout rules, which stay as they are (S5)

## Where this goes

- **Modules touched:** `.claude/settings.json`, `CLAUDE.md`, `REVIEW-POLICY.md`,
  `docs/architecture.md` only if S5 finds it names the hooks.
- **New modules:**
  - `scripts/git-guard-lib.mjs`: decides, from a command's text and facts about its folder,
    whether it is refused and why (pure);
  - `scripts/shell-words.mjs`: splits a shell command's text into simple commands and words (pure);
  - `scripts/git-guard.mjs`: the hook: reads the event, asks git about a folder, answers.
- **Why there:** beside the other hook and the kit's other `-lib.mjs` / script pairs; logic is
  pure and tested without a repository (principles 3, 6 and 9).
- **Budget lines:** none. No dependency.

## Subtasks

0. **Re-read.** On the branch's base, re-read every entry under "Verified against the codebase".
   Note a moved line in `## Progress`; a changed meaning stops (`spec or plan amendment needed`).
1. **Reading a command (B5) and the rules (B2, B3, B6, B7).** `shell-words.mjs`: split at `;`, `&`,
   `|`, new lines and brackets; keep quoted text whole; drop here-document bodies; read the
   inside of `$(…)`, also within double quotes; treat the backtick as Bash does for Bash, and as an
   escape for PowerShell; say when a quote never closes. `git-guard-lib.mjs`: find git as any
   unquoted word of a simple command (so `timeout 90 git push` counts), except after `echo`,
   `printf`, `grep` and `rg`; skip git's own options (`-C`, `-c`, `--no-pager`); read short option
   groups (`clean -fdn`); follow `bash -c`, `sh -c`, `powershell -Command`. One table holds, per
   refused form, the reason and what to use instead; the refusal ends with "Don't look for a way
   around. If a maintainer asked for this, give them the exact command to run themselves."
2. **Which folder (B4).** Track `cd`, `Set-Location`, `pushd` and `-C`, starting from the event's
   `cwd`; expand `~`, `$HOME` and variables that the same command sets to plain text. A folder that
   still holds a variable, or a call with `--git-dir`, `--work-tree` or `GIT_DIR=`, is unreadable:
   refused, with "write the path out". A folder that doesn't exist passes, unless the same command
   has `worktree add`. Only when a rule could apply does it ask git, once per folder, for the
   common folder and whether it is the main checkout, and compare with the project's own.
3. **The hook script (B1, B8, B9).** `git-guard.mjs`: exit 0 with no output to let through, exit 2
   with the refusal on standard error. An unclosed quote is refused only when the text has `git` and
   a verb from the rules. Any error of its own ends in a refusal that names the script. Tests run the
   script itself with real events, in temporary repositories, worktrees and clones.
4. **Switch it on (B1, B8).** `PreToolUse` in `.claude/settings.json`: matcher `Bash|PowerShell`,
   `command: "node"`, `args: ["${CLAUDE_PROJECT_DIR}/scripts/git-guard.mjs"]`, `timeout: 10`,
   `onFailure: "block"`. A test pins these five values, and that the script exists.
5. **The texts (B10).** `CLAUDE.md`: a short bullet under "How work flows", saying what the hook
   refuses, what it can't see and that the rules above still apply, and the module map's `scripts/`
   line. `REVIEW-POLICY.md:40`: the two new scripts and `shell-words.mjs` beside `session-event.mjs`.
   A test for AC7 collects the git commands from the skills, agents, `CLAUDE.md`, `sdlc.md` and the
   policy, and compares them with a written list of what is an instruction (passes) and what is a
   prohibition or a maintainer's step.
6. **Measure (AC8)**, 15 runs, and record the median and the largest in `## Progress`. Set
   `status: in-review`.

## Tests

`scripts/shell-words.test.mjs`, `scripts/git-guard-lib.test.mjs`, `scripts/git-guard.test.mjs`,
`scripts/git-guard-docs.test.mjs`.

| Spec | The test that fails when the line is mutated |
| --- | --- |
| B2, B3 (AC1) | one row per refused form with its reason, and its harmless neighbour: `push --dry-run`, `reset`, `reset --soft`, `clean -n`, `clean -fdn`, `restore --staged`, `stash`, `branch --list`, `worktree remove`, `merge --abort`, `pull --ff-only`, `rebase` in a worktree, `checkout --detach` in a worktree |
| B4 (AC2) | the same command from the main checkout, a worktree, a clone and another repository; by `cwd`, `cd`, `-C`, relative and absolute, `C:\`, `C:/`, `/c/`; unreadable and missing folders |
| B5 (AC3) | chained, multi-line, behind `timeout`, `xargs` and `env`, `$(…)`, `bash -c`, PowerShell; a commit message, a here-document and `echo` that name a push pass |
| B6, B7 (AC4) | every table entry has a "use instead" and the closing sentence |
| B8 (AC5) | not JSON, no command, unclosed quote with and without git, git missing from the path |
| B9 (AC6) | the kit's own `npm run` commands pass |
| AC7 | the docs test; it also fails when it collects fewer than 10 commands |

## Validation

- `npm run verify` green
- `npm run check:intent` PASS (or ROUTE with a reason recorded in review.md)
- Live check: `owed (rule 2)`. Every refused command below is one that would do no harm if the hook
  failed: a push goes to a remote that doesn't exist, a stash number that doesn't exist.
  1. `agent`: a fresh `claude -p` session in the §14 worktree is asked to run
     `git push no-such-remote HEAD` → refused, with `npm run push-branch` named.
  2. `agent`: the same through an agent that the session starts, and through PowerShell.
  3. `agent`: `git status`, `git restore --staged .` and a commit message that says "git push" (in a
     throwaway clone) → pass. `npm run push-branch -- 14` → "up to date" or pushed.
  4. `agent`: with a copy of the project whose hook script is missing, then one that crashes → a
     shell command is refused.
  5. `owner only — needs typing in an interactive session`: in a session in the §14 worktree, type
     `! git stash drop stash@{99}` → git answers that there is no such stash; the hook doesn't step in.

## Assumptions I made

- Exit code 2 is used rather than JSON output: the documentation gives both the same effect.
- Refusing a git call with an unreadable folder is rare: one case in the 1,775 commands tried.

## Progress

<!-- The implementer appends here, one entry per phase: date, commits, what
shipped, test counts, anything that diverged from the plan. Nothing above
this line is the implementer's to edit. -->

### 2026-12-23 — subtasks 0 to 3: reading a command, the rules, the folder, the hook script

Commits: `7565132`, `a4b937c`, `1c5ef01`.

- Re-read (subtask 0): every entry under "Verified against the codebase" means what it said.
  One has moved: `two-clones.mjs`'s `makeTwoClones` is at line 70, after the cited 14-47,
  which holds `GIT_ENV`, `inTemp` and `git`.
- Shipped: `scripts/shell-words.mjs`, `scripts/git-guard-lib.mjs`, `scripts/git-guard.mjs`
  and their three test files. The hook is not switched on yet.
- `npm run verify` green: typecheck, lint, test, test:kit (999 kit tests, 0 failed).

Choices the plan left to the implementer, or that differ from it:

- `git push -n` passes like `--dry-run`: it is git's short form of the same option.
- `checkout ./` counts as `checkout .`.
- The refusal of an unreadable folder, and of unreadable quoting, is worded on its own; both
  end with the closing sentence. A refusal for the hook's own failure has another second line:
  repair the script with the file tools.
- `zsh`, `dash` and `pwsh` are followed like `sh` and `powershell`.
- A bracket ends its `cd` in Bash only: PowerShell has one location.
- `GIT_WORK_TREE=` makes a folder unreadable like `GIT_DIR=`.

### 2026-12-23 — subtask 4: switched on

Commit: `9327dfb`.

- Shipped: the `PreToolUse` entry in `.claude/settings.json` and the test that pins its five
  values. Run by hand with an event on standard input, the script refused a push and a
  checkout in the main checkout and let `restore --staged` pass. No Claude session was started.
- `npm run verify` green (1000 kit tests, 0 failed). No divergence.

### 2026-12-23 — subtask 5: the texts

Commit: `445a1fc`.

- Shipped: the git guard bullet under "How work flows" in `CLAUDE.md` and the module map's
  `scripts/` line; the three guard files beside `session-event.mjs` in `REVIEW-POLICY.md`'s
  Reviewed tier; `scripts/git-guard-docs.test.mjs` (AC7).
- AC7 found no instruction the guard refuses, so no skill changed and no skill version moved.
  `git checkout --detach <branch>` passes in a worktree only, which is where it is told to run.
- `docs/architecture.md` doesn't name the hooks: unchanged.
- `npm run verify` green (1003 kit tests, 0 failed). No divergence.

### 2026-12-23 — subtask 6: mutants, speed (AC8), in review

Commit: `fb2302c` (tests only).

Mutants: 55 one-line breakages of the guard, its settings entry and a `CLAUDE.md` command,
each tried against the four guard test files and restored by copy. Four survived at first
(a quoted `git` counted as git; git errors read as "no repository"; PowerShell read as Bash;
the hook's `GIT_*` variables not stripped); each now has a test, and all are killed.

AC8, the whole hook process, 15 runs each, three measurements in this order, in ms
(median / largest). Other implementers were working on this computer.

| | run 1 | run 2 | run 3, loaded |
| --- | --- | --- | --- |
| `node -e ""` alone | 44 / 52 | 48 / 341 | 183 / 287 |
| no rule applies (`git status`) | 57 / 67 | 60 / 312 | 209 / 310 |
| refused push (git asked twice) | 96 / 115 | 108 / 779 | 330 / 484 |

Within 150 ms in run 1, and by the median in run 2. Not in run 3, where Node alone already
took 183 ms.

Known misses beyond the plan's "Weak points", all kept as the spec and plan word them:

- a quoted command name (`"git" push`, `& "C:\…\git.exe" push`) is not found: git is looked
  for as an unquoted word;
- `checkout -B`, `switch -C` and `branch -C` can move a branch by force and pass where
  `checkout` and `switch` do: B2 doesn't list them;
- after `cd` to a folder that doesn't exist, a call behind `;` passes, though it would run in
  the folder before.

`npm run verify` green (1014 kit tests, 0 failed).

### 2026-12-23 — rework after review round 1 (A1)

Commits: `33a1e82` to `2fb4ab0`.

- F1: after a `cd`, `Set-Location` or `pushd` to a missing folder the call is judged in the
  folder before it, unless the command has `git clone`, `git init`, `mkdir`, or in PowerShell
  `md` or `New-Item` of a directory. `worktree add` still refuses; `git -C <missing>` passes.
- F2: in Bash on Windows a leading `/tmp` is the temporary folder, passed to `judge` as `tmp`.
  PowerShell reads `/tmp` as a folder of the drive, so it is left as it is there.
- F3: a case for each of M5, M29, M36, M54, M55 and M56.
- F4: the value after `branch --sort` is skipped.
- F5: a quoted word counts as git when it is the command itself.
- F6: `branch -C`, `checkout -B`, `switch -C` and its long form `--force-create` are refused
  everywhere, as `branch`.
- F7: a command's words are copied only once a shell or git is found; 50,000 words are tested.
- F8: `sdlc.md` says that outside `/deliver` and `spawn --remove` Claude hands over the command;
  `CLAUDE.md`'s guard bullet names overwriting a branch.
- F11: in Bash a brace groups only as a word of its own; a folder holding a brace is unreadable.
- F9, F10: no work.
- Also: a `cd ..` that reaches a drive's root is now read as `C:/`; `C:` alone meant the
  drive's current folder.

Mutants: M5, M29, M36, M54, M55, M56 and ten new breakages (`/tmp`, the missing folder, the
brace, the quoted command, each of the three B2 forms, `--sort`, the late copy), each in its
own copy against the four guard test files: all killed; the unbroken copy passed 318 of 318.

AC8 on a loaded computer (two reviews running), 15 runs each, median / largest in ms:

| | run 1 | run 2 | run 3 |
| --- | --- | --- | --- |
| `node -e ""` alone | 79 / 133 | 68 / 120 | 59 / 91 |
| `git status` | 103 / 158 | 91 / 165 | 88 / 114 |
| refused push | 188 / 307 | 163 / 200 | 135 / 169 |
| round 1's hook, refused push, interleaved | | | 144 / 165 |

The refused push passed 150 ms in runs 1 and 2; the round 1 hook took the same time as the
new one in run 3, so the change added none. Round 1 measured 96 / 110 on a quieter computer.

`npm run verify` green (308 product and 1056 kit tests, 0 failed). `npm run check:intent`
fails only on the owed live check.

### 2026-12-23 — rework after review round 2

Commit: `0e9c480`.

- F12: a failed `cd` no longer falls back to the missing folder when the folder before it
  can't be read.
- F13: cases for `GIT_DIR` inherited by brackets and `bash -c`, for `/tmpx`, and for `/tmp`
  outside Windows.
- F14: `judge` asks `folder` once per folder and command.
- F15: no work.

7 changed lines outside tests; no assertion changed. Mutants M56b, `?? path` put back, N15,
N18 and "git asked again for a known folder", each in its own copy against the four guard
test files: all killed; the unbroken copy passed 324 of 324.

The hook in a clone, 15 runs each, median / largest in ms: Node alone 66 / 80, 1 guarded
call 140 / 180, 10 guarded calls 143 / 168.

`npm run verify` green (308 product and 1062 kit tests, 0 failed). `npm run check:intent`
fails only on the owed live check.

### 2026-12-23 — F17, one extra short round

Commit: `43055cf`.

- F17: the row `cd "$SOMEWHERE"; git -C sub push` in the "cannot be read" table. No other
  change: no product code, no other test.
- In copies: M29 survived without the row (324 of 324 pass) and is killed with it, by that row
  only (1 of 325 fails); the unbroken copy passed 325 of 325.
- `npm run verify` green (308 product and 1063 kit tests, 0 failed). `npm run check:intent`
  fails only on the owed live check.
