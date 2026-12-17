# Adrik-companion — first technical audit

Date: 17 December 2026  
Repository: https://github.com/M-Sheard/Adrik-companion  
Audit type: **Read-only of application behaviour.** This markdown is the deliverable. No application code was changed to “fix” findings.

Ruleset assumed: D&D 5e 2014.

This is the **active development** repository (campaign-platform workbench). It is not the frozen game-night app. Do not copy these findings into Adrik-table, and do not implement the recommended corrections until Marc agrees a specification.

A separate read-only audit of the table app exists at [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](ADRIK-TABLE-MILESTONE-1-AUDIT.md). File paths below are **this repository**, not Adrik-table.

---

## Git state

| Item | Result |
|---|---|
| Branch | `main` |
| HEAD | `b0a06c5c426e8fa05e25c7003054bc48fd2d1cf9` (at audit start; this document is a later docs commit) |
| Working tree | Clean |
| Uncommitted / unexpected files | None at audit start |
| Difference vs GitHub `main` | None — this **is** `main` |
| GitHub remote | `https://github.com/M-Sheard/Adrik-companion.git` |

Latest application commit before workflow docs: `a1091e5` Separate the table edition into its own repository.

---

## Project checks (actually run)

| Check | Command | Result |
|---|---|---|
| Tests | `npm test` (`vitest run`) | **Pass** — 8 files, **65/65 tests** |
| Lint | `npm run lint` (`oxlint`) | **Pass** — exit 0 |
| Typecheck | included in `npm run build` (`tsc -b`) | **Pass** |
| Production build | `npm run build` | **Pass** — Vite 8.4.4, PWA generateSW, 14 precache entries (500.71 KiB) |

There are **no React/component tests**. Vitest includes `src/**/*.test.ts` only. Isolation of blank characters is tested in memory (`createBlankCharacter`) but **not** through save → parse → reload.

---

## 1. Character library

**Users can create, duplicate, archive, restore, delete, and switch** from `CharactersScreen`. Edit is on the Character tab.

- Create: `createCharacter` → `createBlankCharacter` (`characterLibrary.ts` ~199, `defaults.ts` 372).
- Delete blocked if it would leave zero characters.
- Isolation of in-memory new sheets is tested: a fighter is not given Lightbringer at create time (`characterLibrary.test.ts` 40–58).

| Finding | Details |
|---|---|
| **Severity** | Critical |
| **Where** | `validate.ts` `parseCharacter` 175–197, 403; `ensureDomainSpells` 89–101; `migrateCharacter` 484–506 |
| **Happens** | After save and reload, an empty equipment list is replaced with **Adrik’s gear**. Domain spells are injected onto every sheet. Missing cantrip ids default to Light, Sacred Flame, Thaumaturgy. |
| **Should** | Empty arrays stay empty. Domain spells and Adrik gear only apply to Adrik / Light Domain. |
| **Fix** | Use a blank fallback for non-Adrik records (as Adrik-table later did). Round-trip test: create fighter → `saveLibrary` → `loadLibrary` → still empty gear/spells. |

| Finding | Details |
|---|---|
| **Severity** | Low |
| **Where** | `characterLibrary.ts` `ensureActive` 73–78 |
| **Happens** | If every remaining character is archived, an archived sheet becomes active. `selectCharacter` then refuses it until restored. |
| **Should** | Block archiving the last playable sheet. |
| **Fix** | Same guard as delete. |

---

## 2. First installation

**Yes. A fresh install always loads Adrik Frostbeard.**

`loadLibrary()` (`storage.ts` 104–107): no library key and no `adrik-companion-v1` → `emptyAdrikLibrary()` → `createDefaultAdrik()`. The last character cannot be deleted, so Adrik stays until a second character exists.

Existing data: a valid library key is used as-is. A legacy single-character key is migrated in memory and written on the next persist, always wrapped as `local-adrik-frostbeard` (`libraryFromLegacyPayload` 159–160).

| Finding | Details |
|---|---|
| **Severity** | High |
| **Where** | `storage.ts` 72–76, 104–107; `characterLibrary.ts` `emptyAdrikLibrary` 59–70 |
| **Happens** | New device / cleared site data opens Adrik’s full confirmed sheet as the only character. |
| **Should** | Empty library or an explicit first-run choice (restore backup / create character / load Adrik). |
| **Fix** | Seed empty; keep Adrik as a named sample import. |

---

## 3. Persistence

Each `CharacterRecord` holds its own state. `replaceActiveState` writes only the open id. Dual-write copies Adrik to `adrik-companion-v1`.

Unlike later Adrik-table work, companion **does not** use tmp / last-good / corrupt-stash keys. `saveLibrary` is a single `localStorage.setItem` (`storage.ts` 126–135). Quota errors become a generic “Could not save” (`useCharacter.ts` 71–72).

| Finding | Details |
|---|---|
| **Severity** | Critical |
| **Where** | `storage.ts` `loadLibrary` 77–101 |
| **Happens** | If `adrik-companion-library-v1` exists but fails parse, the code **falls through to the legacy Adrik file** and returns that as the whole library (`corrupt: true`). The next save overwrites the library with Adrik only. Other characters are gone unless a JSON backup exists. |
| **Should** | Stash the unreadable payload, prefer last-good, never silently replace a multi-character library with Adrik. |
| **Fix** | Fail closed; export corrupt bytes; do not write until the user chooses. |

| Finding | Details |
|---|---|
| **Severity** | High |
| **Where** | `storage.ts` 12–13, 126–135 |
| **Happens** | The library lives only in `localStorage`. Android Chrome can evict it. |
| **Should** | Persistent storage + backup reminder. |
| **Fix** | `navigator.storage.persist()`; IndexedDB; keep export. |

| Finding | Details |
|---|---|
| **Severity** | Medium |
| **Where** | `storage.ts` `dualWriteAdrik` 66–70 |
| **Happens** | Deleting Adrik does not clear `adrik-companion-v1`. A later missing library key can resurrect him. |
| **Should** | Clear or ignore the legacy key once a library has existed. |
| **Fix** | Remove `STORAGE_KEY` when Adrik is deleted. |

---

## 4. Character creation (including Rogue)

A Rogue can be **created** as a blank 2014 sheet (`CharactersScreen` free-text class; `hitDieForClass('Rogue')` returns d8 — correct). In-memory create does not copy Adrik.

After reload, parse/migrate can add Adrik gear and domain spells (finding in §1). Level-up is **always** the cleric Light Domain checklist (`progression.ts` 85–147): cleric slots, Channel Divinity max, Warding Flare, Hill Dwarf `1d8 + Con + 1` copy.

| Finding | Details |
|---|---|
| **Severity** | High |
| **Where** | `progression.ts` `previewLevelUp` / `applyLevelUp` 85–147 |
| **Happens** | Levelling a Rogue or Fighter grants cleric spell slots, Channel Divinity, Warding Flare, and Hill Dwarf HP copy. Features list is Light Domain (Radiance, Destroy Undead, …). |
| **Should** | Non-clerics: manual HP and features only. Cleric automation only when `isCleric`. |
| **Fix** | Gate on class (Adrik-table later used `automatedClass: 'cleric' \| 'manual'`). Do not copy that patch until Marc asks. |

| Finding | Details |
|---|---|
| **Severity** | Medium |
| **Where** | `CharactersScreen`; `defaults.ts` `createBlankCharacter` |
| **Happens** | No class saves, Expertise, or Sneak Attack. |
| **Should** | At least 2014 save proficiencies for the chosen class. |
| **Fix** | Class templates; keep a custom blank path. |

---

## 5. D&D 5e (2014) rules

Adrik’s confirmed numbers (38 HP, AC override 18, Wis 18, slots 4/3/2) are in `createDefaultAdrik()` and locked by tests.

### Combat and rests

| Finding | Severity | Where | Happens | Should | Fix |
|---|---|---|---|---|---|
| Temp HP stacks | **High** | `CombatScreen.tsx` ~152: `addTempHp(state.tempHp + tempAmount)` | New temp HP is added to existing temp HP. 2014 temp HP does not stack; keep or replace. | Keep-or-replace choice. | `applyTempHp` keep/replace; stop passing `state.tempHp + amount`. |
| Nat 20 death save | **Medium** | `resources.ts` 190–192; `useCharacter.ts` 374–382 | Crit success marks 3 successes / stable and sets HP to at least 1. Saves are not cleared to idle. | Conscious at 1 HP; death saves reset. | Clear saves; set 1 HP. |
| Damage at 0 HP | **Medium** | `resources.ts` `applyDamageToCharacter` 202–220 | Always +1 failure. No crit → two failures. Concentration is not dropped on KO. | 2014: +1 or +2 on crit; massive damage vs HP maximum; drop concentration at 0. | Match PHB; optional crit checkbox. |
| Exhaustion | **Low** | `calculations.ts` `effectiveMaxHp`; Combat copy | Level stored; only HP max at 4 is applied. | Automate or document everywhere. | Same as table. |
| Spell DC / attack | **High** | `calculations.ts` 33–38 | Always Wisdom. | Ability by class. | Spellcasting ability map + override. |
| Armour AC | **High** | `calculations.ts` `calculatedEquipmentAc` 107–141 | Only breastplate/Dragonguard use 14 + Dex (max 2). Other armour is `10 + Dex + magic`. | 2014 armour table. | Type, not name substring. |
| Prepared limit | **Medium** | `calculations.ts` 66–68 | Always level + Wis. | Cleric/druid only. | Gate on class. |
| Radiance UI | **High** | `FeaturesScreen.tsx` 68–115 | Radiance of the Dawn shows whenever `channelDivinity.max > 0`, so a fighter who levelled up sees it. | Light Domain only. | `isLightDomain`. |
| Short rest CD | **Low** | `resources.ts` 128–133 | Always clears Channel Divinity used. | Only if the class has it. | Gate on `max > 0`. |

---

## 6. Backup and restore

| Path | Where | Behaviour |
|---|---|---|
| One character export | Character tab; list card | JSON `{ app: 'adrik-companion', version, savedAt, character }` |
| Replace open sheet | Character tab import | `validateBackup` → `commit` (confirm in UI) |
| Import as new character | Character list | Adds a sheet; does not replace others |
| Full library export/restore/merge | **Not implemented** | No library-format backup file |

`validateBackup` (`validate.ts` 450–472) parses through `parseCharacter`, so imported empty arrays can still pick up Adrik fallbacks.

| Finding | Details |
|---|---|
| **Severity** | High |
| **Where** | No `backup.ts` library format; `useCharacter.ts` 251–279 |
| **Happens** | There is no safe way to export or restore the **entire** library as one file. Device loss or corrupt library (see §3) can drop every character except whatever is dual-written for Adrik. |
| **Should** | Full-library JSON with preview, replace, and merge; fail closed on duplicate ids. |
| **Fix** | Agreed library backup spec. Do not silently lift Adrik-table’s later file without review. |

| Finding | Details |
|---|---|
| **Severity** | Medium |
| **Where** | `validate.ts` `parseCharacter` used by `validateBackup` |
| **Happens** | Importing a sparse character JSON can fill Adrik identity defaults (name, level 5, AC 18, `overrides.ac: true`). |
| **Should** | Missing fields use blank defaults unless the record is Adrik. |
| **Fix** | Named/id Adrik heuristic; blank fallback otherwise. |

---

## 7. Data integrity

Strengths: in-memory new characters start blank; Adrik reset is gated on `ADRIK_LOCAL_ID`; tests lock Adrik’s combat numbers.

| Finding | Severity | Where | Happens | Should | Fix |
|---|---|---|---|---|---|
| Empty equipment → Adrik gear | **Critical** | `validate.ts` 403: `equipment.length ? equipment : fallback.equipment` | Reloading a character with no items equips Lightbringer / Dragonguard / etc. | Empty stays empty. | Never substitute Adrik arrays for other ids. |
| Domain spells always injected | **Critical** | `ensureDomainSpells`; `migrateCharacter` 501–505 | Every parse adds Light Domain spells. | Light Domain only. | Gate `isLightDomain`. |
| Identity defaults are Adrik | **High** | `parseCharacter` 337–360, 367, 374 | Missing name/class/level/AC become Adrik Frostbeard, Cleric, level 5, AC 18, `overrides.ac` default **true**. | Blank or explicit Adrik only. | `createBlankCharacter` fallback. |
| Warding/Channel defaults | **High** | `validate.ts` 219–220 | Missing `wardingFlare.max` defaults to **4**; Channel to **1**. | 0 unless Light Cleric. | Fallback 0. |
| Corrupt UI labels | **Critical** | `App.tsx` 84–87 vs `useCharacter.ts` 291–297 | Primary button **“Use this sheet and save”** calls `keepCorruptDefault`, which **replaces the open sheet with Adrik’s default**. “Keep this sheet…” calls `dismissCorrupt` (save recovered view). Easy to overwrite a fighter with Adrik. | Labels match the function. Never write Adrik onto another id. | Swap/rename; gate on `ADRIK_LOCAL_ID`. |
| `parseLibrary` skips bad records | **Medium** | `characterLibrary.ts` 116–130 | Invalid entries are skipped; duplicate ids skip; missing `activeCharacterId` falls back to the first character. A partial library can load as “valid”. | Fail the whole import on duplicate ids or missing active id. | Fail closed. |
| Stale Phase 1 doc | **Low** | `docs/PHASE-1-ARCHITECTURE.md` line 5 | Says live save is still single-character and unwired. **False** — library is wired. | Status matches the running app. | Update or stamp “historical”. |
| Misleading test describe | **Low** | `characterLibrary.test.ts` 67 | Suite titled “not yet written to localStorage” though the app does persist a library. | Rename. | Docs/test title only. |

---

## 8. Mobile / Android

PWA: `display: standalone`, `orientation: portrait`, `registerType: 'autoUpdate'`, `main.tsx` `registerSW({ immediate: true })`.

| Finding | Severity | Where | Happens | Should | Fix |
|---|---|---|---|---|---|
| Auto-update mid-session | **High** | `vite.config.ts` `registerType: 'autoUpdate'`; `main.tsx` 7 | A new deploy can replace the running table app during a game without a prompt. | Prompt; “update after this session”. | `registerType: 'prompt'` + banner. |
| localStorage eviction | **High** | `storage.ts` | Same as §3. | Persistent storage. | `persist()` / IndexedDB. |
| Maskable icon | **Medium** | `vite.config.ts` icons | 512 asset reused as maskable; Android will crop. | Padded maskable icon. | Separate asset. |
| Blob download | **Medium** | Character export `<a download>` | Some Android WebViews never save the file. | Share or copy fallback. | Web Share API. |
| No UI/device tests | **Medium** | `vite.config.ts` `test.include` | Install, switch, reload, export untested. | One e2e path later. | Not blocking design work. |

---

## Comparison with Adrik-table (do not merge)

Adrik-table’s unmerged branch `cursor/stability-data-integrity-rules-audit-3e5b` later added: last-good/corrupt stash, library backup, `looksLikeAdrik` + blank fallbacks, class-gated level-up, temp HP keep/replace, prompted PWA, isolation reload tests.

**That work is not in this repository.** Do not copy it in as a bundle unless Marc asks. Companion `main` is an older, cleric-shaped workbench.

---

## Five most important outstanding issues

1. **Parse/reload fills empty sheets with Adrik** — Critical. Empty equipment becomes his magic items; domain spells and cantrips are injected; missing identity/AC look like Adrik.
2. **Corrupt library recovery can destroy the party** — Critical. Failed library parse falls through to the Adrik dual-write; the misleading “Use this sheet and save” button writes Adrik’s default onto whoever is open.
3. **Level-up is Light Cleric for every class** — High. A Rogue/Fighter gains cleric slots, Channel Divinity, Warding Flare, and Hill Dwarf HP text.
4. **Fresh install is Adrik-only and sticky** — High. Last-character delete cannot remove him until a second sheet exists.
5. **No durable store and no full-library backup; PWA auto-updates** — High. Game-night data can vanish or the running app can change mid-session.

---

## Verdict

**Safe to keep developing on companion `main`?** **Yes**, as the platform workbench, if work is small, specified, and does not pretend the save format is already safe for arbitrary characters.

**Ready for a stable multi-character release?** **No.**

Reasons:

- Reload can mutate a blank character into Adrik’s kit.
- Corrupt saves can collapse the library to Adrik.
- Class progression and 2014 combat math are still Adrik-shaped.
- Persistence is a single `localStorage` key with no last-good copy and no whole-library backup.
- Service worker auto-updates.

Companion is a working **Adrik Frostbeard** companion with an incomplete multi-character layer. Treat it as a development workbench, not as a general 2014 table app.

---

## Instruction for a follow-up assistant

Do not implement these corrections unless Marc agrees a specification.

- New development: this repository only.
- Do not change Adrik-table unless Marc asks for a table-app bugfix.
- Do not add auth, Supabase, campaigns, or shared combat without a new spec.
- Prefer small, reviewable changes. Report checks honestly.
