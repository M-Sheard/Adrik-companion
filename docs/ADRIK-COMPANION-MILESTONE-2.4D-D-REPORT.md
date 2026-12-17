# Adrik Companion — Milestone 2.4D-D report

Complete 2014 Cleric engine integration. The live five-tab app uses the production 2014 Cleric + Light Domain engine for supported Cleric characters, including restored Adrik as an ordinary record.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `791ec9a` (Milestone 2.4D-C docs SHA) |
| Implementation commit | `7f0ea7f` |
| Screen polish | `c7d37de` |
| Preparation timing | `916fa69` |
| Cantrip replacement | `de179a7` |
| Additional cantrips at 4 and 10 | *(this correction)* |
| Related | [2.4D-C](ADRIK-COMPANION-MILESTONE-2.4D-C-REPORT.md), [2.4D-A](ADRIK-COMPANION-MILESTONE-2.4D-A-INTEGRATION-INVESTIGATION.md), [2.4D-A1](ADRIK-COMPANION-MILESTONE-2.4D-A-INTEGRATION-INVESTIGATION.md), [2.4D-B](ADRIK-COMPANION-MILESTONE-2.4D-B-LEGACY-RETIREMENT-INVESTIGATION.md) |

---

## 1. Integration architecture

`CharacterRecord.ruleset` is the sole ruleset authority. Dispatch lives in `src/logic/classAutomation.ts`.

| Kind | When | What the app uses |
| --- | --- | --- |
| `engine` | Primary class id matches a ready **production** definition (`engineDefinitionFor` + `engineIsReady` + `matchEngineSubject`) | Generic engine APIs |
| `live-helpers` | 2014 Cleric (`isCleric`) when no ready production definition matches | Existing `progression.ts` / dedicated Channel-Flare helpers |
| `none` | Anything else, including every 2024 sheet | Manual level-up; no class automation |

Fixtures never appear in this dispatcher. A 2024 Cleric-named sheet cannot use 2014 definitions.

`live-helpers` is temporary. Removal condition (also in code as `LIVE_HELPERS_REMOVAL_CONDITION`):

> Delete live-helpers when every 2014 Cleric sheet matches a ready production definition, equivalence tests pass, and `progression.ts` / dedicated Channel-Flare UI paths are unused.

After this milestone, production 2014 Clerics (including restored Adrik) take `engine`. `live-helpers` remains only as the documented fallback if a 2014 Cleric has no primary `classes[]` row and therefore cannot match `CLERIC_2014`. `applyLevelUp`’s Cleric branch is still present for that fallback and for existing live-helper tests. It is not the application path for a migrated 2014 Cleric.

There is no permanent second class engine and no Cleric-specific dispatcher beyond this three-way kind.

---

## 2. Screens and workflows now using the engine

Five tabs unchanged. No UI redesign.

| Surface | Engine use |
| --- | --- |
| Character → level up | `previewCharacterProgression` / `applyCharacterProgression`. Blocks confirm when required choices are pending or invalid. Shows engine features, slots, Channel/Flare maxes, ASI. At Cleric 4 and 10, requires the additional ordinary cantrip; optional one-for-one replacement remains available on every Cleric level-up. |
| Features | Resolved features and descriptions from the definition. Resource pips from `listCharacterResources`. Subclass picker for the Divine Domain choice. Rest still uses the existing Rest panel. |
| Spells | `spellcastingView`: ability, DC, attack, prepared cap, ordinary cantrip cap, slot maxes, always-prepared domain spells, granted bonus cantrips. `selectPrepared` / `selectCantrip` for mutations. |
| Combat | Engine resource pips plus spend/restore buttons. Spell shortcuts use engine prepared / domain / granted cantrip lists. HP, AC, attacks, equipment, slots unchanged. Feature text is displayed; no invented combat handlers. |
| Journal | Unchanged. |

New 2014 Clerics and restored Adrik both go through `resolveClassAutomation`. Fighters and 2024 sheets stay on `none`.

---

## 3. Resource migration and authoritative storage

**Authoritative mutable usage** for engine Clerics is `classResourceUsage[id].used`. Maximums and recharge come from the definition and current character data (level, Wisdom, subclass). Dedicated `channelDivinity` / `wardingFlare` are **not** a second live usage store after migration.

**One-time migration** in `migrateCharacter` (library load, native/web storage load) and on single-character `inspectBackupText` import. Also applied at the start of engine spend / rest / level-up / prepare so an in-memory recovered Adrik sheet migrates before the first mutation. It is **not** copied on every render or every save.

Rules:

1. If the engine key is absent, copy dedicated `used` into `classResourceUsage`.
2. Never overwrite an existing engine `used` with dedicated `used`.
3. Zero dedicated `max` and `used` so the two cannot diverge.
4. Light Domain is required to seed Warding Flare usage.

`DATA_VERSION` remains **3**. Dedicated fields stay on the schema (zeroed) so older backups still parse. No version bump was necessary.

Sequential composition (2.4D-A1): short/long rest runs live rest first, then builds a fresh `EngineSubject` from that state, then `applyResourceRest`, then persists once. Level-up applies engine progression, then projects slot maxes from the **levelled** state.

---

## 4. Spellcasting integration

`selectPrepared` and `selectCantrip` (`src/logic/classEngine/prepare.ts`) are the missing mutation workflow.

2014 Cleric policy: replace the full ordinary prepared list after a long rest (`preparationChange`: replace all). `spellPreparationOpen` is the sheet flag. Missing or `true` is an open period (new Clerics and older backups get one initial opportunity). `false` locks ordinary prepared ids until the next long rest. Finish preparing on the Spells tab closes the period. Domain spells stay always-prepared. `DATA_VERSION` stays 3; the field is optional.

Ordinary cantrips use a separate window (`cantripSelectionOpen`). New Clerics and older backups get one initial opportunity on the Spells tab. After **Finish choosing cantrips**, ordinary cantrips cannot be added or removed on the Spells tab. When gaining a Cleric level, the player may optionally replace one ordinary cantrip (`LevelUpApply.cantripReplace`). At Cleric levels 4 and 10 the class table also grants one additional ordinary cantrip (`LevelUpApply.cantripLearn`); that pick is required on those level-ups and is a separate choice from the optional replacement. Light Domain *light* is granted, does not use the ordinary cap, and cannot be learned, dropped, or replaced here. Long rest does not reopen cantrip selection. Existing sheets are not given extra cantrips on load or import. Spell-preparation timing is unchanged.

Enforced:

- Always-prepared domain spells cannot be toggled and do not count against the prepared cap.
- Granted bonus cantrips (*light*) do not count against the ordinary cantrip table and cannot be unlearned here.
- Cannot prepare a spell above the highest slot level the character currently has.
- Cannot prepare beyond the prepared limit.

Custom library spells and existing `preparedSpellIds` / `knownCantripIds` are preserved. Unsupported classes still use `spellbook.ts`.

2024 Cleric is not implemented.

---

## 5. Legacy code removed and retained

**Retired from the live application path** (screens and `useCharacter`):

- Dedicated Channel/Flare spend/restore on Features and Combat for engine Clerics.
- Hardcoded Warding Flare / Channel / Destroy Undead / Radiance copy on Features (replaced by engine descriptions).
- `previewLevelUp` / `applyLevelUp` as the Character-tab path for engine Clerics.
- `togglePrepared` / `toggleCantrip` as the Spells-tab path for engine Clerics.
- Live rest as the only rest path for engine Clerics (live rest still runs first for HP/slots/custom resources, then engine resources).

**Retained on purpose:**

- `progression.ts` Cleric branch, `calculations.ts` Cleric tables, `spellbook.ts` live helpers — regression baseline and `live-helpers` fallback. Existing tests still call them directly and were not weakened.
- Shared helpers that happen to live in Cleric-related files (identity, domain spell ids in the library, backup/storage).
- `looksLikeAdrik`, `createDefaultAdrik`, `ADRIK_LOCAL_ID`, incomplete-v1 fill via Adrik defaults. **Retirement dependency:** the complete Adrik JSON backup has not been confirmed stored outside app-private storage in this environment. Recovery stays until Marc confirms that copy.

No Adrik-name gameplay. No `createDefaultAdrik` hidden fallback on ordinary character load. Fresh install is still an empty library.

---

## 6. Backup and restore compatibility

- Library parse (`parseLibrary` / `migrateCharacter`) migrates engine Clerics on load, restore, and merge.
- Single-character import (`inspectBackupText`) migrates after `validateBackup` so older Adrik JSON backups keep spent Channel/Flare uses.
- `validateBackup` itself still returns the parsed sheet without migration, so parse-only tests and round-trip shape checks remain.
- Export writes the migrated sheet once it has been loaded. Dedicated fields export as `{ max: 0, used: 0 }` plus `classResourceUsage`.
- Older backups without `classResourceUsage` remain valid (`DATA_VERSION` 3).
- Mixed-library 2014/2024 restore is unchanged except Adrik-shaped 2014 Clerics pick up engine usage.

---

## 7. Test results

`npm test`: **292/292** (was 256; 36 new tests in `src/logic/classAutomation.test.ts`, including 8 for preparation timing, 5 for cantrip replacement, and 7 for additional cantrips at 4 and 10). Existing tests were not weakened.

Covered:

- Dispatcher `engine` / `none`; fixtures never selected; 2024 Cleric-named sheet isolated.
- Synthetic 2014 Light Domain Cleric equivalent to restored Adrik when level, Wisdom, Constitution, and subclass match.
- Level 1–20 apply; feature unlocks; ASI events; slot projection; Channel max 3 at 18.
- Subclass required before 1→2; Light Domain selection writes the display name.
- Prepared cap, spell-level vs slots, domain spells, granted *light* excluded from the cantrip cap.
- Channel/Flare spend, restore, short rest (Channel only), long rest (both).
- Legacy used copied once; existing engine used not overwritten; dedicated mutation cannot change engine remaining.
- Older backup import; Adrik progression history kept.
- Multi-character library: Adrik engine, fighter `none`.
- Adrik-named fighter gets no Cleric automation.
- New 2014 Cleric does not inherit Adrik AC 18, HP 38, or equipment.
- Initial preparation opportunity; blocked outside the period; opened by long rest not short rest; multiple changes in one period; Finish preparing closes; prepared ids survive migration/backup; caps and domain protection still apply; 2024/fighter unrestricted.
- Initial cantrip selection; ordinary cantrips locked after the starting window; exactly one replacement per Cleric level-up; additional ordinary cantrip at 4 and 10 (optional replacement remains a separate choice); no additional pick at other levels; invalid/duplicate/granted/already-known additional picks rejected; Adrik load/import and non-granting level-ups do not add cantrips; Light Domain *light* is preserved and cannot be replaced.

UI follow-up after a synthetic Mira walkthrough (not a physical device): generic AC copy, Combat resource pips, granted cantrips tagged Always in the library list, Features skip of panels already highlighted, short-rest “Do not restore Warding Flare”, progression empty-state copy uses the sheet’s current level.

`npm run lint`: pass.

`npm run build`: pass.

Capacitor `cap sync android`: pass.

Android `assembleDebug`: *(recorded in §10 after the Gradle run)*.

Physical-device testing: **not run**.

---

## 8. Remaining limitations

- 2024 Cleric is not implemented. 2024 catalog is still empty.
- Other 2014 classes remain `none`.
- Other PHB domains can be stored; only Light Domain grants engine features.
- No multiclassing.
- Mechanic handlers are still description/registration only. Combat does not auto-calculate Radiance damage, Turn Undead, Divine Intervention, or Potent Spellcasting.
- 2014 Cleric preparation is now a long-rest window closed by **Finish preparing** on the existing Spells tab. No fifth-tab redesign.
- Ordinary cantrip additions outside character creation and the 4/10 level-up grant are still refused. A sheet that skipped those levels (for example Adrik, already 5) is not given the missed slot later.
- `live-helpers` and `applyLevelUp`’s Cleric branch remain until the removal condition in §1 is met (no remaining identity-only 2014 Cleric without `classes[]`).
- `DATA_VERSION` is still 3.

---

## 9. Retirement dependency requiring user confirmation

**Keep `looksLikeAdrik` / `createDefaultAdrik` recovery until Marc confirms that a complete Adrik JSON backup is stored outside app-private storage** (not only Capacitor `Directory.Data` / WebView `localStorage`).

This environment cannot see Marc’s device or SAF exports. Do not delete that recovery path in a later cleanup until that confirmation exists. It does not affect gameplay: Adrik is an ordinary restorable 2014 Light Domain Cleric on the engine.

---

## 10. Checks run

| Check | Result |
| --- | --- |
| `npm test` | 292/292 pass |
| `npm run lint` | pass |
| `npm run build` | pass |
| `npx cap sync android` | pass |
| `./gradlew assembleDebug` | pass (`android/app/build/outputs/apk/debug/app-debug.apk`) |
| Physical device | not run |
