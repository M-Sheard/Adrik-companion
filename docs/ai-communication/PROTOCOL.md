# ChatGPT–Cursor Git communication protocol

GitHub repository `M-Sheard/Adrik-companion` is the communication channel between ChatGPT and Cursor.

ChatGPT writes authorised work in [`NEXT-TASK.md`](NEXT-TASK.md). Cursor writes results in [`CURSOR-REPORT.md`](CURSOR-REPORT.md). ChatGPT reviews the committed source, tests, and reports on GitHub, then updates `NEXT-TASK.md`.

This protocol does not authorise merges, releases, or work on `main` or Adrik-table.

## Files and ownership

| File | Owner | Purpose |
| --- | --- | --- |
| `docs/ai-communication/NEXT-TASK.md` | ChatGPT | Current authorised task, task ID, status, target branch, scope, acceptance criteria, and prohibited actions |
| `docs/ai-communication/CURSOR-REPORT.md` | Cursor | Implementation results, files changed, commit SHAs, tests actually run, build results, Android testing, outstanding issues, and limitations |
| `docs/ai-communication/PROTOCOL.md` | Shared | This process |

Cursor may change `NEXT-TASK.md` only to set status `IN_PROGRESS` when starting a `READY` task, `AWAITING_REVIEW` after the completed work is pushed, or `BLOCKED` when the task cannot safely proceed. Cursor must not rewrite the authorised scope, acceptance criteria, or prohibited actions.

ChatGPT owns every other change to `NEXT-TASK.md`, including corrections, the next task, and `NO_ACTIVE_TASK`.

## Status values

| Status | Meaning | Cursor action |
| --- | --- | --- |
| `READY` | Authorised to start | Implement only this task |
| `IN_PROGRESS` | Currently being implemented | Continue only this task |
| `AWAITING_REVIEW` | Pushed and awaiting ChatGPT | Stop |
| `BLOCKED` | Cannot safely proceed | Stop |
| `NO_ACTIVE_TASK` | Nothing currently authorised | Stop |

Use a unique task ID for each successive instruction. Do not reuse an ID for a different task.

## Cursor responsibilities

At the beginning of every new task or agent session, Cursor must:

1. Read `docs/ai-communication/NEXT-TASK.md`.
2. Check the task status before doing anything else.
3. Implement only a task marked `READY`, or continue the same task if it is already `IN_PROGRESS` for this session.
4. Stop immediately when the status is `AWAITING_REVIEW`, `BLOCKED`, or `NO_ACTIVE_TASK`.
5. Set the status to `IN_PROGRESS` before changing other files.
6. Implement only the authorised scope on the branch named in the task.
7. Run the tests the task specifies and inspect the diff.
8. Commit the completed work and push it to the specified feature branch.
9. Update `CURSOR-REPORT.md` with actual results.
10. Change the task status to `AWAITING_REVIEW`.
11. Commit and push that report and status update to the same feature branch.
12. Stop and wait for ChatGPT's review before starting another implementation task.

If `NEXT-TASK.md` is missing, unreadable, or names a branch other than the checked-out authorised feature branch, stop and report `BLOCKED` rather than guessing.

## ChatGPT responsibilities

ChatGPT will:

1. Read the task and Cursor report from GitHub.
2. Inspect the actual committed source, tests, and changes.
3. Identify defects, missing tests, and architectural problems.
4. Update `NEXT-TASK.md` with corrections or the next authorised task.
5. Mark the task `NO_ACTIVE_TASK` when no further work is authorised.

## Branch and safety rules

The authorised branch for the current class-system work is `feature/complete-2014-class-system`.

- Never push to or modify `main`.
- Never merge automatically.
- Never modify Adrik-table.
- Never force-push.
- Never discard existing user changes.
- Push the named feature branch. Do not substitute `main`.

This checkout may have two remotes:

- `github` → `https://github.com/M-Sheard/Adrik-companion.git`, ChatGPT's source of truth
- `origin` → the remote configured for this workspace

After completed work, push the feature branch to every companion remote that points at `M-Sheard/Adrik-companion`. In the current cloud checkout, `origin` is that GitHub repository, so the push is:

```bash
git push origin feature/complete-2014-class-system
```

If a `github` remote is also present, also run:

```bash
git push github feature/complete-2014-class-system
```

Before pushing, confirm `git remote -v` includes `github.com/M-Sheard/Adrik-companion` and does not include `Adrik-table`.

## Report contents

`CURSOR-REPORT.md` must record what actually happened:

- Task ID and final status
- Start and end commit SHAs
- Files created or modified
- Tests and checks actually run, with exact results
- Build and Android results, including checks that were not run
- Outstanding issues and limitations
- Push destination

Do not claim a check passed if it was not run.
