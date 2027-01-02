# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Give each 2014 spell one catalogue record before any sheet scanner |
| Branch | `feature/complete-2014-class-system` |
| Backup format, identifiers, storage | Unchanged |
| `main`, merge, release, deploy | Not done |

## Change

Seventeen spells were listed twice: once under the short SRD name and once under the 2014 PHB name. Examples are `Tiny Hut` and `Leomund's Tiny Hut`, and `Acid Arrow` and `Melf's Acid Arrow`.

Each of those spells now has one catalogue record. The player-facing name is the PHB name. The SRD id stays the stored id, so existing class features and saves keep working. A character saved with the old PHB id, such as `leomunds-tiny-hut`, is read back as the SRD id `tiny-hut`. If both ids were stored, the duplicate is dropped. Name matching accepts either the PHB name or the short SRD name and returns the same id.

The unfinished weapon-damage work remains in the local stash and was not applied. Sheet scanning was not started.

## Files changed

- `src/data/spellLibrary.ts`
- `src/data/spellLibrary.test.ts`
- `src/logic/validate.ts`
- `src/logic/classEngine/prepare.ts`
- `src/logic/classEngine/resolve.ts`
- `src/logic/classEngine/wizardCasting.ts`
- `src/logic/classEngine/bookOfAncientSecrets.ts`
- `docs/ai-communication/CURSOR-REPORT.md`

## Checks

- `npm test`: 72 files, 955 tests, passed.
- `npm run lint`: passed, with the existing warnings.
- `npm run build`: passed.
- Desktop Wizard journey through level 20: passed.
- Browser check: filtering the level 5 Wizard spellbook for `Tiny Hut` showed only `Leomund's Tiny Hut`. Filtering for `Acid Arrow` showed only `Melf's Acid Arrow`.
- `npm run android:assemble`: passed.
- Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`, 4932846 bytes, SHA-256 `47f505a93411d95a337df71aa45b523dc284beb12c405bd6889f1cd1ffd98832`.
- No Android device or emulator was available, so the APK was not installed.

## Outstanding issues

- The previous builder-work review is still waiting.
- The debug APK was built and not device-tested.
- Camera and PDF scanning remain unimplemented.
- Weapon damage rolls are still unfinished and stashed.

## Stopped

No scanner, merge, or further feature was started.
