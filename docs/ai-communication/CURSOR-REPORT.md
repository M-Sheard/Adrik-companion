# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Secure dice fallback and narrow-header correction |
| Branch | `feature/complete-2014-class-system` |
| Corrects | `ff8b0b4d2ceebe0c8132da9049bdbe7d07334c96` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Merge, release, deploy | Not done. `main` was not modified. |

## Changed files

- `src/logic/dice.ts` — digital rolls use `crypto.getRandomValues` with rejection sampling. A missing or throwing secure source throws `DiceError`. The unused `secureUnitRandom` helper and the `Math.random()` fallback are gone. Injected test randomness is unchanged.
- `src/logic/dice.test.ts` — rejection sampling, missing secure source, throwing secure source, injected randomness, and physical entry without secure randomness.
- `src/logic/diceUi.test.ts` — the roller shows the secure-randomness explanation and still accepts a physical result.
- `src/components/DiceRoller.tsx` — unchanged in this correction. It already shows `DiceError` text and keeps physical entry available.
- `src/screens/FeaturesScreen.tsx` — the existing hit-die roll shows the same `DiceError` and does not heal when secure randomness is unavailable. Manual hit-die entry is unchanged.
- `src/App.tsx` — the character-switch control stays on one line, long names truncate, dice and Game Settings stay visible, and saved status is hidden below 384 px.
- `PROJECT_STATUS.md` and this report.

## Randomness

`src/logic/dice.ts` contains no `Math.random()` call. Digital rolls without an injected source call `crypto.getRandomValues` and reject values outside the largest multiple of the die size, so each face stays equally likely.

If `crypto.getRandomValues` is missing or throws, the engine throws `DiceError`: “Secure dice rolling is unavailable. Enter the physical dice result instead.” The roller displays that text. Physical entry does not call the random source and still produces a result.

Tests inject a deterministic `0..1` source. That path is unchanged: `0` is 1, and `0.999` is the highest face.

Dice expressions, modifiers, advantage, disadvantage, and death-save interpretation were not changed.

## Header

Checked in Chrome at 320, 360, 384, 390, and 412 CSS pixels.

| Width | Page overflow | Switch control | Dice and Game Settings | Bottom labels |
| --- | --- | --- | --- | --- |
| 320 | 0 | One line, “Close character list” fully visible | Fully visible, 44 px | All five full labels, one line |
| 360 | 0 | One line, fully visible | Fully visible, 44 px | All five full labels, one line |
| 384 | 0 | One line, fully visible | Fully visible, 44 px | All five full labels, one line |
| 390 | 0 | One line, fully visible | Fully visible, 44 px | All five full labels, one line |
| 412 | 0 | One line, fully visible | Fully visible, 44 px | All five full labels, one line |

The switch control keeps `aria-label` and `title`. Dice and Game Settings keep their accessible labels and titles. Bottom labels were not abbreviated. Saved status is hidden below 384 px and visible from 384 px up. A long character name truncates with an ellipsis instead of wrapping.

## Checks

- `npm test`: 51 files, 762 tests, all passed.
- `src/logic/dice.test.ts`: rejection sampling passed; missing secure randomness threw `DiceError` and did not call `Math.random()`; a throwing secure source threw `DiceError`; injected randomness still returned the expected faces; physical entry without secure randomness returned total 17 for `14+3`.
- `src/logic/diceUi.test.ts`: with secure randomness removed, Roll 1d20 showed the explanation, and physical entry of 12 showed `12 = 12`.
- `npm run lint`: passed, with the existing warning at `src/components/WizardSchoolControls.tsx:343`.
- `npx tsc -b`: passed.
- `npm run build`: passed. Vite warned that the main chunk is larger than 500 kB.
- `npm run cap:sync`: passed.
- Android debug APK: `assembleDebug` succeeded.

## APK

- Location: `/agent/repos/Adrik-companion/android/app/build/outputs/apk/debug/app-debug.apk`
- Copy: `/opt/cursor/artifacts/adrik-companion-debug.apk`
- Size: 5,435,040 bytes
- Time: 20 December 2026, 14:31 UTC
- SHA-256: `5ef97818a3847e842337db42f2182f1fb16654752c7f65b7382c74c37d2ebf9a`
- The packaged dice engine uses `crypto.getRandomValues` and the secure-randomness error. The only `Math.random()` calls in the bundle are React internals, not dice rolls.

## Outstanding issues

- The Android app was not installed or launched. No physical-device test was performed.
- This branch is not merged.
- Stopped for ChatGPT review and Android testing. No further task was started.
