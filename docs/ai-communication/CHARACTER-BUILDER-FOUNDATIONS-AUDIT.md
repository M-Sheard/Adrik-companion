# Character Builder Foundations Audit

- Repository: `M-Sheard/Adrik-companion`
- Base branch: `feature/complete-2014-class-system`
- Working branch: `feature/character-builder-foundations-audit`
- Scope: 2014 character creation foundations and saving throw proficiency automation
- Status: Source changes made; automated and Android validation still required

## Findings

The current character builder already has several foundations that older roadmap notes described as missing:

- The creation screen collects all six ability scores and validates whole-number values from 1 to 30.
- New-character hit points are calculated from the class hit die, level, Constitution modifier, and 2014 Hill Dwarf bonus.
- Level-up processing updates both `identity.level` and the primary class-level record.
- Wood Elf speed is 35 feet under the 2014 rules; Dwarves, Halflings, and Gnomes receive 25 feet.
- Saved hit-point totals and explicit speed overrides are preserved rather than recalculated over user data.

Existing tests already cover several of these behaviours. They should be retained and run; do not rewrite working foundations without a demonstrated defect.

## Defect corrected: class saving throw proficiencies

The saving-throw feature resolver already supports `grant-proficiency` mechanics with saving-throw proficiency IDs. However, most 2014 class proficiency features described their saving throws in prose without including those IDs in their mechanics. As a result, the engine could not consistently grant the class's two starting saving throw proficiencies to calculations and UI.

Added the correct 2014 class saving throw grants to all twelve production class definitions:

| Class | Saving throw proficiencies |
|---|---|
| Barbarian | Strength, Constitution |
| Bard | Dexterity, Charisma |
| Cleric | Wisdom, Charisma |
| Druid | Intelligence, Wisdom |
| Fighter | Strength, Constitution |
| Monk | Strength, Dexterity |
| Paladin | Wisdom, Charisma |
| Ranger | Strength, Dexterity |
| Rogue | Dexterity, Intelligence |
| Sorcerer | Constitution, Charisma |
| Warlock | Wisdom, Charisma |
| Wizard | Intelligence, Wisdom |

Existing higher-level grants remain in place:
- Rogue Slippery Mind adds Wisdom saving throw proficiency at level 15.
- Monk Diamond Soul adds proficiency in all saving throws at level 14.

The implementation uses the existing mechanic resolver. It does not rewrite the character's manual saving-throw proficiency ticks, and the existing calculation helper combines manual and engine-granted proficiency without adding proficiency twice.

## Regression tests added

Added `src/logic/classEngine/savingThrows.test.ts` to cover:
- Correct starting saving throw proficiencies for all twelve 2014 classes.
- Rogue Slippery Mind at level 15.
- Monk Diamond Soul at level 14.
- Coexistence of engine grants and manually selected saving throw proficiencies.
- No 2024 production class definition being accidentally selected by the 2014 engine registry.

## Validation still required

This environment can edit and inspect GitHub source but cannot run the repository's local toolchain or install the resulting Android APK. Before accepting this milestone, run:

1. `npm test`
2. `npm run lint`
3. `npm run build`
4. `npm run android:assemble`

Resolve any failures before generating the APK. Then install and test the APK on the Android device. Do not merge, release, deploy, or modify `main` as part of this task.
