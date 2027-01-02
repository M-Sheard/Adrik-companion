# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Make the later builder and browser work acceptable on the authorised branch |
| Branch | `feature/complete-2014-class-system` |
| Acceptance commit | `23f6967` |
| Backup format, identifiers, storage | Unchanged |
| `main`, merge, release, deploy | Not done |

## What was brought onto the branch

`feature/complete-2014-class-system` was fast-forwarded from `093f793` to `0ce56ab`, the tip of `feature/playwright-e2e-environment`. That history already contains the character-builder audit work. `main` was not changed. Nothing was merged.

The unfinished weapon-damage work remains in the local stash `unfinished weapon damage rolls`. It was not applied.

## Fixes in this pass

Character creation now shows cantrip and spellbook choices before the later class and subclass choice rows. A level 20 Wizard can add the spellbook spells that Spell Mastery and Signature Spells require, then complete those rows.

The desktop configuration-matrix browser test fills those creation spells before it completes the required choice rows. Because the wizard list is ordered by level, the helper first adds a 1st-level spell, a 2nd-level spell, and two 3rd-level spells, then fills the rest of the book. Filling only from the top of the list stopped before any 3rd-level spell, so Signature Spells stayed ineligible.

The feedback form now sends the `authorization` header as well as `apikey`. `feedback-service/worker.js` fails closed without `IP_HASH_SECRET` and `FEEDBACK_DB`, hashes the client IP with HMAC-SHA-256, and allows the headers the app sends. The README no longer claims that this file is a copy of the deployed Supabase function. No feedback report was submitted. The live host `fzqtjjmjdttyiyhtyaqe.supabase.co` could not be opened from this environment, so the deployed function was not compared with the dashboard.

A backup round-trip test checks that an older saved character keeps stored hit points, armour class, speed, and ability scores when the newer builder fields are absent.

`docs/IOS-READINESS-AUDIT.md` was rewritten against this feature branch. No iOS project was added.

CI and Browser E2E now include `feature/complete-2014-class-system`.

## Checks

- `npm test`: 72 files, 954 tests, passed.
- `npm run lint`: passed, with the existing warnings in `CharacterScreen.tsx`, `CreationStartingEquipment.tsx`, `CreationOriginChoices.tsx`, and `WizardSchoolControls.tsx`.
- `npm run build`: passed. The production bundle is about 2.1 MB.
- `npx playwright test`: 35 passed, 1 skipped. The skipped test is the desktop-only configuration matrix on the mobile project. The previously failing matrix test passed.
- A manual browser check created a level 20 Human Wizard, School of Transmutation, on desktop and mobile. Cantrips and the spellbook appeared before the later choice rows. After Magic Missile, Shield, Misty Step, Fireball, and Haste were added, Spell Mastery and Signature Spells could be completed, and Transmuter's Stone could be set to Darkvision 60 feet. The character was not finished, because the level 20 spellbook still needed 44 spells.
- `npm run android:assemble`: passed.
- Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`, 4929701 bytes, SHA-256 `d6e50e1a88f34f3592fb89a3252ca199ed7a3dacf85b4712bdabd98b0ef9fab4`.
- No Android device or emulator was available, so the APK was not installed.

## Outstanding issues

- The live feedback function was not verified, and no real report was sent.
- The checked-in feedback worker still uses a `FEEDBACK_DB.prepare` binding. It is the repository request contract, not a confirmed copy of the deployed Supabase function.
- The wizard spell list contains both SRD short names and PHB names for the same spells, such as `Tiny Hut` and `Leomund's Tiny Hut`, and `Acid Arrow` and `Melf's Acid Arrow`. That catalogue overlap was already in the brought-in work and was not changed in this pass.
- Weapon damage rolls are still unfinished and stashed.
- The debug APK was built and not device-tested.

## Stopped

No merge, release, or further feature was started. This branch is ready for review.
