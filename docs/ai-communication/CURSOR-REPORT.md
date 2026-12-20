# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Implementation Task 1 — Milestone G safe genericisation and Milestone A character foundations |
| Branch | `feature/complete-2014-class-system` |
| Application name, branding, application id, storage keys, backup identifiers, native paths | Not changed |
| `main`, merge, release, deploy | Not done |
| Adrik-table | Not touched |

## Commits

- `79301c9b8aed5cd9b639173cd748af016e0c953c` Keep the Adrik sheet as a test fixture, not a production default.
- `9bff7effe9ba3d97cf89d566d5878bfb8bfa5295` Calculate attacks and worn gear from the equipped items themselves.
- `969fc2c941ff2ad2797b0ef86d631c30b3e65b50` Correct 2014 hit points, class saves, and Wood Elf speed for new sheets.
- `386039d1f9145860dfb6fc378ce5bd0b3a89ff70` Require ability scores at creation and keep character level in step with class level.

## G1 and G2

`createDefaultAdrik` and `emptyAdrikLibrary` now live in `src/data/adrikFixture.ts`. Production character creation and `characterLibrary.ts` no longer import that fixture. Fresh libraries stay empty. New characters still start with no copied gear, spells, or identity. Existing Adrik records are not removed.

Equipped weapons are attack entries from category `weapon` and the equipped flag. Attack and damage use recorded range, finesse, training, damage dice, damage type, ability modifiers, class weapon proficiency, and `magicalBonus`. Extra weapons remain, and an extra weapon with the same name as an equipped weapon is not listed twice. Armour and shields are shown from category. The dice roller requests the weapon name and calculated modifier. Standalone dice rolling is unchanged.

## A1–A6

New characters gain hit-die maximum plus Constitution at level 1, then the 2014 rounded-up average plus Constitution for each later level. A 2014 Hill Dwarf also gains +1 maximum HP per level, once. Saved hit points are not rewritten on load.

Class saving-throw proficiencies add proficiency once. A manual tick is kept and is not counted twice.

A 2014 Wood Elf has base speed 35. A 2024 character named Wood Elf does not. A speed override still wins.

Character creation requires six ability scores from 1 to 30. The form starts empty.

An explicit level edit updates the sheet level and the single class level, and projects spell slots from that level. Hit points and level-up history are not rewritten. A saved mismatch is left unchanged on load and can be aligned from the Character tab.

With no character open, the app uses the 2014 ruleset. A saved 2024 ruleset stays on that character.

## Limitations

- The equipment model previously had no weapon range, finesse, or training. Those fields are optional. An older weapon without them is listed, and the attack is not calculated until the properties are recorded. Properties are not invented on load.
- Thrown, reach, versatile, and two-handed use are not stored.
- A custom class has no class weapon-proficiency grants, so an equipped weapon is treated as not proficient unless a specific proficiency id is recorded and granted.
- The name `Dragonguard` no longer implies breastplate armour. Armour uses stored `armorKind` and `armorBase`, or a standard armour name such as breastplate.
- Programmatic blank sheets used by tests still receive ability scores of 10 when the creation form is not used. The creation form does not.
- If a sheet has more than one class row, a level edit updates the sheet level and leaves the class rows unchanged.
- Existing user libraries were not physically loaded in this environment.

## Checks

- `npm test`: 55 files, 788 tests, passed.
- `npm run lint`: passed, with the existing `WizardSchoolControls.tsx` fast-refresh warning.
- `npm run build`: passed.
- `npm run cap:sync`: passed.
- `npm run android:gradle`: BUILD SUCCESSFUL.
- Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`, 5436675 bytes, SHA-256 `be1c3509b97d581b391559b3bf2c7820f45f1c15411f1608459e5c9accc1a6be`.
- The creation form was exercised by `src/logic/diceUi.test.ts`, which fills the six ability scores and creates a character. A separate browser session could not be started in this environment, so the new form was not clicked in a live browser here.

## Stopped

Milestone B, Milestone C, branding, scanning, import, merge, and release were not started.
