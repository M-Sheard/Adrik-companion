# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Companion System — Outstanding Final Corrections |
| Branch | `feature/complete-2014-class-system` |
| Start commit | `5507d778623100bdc612f191d289d83aac39b489` |
| Implementation commit | `2b4a88acd6c0f94d777035f0f47929786c569e5b` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Merge, release, deploy | Not done. `main` was not modified. |

## Result

The requested Sprite attack change was checked against the official SRD 5.1 text and was not applied. SRD 5.1 gives the Sprite these attacks:

- Longsword. Melee Weapon Attack: +2 to hit, reach 5 ft., one target. Hit: 1 slashing damage.
- Shortbow. Ranged Weapon Attack: +6 to hit, range 40/160 ft., one target. Hit: 1 piercing damage, and the target must succeed on a DC 10 Constitution saving throw or become poisoned for 1 minute. If its saving throw result is 5 or lower, the poisoned target falls unconscious for the same duration, or until it takes damage or another creature takes an action to shake it awake.

The library already stores those values. Replacing Longsword with Shortsword, or changing either damage to `1d4-1` piercing, would disagree with SRD 5.1. The poison save and unconsciousness text were rechecked and left in place.

Every current library template was found again in the SRD 5.1 monster entries. No template was removed or relabelled. A template receives the SRD 5.1 source, CC BY 4.0 licence, and `SRD 5.1: {name}` reference only when its id is on the verified list. The Creature Library still shows the prescribed attribution and the adaptation notice. It also states that the SRD 5.1 mark applies only to a creature whose own stat block was checked.

`creatureLibrary.test.ts` now contains the full creature audit. Expected values are written in that test file from the SRD 5.1 blocks. They are not generated from the templates under test. Each of the 48 templates is checked for identity, size, CR, AC, HP, ability scores, movement, attacks, damage, attack effects, senses, languages, skills, traits, and features. The previous separate audit file was moved into `creatureLibrary.test.ts`.

## Files changed

- `src/logic/creatureLibrary.ts` — verified SRD id list; SRD label only for those ids; source notice text.
- `src/logic/creatureLibrary.test.ts` — every-template SRD regression coverage, Sprite attack lock, and verified-source checks.
- `src/logic/creatureLibrary.srd.test.ts` — removed after its audit was moved into `creatureLibrary.test.ts`.
- `src/components/CreaturePicker.tsx` — shows the source notice with the attribution and adaptation notice.
- `PROJECT_STATUS.md` — records this review result.
- `docs/ai-communication/CURSOR-REPORT.md` — this report.

`src/logic/creatureLibrary.ts` Sprite attacks were not changed.

## Checks run

- `npm test`: 47 files, 719 tests, all passed.
- `creatureLibrary.test.ts`: 56 tests, all passed, including one SRD comparison for each of the 48 templates.
- Companion persistence and backup/restore: `round-trips managed companions and still reads a legacy tracker record`, and `copies library statistics onto a new companion and keeps the template unchanged`, passed inside the full suite.
- Legacy backup compatibility: `persists template ids and still restores older companions that only stored a form id`, and `keeps a character layout through backup parse and gives older backups the default layout`, passed.
- Character-sheet layout: `src/logic/sheetLayout.test.ts` passed, including reorder and hide without changing statistics.
- Beast Master commands: `accepts Attack, Dash, Disengage, and Help as action commands and rejects Dodge`, and `allows Exceptional Training bonus commands from Ranger 7 and rejects them earlier`, passed.
- `npm run lint`: passed, with the existing warning at `src/components/WizardSchoolControls.tsx:343`.
- `npx tsc -b --pretty false`: passed.
- `npm run build`: passed. Vite warned that the main chunk is larger than 500 kB.
- Android debug APK: `npm run cap:sync` and `npm run android:gradle` succeeded.
- Browser check: the Creature Library showed the prescribed attribution, the adaptation notice, the source notice, and the Sprite card with Longsword +2, 1 slashing, and Shortbow +6, 1 piercing, including the saving throw result of 5 or lower.

## APK

- Location: `/agent/repos/Adrik-companion/android/app/build/outputs/apk/debug/app-debug.apk`
- Size: 4,859,772 bytes
- Time: 19 December 2026, 21:36
- SHA-256: `0360c8dd7a0a279e3db5f614d4eb4604c529a9eda37e03fa52eab631c82d2be8`
- The packaged script contains Longsword, the Sprite unconsciousness text, and the source notice. It does not contain a Sprite Shortsword attack.

The Android app was not installed or launched. No physical-device test was performed.

## Outstanding issues

- The review’s Sprite Shortsword and `1d4-1` values were not applied, because they do not match SRD 5.1.
- Creature entries remain adapted or condensed. Alignment is not stored. Reach, range, resistances, and subtypes are kept in attack notes, senses, or features.
- Existing companion records keep the statistics copied when they were created. They are not rewritten from the library.
- This branch is not merged.
