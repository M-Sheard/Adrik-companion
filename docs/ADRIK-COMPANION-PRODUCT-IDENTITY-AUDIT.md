# Product identity audit — remove Adrik-specific identity

Investigation only. No code, branding, package identifiers, data, tests, or branches were changed.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `feature/complete-2014-class-system` |
| Source inspected | `e81f4dc` |
| Date | 20 December 2026 |
| Related audit | [ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md](ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md) |

The application is no longer an Adrik-specific companion. It is a general D&D 5e character companion. Adrik Frostbeard is one example character. He must not shape the default experience, branding, or functionality.

A new product name is a separate decision. This audit does not propose one.

## Summary

Fresh installations already start with an empty library. The app does not create Adrik for a new user. Creation, class automation, and character switching already operate on the selected character record. Creating a sheet named Adrik Frostbeard does not copy his gear or spells; `src/logic/isolation.test.ts` already checks that.

The product still presents itself as Adrik Companion. Combat and the dice roller still give a calculated attack only to equipment id `lightbringer`. Armour and shield notes on Combat appear only for ids `dragonguard` and `shield`. A large test suite uses Adrik’s confirmed sheet as a Cleric fixture. Storage keys, backup format strings, the Android application id, and the legacy record id `local-adrik-frostbeard` are part of existing saves. Changing those identifiers without a migration would hide or destroy current characters.

## Classification

- **Must change before beta** — user-facing identity, or behaviour that only works for Adrik’s sheet.
- **Historical documentation that should remain** — milestone records of how the project was built.
- **Useful regression fixture that should remain but be clearly separated from production data** — Adrik’s sheet, kept as a test case.
- **Already generic and requiring no change** — behaviour that already follows the selected character.

Storage keys and the Android application id are listed separately. They contain `adrik`, but renaming them before beta is a data-loss risk. They are not a branding change.

## 1. Name, branding, titles, icons, and package identifiers

| Finding | Where | Classification |
| --- | --- | --- |
| Browser title `Adrik Companion` | `index.html` | Must change before beta |
| Apple web-app title `Adrik` | `index.html` | Must change before beta |
| Description “Personal D&D 5e companion for Adrik Frostbeard.” | `index.html` | Must change before beta |
| PWA name `Adrik Companion`, short name `Adrik` | `vite.config.ts` | Must change before beta |
| PWA description already says the app is for multiple independent characters | `vite.config.ts` | Already generic |
| In-app header, loading screen, and storage-error screen say `Adrik Companion` | `src/App.tsx` | Must change before beta |
| Android display name `Adrik Companion` | `android/app/src/main/res/values/strings.xml`, `AndroidManifest.xml` label | Must change before beta |
| Capacitor `appName` `Adrik Companion` | `capacitor.config.ts`, `android/app/src/main/assets/capacitor.config.json` | Must change before beta |
| README title and Adrik-specific product claims | `README.md` | Must change before beta |
| Package name `adrik-companion` | `package.json`, `package-lock.json` | Not shown in the app. Change only if the approved product name requires it. |
| Android application id and namespace `com.adrikcompanion.app` | `capacitor.config.ts`, `android/app/build.gradle`, `strings.xml` | Keep for beta. A new application id installs as a different Android app and does not open the existing local library. |
| Custom URL scheme `com.adrikcompanion.app` | `strings.xml` | Keep with the application id. |
| PWA icons | `public/favicon.svg`, `public/icons/*`, `scripts/make-icons.py` | Already generic. Gold circle on a dark square. No character name or portrait. |
| Android launcher and splash | `android/app/src/main/res/mipmap-*`, `drawable*/splash.png` | Already generic. These are the default Capacitor mark, not an Adrik portrait. Replace only if the approved branding asks for a new mark. |
| GitHub repository name | repository URL | Naming decision. Do not rename the repository as part of the first branding pass. |

## 2. Hardcoded Adrik character data and defaults

`createDefaultAdrik` in `src/data/defaults.ts` is the full confirmed sheet: Adrik Frostbeard, Hill Dwarf, Cleric, Light Domain, level 5, Pelor, Lost Mine of Phandelver, ability scores, 38 HP, AC override 18, speed override 30, Lightbringer, Dragonguard, shield, Boots of Striding and Springing, and personal backstory.

The comment on that function says it is for tests and complete-export comparison, and is not a runtime seed. The only production import is `emptyAdrikLibrary` in `src/logic/characterLibrary.ts`, which is labelled as a test fixture. Production load paths call `emptyLibrary()`.

| Finding | Classification |
| --- | --- |
| `createDefaultAdrik` and `emptyAdrikLibrary` | Useful regression fixture. Move them out of production defaults so a later change cannot seed them into a fresh install. |
| `ADRIK_LOCAL_ID` = `local-adrik-frostbeard` | Keep for existing saves and legacy migration. `createCharacter` already gives new records a generated id. |
| Legacy single-character migration assigns `ADRIK_LOCAL_ID` to whatever is in `adrik-companion-v1` | `src/logic/storage.ts` | Keep for beta so an old single-character save still opens. Current library saves do not write that legacy key; `saveCharacter` is used by tests. Do not assign this id to newly created characters. |
| New blank characters | Already generic. `createBlankCharacter` starts with empty equipment, empty spells, abilities 10, and no personal story. |

## 3. Components and calculations that only work correctly for Adrik

| Finding | Where | Classification |
| --- | --- | --- |
| Combat shows a calculated attack only when equipment id is `lightbringer` | `src/screens/CombatScreen.tsx`, `lightbringerAttackBonus` and `lightbringerDamageBonus` in `src/logic/calculations.ts` | Must change before beta. The bonus is Strength modifier + proficiency + 1, and damage is Strength + 1. The item’s own `magicalBonus` is displayed and not used in that formula. A weapon added on the Character tab gets a generated id, so another +1 mace does not receive this path. |
| Dice roller adds a Lightbringer attack only for equipment id `lightbringer`, and labels the button `Lightbringer` even if the item were renamed | `src/components/DiceRoller.tsx` | Must change before beta. |
| Combat lists extra weapons from `extraWeapons`, and says there are no weapons when `lightbringer` is absent and `extraWeapons` is empty | `src/screens/CombatScreen.tsx` | Must change before beta. An equipment item with category `weapon` is not listed as a Combat attack unless its id is `lightbringer`. The Character tab keeps equipment and extra weapons as separate lists. |
| Combat shows armour and shield notes only for ids `dragonguard` and `shield` | `src/screens/CombatScreen.tsx` | Must change before beta. AC calculation already finds equipped armour and shield by category, including items with generated ids. |
| Armour-name table includes `dragonguard` as medium armour, base 14 | `src/logic/classRules.ts` | Useful for Adrik’s existing sheet if armour fields are missing. Adrik’s saved Dragonguard already stores `armorKind` and `armorBase`, so AC does not depend on that name. A generic table can keep the name. Combat display should not depend on the id. |
| Boots of Striding speed rule matches any equipped item whose name contains `striding` | `src/logic/calculations.ts` | Already generic, though it began as Adrik’s boots. |
| Light Domain helpers and the Spells heading | `src/logic/identity.ts`, `src/screens/SpellsScreen.tsx` | Already generic. They key off Cleric and Light Domain, not Adrik’s name. |
| Hill Dwarf speed and level-up HP | `src/logic/calculations.ts`, `src/logic/classAutomation.ts` | Already generic race-name rules. They remain incomplete, as the character-building audit records. |
| Dedicated `channelDivinity` and `wardingFlare` fields | `src/types.ts`, `src/logic/classEngine/compatibility.ts` | Already generic legacy Cleric fields. The compatibility comment still says “Adrik’s dedicated fields”. The fields apply to any older Cleric sheet that still stores them. |
| Class engine, spell lists, creation, and level-up | production class files | Already generic for any matching 2014 class and subclass. No production gameplay check compares the character name to Adrik Frostbeard. |

## 4. Onboarding and first launch

| Finding | Classification |
| --- | --- |
| Empty library shows “No characters yet” and says the app will not invent Adrik | `src/screens/CharactersScreen.tsx` | The empty start is correct. The sentence still names Adrik. Must change the wording before beta. |
| New-character help says creation does not copy Adrik’s spells, gear, or story | `src/screens/CharactersScreen.tsx` | Must change before beta. The behaviour is already correct. |
| Fresh web load with no stored library returns an empty library | `src/logic/storage.ts` | Already generic. `characterLibraryRepository.test.ts` expects zero characters when nothing is stored. |
| Android native load with no native files and no legacy web library returns empty | `src/logic/nativeCharacterLibraryRepository.ts` | Already generic. |
| Header shows “No character” when the library is empty | `src/App.tsx` | Already generic. |
| Corrupt-library copy says the app will not invent a character | `src/App.tsx` | Already generic. |
| `useCharacter` falls back to ruleset 2024 when no character is open | Already recorded in the character-building audit. Not Adrik-specific. Correct it with the other 2014 default work. |

Existing installs that already contain Adrik must keep that record. Removing a pre-created character applies to fresh installations, not to libraries that already saved him.

## 5. Tests, fixtures, and regression checks

`createDefaultAdrik` is imported by 26 test files, including calculations, spellbook, resources, progression, ruleset, storage, validation, class automation, and class tests that prove another class did not inherit his Cleric resources. Those tests lock real sheet behaviour: spell save DC 15, prepared limit 9, AC override 18 against calculated equipment AC 16, and isolation from other characters.

`emptyAdrikLibrary` is the saved library used by repository, backup, isolation, and ruleset tests. Those tests are about persistence, not about making Adrik the default character.

| Finding | Classification |
| --- | --- |
| Adrik sheet as a confirmed level 5 Light Domain fixture | Useful regression fixture. Keep the numbers. Move the fixture beside the tests. |
| Persistence tests that save `emptyAdrikLibrary` and expect `local-adrik-frostbeard` | Useful regression fixture for legacy id compatibility. Add separate tests that a fresh library is empty and that a newly created character does not receive Adrik’s id, gear, or story. |
| Isolation test that creates a blank sheet named Adrik Frostbeard | Already useful. It shows the name alone does not copy his gear. Keep it. |
| Class tests that use Adrik only to prove another class does not inherit his Cleric resources | Useful, but they should say they are using a Cleric fixture. They should not be the only proof that a new Fighter or Wizard works. |
| Dice tests that use Adrik only to prove a roll does not mutate the sheet | Can stay, or can use any sheet. Not a production dependency. |
| `rollRequest.test.ts` uses label `Lightbringer` as sample roll text | Not a production dependency. Can remain as sample text or be renamed later. |
| Future paper-sheet import test | Use Adrik’s saved sheet as the example import case, after the importer exists. Do not pre-create him on a fresh install to support that test. |

## 6. Documentation, storage, and build configuration

Must change before beta, after a name is approved where the change is visible branding:

- `index.html`
- `vite.config.ts` manifest name and short name
- `src/App.tsx` visible product name
- `android/app/src/main/res/values/strings.xml` display strings
- `capacitor.config.ts` and generated `android/app/src/main/assets/capacitor.config.json` display name
- `README.md`, including “Light Domain remains automated for Adrik”, the AC 18 product note, and the claim that the legacy key is still written whenever Adrik is on the device
- Current empty-state and creation copy in `src/screens/CharactersScreen.tsx`
- User-facing backup error text in `src/logic/validate.ts`, `src/logic/backup.ts`, and `src/logic/characterLibrary.ts`, which currently say “Adrik Companion”
- Current operational docs that are now wrong: `DEVELOPMENT_WORKFLOW.md` still says the companion seeds Adrik on a fresh install and dual-writes Adrik to `adrik-companion-v1`. Current library saves write the library keys only.

Keep readable, and do not rename in the first branding pass:

- `LIBRARY_FORMAT` `adrik-companion-library`
- backup `app: 'adrik-companion'`
- acceptance of `adrik-table-library` on import
- localStorage keys `adrik-companion-v1` and `adrik-companion-library-v1*`
- native files under `adrik-companion/`
- export file names such as `adrik-companion-library-YYYY-MM-DD.json` and `adrik-companion-unreadable-save.json`
- Android application id `com.adrikcompanion.app`

Single-character export file names already use the character name. That path is already generic.

A later rename of the compatibility identifiers needs a read-old-write-new migration and a backup round trip. Until then, changing only the display name preserves existing characters.

Historical documentation that should remain:

- Milestone reports under `docs/ADRIK-COMPANION-MILESTONE-*`
- Earlier audits, including the class-system audits, the first companion audit, the table-edition audit, and the character-building coverage audit
- `docs/PHASE-1-ARCHITECTURE.md`, `docs/CLASS-SYSTEM.md`, and table-edition notes that describe the split from Adrik-table

Current operational docs that should be updated after the name decision, without rewriting history:

- `AGENTS.md`
- `DEVELOPMENT_WORKFLOW.md`
- `PROJECT_STATUS.md`
- `docs/ai-communication/PROTOCOL.md`

`.githooks/pre-push` mentions Adrik-companion and Adrik-table only to refuse a push to the frozen table repository. That guard should remain until the repository names themselves change.

`docs/ai-communication/NEXT-TASK.md` is an older companion-system task record. Leave it as history. It is not the current product identity.

## Required future behaviour

| Requirement | Current state |
| --- | --- |
| Fresh installations contain no pre-created Adrik | Already true for an empty library. |
| Users can create or import their own characters | Already true. Creation and JSON backup import exist. |
| Character data belongs to the selected record | Already true for library records. |
| No gameplay depends on Adrik’s identity | Mostly true. Combat and dice still depend on his item ids. No calculation reads the name Adrik Frostbeard. |
| Adrik’s sheet is a future scanning/import test case | Not implemented. Keep the fixture for that later test. |
| Existing records and backups are not destroyed | Requires keeping storage keys, backup format strings, application id, and `local-adrik-frostbeard` until a migration exists. |
| Local-first architecture stays | Already true. Do not add accounts as part of this change. |

## Risks

- Changing `com.adrikcompanion.app` creates a second Android app. The installed app’s files stay under the old id.
- Renaming localStorage keys or the native `adrik-companion` directory without reading the old locations makes existing libraries look empty.
- Rejecting backups whose `app` or `format` still says `adrik-companion` would block restore of current exports.
- Deleting `createDefaultAdrik` before tests have a separated fixture would remove the only locked copy of the confirmed sheet.
- Replacing Lightbringer’s special attack without a generic weapon attack path would remove the only calculated weapon attack Adrik’s sheet currently shows. The replacement should use the selected character’s equipped weapons, ability, proficiency, and magical bonus, and should still show extra weapons that already store a typed attack bonus.
- Showing Dragonguard and shield notes by id hides the same notes for armour and shields a player adds later.
- A display-name change does not require a data migration. An identifier change does.
- Current workflow text that still says a fresh install seeds Adrik can cause a later change to “fix” behaviour that the current source no longer has.

## Recommended implementation order

1. Approve a product name and branding. Do not invent one in implementation.
2. Separate the Adrik fixture from production defaults. Keep `createDefaultAdrik` available to tests only.
3. Replace the Lightbringer, Dragonguard, and shield id checks with character-owned weapon, armour, and shield display. Include equipment weapons that are not named Lightbringer.
4. Change user-facing names, titles, manifest text, Android display name, README, empty-state copy, and backup error wording. Leave storage keys, backup format, application id, and the legacy record id unchanged.
5. Keep reading old backup format strings. If export file names change, still accept the old names on import.
6. Update tests so a fresh library is empty, a new character is not Adrik, and the Adrik fixture remains a regression and future import case.
7. Correct current workflow docs that still describe Adrik as the seeded character.
8. Only after that, and only with an approved migration, consider renaming storage identifiers or the Android application id.

This identity work belongs in the 2014 beta roadmap. The display-name and Adrik-specific combat changes are beta requirements. The identifier migration is not required for beta if the current keys keep existing saves readable.

## Roadmap placement

This is Milestone G in the character-building roadmap. Do the safe parts before or beside Milestone A:

- **G1, before beta:** separate the fixture, remove Adrik-only combat and dice paths, and change user-facing branding after the name is approved.
- **G2, before beta:** keep storage and backup identifiers readable, and add tests that a fresh install is empty.
- **G3, after beta unless approved earlier:** optional identifier migration for storage keys, backup format, and application id.
- **Later, with scanning:** use Adrik’s sheet as one paper-import test case. Do not ship him as the sample character on a fresh install.

Milestone F, paper-sheet scanning, should use a confirmed sheet such as Adrik’s as a test case. It should not restore the old first-launch behaviour.

## Affected files

User-facing branding and copy:

- `index.html`
- `vite.config.ts`
- `src/App.tsx`
- `src/screens/CharactersScreen.tsx`
- `src/logic/validate.ts`
- `src/logic/backup.ts`
- `src/logic/characterLibrary.ts`
- `android/app/src/main/res/values/strings.xml`
- `capacitor.config.ts`
- `android/app/src/main/assets/capacitor.config.json`
- `README.md`

Adrik-specific gameplay paths:

- `src/screens/CombatScreen.tsx`
- `src/components/DiceRoller.tsx`
- `src/logic/calculations.ts`
- `src/logic/classRules.ts`
- `src/data/defaults.ts`

Compatibility identifiers to keep readable:

- `src/types.ts`
- `src/logic/storage.ts`
- `src/logic/nativeCharacterLibraryRepository.ts`
- `android/app/build.gradle`
- `package.json`

Fixture and tests:

- `src/data/defaults.ts`
- `src/logic/characterLibrary.ts`
- the 26 test files that import `createDefaultAdrik`
- repository and backup tests that import `emptyAdrikLibrary`

Current docs to update after the name decision:

- `README.md`
- `AGENTS.md`
- `DEVELOPMENT_WORKFLOW.md`
- `PROJECT_STATUS.md`
- `docs/ai-communication/PROTOCOL.md`

## What this pass did not do

- No application code, branding, package identifiers, data, or tests were changed.
- No product name was proposed.
- The automated suite was not re-run. No application code changed.
- Android launcher art was inspected and is the default Capacitor mark. PWA icons were inspected and contain no character name.
