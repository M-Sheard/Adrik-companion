# Next task

**Owner:** ChatGPT

| Field | Value |
| --- | --- |
| Task ID | `COMP-001` |
| Status | `READY` |
| Target branch | `feature/complete-2014-class-system` |
| Repository | `M-Sheard/Adrik-companion` |

This task text was prepared by ChatGPT. Marc asked Cursor to write it into this file because ChatGPT's GitHub integration could not update `NEXT-TASK.md`.

## Authorised work

1. Implement the complete Companion System:
   - Original 2014 Find Familiar.
   - Original 2014 Pact of the Chain.
   - Original 2014 Beast Master.
   - Homebrew Familiar creation available to any character, regardless of class.
   - Custom creature creation, statistics, abilities and DM-defined rules.
   - Shared interface, persistence and backup/restore.
2. Implement the Customisable Character Sheet:
   - Rearrange sections.
   - Independently show, hide and collapse sections.
   - Save layouts per character.
   - Global defaults for new characters.
   - Reset layout options.
   - Android-friendly customisation interface.

## Development order

Complete and test the Companion System first, then implement the Customisable Character Sheet.

## Safeguards

- Preserve existing 2014 functionality and character data.
- Do not change the five main navigation tabs.
- Keep official and homebrew mechanics separate.
- Work only on `feature/complete-2014-class-system`.
- Do not modify `main` or Adrik-table.
- Do not start 2024 rules or beta packaging.
- Run regression tests and build a fresh APK.
- Update `CURSOR-REPORT.md` with actual results.
- Stop at `AWAITING_REVIEW` for ChatGPT review.

## Prohibited actions

- Do not merge, release, or force-push.
- Do not discard existing user changes.
- Do not begin implementation until this `READY` task has been reviewed as the authorised next task.

## Status history

- `COMM-001` was pushed for review and left at `AWAITING_REVIEW`.
- `COMP-001` was written as `READY` from ChatGPT's prepared task, at Marc's request, because ChatGPT could not update this file.
- Implementation has not started. Cursor must stop after this file is pushed and wait for review.
