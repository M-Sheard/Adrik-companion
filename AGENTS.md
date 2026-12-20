# Adrik Companion

This repository is the **platform workbench**: https://github.com/M-Sheard/Adrik-companion

The frozen table app is a separate repository: https://github.com/M-Sheard/Adrik-table

## Start of every task or session

Before any other work, read:

1. [docs/ai-communication/PROTOCOL.md](docs/ai-communication/PROTOCOL.md)
2. [docs/ai-communication/NEXT-TASK.md](docs/ai-communication/NEXT-TASK.md)

Check the task status first.

- Implement only a task marked `READY`, or continue the same task if it is already `IN_PROGRESS` for this session.
- Stop when the status is `AWAITING_REVIEW`, `BLOCKED`, or `NO_ACTIVE_TASK`.
- Implement only the authorised scope on the branch named in the task.
- After the completed work is pushed, update [docs/ai-communication/CURSOR-REPORT.md](docs/ai-communication/CURSOR-REPORT.md), set the task status to `AWAITING_REVIEW`, push that update, and stop for ChatGPT review.

Do not rely on a later chat message to remember this step.

## Table edition (Adrik-table)

Frozen PWA for real game nights. Multiple characters on the device. No accounts, no cloud, no campaigns.

- App slug: `adrik-table`
- Do not add authentication, Supabase, campaigns, or shared combat there
- Only change it if Marc asks for a bugfix to the table app

## This repository (Adrik-companion)

Continuing work toward the multi-user campaign platform.

- Publish folder: `.`
- App slug: `adrik-companion`
- Do not treat this as the game-night app
- Do not merge table-edition freezes back in unless Marc asks
- Read [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md), [PROJECT_STATUS.md](PROJECT_STATUS.md), and [docs/PRODUCT-ROADMAP.md](docs/PRODUCT-ROADMAP.md) before changing code
- The application is becoming a general-purpose D&D 5e character companion. Do not invent a new application name. Adrik Frostbeard is a regression fixture and a future import test case, not the default character.
- Current authorised branch: `feature/complete-2014-class-system`
- After an agreed, tested task: commit, then push that feature branch to the companion GitHub remote. In this checkout: `git push origin feature/complete-2014-class-system`. If a `github` remote is also configured, also run `git push github feature/complete-2014-class-system`.
- Never push to or modify `main`
- Never merge automatically
- Never force-push
- Never discard existing user changes
- Do not commit or push unfinished, untested, or destructive work
- Do not add features or architecture without Marc’s agreement
- `git config core.hooksPath .githooks` — the pre-push hook refuses Adrik-table URLs
