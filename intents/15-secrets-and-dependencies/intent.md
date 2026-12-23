<!-- generated-by: compliance-check-agent/intent@0.5.0 -->
# §15 — Check for secrets and vulnerable dependencies in `npm run verify`

**Type:** feature
**Originator:** Eric
**Source:** `docs/sdlc-grid.md` → "The two we move", 2; open since its first fill

## Problem

"No secret, token or real user data is committed, including in fixtures and logs"
(`CLAUDE.md`). Only a reader checks that: the reviewer, in pass 8. The same goes for a
dependency with a known security hole, which nobody looks for at all.

- **A review comes too late for a secret.** Since 2026-12-23 the repository is public
  on GitHub, and agents push an intent's branch while they build, before any review. A
  key in one of those commits is public within seconds. Deleting it afterwards doesn't
  help: it has to be revoked.
- **Real keys are about to be used.** §3 needs keys for Voyage AI and Anthropic, and
  writes reports and error messages that are committed.
- **Dependencies are growing.** There are 190 packages in the lockfile today, and §3
  adds more. Holes are found in versions that were fine when they were installed.

Nothing has gone wrong so far. A search of the history on 2026-12-23, before the first
push, found no key, and `npm audit` reports 0 known vulnerabilities today.

## Outcome

- `npm run verify` fails when a tracked or about-to-be-committed file holds something
  that looks like a secret. It names the file, the line and the kind, and never prints
  the secret.
- A secret in a commit is caught before `npm run push-branch` or `npm run deliver` sends
  that commit to GitHub.
- `npm run verify` reports dependencies with known vulnerabilities, and fails from an
  agreed severity up. It names the package, the severity and the version that fixes it.
- A finding that has been looked at and accepted can be recorded with its reason, so that
  it doesn't stop work again.

## Constraints

- **`verify` stays one command** and stays quick: it takes the time of its slowest check
  today, and should keep doing so.
- **It must be believable.** False alarms get ignored. The simple search of 2026-12-23
  already took the file name `risk-management-summary` for a key. The development
  database's password is in the repository on purpose and must pass.
- **It must not fail without a cause in the change.** New vulnerabilities are published
  every day, so yesterday's green commit can turn red overnight, in the middle of a
  delivery. The same happens when the computer is offline or npm's server is down.
- **Data:** `npm audit` sends the names and versions of the packages to npm's server. No
  file content may leave the computer.
- **Test data:** the check's own tests need things that look like keys. None may be real,
  and they must not set off the check, or GitHub's own scanner.
- **Dependencies:** the kit's scripts need only Node. A scanning tool from outside needs
  Eric's yes, and has to be installed on each computer.
- **Out of scope:** changing or rotating keys, rewriting history, personal data, licences,
  updating dependencies automatically, and faults in our own code.

## Type-specific questions

### Feature
- **Users:** agents, which need a clear message to act on; the reviewer; Eric, whose keys
  they are.
- **What exists today:** `scripts/verify-lib.mjs` runs four checks side by side: typecheck,
  lint, test and test:kit. `.gitignore` leaves out `.env*`. For public repositories GitHub
  offers its own secret scanning and dependency alerts, but only after a push.
- **Open design questions:**
  1. Our own small list of patterns, or an established tool such as gitleaks?
  2. What is searched: the files as they are now, or also every commit that isn't on
     GitHub yet? A key that was added and removed again is still in the history.
  3. Does a vulnerable dependency fail `verify` always, or only when the change touches the
     lockfile, with a warning otherwise?
  4. From which severity does it fail, and do development tools count like the product's own
     dependencies?
  5. What happens offline: fail, or pass with a clear warning?
  6. Where are accepted findings recorded, and do they expire?
  7. Should GitHub's own scanning and alerts be switched on as well? That is Eric's setting,
     and it costs nothing for a public repository.

## Assumptions I made

- **It is a feature:** it adds two checks to the command that everything depends on, and
  the rules for failing need a spec.
- **Checking before a push belongs to it,** although the request names only `verify`. With a
  public repository, a check that runs after the push protects little.
- **Nothing blocks it.** It touches the kit's scripts, not §3's code. §14 changes other
  scripts. If it's built before §3's keys are first used, it protects most.
