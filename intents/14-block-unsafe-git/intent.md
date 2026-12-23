<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §14 — Block unsafe git actions with a hook

**Type:** feature
**Originator:** Eric
**Source:** `docs/sdlc-grid.md` → "The two we move", 1

## Problem

Agents work here for hours without a person watching. The rules that protect
`main`, GitHub and unfinished work are sentences they are asked to follow: "never
forced, never `main`, never another branch, never a raw `git push`", "Never `git
checkout` a branch in the main checkout" (`CLAUDE.md`). Nothing enforces them.

- One wrong command is enough. A forced push can wipe out work on GitHub, a raw
  `git merge` skips every check that `npm run deliver` makes, and a `git checkout`
  can silently discard an uncommitted change.
- Claude Code won't ask first. On this computer, Eric's own settings allow
  `git push`, `git branch` and `git checkout` with any arguments, in every project.
- It matters more since 2026-12-23, when the repository went to GitHub, publicly.
  A pushed mistake is visible at once, and may be copied before it is undone.

No agent has broken one of these rules so far, as far as the records show.

## Outcome

- In this repository, an agent's command that would do one of these is refused before
  it runs, and the refusal says which command to use instead:
  - push in any way other than `npm run push-branch`;
  - merge into `main` in any way other than `npm run deliver`;
  - switch branches in the main checkout;
  - discard uncommitted work, or delete an unmerged branch.
- This holds for the coordinator, for every agent it starts, and in every worktree.
- The kit's own commands, and everyday git such as `status`, `diff`, `commit` and
  `restore --staged`, work as before.

## Constraints

- **A safety net, not a wall.** It is there to catch mistakes. An agent set on getting
  around it could, for example from inside a script, and the documentation says so.
- **The written rules stay.** The hook repeats them in code; it replaces none. A rule
  has one home, so the refusals point to it.
- **People aren't blocked.** Eric's own terminal and editor are untouched.
- **A maintainer's explicit request still works.** Eric asked for the first push of
  `main` in conversation, and it was right to do it. A way through is needed that an
  agent can't open on its own.
- **It must not get in the way.** It runs before every shell command, so it has to be
  quick. A refusal of a harmless command costs more than time: it teaches agents to
  look for a way around.
- **Eric's own settings** (`~/.claude/settings.json`) are his: they are described here,
  never edited.
- **Review:** `.claude/settings.json` and its hook scripts are on the Reviewed tier, and
  a change to them owes a live check.
- **Out of scope:** GitHub's branch protection, blocking other dangerous commands such as
  deleting files, and a secret check (the grid's second move).

## Type-specific questions

### Feature
- **Users:** the coordinator and the agents it starts; Eric, who can leave a run alone.
- **What exists today:** the hooks in `.claude/settings.json` only log what sessions do.
  `npm run push-branch` and `npm run deliver` check their own conditions in code, but
  nothing makes an agent use them. Claude Code can run a hook before a tool call and
  refuse the call, and [its documentation](https://code.claude.com/docs/en/hooks) says
  that this also applies inside subagents.
- **Open design questions:**
  1. Exactly which commands are refused? Candidates beyond the outcome's list: `reset
     --hard`, `clean`, `stash drop`, `rebase`, `commit --amend`, `worktree remove`, and
     `--no-verify`.
  2. How does a maintainer's explicit request get through: a question that Eric answers
     on screen each time, or a command that Eric runs himself?
  3. What about commands that hide the git call: chained commands, `git -C <path>`,
     `bash -c`, PowerShell, an alias?
  4. When the hook itself fails or can't read a command, does it refuse or let through?
  5. How does it treat other repositories and throwaway clones, where reviewers work, and
     how does it know which checkout a command acts on?
  6. Should a git hook, such as `pre-push`, back it up? That would also stop scripts, and
     it would also stop Eric.
  7. Do the Codex agents need the same, and is that possible there?

## Assumptions I made

- **It is a feature,** not an adjustment: it adds a script that runs in every session,
  and what it refuses needs a spec.
- **It covers more than pushes.** The grid names push, merge and checkout. I added
  discarding uncommitted work and deleting unmerged branches, because they lose work in
  the same way.
- **Nothing blocks it,** and it can be built beside §3: they share no product code. Both
  may edit `CLAUDE.md`, so whichever merges second may need a small rebase.
