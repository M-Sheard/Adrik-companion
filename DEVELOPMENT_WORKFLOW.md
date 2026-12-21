# Development workflow

This repository is the **active** Adrik project. ChatGPT designs and reviews. Cursor implements and tests. GitHub is the shared source of truth so ChatGPT can inspect committed code.

Do not start work from Adrik-table. Do not merge the two repositories.

## Roles

| Role | Who | Responsibility |
| --- | --- | --- |
| Architect, technical adviser, design authority, code reviewer | ChatGPT | Specifications, architecture, review of committed GitHub code |
| Implementation and testing | Cursor | Agreed tasks only: code, tests, local checks, commit, push to GitHub |
| Shared source of truth | GitHub [`M-Sheard/Adrik-companion`](https://github.com/M-Sheard/Adrik-companion) | Latest completed work ChatGPT can inspect |
| Product owner | Marc | Approves architecture, features, merges, and publishes |

Cursor must not make architectural decisions or add features without an agreed specification from Marc / ChatGPT.

## Repositories

| Repository | GitHub | Purpose | Status |
| --- | --- | --- | --- |
| **Adrik-companion** | https://github.com/M-Sheard/Adrik-companion | Campaign-platform workbench. All new development. | Active |
| **Adrik-table** | https://github.com/M-Sheard/Adrik-table | Frozen game-night PWA. Local characters only. No accounts, cloud, or campaigns. | Frozen |

Rules:

- Never merge the repositories.
- Never use Adrik-table as the development branch or test environment.
- Keep Adrik-table independent and usable.
- Do not add package, git submodule, or runtime dependencies between the repositories.
- Change Adrik-table only if Marc asks for a **bugfix to the table app**.
- Do not copy table-edition freezes back into this repo unless Marc asks.

Git tag `standalone-v1` in this repository marks the freeze point before the split.

## Cursor checkout

Current authorised development is the feature branch `feature/complete-2014-class-system`.

Do not push to or modify `main`. Do not merge automatically. Do not force-push. Do not discard existing user changes.

At the beginning of every new task or session, read [`docs/ai-communication/PROTOCOL.md`](docs/ai-communication/PROTOCOL.md) and [`docs/ai-communication/NEXT-TASK.md`](docs/ai-communication/NEXT-TASK.md) before doing anything else. Implement only a `READY` task. Stop when the status is `AWAITING_REVIEW`, `BLOCKED`, or `NO_ACTIVE_TASK`.

The documented companion remotes are:

- `github` → `https://github.com/M-Sheard/Adrik-companion.git` (**ChatGPT’s source of truth**)
- `origin` → the remote configured for this workspace

In the current cloud checkout, `origin` already points at `https://github.com/M-Sheard/Adrik-companion.git`, and a `github` remote may be absent. After every completed companion task, push the named feature branch to every companion remote that points at Adrik-companion:

```bash
git push origin feature/complete-2014-class-system
git push github feature/complete-2014-class-system
```

Run the `github` push only when that remote exists. Never replace the feature branch name with `main`.

Confirm you are in the companion checkout before pushing:

```bash
git remote -v
# Must include github.com/M-Sheard/Adrik-companion
# Must NOT include github.com/M-Sheard/Adrik-table
```

Adrik-table is a **separate directory** whose only remote is `https://github.com/M-Sheard/Adrik-table.git`. Companion has no Adrik-table remote, so `git push` from this repo cannot update the frozen app.

A pre-push hook lives in `.githooks/pre-push`. Enable it in a clone with:

```bash
git config core.hooksPath .githooks
```

The hook refuses any push whose remote URL contains `Adrik-table`.

## Standard loop (one agreed task)

1. ChatGPT writes the authorised task in [`docs/ai-communication/NEXT-TASK.md`](docs/ai-communication/NEXT-TASK.md) and marks it `READY`.
2. Cursor reads the protocol and task file, then implements only that task. No extra features, no extra dependencies.
3. Cursor runs the checks below and reports what changed and any outstanding issues. Do not claim a check passed if it was not run.
4. If the work is complete, tested, and not destructive, Cursor commits with a clear message that says **why**.
5. Cursor pushes the feature branch to GitHub, for example `git push origin feature/complete-2014-class-system`, and `git push github feature/complete-2014-class-system` when the `github` remote exists.
6. Cursor updates [`docs/ai-communication/CURSOR-REPORT.md`](docs/ai-communication/CURSOR-REPORT.md), sets the task status to `AWAITING_REVIEW`, pushes that update, and stops.
7. ChatGPT reviews the GitHub files and history. Further work waits for the next `READY` task.

Do **not** automatically commit or push unfinished, untested, or potentially destructive changes.

## Run locally (Adrik-companion)

Node.js 20 or newer.

```bash
npm install
npm run dev
```

Dev server: `http://127.0.0.1:4321`.

This is the platform workbench. It is not the installable game-night app.

## Checks

Run from the companion repository root:

```bash
npm test          # vitest
npm run lint      # oxlint
npm run build     # tsc -b && vite build
```

Report the actual results. There is no separate typecheck script; `npm run build` includes `tsc -b`. Tests are `src/**/*.test.ts` only (no screen/PWA tests).

## Identifying the latest completed milestone

1. Read [`PROJECT_STATUS.md`](PROJECT_STATUS.md) — **Current milestone** and **Most recent completed work**.
2. On GitHub, open https://github.com/M-Sheard/Adrik-companion/commits/feature/complete-2014-class-system and use the latest commit message and SHA.
3. Do not treat uncommitted Cursor files, unpublished app previews, or Adrik-table branches as companion milestones.

Update `PROJECT_STATUS.md` and this file after each significant completed companion task.

## Architectural decisions already in force

These are existing product decisions, not a licence to invent new ones:

- Vite 8 + React 19 + TypeScript PWA. No router, no accounts, no cloud in the current slice.
- Local-first storage. Browser library key `adrik-companion-library-v1`. Android library files under `adrik-companion/`. Current library saves do not dual-write the legacy key `adrik-companion-v1`. Keep the legacy key readable for old saves.
- `DATA_VERSION` 3. New characters default to ruleset `dnd-5e-2014`.
- Character envelope: `CharacterRecord` around `CharacterState` (`src/types.ts`, `src/logic/characterLibrary.ts`).
- Existing Adrik records may still use id `local-adrik-frostbeard`. Confirmed sheet numbers in `src/data/defaults.ts` are a test fixture, not a fresh-install seed.
- New characters use `createBlankCharacter` and must not inherit Adrik’s gear or Light Domain spells.
- The authoritative product roadmap is [`docs/PRODUCT-ROADMAP.md`](docs/PRODUCT-ROADMAP.md). A new application name has not been approved.
- Platform features (auth, Supabase, shared campaigns, shared combat) belong **here** when Marc agrees a specification. They must never be added to Adrik-table.
- [`docs/PHASE-1-ARCHITECTURE.md`](docs/PHASE-1-ARCHITECTURE.md) is a **historical plan**. Its opening status line is outdated: Phase 2 local multi-character **is** wired. Do not implement later phases from that document without a new agreed spec.

## Known issues and outstanding work

See [`PROJECT_STATUS.md`](PROJECT_STATUS.md). High-level:

- Outstanding work is listed in [`docs/PRODUCT-ROADMAP.md`](docs/PRODUCT-ROADMAP.md). A fresh install starts with an empty library.
- Character-building gaps found by the audits, including starting hit points, class saving throws, Wood Elf speed, backgrounds, and spell-library holes, are roadmap work. They are not accepted features.
- Workstream G’s safe gameplay and generic-copy corrections are implemented. Visible product branding still uses the existing name until a replacement is approved; compatibility identifiers remain unchanged.
- Adrik-table has a later unmerged stability branch. That work is **not** in this repo and must not be copied here unless Marc asks.

## ChatGPT inspection

After a push, ChatGPT should read:

- [`docs/PRODUCT-ROADMAP.md`](docs/PRODUCT-ROADMAP.md)
- [`PROJECT_STATUS.md`](PROJECT_STATUS.md)
- This file
- [`README.md`](README.md)
- [`AGENTS.md`](AGENTS.md)
- [`docs/ADRIK-COMPANION-FIRST-AUDIT.md`](docs/ADRIK-COMPANION-FIRST-AUDIT.md) — read-only audit of **this** repository
- [`docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md`](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md) — read-only table-app audit (do not implement against Adrik-table unless Marc asks)
- [`docs/ai-communication/NEXT-TASK.md`](docs/ai-communication/NEXT-TASK.md)
- [`docs/ai-communication/CURSOR-REPORT.md`](docs/ai-communication/CURSOR-REPORT.md)
- [`docs/ai-communication/PROTOCOL.md`](docs/ai-communication/PROTOCOL.md)
- The latest commit on `feature/complete-2014-class-system`

Then the source files named in the status document for the current slice.
