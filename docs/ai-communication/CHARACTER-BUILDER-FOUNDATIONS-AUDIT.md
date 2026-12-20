# Character Builder Foundations Audit

- Repository: `M-Sheard/Adrik-companion`
- Base branch: `feature/complete-2014-class-system`
- Working branch: `feature/character-builder-foundations-audit`
- Scope: 2014 character-builder workstream A — correct character foundations
- Status: Audit complete; source correction and regression tests committed; local validation and Android testing remain outstanding.

## Executive findings

Most of the required foundations were already implemented. The audit confirmed their actual calculation and UI paths rather than assuming that a feature description meant the mechanics were active.

One genuine creation defect was found and corrected: Draconic Resilience was applied during Sorcerer level-ups, but its +1 hit point per Sorcerer level was missing from starting hit points for newly created Draconic Bloodline Sorcerers.

An interim change also duplicated the existing class saving-throw source of truth. That duplication has been removed. Regression coverage now exercises the calculation path used by the Character screen.

## Requirements audit

| Requirement | Finding |
|---|---|
| Starting hit points use class hit die, character level, and Constitution | Implemented. Level 1 uses the hit-die maximum; later levels use the rounded-up 2014 average. Each level's gain has a minimum of 1 before applicable bonuses. |
| Hill Dwarf Toughness applies at creation and on each level-up | Implemented. The +1 per level is included in starting HP and level-up previews. |
| Draconic Resilience applies at creation and on each Sorcerer level-up | **Creation defect corrected.** The selected canonical Draconic Bloodline subclass id is now passed into starting HP calculation, adding +1 per Sorcerer level under 2014 rules. The existing level-up preview already adds the bonus. |
| Wood Elf movement speed is 35 feet under 2014 rules | Implemented in the race speed calculation. Dwarves, Halflings, and Gnomes use 25 feet; the default is 30 feet. |
| Saved speed overrides are respected | Implemented. Effective speed returns the saved override instead of replacing it with the calculated race speed. |
| Class saving throw proficiencies affect save bonuses | Already implemented. The production class definition's `savingThrows` field supplies the two starting proficiencies; `characterSavingThrowProficient` combines those with feature grants and manual ticks. The Character screen uses `characterSavingThrowBonus`. |
| Rogue Slippery Mind and Monk Diamond Soul add saving throw proficiencies | Already implemented through feature-level `grant-proficiency` mechanics. These feature grants remain intact. |
| All six ability scores are entered during new-character creation | Implemented in the creation UI. All six fields are required and parsed as whole numbers from 1 to 30 before the sheet can be created. The lower-level blank-sheet factory still has 10-point defaults for legacy/programmatic callers; the user-facing creation flow does not accept blanks. |
| Sheet level and single-class progression level stay synchronized | Implemented for single-class characters. Level-up updates both values; direct level edits update both. Existing mismatches are surfaced with explicit correction choices. Multiclass progression is outside the current 2014 scope. |
| Existing saved HP, AC, speed, and ability scores are not recalculated on load | Preserved. Validation reads the stored values, and migration adds missing structure/engine-derived resources without recalculating those character values. |

## Changes made

### Draconic Resilience starting hit points

- Added a ruleset-gated helper for the 2014 Draconic Bloodline subclass.
- Extended the starting HP calculation to include the subclass's +1 per Sorcerer level.
- Passed the resolved canonical subclass id from character creation into the calculation.
- Added regression coverage for a level 3 Draconic Bloodline Sorcerer and for excluding the bonus under the 2024 ruleset.
- Left the existing level-up Draconic Resilience handling and unarmoured AC mechanic intact.

### Saving throw implementation review

The first audit pass incorrectly treated the base class saving throws as missing from the live calculation. The class engine already stores the two proficiencies in `definition.savingThrows`, and the Character screen already uses the integrated helper. Adding the same proficiencies again as generic feature mechanics created duplicate configuration without fixing a live defect.

- Restored all twelve class definition files to their original base-branch contents; no class-definition saving-throw change was necessary.
- Existing Rogue Slippery Mind and Monk Diamond Soul feature grants remain untouched.
- Replaced the earlier test with regression tests for the actual class saving-throw bonus path across all twelve classes, the two higher-level grants, manual ticks, and the 2024 engine boundary.

### Level synchronisation regression coverage

- Added tests that a direct level edit updates both the sheet and its single-class progression record.
- Added a test that a mismatch is detected and can be resolved through the single-class correction path.
- Existing level-up tests already verify that progression increments both values.

## Validation still required

This GitHub editing environment cannot run the repository's local toolchain or install the Android APK. The source and tests have been committed, but the new and existing tests have **not** been executed here.

When local tooling is available, run:

1. `npm test`
2. `npm run lint`
3. `npm run build`
4. `npm run android:assemble`

Then install the generated APK and test character creation and level progression on the Android device. Specifically verify:

- A Hill Dwarf's starting HP and level-up HP.
- A level 1 and higher-level Draconic Bloodline Sorcerer's starting HP.
- A Wood Elf's calculated speed and a manually overridden speed.
- All twelve classes' saving throw bonuses, plus Rogue level 15 and Monk level 14.
- Direct level edits and normal level-ups.
- An existing saved character retains its stored HP, AC, speed, and ability scores.

Do not accept the milestone until automated checks and Android testing pass. Do not merge, release, deploy, or modify `main` as part of this audit.
