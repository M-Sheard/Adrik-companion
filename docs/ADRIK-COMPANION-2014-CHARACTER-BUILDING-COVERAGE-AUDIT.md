# Adrik Companion — 2014 character-building coverage audit

Investigation only. No application code was changed.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `feature/complete-2014-class-system` |
| Source inspected | `333247e` — Require secure dice randomness and keep the narrow header on one line. |
| Date | 20 December 2026 |
| Scope | Remaining 2014 character-building and progression coverage, plus paper character-sheet scanning and import. Product-identity findings are in [ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md](ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md). |
| Out of scope | Rebuilding the 12 classes or 40 subclasses; dice, layout, navigation, and collapsing work already accepted; Adrik-table; `main`; merge, release, or deploy |

Class and subclass definitions were treated as established. This audit checks the character-building systems around them: races, backgrounds, feats, ability scores, proficiencies, equipment, creation, level-up, spells, persistence, and ruleset separation.

Status words used below:

- **Fully implemented and tested** — behaviour works and existing tests cover it.
- **Implemented but only descriptive/manual** — the sheet can record the fact; the app does not apply it. That is acceptable for a tabletop companion when the player can see and edit the result.
- **Partially implemented** — some of the rule is applied and some is not.
- **Missing** — no data or flow for the rule.
- **Implemented but potentially incorrect** — the app produces a number or record that disagrees with 2014 rules.
- **Unverified** — source was read, but the behaviour was not exercised in this pass.

Stale documents were not used as proof. `PROJECT_STATUS.md` still contains an older class-automation snapshot. `docs/ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md` still says the new-character default is 2024. Current source defaults new characters to 2014 (`DEFAULT_NEW_CHARACTER_RULESET` in `src/logic/ruleset.ts`).

## Summary

The class engine, choice system, spellcasting limits, resource tracking, level-up shell, and character storage are real and reusable. A new 2014 character can be named, given a catalog race and class, and then asked for class skills, subclass choices, cantrips, known spells, and a Wizard spellbook.

The sheet that creation produces is not yet a complete 2014 character. Ability scores start at 10. Hit points equal one hit die even when the character is created above level 1. Class saving-throw proficiency is written in feature text and is not applied to the save bonus. Racial ability increases, languages, traits, and most racial speeds are not applied. Backgrounds and feats have no catalogues. Starting equipment is empty. Ordinary spell pickers use SRD lists and omit many 2014 PHB spells. Five subclass grants point at spell ids that have no library text, so those spells disappear from the Spells tab.

Paper-sheet scanning is not present. The data model can hold most of a finished sheet after the player edits it. It cannot yet hold every standard 2014 field as structured data, and creation currently writes placeholder numbers that an importer must not treat as confirmed.

## 1. Races and species

**Status: Partially implemented.** Catalog selection and ruleset separation work. Racial mechanics are mostly missing. Two speed and hit-point rules that do exist are incomplete or name-based.

Sources: `src/data/raceCatalog.ts`, `src/data/raceCatalog.test.ts`, `src/logic/characterCreation.ts`, `src/logic/calculations.ts` (`baseSpeedForRace`, `calculatedSpeed`), `src/logic/classAutomation.ts` (`withHpBonuses`), `src/screens/CharactersScreen.tsx`, `src/screens/CharacterScreen.tsx`.

What works:

- The 2014 list is Hill Dwarf, Mountain Dwarf, High Elf, Wood Elf, Dark Elf (Drow), Lightfoot Halfling, Stout Halfling, Human, Dragonborn, Forest Gnome, Rock Gnome, Half-Elf, Half-Orc, and Tiefling, plus Custom / Homebrew.
- 2014 creation rejects 2024 species ids. 2024 creation lists species names only.
- The creation screen says racial features are not automated.
- After creation, Race is free text on the Character tab.

What is missing or incorrect:

- No racial ability-score increases. A new Hill Dwarf still has Constitution 10 and Wisdom 10.
- No racial traits, darkvision, languages, weapon or armour training, tool choices, or innate spells. High Elf, Drow, Forest Gnome, Rock Gnome, and Tiefling innate magic is not offered.
- No Half-Elf ability and skill choices, no Dragonborn ancestry, no Human extra language, and no Variant Human.
- Speed is a substring check: a race name containing `dwarf`, `halfling`, or `gnome` gets 25 feet. Everything else gets 30. A created Wood Elf calculates as 30 feet. The 2014 Wood Elf speed is 35 feet. A created Hill Dwarf correctly calculates as 25, and `characterCreation.test.ts` checks that one case.
- Stored `speed` on a new sheet is 30. The Character tab shows calculated speed unless speed is overridden. Editing Race later changes calculated speed through the same substring rule.
- Hill Dwarf hit points: level-up preview adds `+ 1 (Hill Dwarf)` when the race string contains `hill dwarf`. A new level 1 Hill Dwarf Cleric was created with 8 maximum hit points. Dwarven Toughness also raises hit-point maximum by 1 at 1st level, so that starting value is short by 1 even with Constitution 10.
- Custom race text is stored and receives no racial rules. That is reasonable for homebrew if the sheet stays editable.

Tests: `raceCatalog.test.ts` covers list membership and ruleset separation only. No test covers racial ability increases, Wood Elf speed, languages, or innate spells.

## 2. Backgrounds

**Status: Missing as a character-building system. The name can be typed.**

Sources: `src/types.ts` (`Identity.background`), `src/screens/CharacterScreen.tsx`, `src/data/defaults.ts` (`emptyIdentity`).

- Creation does not ask for a background.
- The Character tab has a free-text Background field. The hint says “Not yet specified”.
- There is no background catalogue, skill grant, tool grant, language grant, starting equipment, or feature text.
- Personality, ideals, bonds, flaws, and backstory can be typed later. They are not part of creation.

Earlier class-system plans deliberately left backgrounds as independent skill ticks. That kept the class engine smaller. It does not give a 2014 character the skills, tools, languages, or equipment a PHB background grants. A player can type “Soldier” and tick Athletics and Intimidation by hand. Nothing checks that those ticks match the background.

Tests: none for background grants.

## 3. Feats and ability score improvements

**Status: Partially implemented.** Class ASI levels are recognised, including Fighter 6 and 14 and Rogue 10. The improvement itself is a note. Feats are missing.

Sources: production class progression rows with `events: ['asi']`, `src/logic/classEngine/progression.ts`, `src/logic/classAutomation.ts`, `src/screens/CharacterScreen.tsx`, `src/logic/calculations.ts` (`hasAsiAtLevel`), `src/logic/progression.ts`.

What works:

- Engine level-up sets `preview.asi` from the class table. A Fighter advancing from 5 to 6 showed `asi: true`. That is the class table, not the generic 4/8/12/16/19 helper.
- The level-up dialog asks for “Ability score improvement notes” and stores the text on the level record.
- Ability scores can be edited afterwards on the Character tab.

What is missing:

- The ASI text is not applied to ability scores. The player must edit the six scores by hand.
- The ASI feature description says to increase one score by 2 or two scores by 1, to a maximum of 20. It does not offer the 2014 optional feat in place of that increase.
- There is no feat catalogue, prerequisite check, or feat benefit. A search of application source found no feat records.
- The generic helper `hasAsiAtLevel` only knows 4, 8, 12, 16, and 19. Live 2014 class level-up uses the engine table, so Fighter 6 and Rogue 10 still prompt. A non-engine sheet uses the generic helper and would miss those extra ASI levels.

Tests: class tests assert ASI feature ids and `events: ['asi']`. No test applies an ASI to ability scores or records a feat.

## 4. Ability scores

**Status: Partially implemented.** Manual scores, modifiers, and overrides work. Generation methods are missing, and new sheets start from placeholder scores.

Sources: `src/data/defaults.ts` (`createBlankCharacter`), `src/screens/CharacterScreen.tsx` (`AbilityEditor`), `src/logic/calculations.ts`, `src/logic/validate.ts`.

- New characters start with every ability at 10. There is no standard array, point buy, rolled entry, or racial adjustment during creation.
- The Character tab accepts manual scores and shows the 2014 modifier. `calculations.test.ts` covers modifier rounding.
- Ability modifiers can be overridden.
- Load clamps scores to 1–30. A live edit of `0` is stored until the next parse.
- Level-up hit points use the Constitution modifier from the stored score. Ability-modifier overrides are not used by the engine hit-point formula (`abilityModifier(state.abilities.con)` in `src/logic/classEngine/progression.ts`).
- Changing Constitution after creation does not recalculate maximum hit points.

Tests cover modifiers and overrides. No test covers point buy, standard array, or creation-time ability entry.

## 5. Proficiencies

**Status: Partially implemented.** Skill choices from the class engine update the sheet and skill bonuses. Class saving throws, armour, weapons, and languages do not drive the sheet. Tools are recorded and not shown.

Sources: `src/logic/classEngine/production/skillChoices.ts`, `src/logic/classEngine/resolve.ts`, `src/logic/skillProficiencySources.ts`, `src/logic/classEngine/savingThrows.ts`, `src/logic/classAutomation.ts`, `src/screens/CharacterScreen.tsx`, `src/screens/FeaturesScreen.tsx`, production `*-proficiencies` features.

Skills:

- Each production class has a class-skill choice. Choosing Fighter skills `athletics` and `perception` set those proficiencies and recorded source `fighter-class-skills`.
- Skill bonuses use proficiency and Expertise when the skill is proficient.
- Bard Jack of All Trades adds half proficiency to skills that are not proficient.
- The Character tab still labels the Skills section “Proficiencies unconfirmed” and says “No skill proficiencies are confirmed,” even after class skills are chosen. The ticks and bonuses can still be correct while that label is stale.
- Independent ticks remain available. That is the current way to record background or racial skills.

Saving throws:

- Each class definition stores the correct 2014 saves, and `phb2014Combinations.test.ts` checks those arrays.
- The save bonus uses the Character-tab tick or a later feature grant such as Diamond Soul or Slippery Mind. It does not read `definition.savingThrows`.
- A new level 5 Fighter was created with every save tick false. Strength save proficiency was false and the Strength save bonus was `+0`. A level 5 Fighter proficient in Strength saves should add the +3 proficiency bonus.
- The proficiency feature text names the saves. The player can tick them by hand. Until that happens, the calculated save is wrong.
- Adrik’s stored sheet already has Wisdom and Charisma ticked, so the personal Cleric sheet can look correct while a newly created Cleric does not.

Armour, weapons, tools, languages:

- Class features grant armour training and weapon ids as mechanics. Equipping plate still calculates AC. Nothing warns that the character lacks proficiency, and nothing applies the 2014 non-proficiency penalties. For a tabletop companion, a warning is enough; silent incorrect attack math is the part to avoid. Weapon attack bonuses are free text on extra weapons, so the app does not currently compute a weapon attack from proficiency.
- Druid metal restrictions are descriptive.
- Monk tool choice and Battle Master Student of War store `toolProficiencySources`. No Character or Features list shows tool proficiencies.
- There is no character language field. Ranger Favoured Enemy and some subclass choices use `PHB_LANGUAGES`, but racial and background languages are not stored as a list.
- Fighting Style is recorded. The Fighter feature text says attack and AC bonuses are not applied automatically. Defense therefore does not change AC. That matches the existing “displayed, not executed” class-engine rule, provided the player can apply the bonus.

Tests: skill-source and Expertise tests exist. No creation test asserts that a new Fighter is proficient in Strength and Constitution saves.

## 6. Equipment

**Status: Partially implemented.** Inventory, quantities, armour class, shields, attunement, and manual weapons work. Starting equipment is missing. Proficiency and many item effects are manual.

Sources: `src/screens/CharacterScreen.tsx`, `src/logic/calculations.ts` (`calculatedEquipmentAc`), `src/logic/classRules.ts` (`inferArmorFromName`), `src/logic/classAutomation.ts` (`characterEquipmentAc`), `src/screens/CombatScreen.tsx`, `src/types.ts` (`Equipment`, `ExtraWeapon`).

What works:

- The player can add equipment, set quantity, category, equipped state, magical bonus, charges, and attunement.
- Named armour is recognised, including leather, chain mail, half plate, and plate. Plate plus a shield with Dexterity +2 calculated as AC 20. `calculations.test.ts` covers leather, plate, and plate plus shield.
- Barbarian and Monk Unarmoured Defence can add to AC when no armour is equipped.
- AC and speed can be overridden.
- Extra weapons store a typed attack bonus and damage. Combat can roll from that typed bonus. The app does not derive the attack bonus from ability, proficiency, or fighting style.
- Currency can be entered. New sheets start with empty currency.

What is missing:

- Creation does not offer class or background equipment.
- A new sheet has empty equipment and AC 10.
- There is no pack catalogue, ammunition tracking beyond a named item and quantity, or tool items granted from a proficiency choice.
- Boots of Striding change calculated speed when an equipped item name contains `striding`. Other magic-item effects are notes.

Tests cover AC formulas. No test covers starting equipment, because that flow does not exist.

## 7. Character creation

**Status: Partially implemented.** Name, ruleset, race, class, subclass timing, and class choices are gated. Ability scores, background, equipment, racial choices, hit points, and saving throws are not part of a finished 2014 creation.

Sources: `src/screens/CharactersScreen.tsx`, `src/logic/characterCreation.ts`, `src/logic/choiceCompletion.ts`, `src/data/defaults.ts`, `src/logic/characterLibrary.ts`, `src/logic/validate.ts` (`migrateCharacter`).

What works:

- New characters default to 2014. 2024 can be chosen explicitly. 2024 creation explains that classes are not catalogued and must be custom.
- Required fields, custom names, subclass level, and subclass-to-class membership are validated.
- After the draft is built, mandatory class choices and spell deficits open a creation modal. Closing the modal discards the unsaved draft. Finish stays blocked until `canCompleteCreation` passes.
- A new Wizard is asked for class skills, 3 cantrips, and 6 spellbook spells. A new Cleric is asked for class skills and cantrips. Prepared spells are not required at creation; preparation remains available on the Spells tab.
- Migration projects spell slots for engine casters. A new Wizard had two 1st-level slots. A new level 5 Wizard had the 4/3/2 slot row.

What is incomplete or incorrect:

- Creation never asks for ability scores, background, equipment, or racial choices.
- `createBlankCharacter` sets maximum and current hit points to the hit die only. A level 5 Fighter was created with 10 hit points and 5 hit dice. A level 5 Wizard was created with 6 hit points. Level does not add hit points, and Constitution does not either, beyond the fact that the default Constitution modifier is +0.
- Class saving throws are not applied, as described above.
- Hill Dwarf starting hit points omit the +1 from Dwarven Toughness.
- A character can be created at level 5 without a level history. The sheet says no level-up records exist and that the sheet starts at the current level. That is acceptable if the starting numbers are then correct. They are not.
- Prepared-caster creation can finish with no prepared spells. The player can prepare later. The creation gate does not say that preparation is still outstanding.

Tests: `characterCreation.test.ts` covers options, invalid races, 2024 class-id rejection, and that Fighter, Rogue, and Cleric drafts resolve to production engines. It does not assert hit points, saves, skills, or starting spells on the created sheet.

## 8. Level-up

**Status: Partially implemented.** The engine advances class level, features, resources, slots, and spell quotas. Hit points are proposed from the right formula. ASI remains a note. Identity level can drift away from class level.

Sources: `src/screens/CharacterScreen.tsx`, `src/logic/classAutomation.ts`, `src/logic/classEngine/progression.ts`, `src/logic/progression.ts`.

What works:

- Engine preview uses class level, hit die, and Constitution. A Hill Dwarf with Constitution 14 advancing from Cleric 1 to 2 proposed 8 hit points: `1d8 +2 + 1 (Hill Dwarf)`.
- Draconic Resilience adds 1 hit point per level in the preview formula.
- Required choices already pending block the level-up. Choices that unlock at the new level are listed for afterwards.
- Cantrip, known-spell, and Wizard spellbook gains are requested when the class table grants them.
- Proficiency bonus is calculated from `identity.level` unless overridden. `proficiencyBonus(5)` is +3, and the calculation tests cover the 2014 steps.
- Level 20 stops the checklist.

What is incomplete or incorrect:

- ASI notes do not change ability scores, and feats are not offered.
- The hit-point field is editable, which is appropriate for rolled hit points. The proposed average is only as good as the Constitution score and the racial bonus already on the sheet.
- The Level field on the Character tab writes `identity.level` only. It does not change `classes[0].levels`. After a level 5 Fighter’s identity level was set to 8, proficiency bonus became +3 from identity level, while level-up preview still started from class level 5 and offered level 6. Features, slots, and proficiency can disagree until the player levels up or edits both values.
- Non-engine sheets, including custom classes and every 2024 sheet, use the manual preview. That path does not advance class resources or spell slots.

Tests: class progression tests level fixture sheets and check features, resources, and spell quotas. They do not start from `createBlankCharacter` hit points, and they do not cover editing identity level independently of class level.

## 9. Spells

**Status: Partially implemented.** Selection, preparation, known lists, spellbooks, slot caps, and subclass grants work for spells that exist in the library. The library is not the full 2014 PHB list, and five granted spell ids have no spell text.

Sources: `src/data/spellLibrary.ts`, `src/data/srd*Spells.json`, `src/screens/SpellsScreen.tsx`, `src/logic/spellbook.ts`, `src/logic/classEngine/spellcasting.ts`, `src/logic/classEngine/prepare.ts`, `src/logic/spellChoiceEligibility.ts`, `src/logic/choiceCompletion.ts`, patron and subclass grant tables.

What works:

- Each caster class has its own list. Cleric, Paladin, and Druid lists stay distinct. `spellLibrary.test.ts` checks that separation.
- Prepared casters prepare from the class list, or from the Wizard spellbook. Known casters learn from the class list. Magical Secrets can use any class list or a custom spell.
- Preparation windows follow the class rule. Paladin preparation can be locked until a long rest reopens it.
- Slot level caps are tested against 2014 tables in `choiceEligibility2014.test.ts`.
- Always-prepared subclass spells stay off the ordinary prepared count when their ids resolve.
- Custom spells can be added with “Add a spell not in the SRD list”.
- Warlock patron expanded spells that exist in the library are offered through `extraListSpells`, even when they are not on the base Warlock list. Fiend, Archfey, and Great Old One expanded lists all resolved in the library check. `phantasmal-force` and `dissonant-whispers` are present as grant spells even though they are absent from the base lists.

List sizes currently loaded:

| List | Spells |
| --- | --- |
| Bard | 111 |
| Cleric | 105 |
| Druid | 106 |
| Paladin | 31 |
| Ranger | 37 |
| Sorcerer | 120 |
| Warlock | 64 |
| Wizard | 204 |
| Grant-only | 20 |

The Spells tab attributes the text to the 2014 SRD. The 2014 PHB contains spells the SRD 5.1 lists omit. These PHB spells were absent from every local spell file:

`hex`, `armor-of-agathys`, `arms-of-hadar`, `hunger-of-hadar`, `chromatic-orb`, `witch-bolt`, `ray-of-sickness`, `cloud-of-daggers`, `blade-ward`, `friends`, `thorn-whip`, `searing-smite`, `thunderous-smite`, `wrathful-smite`, `blinding-smite`, `staggering-smite`, `banishing-smite`, `crusaders-mantle`, `destructive-wave`, `ensnaring-strike`, `hail-of-thorns`, `lightning-arrow`, `conjure-barrage`, `conjure-volley`, `swift-quiver`, and the other commonly omitted PHB titles checked in this pass, except `dissonant-whispers` and `phantasmal-force`, which exist only as grant spells.

Concrete effects:

- A Warlock cannot choose Hex or Armor of Agathys from the Warlock list. Eldritch Blast is present.
- A Paladin can choose Branding Smite and cannot choose Searing Smite or Wrathful Smite from the Paladin list.
- A Druid cannot choose Thorn Whip from the Druid list.
- Circle of the Land can grant Thorn Whip. The choice was accepted, the granted cantrip id was `thorn-whip`, and `resolveSpell` returned nothing. The Spells tab drops unresolved ids, so the granted cantrip does not appear.
- A level 5 Oath of the Ancients paladin always-prepares `ensnaring-strike`, and that id does not resolve. Speak with Animals, Moonbeam, and Misty Step do.
- War Domain at level 5 grants `crusaders-mantle`, which does not resolve.
- Tempest Domain at level 9 grants `destructive-wave`, which does not resolve.
- Nature Domain at level 7 grants `grasping-vine`, which does not resolve.

`remainingSubclasses2014.test.ts` checks that Ancients always-prepared ids include `ensnaring-strike`. It does not check that the spell can be displayed.

Preparation and known-spell behaviour for spells that do exist is covered by class tests and the combination matrix. Those tests fill spells onto fixture sheets. They do not prove that a newly created character starts with correct hit points or saves. They do show that the engine can enforce counts and list membership once the player is choosing.

Custom spells are a manual workaround for a missing PHB spell. They are not a substitute for the class list, because eligibility, patron lists, and granted spells use library ids.

## 10. Persistence and compatibility

**Status: Fully implemented and tested for the fields the sheet already stores. Unverified for historical backups from other devices.**

Sources: `src/logic/characterLibrary.ts`, `src/logic/backup.ts`, `src/logic/validate.ts`, `src/logic/characterLibraryRepository.test.ts`, `src/logic/ruleset.test.ts`.

A probe created a Fighter, chose Athletics and Perception, set background `Soldier` and Strength 16, then duplicated and exported the library. The duplicate and the restored backup kept background, Strength, class skill choices, the Athletics tick, and ruleset `dnd-5e-2014`.

Existing tests cover save, reload, duplicate isolation, library export, single-character import, and rejection of invalid backups. They do not specifically assert background, feats, or racial choices, because those fields are either free text or absent.

Limits:

- There is no feat list or language list to persist.
- Tool sources persist in the data model. The sheet does not display them.
- Companion portraits are omitted from backup when the data URL is larger than 80,000 characters. A future sheet-image reference needs an explicit storage rule; the current portrait limit is not a character-sheet archive.
- `DATA_VERSION` is still 3. New optional fields can be added without rewriting older sheets if migration leaves missing fields empty.

## 11. Ruleset separation

**Status: Partially implemented.** Stored ruleset, creation lists, and class dispatch stay separated. Some sheet calculations are shared and name-based, and one UI fallback is still 2024.

Sources: `src/logic/ruleset.ts`, `src/data/raceCatalog.ts`, `src/data/classCatalog.ts`, `src/logic/classEngine/production/index.ts`, `src/hooks/useCharacter.ts`, `src/logic/calculations.ts`, `src/screens/CharactersScreen.tsx`.

What works:

- `CharacterRecord.ruleset` is the authority. The Character tab says the ruleset cannot be changed on an existing sheet.
- Missing ruleset on a legacy sheet resolves to 2014.
- 2014 class ids do not create a 2024 engine character. A 2024 draft with class name Fighter and no 2014 class id resolved automation `none`.
- Production definitions are 2014 only. `engineDefinitionFor` requires the character ruleset to match.
- 2014 exhaustion of 4 or higher halves maximum hit points. 2024 exhaustion is not given that 2014 rule.
- Race catalogues do not mix Hill Dwarf into the 2024 list or Aasimar into the 2014 list.

What can leak or confuse:

- `useCharacter` uses `RULESET_2024_5E` when no character is open. That is not the creation default. It can still affect screens shown before a sheet is opened.
- Speed uses the race name for every ruleset. A 2024 custom race typed as `Wood Elf` would still receive the 2014 substring speed rule.
- 2024 creation is allowed, but 2024 class features, species traits, and backgrounds are not implemented. A 2024 sheet is a manual sheet with a 2024 label.
- The class-system implementation report still describes the old 2024 creation default. Current source defaults to 2014.

Tests: `ruleset.test.ts` and `raceCatalog.test.ts` cover stored ruleset and list separation. They do not cover the no-character fallback or name-based speed on a 2024 sheet.

## Paper character-sheet scanning and import

**Status: Missing.** No camera flow, sheet OCR, or image-to-character import exists. This was investigated as a planned feature, not as a current defect in the class engine.

The result must be a native editable character record. An image or PDF kept beside the sheet is not an import.

### What the current app already has

- JSON backup import and restore, which create or replace character records from structured data.
- A file input for companion portraits (`accept="image/*"` in `src/components/CompanionManager.tsx`). That stores a small data URL. It does not read text.
- Android currently declares only `INTERNET` permission. There is no camera permission and no Capacitor Camera plugin.
- Character creation already has a review gate: required class choices and spell deficits must be confirmed before the record is saved.

### Can the data model represent a standard 2014 sheet?

Most finished-sheet fields can be stored today, some only as free text or manual ticks.

| Sheet information | Where it can live now | Import note |
| --- | --- | --- |
| Name, race, class, subclass, level, background, alignment | `identity` | Race, class, and subclass must also resolve to catalogue ids before the class engine can run. |
| Ability scores | `abilities` | Store the final scores written on the sheet. Do not also add racial bonuses. |
| HP, AC, speed, proficiency, initiative | stored numbers plus overrides | Prefer calculated values only after equipment and abilities are confirmed. Keep the written number as an override when the sheet disagrees. |
| Saving throws and skills | ticks and sources | Imported ticks should be `independent` unless a class choice is also confirmed. |
| Equipment, weapons, currency | equipment, extra weapons, currency | Names and quantities can be stored. Attack bonuses should stay the numbers written on the sheet unless the player asks the app to recalculate. |
| Spells, slots, prepared or known lists | spell ids and slot usage | A written spell name must match a library id or become a custom spell after confirmation. |
| Personality, ideals, bonds, flaws, backstory | identity text | Safe to copy after review. |
| Features and traits | class engine plus notes | Class features should come from the confirmed class and level, not from OCR of the features box. Racial and feat text has no structured home yet. |
| Languages | nowhere structured | Missing field. Until one exists, languages can only go in notes. |
| Feats | nowhere structured | Missing field. Notes can hold the feat name; benefits will not apply. |
| Inspiration | nowhere | Missing. Optional for import. |
| Attacks and spellcasting block | extra weapons, spell DC overrides | Written bonuses can be stored as text or overrides. |

The model can represent a playable imported character after review. It cannot yet represent languages, feats, or racial traits as first-class data. Import should not invent those values to fill the gap.

### What can be extracted reliably

Reliable only on a clean, filled, official-style sheet, and still subject to confirmation:

- Printed labels and nearby numbers: ability scores, level, proficiency bonus, AC, initiative, speed, maximum HP, hit dice.
- Checked skill and save boxes, when the mark is clear.
- Class and race names that match the 2014 catalogue exactly.
- Spell names that match one library spell exactly.

Unreliable without confirmation:

- Handwriting, pencil, erasures, and home-made sheets.
- Skill modifiers, because a written `+5` does not say whether the skill is proficient.
- Current HP, used slots, and conditions, which change during play and may be stale.
- Equipment lists, because lines wrap and quantities are easy to miss.
- Subclass, background, and feat names with spelling differences.
- Anything on a second or third page.

### Fields that need confirmation or manual entry

Every extracted field should be shown for confirmation. These should never be accepted silently:

- Ruleset, if the sheet does not say 2014 or 2024.
- Class, subclass, race, and level.
- Ability scores, because one misread digit changes every modifier.
- Saving throws, skills, and Expertise.
- Prepared, known, and spellbook spells.
- Current resources, used slots, and current HP.
- Any field the extractor marks missing, low confidence, or in conflict.

Manual entry remains the path for languages, feats, racial choices, and unreadable handwriting.

### Handwriting, image quality, multiple pages, and layouts

- Offer camera capture and image upload. Multi-page sheets need an ordered set of images, not one flattened guess.
- Keep the original images visible during review, cropped to the field being checked where practical.
- Official 2014 and 2024 sheets have different layouts. Layout detection must choose a template or fall back to “unknown layout”, which means manual mapping.
- Poor images should fail closed: ask for another photo rather than filling blanks with defaults.
- Do not merge two pages by overwriting. If page 1 says Strength 16 and a later page says 15, show both and require a choice.
- Handwriting needs a lower confidence threshold and more required confirmations than a printed or digitally filled sheet.

### Missing, ambiguous, or conflicting information

- Leave the field empty and mark it missing. Do not copy the new-character placeholders: abilities 10, HP equal to the hit die, AC 10, speed 30, empty equipment.
- If a spell name matches more than one library spell, or matches none, do not pick one.
- If the written proficiency bonus disagrees with the written level, show the conflict.
- If class and subclass do not belong together, reject the pair until the player corrects it.
- If the sheet’s HP cannot be reconciled with level, class, and Constitution, keep the written HP as an override and show why.

### Validation against ruleset and class engine

After confirmation, import should build the same kind of record creation builds:

1. Require an explicit ruleset.
2. Resolve race, class, and subclass through the catalogues for that ruleset. Unknown names become custom text and disable class automation.
3. Store confirmed ability scores, then let the engine derive modifiers, proficiency, and spell DC unless the player keeps a written override.
4. Apply confirmed class choices through the existing choice functions, so skill sources and spell eligibility stay consistent.
5. Run the existing creation and pending-choice checks. An imported level 5 Wizard still needs a legal spellbook, or the missing spells stay outstanding.
6. Reject a 2014 class id on a 2024 sheet, and the reverse.

### Preventing incomplete imports from becoming invalid records

- Keep an import draft that is not yet a library character.
- Save only after required identity fields are confirmed and the class-engine gate passes, or after the player explicitly chooses a custom class and accepts a manual sheet.
- Do not save the draft merely because OCR returned text.
- After save, the character must be editable on the existing tabs without the images. Images are review references. They should not be required for play, backup, or later edits.
- If images are stored at all, give them a separate size and backup rule. The current portrait path drops large images and is the wrong store for a multi-page sheet.

### 2014 and 2024

The workflow can later support both, because ruleset is already stored per character and the catalogues are already separated. 2024 import cannot become an automated 2024 character until 2024 class, species, and background rules exist. Until then, a confirmed 2024 import would be a manual sheet, the same as 2024 creation today. Layout detection and ruleset confirmation are the 2024-specific pieces. The review-and-save gate can be shared.

### Beta placement

Scanning and import belong after the character record can be created correctly by hand. An importer that maps a paper sheet onto today’s creation defaults would save plausible-looking characters with wrong hit points, saves, and speeds. The feature is a subsequent milestone, not part of the essential first 2014 beta.

## Test gaps that matter

Existing tests are strong on class features, choice eligibility, spell caps, AC formulas, and library persistence. They do not catch the creation defects found here, because combination fixtures set abilities to 16 and do not use the blank-character hit-point path.

Missing or weak coverage:

- New character hit points at level 1 and above level 1, including Constitution and Hill Dwarf.
- New character class saving throws affecting the displayed bonus.
- Wood Elf speed.
- ASI changing ability scores, and feat selection.
- Background grants.
- Starting equipment.
- Granted spell ids resolving to library text, including Thorn Whip, Ensnaring Strike, Crusader’s Mantle, Destructive Wave, and Grasping Vine.
- Ordinary pickers offering the 2014 PHB spells that the SRD lists omit.
- Editing identity level without changing class level.
- Backup of tool sources and, later, languages and feats.
- Any scan, OCR, or import-review flow.

## Essential for a complete 2014 beta, and what can wait

Essential means a player can create and advance a 2014 PHB character and trust the numbers the sheet calculates. Manual table work remains acceptable where the app already says the effect is not automated.

Essential:

1. Creation and level-up numbers: ability entry, hit points from level and Constitution, Hill Dwarf +1 at first level and on level-up, Wood Elf speed 35, and class saving throws included in the save bonus.
2. Stop identity level and class level from drifting apart.
3. Make class skill, tool, and save results visible without a stale “unconfirmed” label after the choices are done.
4. Put the missing granted spells into the library, or stop granting ids that cannot be displayed.
5. Decide the spell-list source for a PHB beta. SRD lists plus custom spells do not let a Warlock choose Hex or a Paladin choose the missing smites.
6. Record background, or explicitly keep background as typed text and require the player to tick the granted skills before creation finishes. A silent blank background is not enough for a complete builder.
7. Keep the existing class engine, choice gate, and persistence path. Do not rebuild class definitions.
8. Remove Adrik-specific branding and the combat paths that only recognise his item ids. A fresh install must stay empty. Keep existing storage keys and backups readable. The product name itself waits for approval. Details are in the product identity audit.

Can follow the first beta, or stay manual if the sheet remains editable:

- Point buy and standard array, if manual ability entry exists at creation.
- Feat catalogue and feat benefits, if ASI can be applied and feat names can be noted.
- Racial trait automation beyond the incorrect speed and hit-point numbers. Trait text and darkvision can stay descriptive.
- Starting equipment packages, if the player can add the gear and AC calculates.
- Armour and weapon proficiency warnings.
- Language list.
- Fighting Style bonuses applied to AC or attacks.
- Paper-sheet scanning and import.
- 2024 character building.
- Multiclassing.

## Prioritised roadmap

Each milestone reuses the current class engine, choice records, spell ids, and library storage.

### Milestone G — Product identity, without breaking existing saves

Do the safe parts before or beside Milestone A. Do not invent a product name.

- Separate Adrik’s confirmed sheet from production defaults and keep it as a test fixture.
- Replace combat and dice paths that only recognise equipment ids `lightbringer`, `dragonguard`, and `shield`.
- After a name is approved, change user-facing titles, manifest text, Android display name, README, and empty-state copy.
- Keep localStorage keys, native file paths, backup format strings, the Android application id, and `local-adrik-frostbeard` readable so existing characters and backups still open.
- A fresh install stays empty. Adrik’s sheet is a later paper-import test case, not the default character.

Regression risk: renaming storage identifiers or the application id without a migration hides existing libraries. Display-name changes do not need that migration.

### Milestone A — Correct the numbers a new sheet already calculates

Safe and small. Change creation defaults and the few calculations that currently disagree with 2014 rules.

- Ask for ability scores during creation, or require them before the sheet is treated as finished.
- Set starting hit points from class level, hit die, and Constitution. Apply Hill Dwarf +1 at creation and keep the existing level-up +1.
- Apply class saving-throw proficiency in the save bonus, without wiping a manual tick.
- Set Wood Elf speed to 35. Keep the current 25-foot rule for dwarf, halfling, and gnome.
- Make the Character Level field update class level, or stop it from changing proficiency without changing class level.

Regression risk: Adrik’s stored HP, AC, and speed are overridden or already confirmed. Tests that expect a blank Fighter to have 10 hit points, or a Wood Elf to have speed 30, will need updating. Do not rewrite stored characters whose players already corrected the numbers.

### Milestone B — Finish creation choices the class engine already understands

- Show confirmed class skills, saves, and tools on the sheet.
- Require background text, and either grant background skills or require the matching ticks.
- Offer starting equipment, or require the player to add equipment before finishing if AC is still the empty-sheet default. The smaller safe version is a clear equipment step that does not invent a pack.
- Keep racial choices as confirmed manual entries until a racial-trait milestone exists. Half-Elf, Dragonborn, and High Elf choices should at least be recordable.

Regression risk: creation gate changes can block characters that currently finish with only class skills and spells. Existing sheets must not be forced back through creation.

### Milestone C — Spell library holes that break current class grants

- Add library records for every granted id that currently fails to resolve: `thorn-whip`, `ensnaring-strike`, `crusaders-mantle`, `destructive-wave`, `grasping-vine`.
- Add a test that every always-prepared, granted-cantrip, and extra-list spell id resolves.
- Then fill ordinary 2014 PHB spells that the current SRD lists omit, starting with spells a class cannot function without: Hex, Armor of Agathys, and the missing Paladin and Ranger spells. Spell text needs a permitted source. The current files are attributed to SRD 5.1.

Regression risk: list membership tests and Light Domain exclusions. A spell added to a class list must not reappear as an ordinary Cleric preparation unless the 2014 Cleric list actually contains it.

### Milestone D — ASI application and optional feats

- On an ASI level, let the player apply +2 or +1/+1, with the maximum of 20, or record that choice and update the scores.
- Feat support can be a later slice: catalogue, prerequisites, and a note of benefits. Do not block score application on a full feat engine.

Regression risk: level-up currently allows empty ASI notes. Existing history records must stay readable.

### Milestone E — Racial traits as recorded features

- Store racial traits, languages, and innate spells as features the player can read.
- Automate only the pieces that change a sheet number or a proficiency. Leave breath weapons and similar table effects descriptive.

Regression risk: free-text race names must keep working for older and custom sheets.

### Milestone F — Paper sheet scanning and import

Depends on Milestones A and B, and on the spell-id rule from Milestone C. Otherwise import writes the same incorrect defaults creation writes today.

- Camera and upload, including multiple pages.
- Review against the original images.
- Empty means missing. No invented scores, spells, or equipment.
- Confirm ruleset, then validate with the class engine.
- Save a native character only after the review gate.
- 2024 sheets can use the same review flow later; they stay manual until 2024 rules exist.

Regression risk: camera permission, image size, and backup size. Do not store sheet photos inside the current portrait field.

## Dependencies

- Milestones A and B depend on the current creation modal and class choice functions.
- Milestone C depends on a permitted spell-text source and on `resolveSpell`.
- Milestone D depends on level-up already knowing the correct ASI levels, which the class tables do.
- Milestone F depends on A, B, and C, and on a storage decision for review images. It may use Adrik’s confirmed sheet as an import test case.
- Milestone G depends on an approved product name for visible branding. Fixture separation and the generic combat paths do not.
- None of these milestones should change Adrik-table, `main`, or the accepted dice and layout work.

## What this pass did not do

- No application code, tests, or Android build were changed.
- The full automated suite was not re-run. The last recorded suite on this branch remains 51 files and 762 tests, from the dice and header correction.
- No device camera test was possible, and scanning is unimplemented.
- PHB spell absences were checked against the local JSON and a published SRD-versus-PHB list. Spell descriptions were not re-proofread line by line.
- On-screen layout of the creation modal was not re-tested in a browser during this audit.
