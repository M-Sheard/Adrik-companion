# Project status — Adrik-companion

Factual snapshot for ChatGPT. Update after each significant completed task.

**Repository:** https://github.com/M-Sheard/Adrik-companion  
**Date:** 17 December 2026  
**HEAD at last update:** this commit (Milestone 2.4D-C production 2014 Cleric engine definition)

## Current milestone

**Milestone 2.4D-C — Production 2014 Cleric and Light Domain engine definition** (complete, pending review). Engine-only. `CLERIC_2014` + Light Domain are `origin: 'production'`. Live UI, dedicated Channel/Flare, Adrik helpers, schema, and storage are unchanged. Not wired to screens. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4D-C-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4D-C-REPORT.md).

Previous: **Milestone 2.4D-B — Legacy architecture retirement investigation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4D-B-LEGACY-RETIREMENT-INVESTIGATION.md](docs/ADRIK-COMPANION-MILESTONE-2.4D-B-LEGACY-RETIREMENT-INVESTIGATION.md).

Previous: **Milestone 2.4D-A — Live class engine integration investigation** (2.4D-A1 sequential composition correction applied). Report: [docs/ADRIK-COMPANION-MILESTONE-2.4D-A-INTEGRATION-INVESTIGATION.md](docs/ADRIK-COMPANION-MILESTONE-2.4D-A-INTEGRATION-INVESTIGATION.md).

Previous: **Milestone 2.4C-B — Spellcasting engine foundations** (2.4C-B1 cantrip-progression correction applied). Report: [docs/ADRIK-COMPANION-MILESTONE-2.4C-B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4C-B-REPORT.md).

Previous: **Milestone 2.4C-A3 — Spell selection policy**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4C-A3-SPELL-SELECTION-POLICY.md](docs/ADRIK-COMPANION-MILESTONE-2.4C-A3-SPELL-SELECTION-POLICY.md).

Previous: **Milestone 2.4C-A2 — Spellcasting architecture clarifications**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md](docs/ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md).

Previous: **Milestone 2.4C-A — Spellcasting architecture investigation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4C-A-SPELLCASTING-ARCHITECTURE-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4C-A-SPELLCASTING-ARCHITECTURE-REPORT.md).

Previous: **Milestone 2.4B — Generic class engine foundations** (final choice validation correction applied). Report: [docs/ADRIK-COMPANION-MILESTONE-2.4B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4B-REPORT.md).

Previous: **Milestone 2.4A — Generic class engine architecture investigation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4A-ARCHITECTURE-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4A-ARCHITECTURE-REPORT.md).

Previous: **Milestone 2.3C2B — Native backup and restore** (complete, pending review). Report: [docs/ADRIK-COMPANION-MILESTONE-2.3C2B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3C2B-REPORT.md).

Previous: **Milestone 2.3C2A — Native Android JSON storage**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.3C2A-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3C2A-REPORT.md).

Previous: **Milestone 2.3C1 — Capacitor Android foundation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.3C1-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3C1-REPORT.md).

Previous: **Milestone 2.3B — Storage foundation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.3B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3B-REPORT.md).

Previous: **Milestone 2.3A — Native platform architecture investigation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.3A-PLATFORM-ARCHITECTURE-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3A-PLATFORM-ARCHITECTURE-REPORT.md).

Previous: **Milestone 2.2 — Ruleset foundation**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.2-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.2-REPORT.md).

Previous: Milestone 2.1 architecture investigation; Milestone 2 reliable character foundation ([docs/ADRIK-COMPANION-MILESTONE-2-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2-REPORT.md)); class-system shape ([docs/CLASS-SYSTEM.md](docs/CLASS-SYSTEM.md)).

Previous: first companion audit (`f748c6c`); workflow docs; split into two GitHub repositories (`a1091e5`).

## Current architecture

Mobile-first Vite 8 + React 19 + TypeScript PWA (`vite-plugin-pwa`, `registerType: 'prompt'`), wrapped for Android with Capacitor 8.7.1 (`com.adrikcompanion.app`). No client router. No accounts. No cloud.

```
UI        src/App.tsx, src/screens/*, src/components/*
State     src/hooks/useCharacter.ts  (storageReady gates native load)
Native    capacitor.config.ts, android/, src/platform/nativeShell.ts, backupDocuments.ts
Port      src/logic/characterLibraryRepository.ts  (async load/save)
Default   src/logic/defaultCharacterLibraryRepository.ts  (native vs web)
Adapter   web: localStorage; Android: Filesystem Directory.Data JSON
Persist   src/logic/storage.ts       shared parse/serialize/recovery
Native IO src/logic/nativeCharacterLibraryRepository.ts
Library   src/logic/characterLibrary.ts, backup.ts, libraryBackupOperations.ts
Validate  src/logic/validate.ts
Rules     src/logic/calculations.ts, resources.ts, spellbook.ts, progression.ts, dice.ts
Engine    src/logic/classEngine/     (foundations; not wired to live Cleric UI)
Catalog   src/data/classCatalog.ts   (separate from identity)
Content   src/data/defaults.ts, spellLibrary.ts, srdClericSpells.json
Types     src/types.ts               DATA_VERSION 3, APP_VERSION 1.2.0
Ruleset   CharacterRecord.ruleset is authoritative; useCharacter exposes it with state
```

Storage:

- **Android:** `adrik-companion/library.json` (+ `.tmp`, `.last-good.json`, `.corrupt.json`, `.replace-snapshot.json`) under Capacitor `Directory.Data` (`getFilesDir()`). WebView `localStorage` is migrated once if no native files exist, then left in place. User backups use SAF (`ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT`), not app-private files.
- **Web / PWA:** `adrik-companion-library-v1` (tmp, last-good, corrupt sidecar keys, `revision` on the wrapper)
- Port: `CharacterLibraryRepository`
- Fresh install: **empty** library (no Adrik seed)
- Native UI does not accept create/edit/delete until `storageReady`
- Failed saves stay dirty in memory; stale revisions are refused; unreadable primary is not replaced with empty unless the user confirms

Adrik’s confirmed numbers live in `createDefaultAdrik()`: level 5 Hill Dwarf Light Domain Cleric, 38 HP, AC override 18, Wis 18. He is an ordinary library record (`local-adrik-frostbeard`).

Dev: `npm run dev` → `http://127.0.0.1:4321`.  
Checks on 17 Dec 2026 (Milestone 2.4D-C): `npm test` **256/256**, `npm run lint` pass, `npm run build` pass. Native APK was not rebuilt (no Android shell changes). No physical Android device in this environment.

## Implemented

- Independent characters: create, list, switch, edit, duplicate (new id), delete with confirmation, empty library
- Neutral blank creation and parse; Adrik fallbacks only for `looksLikeAdrik`
- Full-library backup / inspect / restore / merge; Android SAF export/import with preview, replace confirmation, safety snapshot, and merge reports; web blob/file-input path kept; single-character import still works
- Durable writes behind `CharacterLibraryRepository`; corrupt stash; quota error; no silent library reset
- Async persist queue; save status only after success; revision-based stale-write protection
- Native Android JSON files via `@capacitor/filesystem` 8.1.6; web adapter unchanged for browser use
- First-run migration from WebView `localStorage` into native files without deleting the source
- Core 2014 math for armour types, class spellcasting ability, non-casters, gated by record.ruleset
- Cleric (Light Domain) level-up and Adrik combat behaviour preserved on 2014 sheets
- New characters default to 2024; 2014 selectable; unknown rulesets rejected; 2024 catalog still empty and not silently filled from 2014
- Prompted PWA updates (do not interrupt mid-session)
- Class catalog + `classes: ClassLevel[]` for later 2024 / multiclass work
- Class engine (`src/logic/classEngine/`): foundations plus a production 2014 Cleric + Light Domain definition (`engineDefinitionFor`). Architecture fixtures remain tests-only. Not wired to live UI. No 2024 Cleric production content.
- Envelope fields `ownerUserId`, `campaignId` (unused)
- Capacitor 8.7.1 Android shell (`com.adrikcompanion.app`); PWA service worker is not registered in the native WebView

## Partially implemented

- Class features: catalogued for 12 2014 classes; live app still automates only Light Domain / cleric via `progression.ts`; engine has a tested production 2014 Cleric + Light Domain definition that is not wired to screens
- Multiclass: data shape exists (`classes[]`); hit-dice list and pact/multiclass slots are not
- Envelope fields for future accounts and campaigns — unused
- Exhaustion 1–3 and 5–6 tracked, not fully applied
- Native backups: SAF export/import is implemented; share sheet and iOS picker are not

## Not yet implemented

- Authentication, user accounts, Supabase, or any cloud backend
- Shared campaigns, party view, shared combat, realtime sync
- Guided character creator
- Wiring the class engine into live screens (2.4D-C production 2014 Cleric exists; D1–D7 not started; live 2014 Cleric still uses `progression.ts`)
- Retiring Adrik-as-architecture (2.4D-B plan exists; no deletions; live helpers remain until the production definition is wired and dual-run tests pass)
- 2024 PHB class/subclass content (do not fill 2024 Cleric in the next wiring slice)
- iOS document picker (port exists; plugin is Android-only)
- SQLite / IndexedDB
- UI / Playwright tests

## Known bugs and technical debt

- Capacitor `writeFile` is not atomic; native adapter verifies read-back and keeps tmp/last-good
- WebView `localStorage` remains after migration (intentional) and can drift; native files win on load
- `localStorage` can still be cleared or evicted in Android **browsers / PWA** (not the APK native store)
- Dedicated `wardingFlare` / `channelDivinity` fields are cleric compatibility; catalog resources should own these later
- `docs/PHASE-1-ARCHITECTURE.md` opening status is stale
- No component tests
- No physical-device verification of 2.3C2A storage or 2.3C2B SAF pickers

Full Adrik-table Milestone 1 audit (17 Dec 2026): [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md). **Do not treat that audit as a licence to change Adrik-table from this repo.**

## Current priorities

1. Keep repositories separate. All new work in **Adrik-companion**.
2. Wait for review of **2.4D-C** before live wiring. Do not delete live Cleric helpers. Do not fill 2024 Cleric in the next wiring slice. Do not begin the retirement plan.
3. Prefer small, reviewable commits pushed to GitHub `main`.
4. Preserve existing working functionality (especially Adrik’s confirmed 2014 Light Domain sheet).

## Most recent completed work

- **This commit:** Milestone 2.4D-C — production 2014 Cleric and Light Domain engine definition. `engineDefinitionFor`; engine-owned Channel/Flare usage; live Adrik path unchanged. Not wired to UI.
- **Previous:** Milestone 2.4D-B — legacy architecture retirement investigation (docs only). Inventory of Adrik-specific vs 2014 Cleric vs shared code; engine gap analysis; backup/restore; target `engine | none`; phased R1–R6; 2.4D-A dispatcher must not become permanent.
- **Previous:** Milestone 2.4D-A1 — rest integration state composition correction (docs only). Live rest then `applyResourceRest` on a fresh subject built from the returned state; same rule for level-up then slot projection; persist once.
- **Previous:** Milestone 2.4D-A — live class engine integration investigation (docs only). Dispatcher, screen homes, API flows, Adrik compatibility, D1–D7 with acceptance criteria.
- **Previous:** Milestone 2.4C-B1 — distinguish unsupported cantrip progression from a supported limit of 0. Adrik 2014 Cleric unchanged. No 99 sentinel.
- **Previous:** Milestone 2.4C-B — spellcasting engine foundations. Collection, preparation, preparation-change, slot/pact registries, `spellcastingView`. Live Adrik 2014 preserved.
- **Previous:** Milestone 2.4C-A3 — spell selection policy (docs only; A3a correction in the same report). `PreparationChange` is replacement only.
- **Previous:** Milestone 2.4C-A2 — spellcasting architecture clarifications (docs only). Collection vs preparation split; Paladin vs Ranger math; slot registry as sole authority; cantrip fail-open → 0 in 2.4C-B.
- **Previous:** Milestone 2.4C-A — spellcasting architecture investigation (docs only). Report recommends a ruleset-aware engine view on 2.4B; live 2014 Cleric path unchanged; no DATA_VERSION bump.
- **Previous:** Milestone 2.4B final choice validation correction — duplicate option ids rejected; non-null `selectSubclass` refused before `subclassLevel`; Adrik 2014 dedicated resources unchanged.
- **Previous:** Milestone 2.4B final API boundary patch — `selectChoice` / `selectSubclass` behind the validated public API; null-definition resources restricted to 2014 Cleric; Adrik dedicated fields unchanged.
- **Previous:** Milestone 2.4B corrective patch — proficiency max uses `atLevel`; `EngineSubject` gates class id and CharacterRecord.ruleset; `engineReadiness` requires one row per level 1–20.
- **Previous:** Milestone 2.4B — generic class engine foundations (types, progression, features, choices, resources, mechanic registry, six fixtures). No 2024 Cleric fill.
- **Previous:** Milestone 2.4A — generic class engine architecture investigation (docs only).
- **Previous:** Milestone 2.3C2B — native backup/restore via Android SAF, safety snapshot, existing merge.
- **Previous:** Milestone 2.3C2A — native Android JSON storage, localStorage migration, storageReady gating.
- **Previous:** Milestone 2.3C1 — Capacitor Android foundation (web adapter still used for storage).
- **Previous:** Milestone 2.3B — storage repository, async persist, web localStorage adapter.
- **Previous:** Milestone 2.3A — native platform architecture investigation (Capacitor recommended; no code).
- **Previous:** Milestone 2.2 — ruleset foundation (2024 default, 2014 preserved).
- **Previous:** first Adrik-companion technical audit (`f748c6c`); table Milestone 1 audit copy (`b0a06c5`); workflow docs (`4d23936`); table edition removed (`a1091e5`).

## Frozen sibling (do not develop here)

https://github.com/M-Sheard/Adrik-table

- `main` at `c01d7be` (split / GitHub pointer)
- Unmerged branch `cursor/stability-data-integrity-rules-audit-3e5b` at `966ab22`. Not merged. Not to be used as the companion development base.
- Read-only audit of that branch: [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md).
