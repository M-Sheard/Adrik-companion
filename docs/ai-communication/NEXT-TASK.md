# Next task

**Owner:** ChatGPT

| Field | Value |
| --- | --- |
| Task ID | `COMM-001` |
| Status | `AWAITING_REVIEW` |
| Target branch | `feature/complete-2014-class-system` |
| Repository | `M-Sheard/Adrik-companion` |

## Authorised task

Establish the ChatGPT–Cursor Git communication protocol.

This task is documentation and workflow only. It does not authorise another application feature.

## Scope

- Create `docs/ai-communication/NEXT-TASK.md`, `CURSOR-REPORT.md`, and `PROTOCOL.md`.
- Define the communication process, responsibilities, and status values.
- Require Cursor to read this protocol at the beginning of every new task or session.
- Correct repository guidance that directs current development pushes to `main`.
- Keep current work on `feature/complete-2014-class-system`.

## Acceptance criteria

- The three communication files exist and describe the protocol.
- `AGENTS.md` tells Cursor to read `docs/ai-communication/NEXT-TASK.md` and `PROTOCOL.md` before starting work.
- Cursor implements only a `READY` task and stops on `AWAITING_REVIEW`, `BLOCKED`, or `NO_ACTIVE_TASK`.
- Push instructions name `feature/complete-2014-class-system` and do not direct pushes to `main`.
- No application source or behaviour changes.
- `CURSOR-REPORT.md` records the actual results.
- Work is committed and pushed only to `feature/complete-2014-class-system`.

## Prohibited actions

- Do not change application code.
- Do not push to or modify `main`.
- Do not merge, release, or force-push.
- Do not modify Adrik-table.
- Do not discard existing user changes.
- Do not start another implementation task after this one is pushed for review.

## Status history

- Created as `READY` for `COMM-001`.
- Set to `AWAITING_REVIEW` after the protocol files were committed and pushed for ChatGPT review.
