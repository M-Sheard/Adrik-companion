# Adrik Companion — Milestone 2.4E report

Legacy retirement and architecture cleanup. No new classes. No UI redesign. Adrik’s saved numbers are unchanged; they are ordinary character data restored from JSON.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `bfa7791` (Milestone 2.4D-D additional-cantrip docs SHA) |
| Implementation commit | *(this milestone)* |
| Related | [2.4D-D](ADRIK-COMPANION-MILESTONE-2.4D-D-REPORT.md), [2.4D-B](ADRIK-COMPANION-MILESTONE-2.4D-B-LEGACY-RETIREMENT-INVESTIGATION.md) |

---

## 1. What was removed

### Adrik-specific production logic

| Removed | Why it was safe |
| --- | --- |
| `looksLikeAdrik` and parse fallback to `createDefaultAdrik()` | A complete JSON backup already contains his fields. Incomplete unnamed AC 18 / HP 38 sheets no longer inherit Pelor, personality, or gear. |
| `loadCharacter` returning Adrik on empty or corrupt v1 JSON | Empty/corrupt now yields a blank sheet. Fresh library install was already empty. |
| `dualWriteAdrik` (library save rewriting `adrik-companion-v1`) | Parallel mutable copy of his sheet on the legacy key. Library JSON is the store. |
| `resetDefault` (replace active id `local-adrik-frostbeard` with the template) | Dead API; no screen called it. |
| `keepCorruptDefault` injecting Adrik’s life story | Replaced with a blank character that keeps the open sheet’s name, class, level, and ruleset. |
| Assigning **every** single-character wrap to `ADRIK_LOCAL_ID` | A non-Adrik v1 file must not become his id. Generic wrap uses a new UUID. |
| Cleric domain rows sourced from `createDefaultAdrik().spells` | `ensureDomainSpells` now copies `LIGHT_DOMAIN_SHEET_SPELLS` (class content). |

Gameplay no longer keys off character name, `local-adrik-frostbeard`, AC 18, or HP 38. Behaviour comes from `CharacterRecord.ruleset`, `classes[]`, and production definitions.

### Superseded Cleric live-helpers

`resolveClassAutomation` is now **`engine` | `none`**. The `live-helpers` kind is gone.

Proof that 2014 Cleric uses the engine on the app path:

- `parseClassLevels` / `migrateCharacter` seed `classes[]` from identity.
- `engineDefinitionFor('cleric', dnd-5e-2014)` is production, implemented, and ready.
- New 2014 Light Clerics and restored Adrik both resolve `kind: 'engine'`.
- 2024 Cleric-named sheets and fighters remain `none`.

Removed with the shim:

- Dispatcher branches that listed/spent/restored **null-definition** dedicated Channel/Flare.
- `usesReplaceAllOnLongRest` treating live-helpers as a second 2014 Cleric engine.
- `LIVE_HELPERS_REMOVAL_CONDITION`.
- Hook aliases `spendFlare` / `restoreFlare` / `spendChannel` / `restoreChannel` (screens already call `spendClassResource` / `restoreClassResource`).

---

## 2. What was retained and why

| Retained | Why |
| --- | --- |
| `createDefaultAdrik()` | Golden fixture of his confirmed numbers (level 5, 38 HP, AC 18, Wis 18, Lightbringer/Dragonguard, cantrips, history). Tests and export comparison only. Not a parse/storage/UI seed. |
| `emptyAdrikLibrary()` | Test helper wrapping that fixture as `local-adrik-frostbeard`. Not a fresh install. |
| `ADRIK_LOCAL_ID` | Existing library records keep that id. Migrating the historical v1 **storage key** (`adrik-companion-v1`) still wraps as that id so a first library migration does not duplicate him. File import of a single-character backup does **not** force this id. |
| Generic parse / `migrateCharacter` | Older envelopes, missing trackers, `unrecognized`, Light Domain sheet domain rows, cantrip defaults when `knownCantripIds` is absent on a Light Domain sheet. Class-based, not name-based. |
| Native Android JSON, SAF backup, web localStorage, five tabs | Shared infrastructure. Unchanged. |
| `CharacterRecord.ruleset` | Sole ruleset authority. |
| `classResourceUsage` | Sole mutable resource-usage store for engine Clerics. Dedicated Channel/Flare still parse (zeroed after migration) so older backups load. |
| Production `CLERIC_2014` + Light Domain | Progression, features, spellcasting, cantrips, Channel, Warding Flare. |
| `progression.ts` / `calculations.ts` / `spellbook.ts` Cleric tables | Still used by **unit tests** and by `none` level-up (HP/hit dice). Not the live 2014 Cleric app path. Removing them would drop the regression baseline without replacing those tests. |
| `isCleric` / `isLightDomain` 2014 identity fallbacks | Class-name / subclass-name, not Adrik-name. Used by Spells/Combat gating and migrate. 2024 named Cleric stays false (empty catalog). |
| Dedicated `channelDivinity` / `wardingFlare` schema fields | Parse compatibility. Engine Clerics zero them after copying `used` once into `classResourceUsage`. |
| `DATA_VERSION` 3 | No bump. Complete backups already parse. |

---

## 3. Remaining legacy code

| Code | Purpose |
| --- | --- |
| `applyLevelUp` / `previewLevelUp` Cleric branch | Regression tests (`progression.test.ts`, engine comparison tests). App dispatcher sends 2014 Clerics with `classes[]` to the engine, so this is unused on the live Cleric path. An identity-only 2014 Cleric that never ran `migrateCharacter` would still hit it. |
| Null-definition resource APIs (`matchLegacyClericResources`) | Engine tests of the old dedicated-field adapter. No app dispatcher caller. |
| `togglePrepared` / `toggleCantrip` | `none` classes and tests. Engine Clerics use `selectPrepared` / `selectCantrip`. |
| `createDefaultAdrik` / `emptyAdrikLibrary` / `ADRIK_LOCAL_ID` | Test fixture and stable id for **existing** library rows plus v1 **key** migration. |
| Identity substring `isCleric` / `isLightDomain` | 2014 sheets whose `classes[]` is empty but display names still say Cleric / Light. |
| Product copy that names Adrik | App title, empty-library explanation on the character list. Not mechanics. |

---

## 4. Test and build results

`npm test`: **295/295**.

Covered for this milestone in addition to existing 2.4D-D coverage:

- Dispatcher is only `engine` \| `none`.
- New 2014 Light Cleric is engine-backed and does not inherit Adrik AC/HP/gear.
- Complete Adrik backup import keeps name, race, class, HP 38, AC 18, Wis 18, cantrips, and equipment.
- Incomplete v1 named Adrik keeps present fields and does **not** fill deity, personality, or gear from the template.
- Unnamed AC 18 / HP 38 is not treated as Adrik.
- Corrupt v1 JSON recovers a blank sheet, not Adrik.
- Library save does not dual-write the legacy v1 key.
- Single-character wrap no longer forces `local-adrik-frostbeard`.
- New Light Cleric Channel/Flare spend, short rest, and long rest use `classResourceUsage`.
- Fighter and 2024 Cleric-named sheets stay `none`.
- Legacy v1 **storage key** migration still uses `ADRIK_LOCAL_ID` so his existing local id is unchanged.

`npm run lint`: pass.

`npm run build`: pass.

`npx cap sync android`: pass.

`./gradlew assembleDebug`: pass.

Physical-device testing: **not run**.

---

## 5. Outstanding risks

- Incomplete **v1** files that relied on `looksLikeAdrik` fills (personality, deity, gear, class) now parse as blanks plus whatever fields are in the file. Marc confirmed a complete off-device JSON backup; restore from that, not from a stub v1.
- `applyLevelUp` still contains a 2014 Cleric table. It is not the app path for a migrated Cleric. Deleting it is a later test-migration, not required to stop Adrik-as-architecture.
- Dedicated Channel/Flare fields remain on the schema until a future `DATA_VERSION` bump. They are zeroed for engine Clerics and must not be written as live usage.
- No 2024 Cleric. No other production classes.

---

## 6. Checks run

| Check | Result |
| --- | --- |
| `npm test` | 295/295 pass |
| `npm run lint` | pass |
| `npm run build` | pass |
| `npx cap sync android` | pass |
| `./gradlew assembleDebug` | pass (`android/app/build/outputs/apk/debug/app-debug.apk`) |
| Physical device | not run |
