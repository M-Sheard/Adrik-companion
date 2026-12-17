# Project status — Adrik-companion

Factual snapshot for ChatGPT. Update after each significant completed task.

**Repository:** https://github.com/M-Sheard/Adrik-companion  
**Date:** 17 December 2026  
**HEAD at last update:** see GitHub `main` (workflow docs commit after `a1091e5`)

## Current milestone

**Workflow establishment.** ChatGPT / Cursor / GitHub loop documented. No new app features in this milestone.

Previous completed application milestone: **Phase 2 local multi-character library**, then **split into two GitHub repositories** (`a1091e5` Separate the table edition into its own repository).

## Current architecture

Mobile-first Vite 8 + React 19 + TypeScript PWA (`vite-plugin-pwa`, `registerType: 'autoUpdate'`). No client router. No accounts. No cloud.

```
UI        src/App.tsx, src/screens/*, src/components/*
State     src/hooks/useCharacter.ts  (active CharacterRecord from a local library)
Persist   src/logic/storage.ts       localStorage only
Library   src/logic/characterLibrary.ts
Validate  src/logic/validate.ts
Rules     src/logic/calculations.ts, resources.ts, spellbook.ts, progression.ts, dice.ts
Content   src/data/defaults.ts, spellLibrary.ts, srdClericSpells.json
Types     src/types.ts               DATA_VERSION 3
```

Storage:

- Library: `adrik-companion-library-v1`
- Legacy Adrik dual-write: `adrik-companion-v1`
- Fresh install with no keys still seeds Adrik Frostbeard (`emptyAdrikLibrary`)

Adrik’s confirmed numbers live in `createDefaultAdrik()`: level 5 Hill Dwarf Light Domain Cleric, 38 HP, AC override 18, Wis 18.

Dev: `npm run dev` → `http://127.0.0.1:4321`.  
Checks at last companion test run this session: `npm test` **65/65 passed** (8 files). Lint/build were not re-run for this documentation-only change.

## Implemented

- Combat-first sheet: HP, temp HP, AC, slots, Warding Flare, Channel Divinity, concentration, death saves, exhaustion tracker, action economy, dice
- SRD cleric spellbook (CC-BY-4.0), prepare/cantrip limits, Light Domain unlocks
- Features, journal, inventory/attunement, custom resources, 2014 cleric level-up
- Local character library: create, duplicate, archive, restore, delete (not the last sheet), switch
- Per-character JSON backup/restore; Adrik dual-written to the original save key
- PWA install / offline cache (auto-update)
- Character envelope types (`CharacterRecord`, `ownerUserId: null`, ruleset `dnd-5e-2014`)

## Partially implemented

- Multi-class support: blank 2014 sheets and hit-die lookup exist; class features, armour table, and spellcasting ability are still cleric-centric
- Envelope fields for future accounts (`ownerUserId`) — unused
- Phase 1 architecture document — plan for later phases; **not** a description of the live save path anymore
- Corrupt-save handling — simpler than Adrik-table’s later stash/last-good work

## Not yet implemented

- Authentication, user accounts, Supabase, or any cloud backend
- Shared campaigns, party view, shared combat, realtime sync
- Guided character creator (including Rogue templates)
- Full-library backup/restore/merge (exists later on Adrik-table’s unmerged stability branch only)
- IndexedDB / persistent storage
- Prompted PWA updates (companion still `autoUpdate`)
- UI / Playwright tests

## Known bugs and technical debt

- Fresh install always loads Adrik Frostbeard; last character cannot be deleted
- `calculatedEquipmentAc` special-cases breastplate/Dragonguard only
- Spell save DC and spell attack always use Wisdom
- Prepared-spell limit is the cleric formula
- Exhaustion 1–3 and 5–6 are tracked, not fully applied
- `docs/PHASE-1-ARCHITECTURE.md` opening status is stale (says single-character save is unwired; library **is** wired)
- `localStorage` can be cleared or evicted on Android
- No component tests

Full Adrik-table Milestone 1 audit (17 Dec 2026): [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md). **Do not treat that audit as a licence to change Adrik-table from this repo.**

## Current priorities

1. Keep repositories separate. All new work in **Adrik-companion**.
2. Wait for an agreed specification from Marc / ChatGPT before any app feature.
3. Prefer small, reviewable commits pushed to GitHub `main`.
4. Preserve existing working functionality (especially Adrik’s confirmed sheet).

## Most recent completed work

- **This commit:** publish the Adrik-table Milestone 1 audit as [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md) for ChatGPT on GitHub.
- **Previous:** workflow docs (`4d23936`); table edition removed from this repo (`a1091e5`).

## Frozen sibling (do not develop here)

https://github.com/M-Sheard/Adrik-table

- `main` at `c01d7be` (split / GitHub pointer)
- Unmerged branch `cursor/stability-data-integrity-rules-audit-3e5b` at `966ab22` (isolation, library backup, 2014 combat hardening, prompted PWA). Not merged. Not to be used as the companion development base.
- Read-only audit of that branch: [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md).
