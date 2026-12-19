# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Companion System — Attack Selection UI Correction |
| Branch | `feature/complete-2014-class-system` |
| Start commit | `9a7c879` |
| Implementation commit | `a7c95aa107e5ebc7b171ea4bd2868c5fc66f6104` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Merge, release, deploy | Not done. `main` was not modified. |

## Result

The generic familiar attack button is replaced by an attack-selection interface. The choices come from the companion record’s stored `attacks` list. The Imp Sting attack is not hardcoded. Selecting an attack shows its name, attack bonus, damage dice, damage type, and special effects or saving throw text. Recording writes that attack into the companion’s activity text. Nothing is rolled, and the app does not claim that the attack hit.

Pact of the Chain still requires the Warlock to forgo one attack so the familiar can make one attack with its reaction. The recorded activity keeps that rule and names the selected attack.

Ordinary Find Familiar creatures still cannot attack. A HOMEbrew companion can record a selected stored attack only when attacking is permitted. A Beast Master companion still uses Attack, Dash, Disengage, and Help. Dodge remains unavailable as a command. The familiar attack path refuses a Beast Master companion.

Creature statistics and rules were not changed.

## Files changed

- `src/logic/classEngine/companionRules.ts` — attack options and recording read the companion record; a selected attack is required; Pact of the Chain and permitted HOMEbrew recording keep their existing rules.
- `src/components/CompanionManager.tsx` — selectable attacks, selected-attack details, and a record action for Pact of the Chain and permitted HOMEbrew companions.
- `src/logic/classEngine/companionRules.test.ts` — selection, stored attack details, ordinary familiar refusal, HOMEbrew permission, and Beast Master command preservation.
- `PROJECT_STATUS.md` — records this correction.
- `docs/ai-communication/CURSOR-REPORT.md` — this report.

## Checks run

- `npm test`: 47 files, 722 tests, all passed.
- `src/logic/classEngine/companionRules.test.ts`: 23 tests, all passed, including attack selection, Sprite Shortbow details, ordinary familiar refusal, HOMEbrew attack recording, and unchanged Beast Master commands.
- `npm run lint`: passed, with the existing warning at `src/components/WizardSchoolControls.tsx:343`.
- `npx tsc -b`: passed.
- `npm run build`: passed. Vite warned that the main chunk is larger than 500 kB.
- Android debug APK: `npm run cap:sync` and `npm run android:gradle` succeeded.
- Browser check: a Pact of the Chain Sprite showed Longsword and Shortbow from the companion record. Shortbow showed +6, 1 piercing, and the DC 10 Constitution effect, including the saving throw result of 5 or lower. Recording wrote the forgo-one-attack and reaction text with that Shortbow detail. An ordinary hawk familiar showed that it cannot attack and had no attack-selection interface. A Beast Master wolf still showed Attack, Dash, Disengage, and Help, with no Dodge command.

## APK

- Location: `/agent/repos/Adrik-companion/android/app/build/outputs/apk/debug/app-debug.apk`
- Size: 4,859,767 bytes
- Time: 19 December 2026, 22:16
- SHA-256: `3dce25d83601ee4799d15126502611ed45072781b2c38c932ad5f9b414f54a3a`
- The packaged script contains “Select an attack”, “Record selected attack”, and the Pact of the Chain forgo-one-attack text. It does not contain a button labelled only “Familiar attack”.

The Android app was not installed or launched. No physical-device test was performed.

## Outstanding issues

- HOMEbrew attack selection was covered by automated tests. The browser check covered Pact of the Chain, ordinary Find Familiar, and Beast Master commands.
- This branch is not merged.
