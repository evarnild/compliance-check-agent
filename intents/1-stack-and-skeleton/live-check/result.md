# Live check: intent 1, Stack and skeleton

Commit checked: `96378cafdbf495ade8fadb0a11a2067948168b74` (feat/1-stack-and-skeleton)
Date: 2026-12-22

Result: 10 of 10 `agent` steps pass; step 11 is not done (owner only).

| Step | Tag | Did | Saw | Result | Files |
|---|---|---|---|---|---|
| 1 | agent | In a fresh clone (`clone-a`): `setup:worktree`, `db:up`, `db:migrate`, `verify` | Exit 0 four times. `cca_clone_a_1daab314: applied 0001_vector, 0002_tables`. Verify ended with PASS typecheck, lint, test, test:kit (190 product tests, 712 kit tests). The server was already running, so `db:up` found it rather than creating it; step 4 covers creating the container. | pass | step-00-clones.txt, step-01-setup.txt |
| 2 | agent | `db:migrate` again | `cca_clone_a_1daab314: nothing to apply`, exit 0 | pass | step-02-migrate-again.txt |
| 3 | agent | Listed the databases before and after another `verify` (exit 0) | The same five names; `diff` empty; no `_test_` name | pass | step-03-verify-leaves-nothing.txt, step-03-before.txt, step-03-after.txt |
| 4 | agent | Checked that no other client was connected (0). Inserted a device, `db:down`, `db:up`, counted | `INSERT 0 1`; container removed, then created again and healthy; count `1` | pass | step-04-data-survives.txt, step-04-connections-before.txt |
| 5 | agent | `db:reset`, counted, listed the databases | Exit 0; `applied 0001_vector, 0002_tables`; count `0`; `cca_1_stack_and_skeleton_34bccac2` still listed (the only other `cca_` database) | pass | step-05-reset.txt |
| 6 | agent | `docker port compliance-check-agent-db-1` | Only `5432/tcp -> 127.0.0.1:5433` | pass | step-06-port.txt |
| 7 | agent | `verify` with `DATABASE_URL` on closed port 1 and the password FAKEPW | Exit 1; "Cannot reach PostgreSQL at 127.0.0.1:1 (ECONNREFUSED). Start it with `npm run db:up`."; FAIL test, the other three PASS; 0 lines contain FAKEPW | pass | step-07-verify-unreachable.txt |
| 8 | agent | `db:reset` with the same `DATABASE_URL` | "db:reset refuses while DATABASE_URL is set: it only drops this worktree's own database. Unset it first.", exit 1 | pass | step-08-reset-refused.txt |
| 9 | agent | `test:kit` in a second clone (`clone-b`) with no `node_modules`, there or in any parent folder | 712 pass, 0 fail, exit 0; still no `node_modules` afterwards | pass | step-09-kit-without-node-modules.txt |
| 10 | agent | Wrote `.env` with `COMPOSE_PROJECT_NAME=other-project` and `CCA_DB_PORT=6123`; `db:up`, `docker ps`, `docker compose ls -a`; deleted `.env` | Exit 0; no `other-project` container or project; database still on 127.0.0.1:5433. The server was already running at the time. | pass | step-10-dotenv.txt |
| 11 | owner only — machine state outside the repo | Nothing | Nothing | not done (owner only) | none |

Clean-up: the clone's database `cca_clone_a_1daab314` was dropped (step-99-drop.txt). The two clones are left in this folder.

To run again: `bash live-check.sh <output folder> <worktree> <commit> setup 1 2 3 4 5 6 8 7 9 10 drop`, with an output folder that holds no `clone-a` or `clone-b`. Step 4 stops the shared server.

## Coordinator's re-run

Steps 1, 2, 4, 5, 6, 8 and 10 again, with the same script in fresh clones at the same commit: every result as above (clone database `cca_clone_a_c9f9a1e1`, dropped). Step 10 was run with the server stopped first, so `db:up` created it while the `.env` was there: still 127.0.0.1:5433 and no `other-project`. For step 7 the saved output was searched for `FAKEPW`: 0 lines. The server was then started again from the worktree.
