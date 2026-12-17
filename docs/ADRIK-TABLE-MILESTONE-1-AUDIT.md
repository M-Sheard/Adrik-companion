# Adrik-table — Milestone 1 technical audit

Date: 17 December 2026  
Audited repository: https://github.com/M-Sheard/Adrik-table  
This copy lives in Adrik-companion so ChatGPT can read it on GitHub.

Audit type: **Read-only.** No files in Adrik-table were changed during the audit. Nothing was merged, pushed, or deployed as part of the investigation.

Ruleset assumed: D&D 5e 2014.

**Do not treat this document as a licence to change Adrik-table from Adrik-companion.** The table app stays frozen unless Marc asks for a table-app bugfix. Do not implement the recommended corrections unless Marc agrees a specification.

---

## Git state (as audited)

| Item | Result |
|---|---|
| Branch | `cursor/stability-data-integrity-rules-audit-3e5b` |
| Tracking | `origin/cursor/stability-data-integrity-rules-audit-3e5b` |
| HEAD | `966ab229fee3a2f6956bcfdf3af07efcbdbdc84c` |
| Working tree | Clean (`git status --porcelain` empty) |
| Uncommitted / unexpected files | None |
| `main` / `origin/main` | `c01d7bed696acc5dc7f0a4e3c203202e651ecdf5` |
| Relation to `main` | 2 commits ahead, not behind |

Commits on the audited branch not on `main`:

1. `8c37f58` Harden character isolation, library backup, and 2014 combat rules.
2. `966ab22` Wire table-safe backup, concentration, and prompted PWA updates.

Diff vs `main`: 20 files, +1141 / −170. That delta is the stability work (library backup, isolation tests, combat rules, PWA prompt).

---

## Project checks (actually run)

| Check | Command | Result |
|---|---|---|
| Tests | `npm test` (`vitest run`) | Pass — 9 files, **82/82 tests** |
| Typecheck | included in `npm run build` (`tsc -b`) | Pass. There is no separate typecheck script. |
| Production build | `npm run build` (`tsc -b && vite build`) | Pass — Vite 8.4.4, PWA generateSW, 14 precache entries (512.20 KiB) |
| Lint | `npm run lint` (`oxlint`) | Pass — exit 0, no findings |

There are no React/component tests. Vitest is configured as `include: ['src/**/*.test.ts']` only (`vite.config.ts`). UI, PWA install, and Android file pickers are untested.

---

## 1. Character library

Users can create, duplicate, archive, restore, delete, and switch. Edit is on the Character tab, not the list.

- Create: `CharactersScreen` → `store.makeCharacter` → `createCharacter` in `src/logic/characterLibrary.ts` (around line 222). Blank sheet via `createBlankCharacter`.
- Duplicate, archive, restore, switch: same screen and library helpers.
- Delete: two-step confirm. Blocked if it would leave zero characters (`deleteCharacter`, line 272: “Keep at least one character on this device.”).
- Edit identity/stats/gear: `src/screens/CharacterScreen.tsx`.

Isolation is implemented as one `CharacterRecord` per id; `replaceActiveState` writes only the open sheet. Covered by `src/logic/isolation.test.ts`.

### Finding — archived-only library still playable

- **Severity:** Low
- **Where:** `characterLibrary.ts` `ensureActive` (lines 73–78)
- **What happens:** If every remaining character is archived, the first archived sheet becomes active and is still playable.
- **What should happen:** Either refuse archiving the last playable sheet, or keep archived characters out of play until restored.
- **Recommended correction:** Block archive of the last non-archived character, matching the delete guard.

---

## 2. First installation

**Yes. A fresh install always loads Adrik Frostbeard.**

`loadLibrary()` (`src/logic/storage.ts` lines 107–166): no library key and no legacy `adrik-companion-v1` → `emptyAdrikLibrary()` (`characterLibrary.ts` lines 59–70), which wraps `createDefaultAdrik()` (38 HP, AC 18, Lightbringer, Light Domain cleric).

That library is held in memory until the first save. The last character cannot be deleted, so Adrik stays until the user creates someone else and then deletes him.

Existing user data:

- Library key `adrik-companion-library-v1` wins and is not overwritten on a failed parse (corrupt is stashed; last-good is preferred).
- Legacy single-character key is migrated in memory (`migratedFromLegacy: true`) and written on the next persist.
- Named non-Adrik sheets are not treated as Adrik (`looksLikeAdrik` returns false if a name is set and is not “Adrik Frostbeard”).

### Finding — first install seeds Adrik

- **Severity:** High
- **Where:** `storage.ts` lines 146–154; `characterLibrary.ts` lines 59–70; `data/defaults.ts` `createDefaultAdrik`
- **What happens:** New phone / cleared site data opens Adrik’s full sheet as the only character.
- **What should happen:** Empty library or a first-run choice: restore backup, create a character, or (explicitly) load Adrik.
- **Recommended correction:** Seed an empty library on first run; keep Adrik as a named sample import, not the default save.

---

## 3. Persistence

Logic is sound for per-character isolation after switch and reload, with tests. Each record stores its own HP, equipment, spells, resources, and combat fields. `saveLibrary` writes tmp → main → last-good, then dual-writes Adrik to the legacy key.

Not proven in a browser during this audit (read-only, no UI run).

### Finding — stale legacy Adrik key

- **Severity:** Medium
- **Where:** `storage.ts` `STORAGE_KEY` / `dualWriteAdrik` (around line 188)
- **What happens:** Deleting Adrik does not clear `adrik-companion-v1`. If the library key is later missing, load falls through to that stale Adrik save and can resurrect him.
- **What should happen:** Removing Adrik (or wiping the library) should clear or invalidate the legacy key.
- **Recommended correction:** On Adrik delete / library replace, remove `STORAGE_KEY`, or ignore legacy once a library has ever existed.

### Finding — localStorage only

- **Severity:** High
- **Where:** `storage.ts` lines 33–36, 177–194; no `navigator.storage.persist()`
- **What happens:** The whole campaign lives in `localStorage`. Android Chrome can evict it; “Clear data” wipes it.
- **What should happen:** Durable storage plus an obvious backup reminder; IndexedDB or `persist()` is the usual next step.
- **Recommended correction:** Request persistent storage; move the library off `localStorage`; keep export as the real recovery path.

---

## 4. Character creation (including Rogue)

A Rogue can be created, as a blank 2014 sheet. Class is a free-text field (`CharactersScreen` lines 124–126). `hitDieForClass('Rogue')` returns d8 (`identity.ts` lines 28–34) — correct. New sheets start with empty equipment/spells/slots, all-10 abilities, no save/skill proficiencies (`defaults.ts` `createBlankCharacter`).

There is no class wizard: no Sneak Attack, Expertise, Thieves’ Cant, or Dex/Int save proficiencies. Level-up for non-clerics is `automatedClass: 'manual'` (`progression.ts` lines 96–117).

### Finding — Rogue is a blank labelled sheet

- **Severity:** Medium
- **Where:** `CharactersScreen.tsx` lines 111–147; `defaults.ts` lines 372–436; `identity.ts`; `progression.ts`
- **What happens:** “Rogue” is a label on an empty cleric-shaped sheet. The player must enter HP, AC, skills, and features by hand.
- **What should happen:** At least seed 2014 class saves and hit die; optionally Expertise / Sneak Attack as trackers.
- **Recommended correction:** Class templates for 2014 PHB classes; keep the blank path as an explicit “custom” option.

---

## 5. D&D 5e (2014) rules

Combat math that was hardened for Adrik looks correct: temp HP keep/replace, concentration DC `max(10, floor(damage/2))`, nat 20 death save → 1 HP, nat 1 → two failures, crit at 0 HP → two failures, massive damage vs hit point maximum, KO drops concentration, exhaustion 4 halves max HP (`resources.ts`, `calculations.ts`). Cleric slot tables and Light Domain gating are in place.

These are still wrong or incomplete for a general companion:

### Finding — armour AC

- **Severity:** High
- **Where:** `calculations.ts` `calculatedEquipmentAc` lines 107–142
- **What happens:** Only breastplate / Dragonguard use 14 + Dex (max 2). Any other equipped armour is 10 + Dex + magic. Leather, chain, plate, mage armour are all wrong.
- **What should happen:** 2014 armour table (light / medium / heavy / none) plus shield +2.
- **Recommended correction:** Key AC off armour type, not name substring.

### Finding — spell attack / save always Wisdom

- **Severity:** High
- **Where:** `calculations.ts` lines 33–38
- **What happens:** Always Wisdom. A Wizard’s DC still uses Wis.
- **What should happen:** Cleric/Druid/Ranger Wis; Wizard Int; Bard/Paladin/Sorcerer/Warlock Cha.
- **Recommended correction:** Spellcasting ability from class, with override.

### Finding — prepared-spell limit is cleric formula

- **Severity:** Medium
- **Where:** `calculations.ts` lines 66–68
- **What happens:** Always level + Wis (cleric).
- **What should happen:** Only clerics/druids use that; wizards use Int; known casters have no prepare cap.
- **Recommended correction:** Gate `preparedSpellLimit` the same way as `isCleric`.

### Finding — Expertise / Sneak Attack missing

- **Severity:** Medium
- **Where:** `calculations.ts` `skillBonus`; no sneak tracker
- **What happens:** Rogue Perception/Stealth cannot be Expertise; Sneak Attack is absent.
- **What should happen:** Expertise = double proficiency; Sneak Attack dice by rogue level.
- **Recommended correction:** Skill flag + class resource.

### Finding — exhaustion 1–3, 5–6 not applied

- **Severity:** Low (documented in Combat UI)
- **Where:** `CombatScreen.tsx` around line 540; `effectiveMaxHp` lines 271–273
- **What happens:** Level is stored; only HP max at 4 is applied. Speed/disadvantage are not.
- **What should happen:** Apply 2014 exhaustion, or keep the current “track only” copy everywhere it matters.
- **Recommended correction:** Either automate or show the same warning on Features.

### Finding — massive damage vs halved HP

- **Severity:** Low
- **Where:** `resources.ts` line 250: `overflow >= state.maxHp`
- **What happens:** Uses listed max HP, not exhaustion-halved max.
- **What should happen:** Remaining damage vs current hit point maximum.
- **Recommended correction:** Compare to `effectiveMaxHp(state)`.

### Finding — short rest Channel Divinity

- **Severity:** Low
- **Where:** `resources.ts` `applyShortRest` lines 142–147
- **What happens:** Always sets `channelDivinity.used = 0`, including non-clerics (usually max 0).
- **What should happen:** Restore only if the class has Channel Divinity.
- **Recommended correction:** Gate on `max > 0` or `isCleric`.

### Finding — Artificer / Eldritch Knight caster detection

- **Severity:** Low
- **Where:** `identity.ts` `CASTER_NAMES`
- **What happens:** Artificer is not a spellcaster in UI; EK is a fighter so also excluded unless they have slots.
- **What should happen:** Treat half/third casters as casters when they have slots (Combat already shows slots if `max > 0`).
- **Recommended correction:** Extend the caster list; don’t rely on name alone.

Adrik-specific numbers (Hill Dwarf +1 HP, boots of striding, AC override 18) are character data, not global rules, and are gated by id / Light Domain checks in the UI.

---

## 6. Backup and restore

Individual character and full library export/restore exist and are wired.

| Path | Where | Behaviour |
|---|---|---|
| One character export | Character tab; each card on the list | JSON download |
| One character import (replace open sheet) | Character tab | Confirm before replace; library-shaped files are rejected |
| Import as a new character | Character list | Adds a sheet; does not touch others |
| Full library export | Character list | `adrik-table-library.json` |
| Full library restore / merge | Character list | Preview names/counts; Restore replaces the device; Merge keeps current ids and assigns new ids on collision (`backup.ts` `mergeLibraries` lines 104–122) |

Library parse is strict: duplicate ids fail the whole file; `activeCharacterId` must exist (`parseLibrary` lines 114–156). Invalid library JSON does not fall through to character parse if `format` looks like a library (`inspectBackupText` lines 81–96).

### Finding — Android download via blob link

- **Severity:** Medium
- **Where:** `CharactersScreen.tsx` lines 23–31, 172–176; `CharacterScreen.tsx` lines 34–41; `App.tsx` lines 129–135
- **What happens:** Export is `<a download>` + blob URL. On some Android WebViews / in-app browsers the file never lands in Downloads.
- **What should happen:** Web Share or a visible copy-to-clipboard fallback after a failed download.
- **Recommended correction:** Detect `share`, then fall back to opening the JSON in a new tab / copy.

### Finding — merge keeps current active character

- **Severity:** Low
- **Where:** `backup.ts` `mergeLibraries` lines 118–121
- **What happens:** Merge keeps the current active character; imported Adrik with `local-adrik-frostbeard` gets a new id, so dual-write still follows the original Adrik.
- **What should happen:** That is reasonable; say so in the merge copy so two Adriks are expected.
- **Recommended correction:** Preview “will be added as a copy” when ids collide.

---

## 7. Data integrity

Strengths: empty arrays stay empty for non-Adrik; domain spells inject only for Light Domain; corrupt payload is stashed; last-good is preferred; quota throws a visible error; library import fails closed.

### Finding — first-run / empty library reseeds Adrik

- **Severity:** High
- **Where:** `emptyAdrikLibrary`; `ensureActive` if `characters.length === 0`
- **What happens:** Empty or unreadable-with-no-last-good becomes Adrik.
- **What should happen:** Empty library or last-good only; never invent Adrik on top of unknown data.
- **Recommended correction:** Stop using `emptyAdrikLibrary` as the corrupt fallback.

### Finding — “Replace the open sheet with Adrik’s default”

- **Severity:** High
- **Where:** `useCharacter.ts` `keepCorruptDefault` lines 328–336; `App.tsx` lines 141–143
- **What happens:** On a corrupt load, this writes Adrik’s default into whoever is active, including a fighter.
- **What should happen:** Reset only Adrik, or offer “discard recovered view” without cloning Adrik onto another id.
- **Recommended correction:** Gate on `ADRIK_LOCAL_ID`, or insert Adrik as a new record.

### Finding — nameless 18 AC / 38 HP heuristic

- **Severity:** Medium
- **Where:** `validate.ts` `looksLikeAdrik` lines 105–111
- **What happens:** Incomplete v1 Adrik files match. A nameless custom sheet with those two numbers also matches and gets Adrik gear/spells filled in.
- **What should happen:** Identify Adrik by stable id + name; use the heuristic only for legacy files missing a name.
- **Recommended correction:** Require missing identity name and legacy version, or only migrate `STORAGE_KEY`.

### Finding — “Keep this recovered sheet and save”

- **Severity:** Medium
- **Where:** `dismissCorrupt` lines 323–326
- **What happens:** Persists whatever was recovered (last-good or Adrik) over the broken key. Correct if last-good is real; destructive if fallback was Adrik.
- **What should happen:** Require export of the unreadable file first (soft-gate).
- **Recommended correction:** Disable save-recovered until export has been tapped.

### Finding — no schema migration beyond v3 parse

- **Severity:** Low
- **Where:** `types.ts` `DATA_VERSION = 3`
- **What happens:** Future fields must be optional forever or old clients will fail.
- **What should happen:** Versioned migrations with additive defaults that never refill emptied arrays.
- **Recommended correction:** Keep the current empty-array rule in writing.

---

## 8. Mobile / Android

PWA is aimed at Android: `display: standalone`, `orientation: portrait`, icons, `registerType: 'prompt'`, update banner in `App.tsx`, `viewport-fit=cover`, theme color.

### Finding — localStorage eviction on Android

- **Severity:** High
- **Where:** `storage.ts`
- **What happens:** Android Chrome treating the PWA as a site can drop the library with no prompt.
- **What should happen:** Persistent storage + backup CTA on first save.
- **Recommended correction:** `navigator.storage.persist()`; IndexedDB.

### Finding — maskable icon is the 512 asset

- **Severity:** Medium
- **Where:** `vite.config.ts` lines 26–31
- **What happens:** Adaptive icons on Android crop the artwork; safe zone is not designed.
- **What should happen:** A maskable icon with about 10–20% padding.
- **Recommended correction:** Separate `icon-512-maskable.png`.

### Finding — portrait lock

- **Severity:** Low
- **Where:** `vite.config.ts` `orientation: 'portrait'`
- **What happens:** Tablets / Dex stay portrait.
- **What should happen:** `any` or `portrait-primary` unless table use is phones-only.
- **Recommended correction:** Relax orientation.

### Finding — installability depends on HTTPS + install UI

- **Severity:** Low (hosting)
- **Where:** manifest `start_url: '/'`
- **What happens:** Subpath hosting would break SW scope.
- **What should happen:** Scope and `start_url` must match the published origin.
- **Recommended correction:** Confirm published app is served at `/`.

### Finding — no UI / device tests

- **Severity:** Medium
- **Where:** `vite.config.ts` `test.include`
- **What happens:** Install, file picker, and SW prompt are unchecked.
- **What should happen:** At least one Playwright path for create → switch → reload → export.
- **Recommended correction:** Add a small e2e job later; not blocking development.

---

## Tests / build / lint (summary)

- **Tests:** 82 passed (9 files). Logic coverage is good; **no screen/PWA tests**.
- **Lint:** oxlint clean.
- **Build + `tsc -b`:** succeeded; service worker generated.

---

## Five most important outstanding issues

1. Fresh install always seeds Adrik Frostbeard — High. Wrong default for a general table companion; last-character delete rule makes him sticky.
2. Armour AC is wrong for everything except breastplate/Dragonguard — High. A Rogue in leather or a Fighter in chain mail will show incorrect AC unless they override it.
3. Spell save DC and spell attack always use Wisdom — High. Any non-Wis caster is mechanically wrong without manual overrides.
4. Library durability on Android — High. `localStorage` only, plus a stale legacy Adrik key that can come back if the library key disappears.
5. Corrupt-recovery can write Adrik onto the open non-Adrik sheet — High. `keepCorruptDefault` / empty last-good fallback still treat Adrik as the universal default.

---

## Verdict

**Safe to keep developing on the audited table branch?** Yes. It is 2 commits ahead of `main`, the working tree was clean, and test/lint/build all passed. Do not merge to Adrik-table `main` until the High items are decided.

**Ready for a stable release?** No.

Reasons:

- A new install is still Adrik’s character, not an empty companion.
- 2014 math is trustworthy for this Light Cleric and incomplete/wrong for other classes (AC, spellcasting ability, Rogue features).
- Saves live only in `localStorage`, which is not a release-grade store for a game-night PWA.
- Recovery paths can still introduce Adrik into someone else’s slot.
- There is no UI or Android install verification.

The stability branch is a solid increment over table `main` (isolation, library backup, 2014 combat for Adrik, prompted updates). It is not a frozen 1.0 for arbitrary characters on Android.

---

## Instruction for a follow-up assistant

Do not implement fixes unless Marc explicitly asks. Milestone 1 was investigation only.

- Work on **Adrik-companion** for new development: https://github.com/M-Sheard/Adrik-companion
- Change **Adrik-table** only if Marc asks for a table-app bugfix: https://github.com/M-Sheard/Adrik-table
- Do not add authentication, Supabase, campaigns, or shared combat to the table app
- Do not merge or publish without approval
- File paths and line numbers in this audit refer to Adrik-table at `966ab22`, not necessarily to companion `main`
