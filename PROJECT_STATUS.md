# Project status — Adrik-companion

Factual snapshot for ChatGPT. Update after each significant completed task.

**Repository:** https://github.com/M-Sheard/Adrik-companion  
**Date:** 20 December 2026  
**HEAD at last update:** `feature/complete-2014-class-system` at `e81f4dc` before this identity report. The 2014 character-building coverage audit is recorded in [docs/ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md](docs/ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md). The product-identity audit is recorded in [docs/ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md](docs/ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md). Both are awaiting review. Application code was not changed for those audits. The dice secure-randomness correction, narrow-header correction, independent dice system, bottom-navigation labels, and the 2014 new-character default remain on this branch. Features overflow and universal section collapsing, and five-tab layout customisation, remain on this branch. Communication task `COMM-001` remains in the branch history. Application corrections before this phase remain in `29a4381c98a06a205955a18441fe8577e33ac1a0`.

ChatGPT and Cursor communicate through GitHub using [docs/ai-communication/PROTOCOL.md](docs/ai-communication/PROTOCOL.md). The current task file is [docs/ai-communication/NEXT-TASK.md](docs/ai-communication/NEXT-TASK.md). Cursor’s latest report is [docs/ai-communication/CURSOR-REPORT.md](docs/ai-communication/CURSOR-REPORT.md). `COMM-001` established that protocol. It did not change application code.

## This branch

`feature/complete-2014-class-system` is the isolated 2014 class-system branch. It is not merged into `main`. The character-building coverage audit is [docs/ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md](docs/ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md). The latest eligibility pass is [docs/ADRIK-COMPANION-CHOICE-ELIGIBILITY-AUDIT.md](docs/ADRIK-COMPANION-CHOICE-ELIGIBILITY-AUDIT.md). The class-system implementation record is [docs/ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md](docs/ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md). The validation record is [docs/ADRIK-COMPANION-FINAL-CLASS-SYSTEM-VALIDATION.md](docs/ADRIK-COMPANION-FINAL-CLASS-SYSTEM-VALIDATION.md). Do not merge this branch until ChatGPT reviews it.

19 December 2026 validation: automated tests passed, 44 files and 637 tests. The debug APK was rebuilt. The Android app was not installed or launched here, and no physical-device test was performed. The class system is not accepted on automated tests and an APK build alone.

Validation found that the Cleric spell list still contained Burning Hands, Faerie Fire, Flaming Sphere, Scorching Ray, Fireball, and Wall of Fire. After those ids were shown again on ordinary class lists, a Life Domain cleric could prepare Fireball. Those six spells were removed from the Cleric list. Light Domain clerics still always-prepare them. The Spells tab also labelled every always-prepared list as Light Domain; that heading is now limited to a Light Domain cleric.

19 December 2026: the Spells tab no longer treats Light Domain spell ids as domain-only for every class. Wizard, Sorcerer, and other class lists again show Burning Hands, Scorching Ray, Fireball, and the other shared ids. Light Domain clerics still keep those spells always prepared and off the ordinary prepared count. A prepared Fireball on a Wizard survives reload.

19 December 2026: companions and character-sheet layout are on this branch for review. Find Familiar, Pact of the Chain, original 2014 Beast Master, and DM-permitted HOMEbrew companions use a shared Creature Library of SRD 5.1 templates. Templates stay separate from companion records. Beast Master rejects bears, Large creatures, and swarms; a legal fly speed is allowed. Sheet layout is presentation only. Automated tests, lint, and the production build passed. The Android debug APK was rebuilt. No physical-device test was performed.

19 December 2026: Beast Master commands now match original 2014 Ranger’s Companion. The explicit commands are Attack, Dash, Disengage, and Help. Dodge is not a command; if no command is issued, the beast takes Dodge. Exceptional Training from Ranger 7 allows a bonus action for Dash, Disengage, or Help only.

19 December 2026: the Creature Library was checked against the SRD 5.1 monster entries. Sprite shortbow, Quasit claws, Mule hooves, Spider, Scorpion, Flying Snake, Vulture, and several passive Perception, skill, grapple, and trait entries were corrected. All 48 templates remain labelled SRD 5.1 because each matching stat block was found in the SRD 5.1 text. Entries stay adapted or condensed. The Creature Library screen now shows the prescribed SRD 5.1 attribution and states that creature entries have been adapted or condensed. Automated tests, lint, and the production build passed. The Android debug APK was rebuilt. No physical-device test was performed. This branch is not merged.

19 December 2026: a later review asked for the Sprite attacks to become Shortsword and Shortbow with `1d4-1` piercing. The official SRD 5.1 Sprite block uses Longsword, +2, 1 slashing, and Shortbow, +6, 1 piercing, with the DC 10 Constitution poison and the unconsciousness result of 5 or lower. Those SRD values were kept. `creatureLibrary.test.ts` now checks every template against an independent expected table. A template is marked SRD 5.1 only when its id is on the verified list. The Creature Library still shows the prescribed attribution and the adaptation notice. This branch is not merged.

19 December 2026: Pact of the Chain and permitted HOMEbrew companions now choose an attack from the companion record’s stored attack list. The selected attack’s name, bonus, damage, damage type, and notes are shown before recording. Pact of the Chain still records that the Warlock forgoes one attack and the familiar attacks with its reaction. Ordinary Find Familiar creatures still cannot attack. Beast Master commands are unchanged. Nothing is rolled. Automated tests, lint, TypeScript, and the production build passed. The Android debug APK was rebuilt. No physical-device test was performed. This branch is not merged.

20 December 2026: layout customisation now covers Combat, Spells, Features, Journal, and Character independently. Each tab can reorder and hide its own sections. Collapse and expand stay on the tab. Layouts are per character. Global defaults apply only to newly created characters. An existing character without a saved layout keeps the built-in order and does not inherit a later global default. Resetting one tab leaves the other tabs alone. The Character-tab Customise sheet button is gone. A settings icon in the header opens Game Settings. Enable layout customisation is off by default and persists with the library. Turning it off hides the editor and keeps saved layouts. Older Character-only layouts migrate into the Character tab. Older backups without the new fields still load. Layout changes do not change statistics, combat, spells, or resources. Automated tests passed, 47 files and 732 tests. Lint, TypeScript, the production build, Capacitor sync, and the Android debug APK build passed. This branch is not merged. The Android app was not installed or launched here.

20 December 2026: Features moved sideways on a narrow phone because the Creature Library attribution URLs did not wrap. Those URLs now wrap, and the page no longer grows wider than the screen. The five-tab layout work did not create the URLs. It did leave Companions on Features outside the Character collapsible, which had been clipping the overflow. Every customisable section on Combat, Spells, Features, Journal, and Character now has the same Collapse and Expand control. Collapse state is stored on the character, separately from hide and order, and older backups without that field still load. Collapse controls stay available when layout customisation is off. Automated tests passed, 48 files and 736 tests. Lint, TypeScript, the production build, Capacitor sync, and the Android debug APK build passed. This branch is not merged. The Android app was not installed or launched here.

20 December 2026: the existing dice roller is now a shared session roller. A dice button sits beside Game Settings, including when no character is open. Combat saves, ability checks, concentration, Lightbringer, spell attack, extra-weapon attacks with a numeric bonus, and death saves open that roller with the expression and modifier already filled in. The roller does not decide hits, damage, or save effects. Death saves are recorded only after a result is returned. Bottom navigation keeps Combat, Spells, Features, Journal, and Character on one line at 320, 360, 384, 390, and 412 CSS pixels. New characters default to 2014, and 2024 remains an explicit choice. Existing characters keep their saved ruleset. Automated tests passed, 51 files and 759 tests. Lint, TypeScript, the production build, Capacitor sync, and the Android debug APK build passed. This branch is not merged. The Android app was not installed or launched here.

20 December 2026: digital dice rolls no longer fall back to `Math.random()`. A missing or throwing secure random source raises a `DiceError`, the roller explains that physical dice can still be entered, and physical entry still works. The header character-switch control stays on one line at 320, 360, 384, 390, and 412 CSS pixels. Long names truncate. Dice and Game Settings stay fully visible. Saved status is hidden below 384 px. Automated tests passed, 51 files and 762 tests. Lint, TypeScript, the production build, Capacitor sync, and the Android debug APK build passed. This branch is not merged. The Android app was not installed or launched here.

## Current milestone

**Milestone 2.7B — 2014 Paladin and Druid + initial subclasses**. Production `PALADIN_2014` + Oath of Devotion and `DRUID_2014` + Circle of the Land through the existing class engine. Class-specific spell lists. Half-caster production table. Lay on Hands pool, Wild Shape unlimited at 20, Natural Recovery. No 2024 classes. No multiclassing. Report: [docs/ADRIK-COMPANION-MILESTONE-2.7B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.7B-REPORT.md).

Previous: **Milestone 2.7A — Remaining 2014 class architecture investigation** (investigation only; no application code). Report: [docs/ADRIK-COMPANION-MILESTONE-2.7A-INVESTIGATION.md](docs/ADRIK-COMPANION-MILESTONE-2.7A-INVESTIGATION.md).

Previous: **Milestone 2.6B — 2014 Barbarian and Monk implementation**. Production `BARBARIAN_2014` + Path of the Berserker and `MONK_2014` + Way of the Open Hand are wired through the existing class engine. Shared Unarmoured Defence AC. Rage is unlimited at 20, not a numbered pool. 2014 Cleric, Fighter, and Rogue are unchanged. No 2024 versions, no multiclassing. Report: [docs/ADRIK-COMPANION-MILESTONE-2.6B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.6B-REPORT.md).

Previous: **Milestone 2.6A — Remaining 2014 class and subclass investigation** (investigation only). Report: [docs/ADRIK-COMPANION-MILESTONE-2.6A-INVESTIGATION.md](docs/ADRIK-COMPANION-MILESTONE-2.6A-INVESTIGATION.md).

Previous: **Milestone 2.5 — 2014 Fighter and Rogue implementation**. Production `FIGHTER_2014` + Battle Master and `ROGUE_2014` + Thief are wired through the existing class engine. 2014 Cleric is unchanged. No 2024 versions, no multiclassing, no Arcane Trickster spellcasting. Report: [docs/ADRIK-COMPANION-MILESTONE-2.5-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.5-REPORT.md).

Previous: **Milestone 2.4E — Legacy retirement and architecture cleanup**. Dispatcher is `engine` | `none`. Adrik-name/id recovery is gone. 2014 Cleric live-helpers are gone. Adrik remains an ordinary restorable 2014 Light Domain record. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4E-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4E-REPORT.md).

Previous: **Milestone 2.4D-D — Complete 2014 Cleric engine integration**. Production 2014 Cleric + Light Domain is wired to the five-tab app. Ordinary prepared spells change only during an open long-rest window. Ordinary cantrips are chosen at creation, then locked except for one replacement when gaining a Cleric level, plus one additional ordinary cantrip at Cleric 4 and 10. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4D-D-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4D-D-REPORT.md).

Previous: **Milestone 2.4D-C — Production 2014 Cleric and Light Domain engine definition**. Report: [docs/ADRIK-COMPANION-MILESTONE-2.4D-C-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.4D-C-REPORT.md).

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
Validate  src/logic/validate.ts      migrateCharacter runs engine resource/slot migration
Dispatch  src/logic/classAutomation.ts  engine | none
Rules     src/logic/calculations.ts, resources.ts, spellbook.ts, progression.ts, dice.ts
Engine    src/logic/classEngine/     production BARBARIAN_2014, BARD_2014, CLERIC_2014, DRUID_2014, FIGHTER_2014, MONK_2014, PALADIN_2014, RANGER_2014, ROGUE_2014
Catalog   src/data/classCatalog.ts   (separate from identity)
Content   src/data/defaults.ts, spellLibrary.ts, srdClericSpells.json, srdPaladinSpells.json, srdDruidSpells.json, srdRangerSpells.json, srdBardSpells.json, srdWizardSpells.json, srdSorcererSpells.json, srdWarlockSpells.json, srdGrantSpells.json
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

Adrik’s confirmed numbers live in `createDefaultAdrik()` as a **test/export fixture** only: level 5 Hill Dwarf Light Domain Cleric, 38 HP, AC override 18, Wis 18. The app does not seed him. Restore is JSON backup. Existing library rows may still use id `local-adrik-frostbeard`. On load/import, dedicated Channel/Flare used counts migrate once into `classResourceUsage`.

Dev: `npm run dev` → `http://127.0.0.1:4321`.  
Checks on 18 Dec 2026 (2.7C proficiency-source correction, not complete): `npm test` **434/434**, `npm run lint` pass, `npm run build` pass, `cap sync android` pass, `assembleDebug` pass. No physical Android device in this environment.

## Implemented

- Independent characters: create, list, switch, edit, duplicate (new id), delete with confirmation, empty library
- Neutral blank creation and parse; no Adrik-name or Adrik-id gameplay fills
- Full-library backup / inspect / restore / merge; Android SAF export/import with preview, replace confirmation, safety snapshot, and merge reports; web blob/file-input path kept; single-character import still works
- Durable writes behind `CharacterLibraryRepository`; corrupt stash; quota error; no silent library reset
- Async persist queue; save status only after success; revision-based stale-write protection
- Native Android JSON files via `@capacitor/filesystem` 8.1.6; web adapter unchanged for browser use
- First-run migration from WebView `localStorage` into native files without deleting the source
- Core 2014 math for armour types, class spellcasting ability, non-casters, gated by record.ruleset
- Production 2014 Cleric + Light Domain, Fighter + Battle Master, Rogue + Thief, Barbarian + Berserker, Monk + Open Hand, Paladin + Oath of Devotion, Druid + Circle of the Land, Ranger + Hunter, and Bard + College of Valor engines wired to Features, Combat resources, Spells `listId` filtering, known-spell lists, level-up, rest, and required-choice UI
- Generic choice-completion (`choiceCompletion.ts`): creation-time required choices, later-level unlocks, pending-choice banner with count and Features/Spells routes, no class-id notification branches
- Shared Unarmoured Defence AC from the registered mechanic (Barbarian 10+Dex+Con, Monk 10+Dex+Wis; no armour; Monk extras drop with a shield; AC override still wins)
- New characters default to 2024; 2014 selectable; unknown rulesets rejected; 2024 catalog still empty and not silently filled from 2014
- Prompted PWA updates (do not interrupt mid-session)
- Class catalog + `classes: ClassLevel[]` for later 2024 / multiclass work
- Class engine (`src/logic/classEngine/`): foundations plus production 2014 Cleric + Light Domain, Fighter + Battle Master, Rogue + Thief, Barbarian + Berserker, Monk + Open Hand, Paladin + Oath of Devotion, Druid + Circle of the Land, Ranger + Hunter, Bard + College of Valor (`engineDefinitionFor`). Known vs prepared collections; Magical Secrets any-list picks. Architecture fixtures remain tests-only. No 2024 production content. Class-specific SRD spell lists; `half-caster-2014` is production.
- Envelope fields `ownerUserId`, `campaignId` (unused)
- Capacitor 8.7.1 Android shell (`com.adrikcompanion.app`); PWA service worker is not registered in the native WebView

## Partially implemented

- Class features: catalogued for 12 2014 classes; **live automation is the production engine for 2014 Cleric / Light Domain, Fighter / Battle Master, Rogue / Thief, Barbarian / Berserker, Monk / Open Hand, Paladin / Oath of Devotion, Druid / Circle of the Land, Ranger / Hunter, and Bard / College of Valor**. Sorcerer, Warlock, and Wizard are `none` (their SRD lists exist for Magical Secrets). Totem Warrior, Shadow, Four Elements, Champion, Eldritch Knight, Assassin, Arcane Trickster, Ancients, Vengeance, Circle of the Moon, Beast Master, and College of Lore can be stored.
- Multiclass: data shape exists (`classes[]`); hit-dice list and pact/multiclass slots are not
- Envelope fields for future accounts and campaigns — unused
- Exhaustion 1–3 and 5–6 tracked, not fully applied
- Native backups: SAF export/import is implemented; share sheet and iOS picker are not

## Not yet implemented

- Authentication, user accounts, Supabase, or any cloud backend
- Shared campaigns, party view, shared combat, realtime sync
- Guided character creator
- 2024 PHB class/subclass content
- Other production classes besides 2014 Cleric, Fighter, Rogue, Barbarian, Monk, Paladin, Druid, Ranger, and Bard (Sorcerer, Warlock, Wizard remain `none`)
- Totem Warrior, Way of Shadow, Way of the Four Elements, Ancients, Vengeance, and Circle of the Moon feature automation
- Arcane Trickster spellcasting; Champion / Eldritch Knight / Assassin feature automation
- Automatic combat resolution for smites, auras, Wild Shape forms, Fighting Style bonuses, maneuvers, and Sneak Attack rolls
- Beast-form database for Wild Shape
- iOS document picker (port exists; plugin is Android-only)
- SQLite / IndexedDB
- UI / Playwright tests

## Known bugs and technical debt

- Capacitor `writeFile` is not atomic; native adapter verifies read-back and keeps tmp/last-good
- WebView `localStorage` remains after migration (intentional) and can drift; native files win on load
- `localStorage` can still be cleared or evicted in Android **browsers / PWA** (not the APK native store)
- Dedicated `wardingFlare` / `channelDivinity` remain on the schema (zeroed for engine Clerics) for older backup parse
- `docs/PHASE-1-ARCHITECTURE.md` opening status is stale
- No component tests
- No physical-device verification of 2.3C2A storage, 2.3C2B SAF pickers, or 2.4D-D engine UI

Full Adrik-table Milestone 1 audit (17 Dec 2026): [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md). **Do not treat that audit as a licence to change Adrik-table from this repo.**

## Current priorities

1. Keep repositories separate. All new work in **Adrik-companion**.
2. Review **2.7C** (including the validated-prerequisites correction). Do not treat 2.7C as complete until review and physical-device testing. Remaining 2014 casters (Sorcerer, Warlock, Wizard) are still `none`. Adrik remains an ordinary 2014 Light Domain record.
3. Prefer small, reviewable commits pushed to GitHub `main`.
4. Preserve existing working functionality (especially Adrik’s confirmed 2014 Light Domain sheet as an ordinary record).

## Most recent completed work

- **This commit:** 2.7C proficiency-source correction (`4961a7b`) — class-skill grants no longer wipe independent ticks; optional `skillProficiencySources`; 2.7C is not marked complete. Report: [docs/ADRIK-COMPANION-MILESTONE-2.7C-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.7C-REPORT.md).
- **Previous:** 2.7C validated-prerequisites correction (`6522ee0`) — Rogue class skills, Expertise tool/skill requirements, generic prerequisite ordering, mandatory choices cannot be skipped.
- **Previous:** Milestone 2.7C (`8a1ce91`, creation-gate correction `c1091cc`) — 2014 Ranger + Hunter and Bard + College of Valor, known-spell storage, Magical Secrets, generic choice-completion including spell selections at creation.
- **Previous:** Milestone 2.7B (`820c159`) — 2014 Paladin + Oath of Devotion and Druid + Circle of the Land, class-specific spell lists, half-caster production table. Report: [docs/ADRIK-COMPANION-MILESTONE-2.7B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.7B-REPORT.md).
- **Previous:** Milestone 2.7A (`14b1614` / SHA pointer `e56e9de`) — remaining 2014 class architecture investigation (docs only). Report: [docs/ADRIK-COMPANION-MILESTONE-2.7A-INVESTIGATION.md](docs/ADRIK-COMPANION-MILESTONE-2.7A-INVESTIGATION.md).
- **Previous:** Milestone 2.6B (`7a5ce12`) — 2014 Barbarian + Berserker and Monk + Open Hand production engine definitions, shared Unarmoured Defence AC, unlimited Rage at 20, reusable scaling readouts. Cleric, Fighter, and Rogue unchanged. Report: [docs/ADRIK-COMPANION-MILESTONE-2.6B-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.6B-REPORT.md).
- **Previous:** Milestone 2.5 (`7d7ae83`) — 2014 Fighter + Battle Master and Rogue + Thief production engine definitions, generic choice UI, `pickByMinLevel`, current-level choice gating for subclass at 3. Cleric unchanged. Report: [docs/ADRIK-COMPANION-MILESTONE-2.5-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.5-REPORT.md).
- **Previous:** Milestone 2.4E (`d524da9`) — retire Adrik-name recovery and 2014 Cleric `live-helpers`. Dispatcher is `engine` | `none`. Parse, storage, and corrupt-reset no longer invent Adrik. Complete JSON restore keeps his id, stats, spells, and equipment.
- **Previous:** Milestone 2.4D-D correction (`ba40c77`) — 2014 Cleric gains one additional ordinary cantrip at levels 4 and 10 in the existing level-up workflow; optional one-for-one replacement remains a separate choice. Light Domain *Light* stays granted and protected. Existing sheets are not given extra cantrips on load or import.
- **Previous:** Milestone 2.4D-D correction (`de179a7`) — 2014 Cleric ordinary cantrips are chosen at creation, then locked except for one replacement when gaining a Cleric level.
- **Previous:** Milestone 2.4D-D correction (`916fa69`) — 2014 Cleric ordinary prepared spells change only during an open long-rest preparation period.
- **Previous:** Milestone 2.4D-D screen polish (`c7d37de`) — generic AC/progression copy, Combat resource pips, granted-cantrip Always tags. Integration remains `7f0ea7f`.
- **Previous:** Milestone 2.4D-D — wire production 2014 Cleric + Light Domain into the live app. Dispatcher, resource migration, `selectPrepared`, Features/Spells/Combat/level-up/rest. Adrik is ordinary. Live-helpers retained as a documented fallback. Recovery helpers retained pending backup confirmation.
- **Previous:** Milestone 2.4D-C — production 2014 Cleric and Light Domain engine definition. `engineDefinitionFor`; engine-owned Channel/Flare usage.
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
