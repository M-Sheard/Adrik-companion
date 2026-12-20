# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | 2014 Character-Building Coverage Audit, including paper character-sheet scanning and import |
| Branch | `feature/complete-2014-class-system` |
| Source inspected | `333247e` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Application code | Not modified |
| Merge, release, deploy | Not done. `main` was not modified. Adrik-table was not touched. |

## Result

The audit is in [docs/ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md](../ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md).

The 12 classes and 40 subclasses remain the established class engine. Creation can name a 2014 character, choose a catalog race and class, and require class skills and spells. The created sheet is not yet a complete 2014 character.

Confirmed on current source, including live creation probes:

- New characters start with every ability at 10. There is no standard array, point buy, or racial ability increase.
- A level 5 Fighter was created with 10 hit points and 5 hit dice. A level 5 Wizard was created with 6 hit points. Hit points equal one hit die.
- A new level 5 Fighter was not proficient in Strength saves, and the Strength save bonus was +0.
- A new Wood Elf calculated speed 30. Hill Dwarf speed 25 still works. Hill Dwarf starting hit points omit the +1 from Dwarven Toughness; the +1 appears on level-up preview.
- Background is free text. There is no background catalogue and no feat catalogue. ASI levels are recognised, including Fighter 6, and the improvement is stored as notes.
- Class skill choices do tick skills. Monk tool choices are stored and not shown on the sheet. There is no language list.
- Creation does not grant equipment. Manual equipment and armour class calculation work.
- Editing the Character Level field changes proficiency without changing class level. A level 5 Fighter whose identity level was set to 8 then showed proficiency +3, while level-up still started from class level 5.
- Spell selection works for spells in the library. Ordinary lists omit many 2014 PHB spells, including Hex. Five granted ids have no library text and disappear from the Spells tab: Thorn Whip, Ensnaring Strike, Crusader’s Mantle, Destructive Wave, and Grasping Vine.
- Duplicate and library backup kept background, ability scores, class skill choices, skill ticks, and the 2014 ruleset.
- 2014 and 2024 catalogues stay separate. `useCharacter` still falls back to 2024 when no character is open. Speed still uses the race name on every ruleset.
- Paper-sheet scanning is not implemented. The data model can hold most confirmed sheet fields, but not languages or feats as structured data. Import belongs after creation numbers are correct, and it is not essential for the first 2014 beta.

## Checks run

- Read current branch source, creation, calculation, spell, persistence, and ruleset paths.
- Live probes through `tsx` for creation hit points, saves, speed, spell slots, pending choices, skill and tool grants, unresolved granted spells, duplicate, and library backup restore.
- Compared local spell ids with the commonly omitted 2014 PHB spells.
- Did not re-run `npm test`, lint, typecheck, or the Android build. No application code changed. The last recorded suite remains 51 files and 762 tests.

## Stopped

Waiting for review before any implementation. No class definitions were rebuilt. No scanning feature was started.
