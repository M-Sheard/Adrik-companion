# Adrik Companion — Milestone 2 completion report

Reliable Character Foundation.

**Repository:** https://github.com/M-Sheard/Adrik-companion  
**Date:** 17 December 2026  
**Starting commit:** `f748c6c066b9327d7e0a060d6403643a2dac1bbb`  
**Final commit:** `e93d7ff0b1d4ddc5ce00d0fef524acfe1a3c6a26` (implementation); SHA of the docs-pointer commit follows on `main`.

Architecture and design authority: ChatGPT. Implementation: Cursor.

## Files changed

See `git diff --stat f748c6c`. Principal areas:

- `src/types.ts` — `ClassLevel`, `classes`, armour fields, spellcasting override, `campaignId`, `unrecognized`, `APP_VERSION`, 2024 ruleset id
- `src/data/classCatalog.ts` — class/subclass catalog (2014 facts; 2024 empty)
- `src/data/defaults.ts` — Adrik and blank sheets; no Adrik data on blanks
- `src/logic/validate.ts` — `looksLikeAdrik`, blank fallbacks, empty arrays stay empty
- `src/logic/characterLibrary.ts` — empty library, delete last, fail-closed parse
- `src/logic/storage.ts` — tmp / last-good / corrupt stash; no silent Adrik on library load
- `src/logic/backup.ts` — full-library export, inspect, restore, merge
- `src/logic/calculations.ts`, `progression.ts`, `resources.ts`, `spellbook.ts`, `identity.ts`, `classRules.ts`
- UI: character list backup, empty state, PWA prompt, temp HP keep/replace, Radiance gated to Light Domain
- Tests: creation, validation, migration, isolation, storage failures, backup, rules
- `docs/CLASS-SYSTEM.md`

Adrik-table was not modified.

## Architectural changes

1. **Character independence.** Generic parse and create use `createBlankCharacter`. Adrik defaults apply only when `looksLikeAdrik` is true (name Adrik Frostbeard, or unnamed sheet with AC 18 and 38 HP).
2. **Personal library.** Fresh install is an empty library and empty UI. Active selection is an id on the library, not a mutation of records. Deleting the last character is allowed.
3. **Persistence boundary.** UI talks to `loadLibrary` / `saveLibrary` / backup helpers only. Storage remains localStorage (IndexedDB not adopted; last-good + tmp write is the integrity gain without a technology change).
4. **Class catalog.** Class definitions live in `src/data/classCatalog.ts`, not on identity. `CharacterState.classes` is the multiclass-ready membership list. See [CLASS-SYSTEM.md](CLASS-SYSTEM.md).
5. **Ownership / campaign placeholders.** `ownerUserId` and `campaignId` stay null. No accounts, cloud, or sharing.

## Storage format and migration

- Library key: `adrik-companion-library-v1` (format `adrik-companion-library`, formatVersion 1, DATA_VERSION 3).
- Write path: tmp → primary → last-good → delete tmp. Quota errors throw and do not replace last-good.
- Corrupt primary: stash raw under `adrik-companion-library-v1-corrupt`, load last-good if valid, otherwise an **empty** in-memory library. Never inject Adrik.
- Legacy `adrik-companion-v1`: still migrated into a one-character library when no library key exists. Adrik dual-write continues while `local-adrik-frostbeard` is present.
- Missing `classes` on old JSON is derived from identity labels.
- Unrecognised character keys are kept on `unrecognized` and survive parse.

## Backup and restore

- Full-library JSON includes characters, ids, metadata, schema version, `appVersion` (`1.1.0`), and active id.
- Inspect before import. Unsupported `format` is rejected (not parsed as a character).
- Restore replaces only after confirmation. Merge keeps current records and assigns new ids on collision.
- Failed inspect does not write storage.
- Single-character backups still import as a new sheet.

## Rules-engine changes

- Armour: light / medium / heavy table, shield +2, magical bonus; Dragonguard still 14 + Dex (max +2) +1 magic.
- Spell DC / attack from class spellcasting ability (Adrik remains Wis → DC 15, +7).
- Non-casters: DC 0, prepared limit 0.
- Level-up automation is cleric-only. Other classes take entered HP and do not gain cleric slots or Warding Flare.
- Temp HP: keep or replace, no stacking.
- Death save natural 20: 1 HP, saves cleared. Damage at 0: +1 failure, critical +2. Concentration ends at 0 HP.

Adrik’s confirmed sheet (38 HP, AC override 18, Lightbringer, domain spells, 4/3/2 slots) is unchanged.

## Tests added

- `src/data/classCatalog.test.ts` — catalog shape, multiclass `classes[]` round-trip, wizard vs fighter math
- `src/logic/isolation.test.ts` — blank parse, three-character save/reload, duplicate, delete, backup restore/merge/malformed, class math, fighter level-up
- Extensions in validate, storage (empty install, corrupt stash, last-good, quota), calculations (armour table), resources (temp HP, crit at 0, concentration, nat 20), progression (rogue)

Changed expectation: deleting the last character is now allowed (previously blocked). That old test asserted incorrect product behaviour under this specification.

## Test / lint / build results

- `npm test` — **91 passed**
- `npm run lint` — pass (oxlint, no warnings)
- `npm run build` — pass (`tsc -b && vite build`, PWA `generateSW` / prompt)

## Known limitations

See [CLASS-SYSTEM.md](CLASS-SYSTEM.md) for class-system limits.

- Exhaustion 1–3 and 5–6 are still tracked, not fully applied to rolls and speed.
- Android may still evict `localStorage`.
- Pact Magic, multiclass slot math, Unarmoured Defence, Sneak Attack, Rage, Ki are not automated.
- No Playwright / UI tests.
- Cloud accounts, Supabase, campaign sharing: out of scope (not started).

## Outstanding risks

- Devices with a **library** already saved keep that library; devices with only the legacy Adrik key still migrate Adrik. Brand-new installs are empty.
- `looksLikeAdrik` for unnamed AC 18 / 38 HP files is a compatibility hedge; a named other character is never treated as Adrik.
- Service worker change from `autoUpdate` to `prompt` needs one user-confirmed update on existing installs.

## Requirements not completed

None of the Milestone 2 workstreams were skipped. Full 2024 class content was explicitly **not** in scope; the catalog demonstrates capacity instead.

IndexedDB was considered and rejected for this milestone: last-good localStorage meets the integrity requirement without a storage-technology migration.
