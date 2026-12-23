<!-- generated-by: compliance-check-agent/spec@0.5.0 -->
# §14 spec — Block unsafe git actions with a hook

Accepted intent: [intent.md](intent.md)

Written against `main` at `1629f9b`. §3 is being built and §15 is at its spec; all
three may edit `CLAUDE.md`, and nothing else is shared with §3. The behaviours are
written as if every recommendation below is taken; a line that depends on one is
marked *(Q<n>)*.

The spec decides **what** gets built. It does not repeat existing sources: it points
at them and records the decisions that have no other home.

## Decisions

What you decide: nothing open; Q1 and Q2 are answered below.

### Open questions

**Q1. How does something you explicitly ask for get through?** (B7)
a) the hook always refuses, and the agent gives you the exact command to run yourself, by typing `! <command>` in the session or in your own terminal · b) Claude Code asks you on screen each time, and you approve or refuse there
Recommend a: nothing waits for you. With b, a mistaken command stops an unattended run until you answer, and a prompt is easily approved by reflex. The cost of a is that you type or paste a command in the rare case, like the first push of `main`. → taken: a

**Q2. What happens when the hook itself breaks?** (B8)
a) shell commands are refused until it is repaired · b) they run unchecked, with a notice
Recommend a: with b, a broken hook looks like a working one. With a, the agent can still repair it with its file tools, and your own terminal isn't affected. → taken: a

### Weak points

- **It reads text, not intentions.** A git call inside a script, an alias or a variable
  isn't seen. That includes `npm run deliver`, which an agent could start without being
  asked: that rule stays a written one.
- **The hook can be edited** by the agents it guards. The review sees such a change, since
  both files are on the Reviewed tier; nothing stops it earlier.
- **The false-alarm figure comes from our own past.** I ran a draft of B2 to B5 over the
  1,775 shell commands agents have run in this project. It caught the one raw `git push`
  (the first push of `main`, which you had asked for). It also marked five commands in
  throwaway clones. B4 lets four of those through; the fifth depends on whether its folder
  can be read. The draft first missed that push, because it was written as
  `timeout 90 git push`: hence B5.
- **Not tested yet:** that a command you type with `!` skips the hook. The documentation says
  it runs "directly without going through Claude". The live check shows it.

### Answers and amendments

- 2026-12-23T10:06Z eric@laptop-ddhcbne9: "yes, all recommended, record spec_accepted for §14 and §15" — Q1 a, Q2 a
- **A1.** 2026-12-23T10:57Z eric@laptop-ddhcbne9: "/auto 14, all recommended", in answer to review round 1 (F1 a, F5 a, F6 a). B2: three
  more ways to overwrite a branch. B4: what a missing folder means. B5: git as a quoted program.

## Sources that apply

Kit tooling:

| Source | What it settles |
| --- | --- |
| `CLAUDE.md` → "How work flows" | "never forced, never `main`, never another branch, never a raw `git push`"; "**Never `git checkout` a branch in the main checkout.**" |
| `REVIEW-POLICY.md` → "Merging" | who may merge, push and delete, and when |
| `REVIEW-POLICY.md` → "Live checks", 2 | a change to `.claude/settings.json` owes a live check |
| `scripts/session-event.mjs` | the existing hooks: they only log, and always exit 0 |
| [Claude Code hooks](https://code.claude.com/docs/en/hooks.md) | a hook on `PreToolUse` can refuse a call, also inside subagents; "Match `Bash\|PowerShell` in hooks that inspect shell commands"; `onFailure: "block"` from version 2.1.295 (this computer has 2.1.356) |

## Behaviour

- **B1.** Before every Bash or PowerShell command of a Claude Code session in this project,
  and of the agents it starts, a hook reads the command. It refuses the ones below, and
  lets everything else through without a word.
- **B2. Refused in this repository, in every checkout and worktree:**
  - `git push`, except `--dry-run`;
  - discarding uncommitted work: `reset --hard` and `--merge`, `clean` (except a dry run),
    `restore` (except `--staged` alone), `checkout` with `--`, `.` or `--force`, `switch`
    with `--force` or `--discard-changes`;
  - `stash drop` and `stash clear`;
  - deleting, moving by force or renaming by force a branch (`branch -d`, `-D`, `-f`, `-M`),
    or overwriting one (`branch -C`, `checkout -B`, `switch -C`) *(A1)*;
  - `worktree remove --force`;
  - rewriting the store itself: `update-ref`, `filter-branch`, `reflog expire` and
    `reflog delete`.
- **B3. Refused as well in the main checkout:** `checkout` and `switch` in any form,
  `merge`, `rebase`, `cherry-pick`, and `pull` without `--ff-only`. Their `--abort` passes.
- **B4. Where it applies.** The hook works out the folder a git call acts on: the session's
  current folder, changed by `cd` and `-C` in the command. It applies when that folder
  belongs to this repository. Other repositories, clones included, are left alone. When the
  folder can't be read, for example because it is a variable, a command from B2 or B3 is
  refused, and the message says to write the path out. After a `cd` to a folder that doesn't
  exist, the call is judged in the folder before it, unless the same command also creates a
  folder (`git clone`, `git init`, `mkdir`) *(A1)*.
- **B5. Finding the git call.** It finds git calls in chained commands, over several lines,
  behind another program (`timeout 90 git push`), with options before the verb
  (`git -C <path> push`), and in the text given to `bash -c` or `powershell -Command`.
  Quoted text and here-documents don't count: a commit message may say "git push".
  A quoted git program counts when it is the command itself: `"C:/…/git.exe" push` *(A1)*.
- **B6. The refusal** is one or two lines: what was refused, what to use instead, and which
  rule says so. For example: `npm run push-branch -- <id>` for a push, `npm run deliver` on
  a maintainer's request for a merge, a copy of the file for `checkout --`.
- **B7. Your explicit request** *(Q1)*: the refusal tells the agent not to look for a way
  around, but to give you the command to run yourself. There is no switch, file or variable
  that an agent could set to pass.
- **B8. Failure** *(Q2)*: when the hook crashes, can't start or takes longer than 10
  seconds, the command is refused. A command whose quoting it can't follow is refused only
  if it contains `git` and a verb from B2 or B3.
- **B9.** The kit's own commands pass: `npm run push-branch`, `spawn`, `hold`, `deliver`.
  They run git themselves, after their own checks.
- **B10.** `CLAUDE.md` says that the hook exists, what it doesn't catch, and that the
  written rules still apply. The rules themselves keep their wording and place.

## Interpretations

- **"Delete an unmerged branch"** (intent): every branch deletion is refused. Git's own
  `-d` counts a branch as merged once it is on `origin`, even if it isn't in `main`.
- **"Merge into `main`"** (intent): a merge, rebase or cherry-pick in the main checkout. In
  a worktree a rebase on `main` stays possible: the policy asks for it when `main` moved.
- **`commit --amend`** passes: it loses no work, and `push-branch` rejects a rewritten
  commit that was already pushed.
- **`--no-verify`** passes: the repository has no git hooks to skip.

## Acceptance criteria

- **AC1 (B2, B3):** each refused form is refused, and its harmless neighbour passes
  (`restore --staged`, `clean -n`, `reset`, `branch --list`). Test: a table of cases.
- **AC2 (B4):** the same command is refused in the main checkout and a worktree, and passes
  in a clone and another repository. Test: real repositories in a temporary folder.
- **AC3 (B5):** each hidden form is found, and a commit message or here-document that names a
  refused command passes. Test: a table of cases.
- **AC4 (B6, B7):** every refusal names a command or says to ask the maintainer. Test.
- **AC5 (B8):** a broken script, invalid input and unreadable quoting give the stated result.
  Test; the crash and the missing script in the live check.
- **AC6 (B9):** the kit's own tests stay green, and the live check runs `push-branch`.
- **AC7:** every git command the kit's instructions tell an agent to run passes. Test: the
  list is written out from the skills, the agents and the policy.
- **AC8 (speed):** the hook adds no more than 150 ms per command on this computer, measured
  over 15 runs. Starting Node alone took 60 ms.
- **AC9 (B1):** live check, in a fresh session: one refusal for the session itself, one for
  an agent it starts, one in PowerShell, a harmless command that passes, and a command typed
  with `!` that isn't stopped. The pushes in it use `--dry-run` or a throwaway remote.

## Non-functional

- **Git safety:** the hook only reads. It runs no git command that changes anything. Its
  tests use temporary repositories, never this one or its remote.
- **Records others read:** none. A refused command isn't logged.
- **Size and lint:** the rules are pure functions in a `-lib.mjs` file, the hook script only
  reads and answers, as in the kit's other scripts. No dependency.
- **Same words in several files:** the rules' sentences are pinned by
  `push-rules-docs.test.mjs` and don't change.
- **Skill versions:** none, unless AC7 finds an instruction that the hook would refuse.

## Out of scope

- A git hook such as `pre-push`: it would stop you and `npm run deliver` too.
- Branch protection on GitHub, commands other than git, and changes to
  `~/.claude/settings.json`.
- The Codex agents. They have the written rules only; no Codex session has run here.

## Assumptions I made

- The hook works in every permission mode, since its refusal doesn't depend on what your
  own settings allow. The documentation says hooks run before the permission prompt.
- An already open session may need a restart before it uses the hook.
