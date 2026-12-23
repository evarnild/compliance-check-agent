<!-- generated-by: compliance-check-agent/spec@0.5.0 -->
# §15 spec — Check for secrets and vulnerable dependencies in `npm run verify`

Accepted intent: [intent.md](intent.md)

Written against `main` at `1629f9b`. §3 is being built and adds dependencies; §14 is at
its spec and changes no script named here. The behaviours are written as if every
recommendation below is taken; a line that depends on one is marked *(Q<n>)*.

The spec decides **what** gets built. It does not repeat existing sources: it points
at them and records the decisions that have no other home.

## Decisions

What you decide: nothing open; Q1 to Q3 are answered below.

### Open questions

**Q1. What looks for secrets?** (B2)
a) our own short list of key formats, in the kit · b) `secretlint`, an npm package with a maintained list; it brings 27 packages · c) `gitleaks`, a separate program with the longest list, to install on each computer
Recommend a: it needs no dependency, so it also works before a push from a fresh worktree, and it covers Voyage keys, which neither `secretlint`'s standard rules nor GitHub's own list mention. It knows fewer formats; GitHub's push protection covers many of the others. → taken: a

**Q2. When does a vulnerable dependency fail `verify`?** (B6)
a) when the change itself brings it in, from severity "high" up; anything else is a clear warning · b) always, from "high" up · c) never, warnings only
Recommend a: b would let a vulnerability published overnight stop a delivery that has nothing to do with it. The cost of a is that somebody has to act on the warnings. → taken: a

**Q3. Who may accept a finding, so that it no longer fails?** (B8)
a) only you: an agent stops and asks, and your words go into the record · b) an agent may, with a reason, and the review looks at it
Recommend a: otherwise an agent could wave its own key through, and the branch is pushed before the review. It should be rare, because test keys are put together from pieces and don't match. → taken: a

### Weak points

- **A list finds only what it knows.** A password with no recognisable form is missed, unless
  it is assigned to a name such as `password` or `api_key`.
- **The Voyage format is from memory** (`pa-` and a long string). Their documentation doesn't
  state it. You could confirm that your key starts with `pa-`; please don't paste it here.
- **It isn't a gate on GitHub.** Anything pushed without `push-branch` or `deliver` isn't
  checked, for example a push from your own terminal.
- **`npm audit` knows published problems only.** It says nothing about a package that was
  taken over yesterday.

### Answers and amendments

- 2026-12-23T10:06Z eric@laptop-ddhcbne9: "yes, all recommended, record spec_accepted for §14 and §15" — Q1 a, Q2 a, Q3 a
- **A1.** 2026-12-23T10:23Z eric@laptop-ddhcbne9: "/auto 15, count address passwords from 3 characters", in answer to the
  build's stop: a one-letter stand-in password in the product's own tests was a finding, while AC8
  accepts four values and no others. B2 changed.
- **A2.** 2026-12-23T11:10Z eric@laptop-ddhcbne9: "/auto 15, all recommended", in answer to review round 1
  (F6 a, F7 a, F8 a, F13 a). B1: UTF-16 files. B2: more ways to write an assignment. B6: what
  the change is compared with. B8: a date in the future.
- **A3.** 2026-12-23T11:15Z eric@laptop-ddhcbne9: "/auto 15, both a", in answer to the rework's stop: the
  wider rule read inline code in Markdown, and a lookup such as `env[…]`, as secrets. B2 changed.
- **A4.** 2026-12-23T12:06Z eric@laptop-ddhcbne9: "/auto 15, a", in answer to review round 2 (F28): the names of
  variables and types counted as secrets. B2 changed.

## Sources that apply

Kit tooling:

| Source | What it settles |
| --- | --- |
| `CLAUDE.md` → "Conventions that already apply" | "No secret, token or real user data is committed, including in fixtures and logs." |
| `CLAUDE.md` → "Commands" | "Keep it one command"; "The kit needs Node ≥ 22 and nothing else" |
| `scripts/verify-lib.mjs` `CHECKS` | the four checks, run side by side, each an npm script |
| `scripts/push-branch.mjs`, `scripts/deliver.mjs` `push` | the two places that push |
| [GitHub's supported patterns](https://docs.github.com/en/code-security/secret-scanning/introduction/supported-secret-scanning-patterns) | Anthropic keys are covered; Voyage isn't listed |

What I tried on this repository, on 2026-12-23:

| Trial | Time | Result |
| --- | --- | --- |
| our own list, over the whole history | 0.6 s | 15 hits, all known: the development password and made-up test addresses |
| `secretlint`, over the 210 current files | 0.9 s | 7 hits, all made-up PostgreSQL addresses |
| `npm audit`, with and without a connection | 1.7 s, 1.4 s | 0 vulnerabilities; without one it exits 1, like a real finding |

## Behaviour

**Secrets**

- **B1.** `npm run check:secrets` is a new check in `npm run verify`. It reads the files Git
  tracks, new files that Git doesn't ignore, and every commit of this branch that isn't on
  `origin` yet, with its message. So a key that was added and removed again is found. Without
  a remote, it reads the branch's whole history. Binary files are skipped; a file that starts with a UTF-16 mark is
  read as text *(A2)*.
- **B2.** It looks for *(Q1)*: keys of Anthropic, Voyage AI, OpenAI, GitHub, AWS, Google, Slack
  and npm; private key blocks; signed web tokens; a web or database address with a password of
  3 characters or more in it *(A1)*; and a literal text of 12 characters or more assigned to a name like `api_key`, `secret`,
  `token` or `password`. That holds with and without quotes, in either case, inline as in
  `NAME=value command`, in JSON inside JSON, and as a fallback after `||` or `??`. An unquoted
  value that is code doesn't count: one that holds `(`, or starts with a name and a dot *(A2)*
  or a name and `[` *(A3)*. Nor does a text in backticks that starts with a space or a comma *(A3)*.
  In a TypeScript or JavaScript file (`.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`,
  `.cjs`) no unquoted value counts: there it is always code *(A4)*. Values in quotes and the
  keys' own forms count there as everywhere.
- **B3.** A finding fails the check. It shows the file and line, or the commit, the kind, and
  a short fingerprint. It never shows the value or any part of it, on any path, errors
  included.
- **B4.** `npm run push-branch` and `npm run deliver` run the same check on the commits they
  are about to send, and push nothing when it finds something or can't run. The message says
  what to do: take it out of the unpushed commits; and if it was ever pushed, revoke the key
  first.

**Dependencies**

- **B5.** `npm run check:dependencies` is a new check in `npm run verify`. It asks npm about
  the versions in `package-lock.json`, development tools included, and lists each vulnerable
  package with its severity and the version that fixes it, if there is one.
- **B6.** It fails *(Q2)* for a vulnerability of severity "high" or "critical" in a package
  version that the change adds: one that isn't in the lockfile of the commit where the branch
  left `main` *(A2)*, or of `origin/main` (on `main`). Every other vulnerability is a warning.
- **B7.** When npm can't be reached, or its answer can't be read, the check says "not
  checked". That is a warning if the lockfile is unchanged, and a failure if it changed.

**Both**

- **B8.** Accepted findings are in one file, `accepted-findings.json` *(Q3)*. A secret is
  listed by kind and fingerprint, a vulnerability by its public number and package, each with
  a reason, the date and who accepted it. An accepted vulnerability counts again after 90
  days. A malformed entry fails the check, and so does a date in the future *(A2)*.
- **B9.** `verify` runs its six checks side by side. Its closing list shows warnings beside
  the result, for example `PASS check:dependencies (2 warnings)`, so that a green run doesn't
  hide them.
- **B10.** The file of accepted findings and the two checks are on the Reviewed tier. Pass 8 of
  the review names the checks, and still asks a reader to look for what they can't find.

## Interpretations

- **"About to be committed"** (intent): any file that Git doesn't ignore. `.env*` files are
  ignored, so your keys there are neither read nor reported.
- **"Vulnerable"**: what `npm audit` reports. Its exit code can't tell a finding from a failed
  connection, so the check reads the answer itself.
- **The fingerprint** is the start of the value's SHA-256 hash. It can be published for a
  random key. For a guessable password it could be guessed back, so the refusal advises
  changing the password rather than accepting it.

## Acceptance criteria

- **AC1 (B2):** each kind is found, and near misses pass: `risk-management-summary`, a hash in
  the lockfile, `$PASSWORD` in an address. Test: a table; every key is made up and put together
  from pieces in the test.
- **AC2 (B1):** a key is found in a tracked file, a new file, a commit message, and a commit
  that a later one undoes; not in an ignored file, nor in a commit already on `origin`. Test:
  real repositories in a temporary folder.
- **AC3 (B3):** the made-up value and its parts appear nowhere in the output. Test.
- **AC4 (B4):** `push-branch` and `deliver` push nothing when a secret is in an unpushed commit,
  or when the check breaks. Test: a temporary remote, whose state stays the same.
- **AC5 (B5 to B7):** each combination of severity, new or old package, and connection gives
  the stated result. Test: recorded npm answers; the tests never call npm.
- **AC6 (B8):** an accepted finding passes, an expired one doesn't, a malformed file fails. Test.
- **AC7 (B9):** the closing list shows the warning count. Test.
- **AC8:** the check passes on this repository as it is, with four values accepted: the development
  password `cca-dev-only`, and `FAKEPW`, `hunter2` and `p%40ss` from tests and reviews. Accepting
  this spec accepts these four, and no others.
- **AC9 (speed):** each check takes under 5 seconds on this computer, so `verify` takes no
  longer than its slowest check does today.
- **AC10:** one real run against npm, by the coordinator, with its output in the review.

## Non-functional

- **Git safety:** the checks only read. Tests use temporary repositories and remotes.
- **Data:** npm receives package names and versions, nothing else. File content stays here.
- **Records others read:** `verify`'s closing list, which the reviewer and `deliver` quote. The
  existing lines keep their form.
- **Size and lint:** pure rules in `-lib.mjs` files, as in the kit's other scripts. No
  dependency.
- **Same words in several files:** the texts that say "four checks" change together.
- **Skill versions:** the plan names any skill whose text changes.

## Out of scope

- Revoking or rotating keys, rewriting pushed history, updating dependencies.
- Personal data, licences and faults in our own code.
- GitHub's settings. They are yours, and I recommend switching on secret scanning, push
  protection and Dependabot alerts there as a second net.

## Assumptions I made

- Development tools count like the product's own dependencies: they run on your computer,
  beside your keys.
- A warning needs no action by itself. Whoever sees one reports it to you.
- Old commits on `origin` aren't searched again. Today's trial covered them, and what is
  public can't be called back.
