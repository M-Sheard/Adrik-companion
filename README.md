# Adrik Companion

Workbench for the future Dungeons & Dragons campaign platform: [github.com/M-Sheard/Adrik-companion](https://github.com/M-Sheard/Adrik-companion). Accounts, shared tables, and cloud sync belong here — not in the table app used at game night.

The playable, frozen companion for real sessions is a **separate repository**: [Adrik-table](https://github.com/M-Sheard/Adrik-table). Install that app on your phone. Changes in this project do not update it.

## This repository

Local multi-character companion used as the development workbench:

- Tap the character name to switch, create, duplicate, archive, or export characters. Adrik Frostbeard is migrated from the original save and is never overwritten by another sheet.
- Combat-first tracking: hit points, AC, spell slots, class resources.
- JSON backup and restore. No account required in this slice.

Adrik’s confirmed Armour Class is **18**. Medium armour plus Dexterity −1 currently adds up to **16**. The app keeps 18 until you decide what the missing bonus is.

## Run it on a computer

You need [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npm run dev
```

Then open the address shown in the terminal (this project uses `http://127.0.0.1:4321`).

```bash
npm test
npm run build
```

## Two repositories

| Repository | Purpose |
| --- | --- |
| [Adrik-table](https://github.com/M-Sheard/Adrik-table) | Frozen table edition for real games. Local characters only. |
| [Adrik-companion](https://github.com/M-Sheard/Adrik-companion) | Continuing platform work (this repo). |

Do not copy campaign, login, or cloud features into Adrik-table.

## Architecture

Phase 2 is local multiple characters. Adrik’s original save key `adrik-companion-v1` is still written whenever Adrik is on the device, alongside the new library key. The Phase 1 plan remains in [docs/PHASE-1-ARCHITECTURE.md](docs/PHASE-1-ARCHITECTURE.md); its opening “not wired” status is outdated.

ChatGPT, Cursor, and GitHub working agreement: [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md).  
Current snapshot for review: [PROJECT_STATUS.md](PROJECT_STATUS.md).  
Adrik-companion first audit (read-only): [docs/ADRIK-COMPANION-FIRST-AUDIT.md](docs/ADRIK-COMPANION-FIRST-AUDIT.md).  
Adrik-table Milestone 1 audit (read-only): [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md).
