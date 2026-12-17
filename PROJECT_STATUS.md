# Project status — Adrik-companion

Factual snapshot for ChatGPT. Update after each significant completed task.

**Repository:** https://github.com/M-Sheard/Adrik-companion  
**Date:** 17 December 2026  
**HEAD at last update:** `842788e346e299736f107517357ed453526b81a3` (Milestone 2.3C1 implementation)

## Current milestone

**Milestone 2.3C1 — Capacitor Android foundation** (complete). Report: [docs/ADRIK-COMPANION-MILESTONE-2.3C1-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3C1-REPORT.md). Native JSON storage is **not** implemented.

Previous: **Milestone 2.3B — Storage foundation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.3B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3B-REPORT.md).

Previous: **Milestone 2.3A — Native platform architecture investigation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.3A-PLATFORM-ARCHITECTURE-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3A-PLATFORM-ARCHITECTURE-REPORT.md).

Previous: **Milestone 2.2 — Ruleset foundation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.2-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.2-REPORT.md).

Previous: Milestone 2.1 architecture investigation; Milestone 2 reliable character foundation ([docs/ADRIK-COMPANION-MILESTONE-2-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2-REPORT.md)); class-system shape ([docs/CLASS-SYSTEM.md](docs/CLASS-SYSTEM.md)).

Previous: first companion audit (`f748c6c`); workflow docs; split into two GitHub repositories (`a1091e5`).

## Current architecture

Mobile-first Vite 8 + React 19 + TypeScript PWA (`vite-plugin-pwa`, `registerType: 'prompt'`), wrapped for Android with Capacitor 8.7.1 (`com.adrikcompanion.app`). No client router. No accounts. No cloud. No native file storage yet.

```
UI        src/App.tsx, src/screens/*, src/components/*
State     src/hooks/useCharacter.ts  (active CharacterRecord from a local library)
Native    capacitor.config.ts, android/, src/platform/nativeShell.ts
Port      src/logic/characterLibraryRepository.ts  (async load/save)
Adapter   src/logic/webCharacterLibraryRepository.ts  (interim localStorage; still used in the APK)
Persist   src/logic/storage.ts       keys + tmp/last-good/corrupt/revision
Library   src/logic/characterLibrary.ts, backup.ts
Validate  src/logic/validate.ts
Rules     src/logic/calculations.ts, resources.ts, spellbook.ts, progression.ts, dice.ts
Catalog   src/data/classCatalog.ts   (separate from identity)
Content   src/data/defaults.ts, spellLibrary.ts, srdClericSpells.json
Types     src/types.ts               DATA_VERSION 3, APP_VERSION 1.2.0
Ruleset   CharacterRecord.ruleset is authoritative; useCharacter exposes it with state
```

Storage:

- Library: `adrik-companion-library-v1` (tmp, last-good, corrupt sidecar keys, `revision` on the wrapper)
- Port: `CharacterLibraryRepository` — web adapter still used in the Capacitor APK
- Android: Capacitor 8.7.1, application id `com.adrikcompanion.app`, minSdk 24
- Legacy Adrik dual-write: `adrik-companion-v1` when Adrik’s stable id is present
- Fresh install: **empty** library (no Adrik seed)
- Failed saves stay dirty in memory; stale revisions are refused; unreadable primary is not replaced with empty unless the user confirms

Adrik’s confirmed numbers live in `createDefaultAdrik()`: level 5 Hill Dwarf Light Domain Cleric, 38 HP, AC override 18, Wis 18. He is an ordinary library record (`local-adrik-frostbeard`).

Dev: `npm run dev` → `http://127.0.0.1:4321`.  
Checks on 17 Dec 2026 (Milestone 2.3C1): `npm test` **125/125**, `npm run lint` pass, `npm run build` pass, `cap sync android` pass, `gradlew assembleDebug` **BUILD SUCCESSFUL**. No physical Android device in this environment.

## Implemented

- Independent characters: create, list, switch, edit, duplicate (new id), delete with confirmation, empty library
- Neutral blank creation and parse; Adrik fallbacks only for `looksLikeAdrik`
- Full-library backup / inspect / restore / merge; single-character import still works
- Durable localStorage writes behind `CharacterLibraryRepository`; corrupt stash; quota error; no silent library reset
- Async persist queue; save status only after success; revision-based stale-write protection; tmp used when primary is unreadable
- Core 2014 math for armour types, class spellcasting ability, non-casters, gated by record.ruleset
- Cleric (Light Domain) level-up and Adrik combat behaviour preserved on 2014 sheets
- New characters default to 2024; 2014 selectable; unknown rulesets rejected; 2024 catalog still empty and not silently filled from 2014
- Prompted PWA updates (do not interrupt mid-session)
- Class catalog + `classes: ClassLevel[]` for later 2024 / multiclass work
- Envelope fields `ownerUserId`, `campaignId` (unused)
- Capacitor 8.7.1 Android shell (`com.adrikcompanion.app`); PWA service worker is not registered in the native WebView

## Partially implemented

- Class features: catalogued for 12 2014 classes; only Light Domain / cleric level-up is automated
- Multiclass: data shape exists (`classes[]`); hit-dice list and pact/multiclass slots are not
- Envelope fields for future accounts and campaigns — unused
- Exhaustion 1–3 and 5–6 tracked, not fully applied

## Not yet implemented

- Authentication, user accounts, Supabase, or any cloud backend
- Shared campaigns, party view, shared combat, realtime sync
- Guided character creator
- 2024 PHB class/subclass content
- Native Android JSON-file storage (2.3C2)
- Capacitor Filesystem / Share import-export
- iOS
- IndexedDB / SQLite
- UI / Playwright tests

## Known bugs and technical debt

- WebView `localStorage` is still the APK store (cleared on uninstall; not the Chrome PWA origin)
- `localStorage` can be cleared or evicted on Android browsers / PWA
- Dedicated `wardingFlare` / `channelDivinity` fields are cleric compatibility; catalog resources should own these later
- `docs/PHASE-1-ARCHITECTURE.md` opening status is stale
- No component tests

Full Adrik-table Milestone 1 audit (17 Dec 2026): [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md). **Do not treat that audit as a licence to change Adrik-table from this repo.**

## Current priorities

1. Keep repositories separate. All new work in **Adrik-companion**.
2. Wait for an agreed specification from Marc / ChatGPT before the next milestone.
3. Prefer small, reviewable commits pushed to GitHub `main`.
4. Preserve existing working functionality (especially Adrik’s confirmed sheet).

## Most recent completed work

- **This commit:** Milestone 2.3C1 — Capacitor Android foundation (web adapter still used for storage).
- **Previous:** Milestone 2.3B — storage repository, async persist, web localStorage adapter.
- **Previous:** Milestone 2.3A — native platform architecture investigation (Capacitor recommended; no code).
- **Previous:** Milestone 2.2 — ruleset foundation (2024 default, 2014 preserved).
- **Previous:** first Adrik-companion technical audit (`f748c6c`); table Milestone 1 audit copy (`b0a06c5`); workflow docs (`4d23936`); table edition removed (`a1091e5`).

## Frozen sibling (do not develop here)

https://github.com/M-Sheard/Adrik-table

- `main` at `c01d7be` (split / GitHub pointer)
- Unmerged branch `cursor/stability-data-integrity-rules-audit-3e5b` at `966ab22`. Not merged. Not to be used as the companion development base.
- Read-only audit of that branch: [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md).
