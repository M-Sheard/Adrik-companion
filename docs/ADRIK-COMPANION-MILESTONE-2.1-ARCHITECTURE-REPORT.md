# Adrik Companion — Milestone 2.1 architecture investigation

Persistence and ruleset architecture. **Investigation only. No application code was changed.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting commit | `11df1003df4824a0bdecec7f6112392f7d6ca3d9` |
| Investigation date | 17 December 2026 |
| Scope | Design evidence for Milestone 3. No schema, storage, or class-content implementation. |

Assumptions used below:

- Product primary rules standard is the **2024 Player’s Handbook**.
- Adrik Frostbeard must remain a **2014** character and must not be converted silently.
- Cloud accounts, Supabase, and campaign sharing remain out of scope until a later milestone.
- “Reliable” means: application bugs and interrupted writes should not destroy a library; device/browser data loss is a different problem and needs user-visible backups.

This report is based on the current source, not on restating [PROJECT_STATUS.md](../PROJECT_STATUS.md) or [docs/CLASS-SYSTEM.md](CLASS-SYSTEM.md).

---

## Current architecture (as implemented)

```
UI action (Combat / Characters / …)
  → useCharacter commit / patch / commitLibrary
      → replaceActiveState / createCharacter / …  (in-memory library)
      → saveLibrary(library)                      (localStorage)
          tmp → primary → last-good → delete tmp
          dual-write Adrik to legacy key
  ← loadLibrary() on first render (useMemo, once)
```

There is **no repository interface**. Screens never call `localStorage` directly. They call `useCharacter`, which calls `loadLibrary` / `saveLibrary` / backup helpers. That is the persistence boundary that exists today. It is a pair of functions, not a swappable port.

Ruleset identity exists on **`CharacterRecord.ruleset` only**. Calculation functions receive **`CharacterState`**, which has no ruleset field. Catalog lookups default to 2014. New characters are wrapped as 2014.

---

# Part A — Persistence

## How data moves today

### Keys (`src/logic/storage.ts`)

| Key | Role |
| --- | --- |
| `adrik-companion-library-v1` | Primary library JSON (`format`, `formatVersion`, `activeCharacterId`, `characters`, `savedAt`) |
| `adrik-companion-library-v1-tmp` | Write-ahead copy of the same JSON |
| `adrik-companion-library-v1-last-good` | Last snapshot that `saveLibrary` believed it wrote |
| `adrik-companion-library-v1-corrupt` | Raw unreadable primary (or tmp) payload |
| `adrik-companion-v1` | Legacy single-character Adrik backup; still dual-written when `local-adrik-frostbeard` is in the library |

### Save path

Every HP change, create, switch, restore, and most other edits:

1. `useCharacter` updates React state **first** (`setLibrary`).
2. Then `persistLibrary` calls `saveLibrary` (`src/hooks/useCharacter.ts` 66–76, 108–118).
3. `saveLibrary` (177–194) stringifies the whole library, writes **tmp**, then **primary**, then **last-good**, then deletes tmp, then dual-writes Adrik.

Quota and other `setItem` failures throw. The hook stores the message in `saveError` and **does not roll back** the in-memory library.

`setItem` for a **single** key is treated as all-or-nothing by browsers. The **four sequential keys** are not one transaction.

### Load path

`loadLibrary` (107–166):

1. Read primary, else tmp.
2. If that JSON parses as a valid library with no errors → use it. Do not write.
3. If it exists but is invalid → stash raw on the corrupt key; try last-good; if last-good fails, return an **empty in-memory library** and `corrupt: true`. Do not write until the user confirms.
4. If neither primary nor tmp exist → migrate `adrik-companion-v1` if present; otherwise empty library.

Fresh install is empty (`storage.test.ts` 28–32). That matches Milestone 2.

### Backup path

- Full library: `exportLibraryBackup` → file `adrik-companion-library.json`. Includes `format`, `formatVersion`, `version` (DATA_VERSION 3), `appVersion` (`1.1.0`), `savedAt`, `app`, ids, and every `CharacterRecord`.
- Inspect (`inspectBackupText`) before restore. Unknown `format` is rejected. Known library format is parsed fail-closed (duplicate ids abort the whole file).
- Restore **replaces** the in-memory library then saves. Merge **appends**, minting new ids on collision (`mergeLibraries` 127–139).
- Single-character JSON still imports as a new sheet (`addImportedCharacter`) or, from the character screen, **overwrites the open sheet** (`importBackup` → `commit`).

### PWA / offline

- `vite.config.ts`: `registerType: 'prompt'`, `generateSW`, `navigateFallback: '/index.html'`.
- `App.tsx` 37–43: `registerSW({ immediate: true, onNeedRefresh })`. User must tap **Update now**.
- Workbox precaches the app shell (JS/CSS/HTML/icons). **Character JSON is not in Cache Storage.** It lives only in `localStorage`.
- Offline play works for an already-cached shell plus local data. There is no `navigator.storage.persist()`.

### Tests that exist

`storage.test.ts`: empty install, HP round-trip, corrupt library does not inject Adrik, last-good recovery, quota throw, legacy migrate, dual-write isolation.

`isolation.test.ts`: multi-character save/reload, backup restore/merge, malformed backup does not write.

Gaps: no two-tab test, no “dismiss corrupt writes empty over primary” test, no `loadCharacter` Adrik-substitution test as a **library** path, no persist-API test (none exists), no backup-reminder test.

---

## Circumstances of loss, overwrite, conflict, stale recovery

### Application errors (in our control)

| Situation | Evidence | Outcome |
| --- | --- | --- |
| Primary JSON malformed | `loadLibrary` 120–142 | Corrupt flag; last-good or empty **in memory**. Primary not overwritten until the user confirms. |
| Save quota mid-sequence | `saveLibrary` 183–192 | If tmp succeeded and primary failed, next load still uses old primary (tmp is ignored while primary exists). If primary succeeded and last-good failed, **last-good is stale**. UI already shows the new library. |
| User taps “Keep this recovered library and save” | `dismissCorrupt` 327–330 | Writes whatever is in memory. If last-good was missing, that is an **empty library** over a still-present (but unreadable) primary. Immediate data-loss path if confirmed. |
| “Replace the open sheet with Adrik’s default” | `keepCorruptDefault` 332–345 | Explicit overwrite of **one** sheet. Honest label. Still dangerous. |
| Import JSON on the Character tab | `importBackup` 267–274 | Replaces the **active** character’s `state`, keeps the same id. |
| Restore library | `restoreLibraryBackup` | Replaces the whole library after a modal. Merge does not replace. |
| In-memory commit before disk | `commit` then `persist` | On save failure, the session continues with unsaved data. Reload restores disk. Header shows `saveError` if the throw was caught. |
| Two browser tabs | No `storage` event / BroadcastChannel | Last `setItem` wins. No conflict detection. |
| Legacy `loadCharacter` | `storage.ts` 42–63 | Missing or corrupt **legacy** key returns `createDefaultAdrik()`. Used when migrating the old key. A corrupt legacy file can migrate Adrik into a library (`libraryFromLegacyPayload` assigns `ADRIK_LOCAL_ID` for any successful single-character parse). |
| Dual-write after Adrik deleted | `dualWriteAdrik` no-ops | Stale `adrik-companion-v1` remains. Harmless while the library key exists. If the library key is later cleared and the legacy key is not, Adrik reappears via migration. |

### Device / browser (not solved by IndexedDB alone)

| Situation | Outcome |
| --- | --- |
| Chrome “Clear data” / site settings | All keys gone. No in-app recovery except a file the user exported. |
| Uninstall PWA / clear app storage | Same as clearing origin data on most Android Chrome installs. |
| Private browsing | Separate, discarded store. |
| Device loss / factory reset | Gone. |
| Storage eviction under pressure | Origin storage (including `localStorage` and IndexedDB) can be evicted if not persistent. Installed PWAs are **less** likely to be evicted than a tab the user never added to the home screen, but this is not a guarantee. |
| App update (new service worker) | Precache refresh only. Character keys are not in the SW cache. Schema still `DATA_VERSION` 3. A **future** app that cannot parse v1 libraries would show corrupt; dismissing without export could then write empty. |

**Protection against application errors** (tmp/last-good/corrupt, fail-closed parse, restore modal) is real and tested.

**Protection against device or browser loss** is only the manual JSON export. There is no reminder, no second device, and no persistent-storage request.

---

## Storage comparison

### Option A — Improved localStorage (current family)

What it already does well:

- Synchronous, simple, works offline, easy to test in jsdom.
- Whole-library JSON matches the backup file shape.
- Last-good + corrupt stash + empty-on-failure (without silent Adrik) is a sound integrity model for a **single blob**.
- Size of a realistic personal library (a handful of CharacterState objects) is far below typical 5 MB `localStorage` caps.

What it cannot do well:

- Atomic update of **several** keys (tmp / primary / last-good / legacy).
- `navigator.storage.persist()` still applies, but eviction and “clear site data” are unchanged.
- Large structured queries (unnecessary until many records or binary assets).
- Main-thread `JSON.stringify` of a growing library on every HP tick.

Can it be “sufficiently reliable” for a personal companion **if** backups are first-class and persist() is requested? **Yes, for application-bug integrity.** No, as a substitute for backups against Android clear/uninstall.

Recommended hardening **without** changing storage technology (approval required; not done here):

1. Request `navigator.storage.persist()` after the user installs the PWA; explain the result honestly.
2. Do not persist an empty recovered library over a corrupt primary without a second, explicit “delete everything” confirmation.
3. Ignore tmp when primary is **valid**; if primary is **missing**, promote tmp (already partly true). If primary is **invalid**, try tmp before last-good (today tmp is skipped whenever primary exists).
4. Stop dual-writing Adrik, or clear the legacy key when Adrik is absent, after a documented migration window.
5. Roll back in-memory state on save failure, or keep a dirty flag so “Saved” cannot appear.

### Option B — IndexedDB

Meaningful improvements:

| Need | IndexedDB | Notes |
| --- | --- | --- |
| Structured records | Yes | One object store per character vs one JSON blob. |
| Atomic transactions | Yes | Primary + last-good in one transaction. This is the real engineering gain. |
| Larger libraries | Yes | Quota typically much larger than 5 MB. |
| Multiple records | Yes | Per-id `put` without rewriting every other character. |
| Future migrations | Mixed | Versioned IDB schema (`onupgradeneeded`) is better than ad-hoc JSON, but still needs a documented format for **file** backup. |
| Offline | Same | Both are origin-local. |

Costs:

- Async API; jsdom tests need fakes or fake-indexeddb.
- Safari/iOS historically had IDB quirks; Android Chrome is the intended table device and is fine.
- Does **not** survive clear-data, uninstall, or device loss.
- Migrating existing `localStorage` libraries is a one-time, fail-closed project of its own (Milestone 2 just finished that class of work).

IndexedDB is justified when (a) we want transactional local writes, or (b) we store many/large records. It is **not** justified merely because it is newer, and it is **not** a prerequisite for 2024 class content (class text lives in the JS catalog, not in the save file).

### Option C — Hybrid (recommended long-term local shape)

- **IndexedDB:** character library (records, last-good snapshot, corrupt blob).
- **localStorage (or a tiny IDB prefs store):** last active id, UI tab, “don’t show update banner”, backup-reminder timestamp.

This matches the product: the library is the valuable data; preferences are disposable.

**Most sensible long-term local architecture:** hybrid, behind a repository port, with file backup remaining the user-owned copy, and a future cloud adapter implementing the same port.

**Not the next code change** unless Marc/ChatGPT approve a persistence milestone **separate** from 2024 classes. Doing both at once repeats the risk Milestone 2 just retired: mixing integrity migrations with rules work.

### Recommendation (persistence)

| Horizon | Choice |
| --- | --- |
| Until Milestone 3 class work | **Keep localStorage.** Optional small hardening list above, only if approved. |
| Before cloud sync | **Hybrid IndexedDB + file backup**, behind `CharacterLibraryRepository`. |
| Cloud | Same repository. Library remains owned by the player, not by a campaign. |

Do not introduce IndexedDB in the same slice as the 2024 class catalog.

---

## Android, PWA, and devices

Distinction:

- **App-fault protection:** last-good, corrupt stash, fail-closed parse. Already aimed at this.
- **Device-fault protection:** only an exported file on another medium. IndexedDB does not add this.

| Surface | localStorage / IDB | Notes |
| --- | --- | --- |
| Android installed PWA (Chrome) | Best of the local options | Eligible for persistent storage if requested. Uninstall often clears the origin. |
| Android Chrome tab (not installed) | Higher eviction risk | Unused origins can be discarded under storage pressure. |
| Desktop Chrome/Firefox | Generally stable | User “clear site data” still wipes everything. |
| Private / incognito | Ephemeral | Must not be the only copy of a campaign character. |
| iOS Safari (if used later) | Not currently targeted | 7-day script eviction for unused sites; Add to Home Screen helps. Not investigated as a ship target. |

PWA update (`prompt`) does not rewrite `localStorage`. The risk is a **future schema** the new JS cannot parse. Mitigation: keep migrations fail-closed; never auto-write empty; keep last-good from the previous successful save of a **supported** version.

`index.html` still describes the app as “Personal D&D 5e companion for Adrik Frostbeard.” Cosmetic only; not a storage bug.

---

## Backup strategy (for real users)

What exists is technically sound for a developer: versioned library file, inspect, replace vs merge, new ids on merge, malformed files rejected, existing library untouched until confirm.

What is weak for a real player:

1. **No reminder.** A person can play for months on one phone and never export.
2. **Download UX.** `Blob` + `<a download>` is unreliable inside some Android in-app browsers; installed Chrome PWA is better. Need a visible “save this file somewhere you can find it” step.
3. **`summariseLibrary.duplicateIds` is always `[]`** (`backup.ts` 67). The UI cannot show collisions before merge; merge silently renames.
4. **Single-character `BackupFile` has no `ruleset`** (`types.ts` 281–286). Restore-as-new wraps with default 2014 (`wrapCharacter` 45).
5. **Replace vs merge** copy is clear in the modal. Restore-replace is appropriately danger-styled.
6. **Forward compatibility:** `formatVersion > 1` is rejected (`parseLibrary` 148–150). Older files are accepted and migrated in parse. Good. Future 2024 fields can sit in `unrecognized` until a schema bump.
7. **App version** is recorded (`appVersion`) but not used to select a parser.

Recommendations (do not implement now):

- Keep full-library export as the primary user backup. Keep replace vs merge.
- Show incoming ids that collide **before** merge.
- Put `ruleset` on single-character backups (same as the record envelope).
- After a successful session with unsaved-risk (quota error) or once per N days, **prompt** to export. Optional, off by default or gentle. Not a silent write.
- Do not auto-write backups into `localStorage` — that dies with the origin.
- Document: uninstalling the PWA, using another phone, or “clear storage” requires that file.
- Cloud later: export format should be the sync document (library + per-record `updatedAt` + id). Campaign membership is a link on the record (`campaignId`), never the owner of the row.

---

## Future cloud compatibility

Agreed product facts this design must not break:

- Many characters per player.
- Each player’s library is independent.
- Manual file transfer must keep working.
- Campaign membership does not own the character.

Recommended persistence boundary:

```
CharacterLibraryRepository
  load(): Promise<LibraryLoadResult>
  save(library): Promise<{ savedAt }>
  export(): string          // already exists as functions
  importInspect(text)
  importReplace / importMerge
```

Local IndexedDB (later) and cloud (later) implement the same operations. UI stays on `useCharacter`.

Cloud mapping (not to implement):

- Player account ↔ `ownerUserId` (today always `null`).
- Character row ↔ `CharacterRecord` (id stable).
- Campaign ↔ optional `campaignId`; characters remain in the personal library if they leave the campaign.
- Sync: last-write-wins per record using `updatedAt`, with a merge UI when both sides changed. Do **not** use activeCharacterId as a sync key.

Do not put campaign state inside `CharacterState`.

---

# Part B — Ruleset architecture

## Current implementation

### Where ruleset lives

`CharacterRecord` (`src/types.ts` 402–413) is the envelope: `id`, `ownerUserId`, `campaignId`, **`ruleset`**, timestamps, `archived`, and nested `state`.

`RulesetId` is `'dnd-5e-2014' | 'dnd-5e-2024'` (`src/types.ts` 388–392). The 2024 constant is reserved; comment on the constant says no 2024 content is loaded in Milestone 2.

`RulesetId` is `'dnd-5e-2014' | 'dnd-5e-2024'` (`types.ts` 388–392).

`CharacterState` has `classes: ClassLevel[]` but **no `ruleset`**.

Flow:

- `wrapCharacter` / `createCharacter` / `addImportedCharacter` → `ruleset: options.ruleset ?? RULESET_2014_5E` (`characterLibrary.ts` 45, 251).
- `parseRecord` preserves `'dnd-5e-2024'` if the JSON says so; anything else becomes 2014 (`parseRuleset` 34–36).
- Duplicate copies `source.ruleset` (267).
- **No screen, calculation, or catalog helper reads `record.ruleset` except wrap/parse/duplicate.**

`useCharacter` exposes `state` (the inner sheet), not the envelope, to Combat/Features/Spells. `replaceActiveState` (`characterLibrary.ts` 226–240) updates `state` and `updatedAt` on the active record and **does not** rewrite `record.ruleset`. If ruleset later lives on `CharacterState`, this function must copy it onto the envelope or the two copies will diverge after the first HP save.

### Catalog

`src/data/classCatalog.ts`: 12 × 2014 PHB classes with stub subclasses; Light Domain `implemented: true`; `PHB_2024 = []`. Lookups default `ruleset = RULESET_2014_5E`.

`classIdFromName` searches the **whole** `CATALOG` with no ruleset filter (342–346). Harmless while 2024 is empty. Once 2024 classes share ids (`cleric`, …), `find()` returns whichever was registered first (currently 2014).

`classLevelsFromIdentity` hard-codes 2014 for subclass resolution (`identity.ts` 13).

`classRulesById` calls `classDefinition(classId)` with the 2014 default (`classRules.ts` 15–17).

### Validation / creation

- `createBlankCharacter`: 2014 hit die via catalog name match; `classes` from 2014 identity mapping; no ruleset argument (`defaults.ts` 378–446).
- UI copy: “Starts as a blank 2014 sheet” (`CharactersScreen.tsx` 121).
- `looksLikeAdrik` is name- or AC/HP-based, not ruleset-based (`validate.ts` 167–173).
- `migrateCharacter` sets `DATA_VERSION` 3 and may inject Light Domain spells if `isLightDomain` — which is class-id/name based, not ruleset-based.

### Calculations that assume 2014

| Topic | Where | Assumption |
| --- | --- | --- |
| Proficiency bands | `calculations.ts` 11–15 | 2014 PHB table (same numbers as 2024, but not selected by ruleset) |
| Spell DC | `calculations.ts` 35–38 | 8 + prof + ability; ability from 2014 catalog |
| Prepared cap | `calculations.ts` 72–78 | 2014 prepared formula; paladin/ranger half level |
| Armour | `classRules.ts` 51–69, `calculations.ts` | 2014 armour table (including Dragonguard special) |
| Cleric slots | `calculations.ts` 217+ | 2014 cleric table |
| Cantrips known | `classRules.ts` 42–48 | 2014 1/4/10 breakpoints |
| XP / ASI | `progression.ts` | 2014 XP table; 2014 ASI levels |
| Level-up | `progression.ts` 88+ | Automated **2014 Light Cleric** or “manual” |
| Exhaustion | `types.ts` `EXHAUSTION_EFFECTS`, `effectiveMaxHp` | 2014 six-rung ladder, HP max halved at 4 |
| Death saves / temp HP / long rest HD | `resources.ts`, `dice.ts` | 2014 |
| Attunement cap copy | `CharacterScreen.tsx` 365 | “2014 limit” |
| Species speed | `baseSpeedForRace` | 2014 dwarf/halfling/gnome 25 |
| Spell text | `spellLibrary.ts` | 2014 SRD CC-BY-4.0 |
| Features UI | `FeaturesScreen.tsx` 27 | Always “2014 rules” |
| Hill Dwarf +1 HP | `progression.ts` 95, 114 | 2014 racial trait |

2024 would differ on at least: exhaustion, species (not race), origin feats, weapon mastery, several class resource cadences, and some spell-preparation rules. Using 2014 math on a 2024 sheet, or the reverse, is a silent conversion in practice.

### CharacterRecord vs CharacterState

| | Record (envelope) | State (sheet) |
| --- | --- | --- |
| Id, owner, campaign, **ruleset**, timestamps, archived | Yes | No |
| Abilities, HP, spells, `classes[]`, identity labels | No | Yes |
| Passed into AC / spell DC / level-up | No | Yes |

This split is correct for **ownership and library**. It is **incorrect** for **rules**, because the functions that must branch on 2014 vs 2024 never see the envelope.

Single-character backup serialises **only** `CharacterState` (`toBackup`). Ruleset falls off the truck.

---

## Agreed direction vs current defaults

| Requirement | Current code |
| --- | --- |
| 2024 is the product standard | Catalog empty; all new records 2014 |
| 12 classes / 48 subclasses / 1–20 | Types exist; 2014 stubs; no 2024 rows |
| Single-class first | `classes[]` can hold more than one; UI and level-up only advance index 0 |
| Do not infer ruleset from class/level/date | Partially: stored on record; **defaults to 2014** whenever missing; math ignores the field |
| Do not convert Adrik | `createDefaultAdrik` + stable id + `looksLikeAdrik` keep 2014 **content**. Wrapping still sets `dnd-5e-2014`. Math is 2014. Safe **until** global math becomes 2024-only. |

---

## Recommended ruleset model

### 1. Explicit identifier on the sheet and the envelope

Store `ruleset` on **`CharacterState`** as the source of truth for calculations and single-character files.

Mirror it on **`CharacterRecord.ruleset`** for library filters and future cloud queries.

Never infer from class name, level, or `createdAt`. Missing value on **legacy** files: treat as `dnd-5e-2014` (Adrik and Milestone 2 sheets). That is a migration default for **old** JSON, not a guess for new characters.

### 2. Pass ruleset into catalog and math

```
state.ruleset
  → classDefinition(classId, state.ruleset)
  → spellcasting / hit die / features
  → calculations(state)  // reads state.ruleset, never a global
```

Do not keep `classDefinition(id)` defaulting to 2014 once 2024 rows exist.

`classIdFromName` must take `ruleset`.

### 3. Creation

- UI default for **new** characters: `dnd-5e-2024`, once a 2024 catalog exists.
- Until that catalog exists, defaulting new characters to 2024 would create sheets with **no** class definitions (`classDefinition(id, 2024)` is null today). **Do not flip the default before the catalog ships.**
- Adrik template and `looksLikeAdrik` migrations stay `dnd-5e-2014`.
- Creator should show the ruleset in plain language (“2024 Player’s Handbook” / “2014 Player’s Handbook”).

### 4. Catalog layout (content, not twelve sheet apps)

```
src/data/rulesets/dnd-5e-2024/
  classes/*.ts          # 12 class definitions
  subclasses/*.ts       # 48 subclass definitions
  progression.ts        # XP or milestone; level feature indexes
  resources.ts          # resource templates
src/data/rulesets/dnd-5e-2014/
  …                     # keep Adrik + existing 2014 facts
src/logic/engine/       # shared: abilityModifier, formatMod, slot merge
  armour.ts             # table per ruleset
  spellcasting.ts       # DC/attack/prepared; branch on state.ruleset
  progression.ts        # dispatch by ruleset + classId
```

One Combat screen. One Character screen. Features/Spells render from catalog grants for `state.ruleset` + `classes[0]`. Special cases (Channel Divinity options, Weapon Mastery, etc.) are **feature modules** keyed by feature id, not copies of the whole app.

### 5. Progression and resources

- Per-class 1–20 tables live in the **ruleset catalog**, not in `previewLevelUp` as a cleric-only function.
- `CharacterState.wardingFlare` / `channelDivinity` remain for Adrik compatibility (documented in CLASS-SYSTEM.md). New 2024 resources should instantiate into `customResources` (or a later `classResources` map) from catalog templates.
- Exhaustion display and `effectiveMaxHp` must branch: 2014 ladder vs 2024 −1 per level. Applying 2024 exhaustion to Adrik would be a silent rules conversion.

### 6. Adding a future ruleset

New folder + `RulesetId` union member + catalog register. Characters already saved keep their stored id. No date-based switch.

---

## Adrik compatibility strategy

1. Records with `id === local-adrik-frostbeard` or `looksLikeAdrik` **keep** `dnd-5e-2014`.
2. Do not rewrite his identity, domain spells, AC override 18, or 2014 exhaustion.
3. 2024 catalog must not replace 2014 `cleric` / `cleric-light` in the same array without a ruleset key.
4. Tests already pin Adrik DC 15, slots 4/3/2, equipment AC 16 vs override 18. Those tests stay; new 2024 tests must not change them.
5. Dual-write of Adrik to `adrik-companion-v1` is a **storage** compatibility crutch. Retire it only with an approved persistence change, not as a side effect of 2024 work.

---

# Part C — Comparison, sequence, decisions

## Persistence

| | |
| --- | --- |
| Current | Whole-library JSON in localStorage; tmp / last-good / corrupt; file backup; PWA prompt. |
| Problems | Multi-key writes not atomic; last-good can lag; dismiss-corrupt can save empty; two tabs; no persist(); no backup reminder; legacy Adrik substitution on the old key; Android clear/uninstall. |
| Recommended now | Keep localStorage. Optional hardening list (Part A). File backup as the real user safety net. |
| Alternative | IndexedDB immediately. |
| Why not now | Does not fix device loss; collides with 2024 work; Milestone 2 just made JSON integrity pass tests. |
| Long-term | Hybrid IDB + prefs + same repository port as cloud. |
| Migration complexity | IDB later: one fail-closed import from the existing library JSON. |
| Risk of doing nothing | Android users who never export will lose libraries. That is already true. |

## Ruleset

| | |
| --- | --- |
| Current | Envelope `ruleset` unused by math; 2014 catalog default; 2024 empty; new characters 2014. |
| Problems | 2024-first cannot ship without silent 2014 math; single-character backup drops ruleset; name lookup is ruleset-blind. |
| Recommended | `CharacterState.ruleset` + record mirror; catalogs keyed by ruleset; engine dispatch; default **new** characters to 2024 **when the 2024 catalog exists**; legacy JSON missing the field → 2014. |
| Alternative | Global app setting “use 2024”. Rejected: would convert Adrik. |
| Alternative | Infer 2024 from creation date. Forbidden by spec. |
| Migration complexity | Additive field + wrap/parse/backup. Low, if done before class content. |
| Risk of flipping default first | New “Cleric” sheets with no 2024 definition. |

## Implementation sequence

### Must happen before Milestone 3 class content

These are **plumbing**, still requiring Marc/ChatGPT approval before code:

1. Put `ruleset` on `CharacterState`; persist it on records and **both** backup formats.
2. Thread `state.ruleset` into catalog lookup (stop defaulting every helper to 2014).
3. Keep Adrik and any file without the field on 2014.
4. Do **not** default the creator to 2024 until step 2 works and 2024 rows exist.

Optional, separate approval, still before or beside M3:

5. Persistence hardening (persist(), dismiss-corrupt, try tmp on invalid primary). Not IndexedDB.

### During Milestone 3 (universal class system)

- 2024 catalog: 12 classes, 48 subclasses, 1–20 feature indexes (content).
- Engine dispatch for proficiency/AC/spellcasting/exhaustion/progression by `state.ruleset`.
- Creator: 2024 default, 2014 available for compatibility.
- Single-class only. `classes[]` length 1 in the UI.
- Preserve Adrik 2014 tests.

### Wait until class implementation (not persistence)

- Filling 2024 feature text, resources, spell lists.
- Replacing dedicated `wardingFlare` fields for **new** classes.
- Weapon mastery / origin feat pickers.

### Defer until cloud synchronisation

- IndexedDB (unless a dedicated persistence milestone is approved earlier).
- `ownerUserId` population.
- Auth, Supabase, campaign sharing.
- Cross-device merge beyond file import.

Avoid: rewriting the sheet UI per class; migrating storage in the same PR as 48 subclasses; converting 2014 exhaustion or species on load.

---

## Outstanding decisions requiring approval

1. **When** do new characters default to 2024 — only after the 2024 catalog ships, or earlier with a “rules not loaded” empty sheet? **Recommendation:** after the catalog ships.
2. **IndexedDB:** dedicated persistence milestone before M3, after M3, or only when cloud is designed? **Recommendation:** after M3 unless Android field loss is judged unacceptable even with backup reminders.
3. **`navigator.storage.persist()`** and backup reminders: approve as a small Milestone 2.x, or fold into M3? **Recommendation:** small 2.x if Android installs are already in use; otherwise with M3 polish.
4. **Duplicate `ruleset` on state and record** vs record-only and pass the record into every calculation. **Recommendation:** duplicate on state so backups and math cannot drift; record mirrors it.
5. **Retire Adrik dual-write** to `adrik-companion-v1`. **Recommendation:** not in M3; after a persistence milestone, with a documented window.
6. **Immediate code issues** (not fixed in this investigation):
   - `dismissCorrupt` can persist an empty library over a corrupt primary.
   - `importBackup` overwrites the open character in place.
   - `loadCharacter` still substitutes Adrik on legacy-key failure.
   - `classIdFromName` will become unsafe once 2024 shares class ids.

None of these were patched. They need an authorised implementation task.

---

## What this investigation did not do

- No application, dependency, schema, or Adrik-table changes.
- No IndexedDB prototype.
- No 2024 class content.
- No cloud design beyond the repository port.

The next authorised step should be a written decision on items 1–6, then a narrow implementation task — not an open-ended rewrite.
