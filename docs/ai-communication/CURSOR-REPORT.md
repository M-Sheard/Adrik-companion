# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Independent dice system, bottom navigation labels, and new-character default ruleset |
| Branch | `feature/complete-2014-class-system` |
| Start commit | `41ef487` |
| Implementation commit | `ff8b0b4d2ceebe0c8132da9049bdbe7d07334c96` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Merge, release, deploy | Not done. `main` was not modified. |

## Files changed and why

- `src/logic/dice.ts` — extends the existing roller with supported dice, validation, unbiased secure randomness, physical-result entry, and attack-bonus parsing.
- `src/logic/rollRequest.ts` — typed roll-request queue. A request carries category, dice, modifier, mode, label, and optional context.
- `src/components/DiceSession.tsx`, `diceSessionContext.ts`, `useDiceSession.ts` — session-only queue, highlight state, overlay open state, and roll history. This is not saved on the character.
- `src/components/DiceRoller.tsx` — the existing roller now works with or without a character, shows a requested roll before it is used, and accepts physical results.
- `src/App.tsx`, `src/main.tsx` — permanent dice button beside Game Settings, shared overlay, and Android back closes the overlay without rolling.
- `src/screens/CombatScreen.tsx` — Combat actions request a roll from the shared roller. The Dice and checks section is a shortcut to that roller.
- `src/index.css` — bottom-nav labels stay on one line.
- `src/logic/ruleset.ts`, `src/screens/CharactersScreen.tsx`, `src/types.ts` — new characters default to 2014, and the creation copy says so.
- `src/logic/dice.test.ts`, `rollRequest.test.ts`, `diceUi.test.ts`, `navLabels.test.ts`, `ruleset.test.ts`, `characterLibraryRepository.test.ts`, `nativeCharacterLibraryRepository.test.ts` — engine, request, UI, navigation, and ruleset coverage. Two library tests now choose 2024 explicitly instead of relying on the old default.
- `PROJECT_STATUS.md` and this report.

## How the existing dice implementation was reused

`rollDie`, `rollDice`, `rollD20`, `rollWithBonus`, `rollFormula`, and death-save interpretation remain the only roll engine. The Combat screen and Features hit-die roll still call that engine. There is no second dice engine. The old Combat Dice and checks block no longer embeds a separate roller. It opens the shared roller and shows whether a request is waiting.

## Dice architecture and request interface

A caller sends `requestRoll` with:

- `requesterId`
- `category`: attack, damage, saving-throw, ability-check, skill-check, healing, or generic
- `count`, `sides`, and `modifier`
- optional `mode`
- `label`
- optional `context`

The engine does not choose the die or the modifier. A valid pending request highlights the header dice button and opens the roller with those values filled in. The player can roll digitally or enter physical dice. The result goes back to the caller. Completing or cancelling marks that request finished, so it cannot be reused. A second request is queued beside the first. The overlay asks which waiting roll to inspect.

The roller does not change hit points, resources, equipment, or other character fields. Death-save recording stays in Combat, and only after a result returns.

## Contextual actions actually integrated

These Combat actions now open the shared roller with the existing calculation helpers:

- Ability check and saving throw from an ability card
- Saving-throw buttons
- Concentration save, using the Constitution save bonus. The roller does not drop concentration.
- Lightbringer attack
- Spell attack, where that Combat button already existed
- Extra-weapon attack, only when the stored attack bonus is a whole number
- Death save. The existing 1 and 20 rules are applied after the result returns.

The shared roller also offers ability, save, skill, Lightbringer, spell-attack, and numeric extra-weapon shortcuts when a character is open. Those shortcuts use `effectiveAbilityMod`, `characterSavingThrowBonus`, `skillBonus`, `lightbringerAttackBonus`, and `effectiveSpellAttack`.

## What remains manual or unsupported

- The roller does not decide whether an attack hits, and it does not roll damage.
- Saving-throw results are shown. The app does not apply the save’s effect.
- Weapon damage text stays manual.
- An extra weapon whose attack bonus is not a whole number stays manual.
- Initiative is displayed and is not rolled.
- Features hit-die healing still rolls through the shared engine and then heals, as that control already did.
- No damage, healing-spell, or other new automation was added.

## Randomness

When the caller does not inject a source, each die uses `crypto.getRandomValues` with rejection sampling so the result is uniform. If that source is missing, the roller falls back to `Math.random` and does not crash. Tests inject a deterministic `0..1` source. The previous injected mapping is unchanged: `0` is 1, and `0.999` is the highest face.

## Navigation widths

Checked in Chrome at 320, 360, 384, 390, and 412 CSS pixels. At every width:

- Combat, Spells, Features, Journal, and Character stayed on one line and fully visible.
- Character was not abbreviated.
- Page and nav overflow were 0.
- Each tab button was 56 px tall.
- The dice button stayed visible, and the header did not overflow.

The bottom bar still uses `env(safe-area-inset-bottom)`. No Android device or emulator was attached, so the installed Android layout and physical safe area were not checked.

## Ruleset default

`DEFAULT_NEW_CHARACTER_RULESET` is now `dnd-5e-2014`. The creation screen says new characters default to 2014 and that 2024 can be chosen explicitly. The form opens on 2014, and after create or finish it returns to 2014. Explicit 2024 creation still works. Duplication, single-character export and import, library restore, and merge keep each saved ruleset. A missing ruleset still resolves to 2014. Adrik and other existing characters were not converted.

## Checks

- `npm test`: 51 files, 759 tests, all passed.
- `npm run lint`: passed, with the existing warning at `src/components/WizardSchoolControls.tsx:343`.
- `npx tsc -b`: passed.
- `npm run build`: passed. Vite warned that the main chunk is larger than 500 kB.
- `npm run cap:sync`: passed.
- Android debug APK: `assembleDebug` succeeded.

## APK

- Location: `/agent/repos/Adrik-companion/android/app/build/outputs/apk/debug/app-debug.apk`
- Copy: `/opt/cursor/artifacts/adrik-companion-debug.apk`
- Size: 5,434,928 bytes
- Time: 20 December 2026, 14:17 UTC
- SHA-256: `d6f247a25e633785e13a9913827da23deccc3123513bc2ecf0460e837e241b29`
- The packaged script contains “Requested roll”, “Cancel requested roll”, “Physical dice results”, and “New characters default to the 2014”.

## Outstanding issues and limitations

- The Android app was not installed or launched. No physical-device test was performed.
- At 320 px the header character button wraps onto more than one line. The dice button, settings button, and bottom labels remain visible.
- Session roll history is kept only while the app stays open. It is not written into character saves.
- This branch is not merged.
- Stopped for ChatGPT review and Android testing. No further task was started.
