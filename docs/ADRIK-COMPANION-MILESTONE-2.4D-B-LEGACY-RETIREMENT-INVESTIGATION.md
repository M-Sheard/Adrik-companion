# Adrik Companion — Milestone 2.4D-B legacy architecture retirement investigation

Investigation only. **No application code, schema, character data, deletions, production class definitions, or Adrik-table changes.** Do not begin the retirement plan or 2.4D D1 until this note is reviewed.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `4dd8a2a` (Milestone 2.4D-A1 docs SHA) |
| Investigation commit | `c052438` |
| Related | [2.4D-A](ADRIK-COMPANION-MILESTONE-2.4D-A-INTEGRATION-INVESTIGATION.md) (incl. A1), [2.4C-B](ADRIK-COMPANION-MILESTONE-2.4C-B-REPORT.md), [2.4B](ADRIK-COMPANION-MILESTONE-2.4B-REPORT.md), [2.4A](ADRIK-COMPANION-MILESTONE-2.4A-ARCHITECTURE-REPORT.md) |

Method: source inspection of `src/` (screens, hooks, logic, data, types). Application tests were **not** run. Adrik’s personal backup JSON is **not** in this repository and must not be committed.

---

## 1. Executive summary

The live app is still a **2014 Light Domain Cleric workbook** with a generic library around it. The class engine is a **tested foundation** (`src/logic/classEngine/`) that no screen or hook imports. Architecture fixtures are not production classes.

**Adrik is two different things today.** His *record* (name, gear, personality, HP, ruleset `dnd-5e-2014`, class `cleric` / `cleric-light`) is ordinary character data and should remain restorable from a JSON backup. His *template and gates* (`createDefaultAdrik`, `looksLikeAdrik`, `ADRIK_LOCAL_ID`, dedicated Channel/Flare, `isCleric` UI, `progression.ts` Cleric branch) are application architecture. Those must be retired after the engine can run the same **class** without knowing his name.

**The 2.4D-A dispatcher must not become permanent.** `legacy-cleric-2014` | `engine` | `none` is a useful **time-boxed compatibility shim** so 2.4D plumbing does not break Adrik. The long-term architecture is only:

```
{ kind: 'engine', definition } | { kind: 'none' }
```

keyed by production `ClassEngineDefinition` for `(classId, CharacterRecord.ruleset)`. Identity names never participate. See §5 and §9.

**Do not fill 2024 Cleric first if the goal is to stop Adrik dictating architecture.** The live path can only be deleted after a **production 2014 Cleric + Light Domain** engine definition actually drives Features, Spells, Combat, rest, and level-up. 2024 Cleric remains a later content fill on the same engine. Fixtures must never be registered as production.

**Restore path already exists** (single-character `toBackup` / `validateBackup`, full-library export/import/merge, `unrecognized` round-trip). A complete backup of Adrik does not need `createDefaultAdrik` to rehydrate. Incomplete v1 files currently do, via `looksLikeAdrik` — that is a product decision (§8).

Native Android JSON storage, SAF backup, five tabs, and both rulesets stay.

---

## 2. Complete legacy dependency inventory

Classification:

- **Adrik-specific** — name, stable id, template, or recovery that only exists because of Adrik Frostbeard.
- **2014 Cleric / Light Domain** — general class rules that happen to be what Adrik uses. Must survive as engine content, not as Adrik code.
- **Shared** — library, storage, backup, generic sheet fields, UI chrome.

Removal impact: **A** = Adrik record / restore; **C** = any 2014 Cleric; **L** = all library characters; **T** = tests only.

### 2.1 Adrik-specific (retire after restore is proven without them)

| Location | What it does | Replace with | Impact |
| --- | --- | --- | --- |
| `src/data/defaults.ts` `createDefaultAdrik` | Full personal sheet: Hill Dwarf Light Cleric 5, 38 HP, AC override 18, Wis 18, Lightbringer/Dragonguard, personality, historical `spells[]`, empty `preparedSpellIds`, cantrips light/sacred-flame/thaumaturgy, Channel 1, Flare 4. | **Not** a runtime seed. Optional: a **test-only** synthetic 2014 Light Cleric fixture with mechanical numbers and **no** personal lore. Player restore = JSON backup. | A, T |
| `src/logic/validate.ts` `looksLikeAdrik` | True if name is exactly `Adrik Frostbeard`, or unnamed with AC 18 and max HP 38. Named other characters never match. | Delete. Parse always uses `createBlankCharacter` fallbacks. Incomplete files keep present fields + blanks + `unrecognized`. | A (incomplete v1 files lose personality/gear fills) |
| `validate.ts` `parseCharacter` | If `looksLikeAdrik`, missing fields fill from `createDefaultAdrik()`. | Blank fallbacks for everyone. | A |
| `validate.ts` `ensureDomainSpells` | Missing Light Domain rows are copied from **Adrik’s** default `spells[]`. Called for every `isLightDomain` parse/migrate. | Production Light Domain `alwaysPreparedSpells` + library list. Do not source class content from a character template. | C |
| `validate.ts` `migrateCharacter` | Light Domain missing cantrips default to Adrik’s three ids. | Engine/list defaults for 2014 Light Cleric, or leave empty (player picks). | C |
| `src/types.ts` `ADRIK_LOCAL_ID` | `'local-adrik-frostbeard'`. | Ordinary UUID on wrap. Keep reading the old id on import so merge does not duplicate him. | A |
| `characterLibrary.ts` `emptyAdrikLibrary` | Library of one wrapped Adrik. Comment says not a fresh install; **tests still seed it constantly**. | `emptyLibrary()` for installs. Tests: synthetic helper, not this name. | T (install already empty) |
| `characterLibrary.ts` `libraryFromLegacyPayload` | Any successful **single-character** v1 parse is wrapped as `id: ADRIK_LOCAL_ID`. A non-Adrik v1 file becomes Adrik’s id. | Wrap with a **new** UUID (or preserve an id if the payload has one). | A, L |
| `storage.ts` `loadCharacter` | Missing/corrupt **legacy** `adrik-companion-v1` returns `createDefaultAdrik()`. | Return null / empty; do not invent a character. Fresh install already uses `emptyLibrary()` when the v1 key is absent. | A |
| `storage.ts` `dualWriteAdrik` | On library save, if `ADRIK_LOCAL_ID` is present, rewrite the v1 key from his state. | Delete once v1 migration is no longer required. | A |
| `useCharacter.ts` `resetDefault` | If active id is Adrik’s, replace state with `createDefaultAdrik()`. Exported; **no screen calls it** (dead API). | Delete. | T |
| `useCharacter.ts` `keepCorruptDefault` + `App.tsx` | Corrupt-save button: “Replace the open sheet with Adrik’s default.” | “Reset this sheet to blank” or remove. Never inject another character’s life story. | A, L |
| `CharactersScreen.tsx` copy | Explains the device will not invent Adrik. Keep as product copy until it is untrue, then drop the name. | Neutral empty-library copy. | — |
| Tests across `*.test.ts` | `createDefaultAdrik()` / `emptyAdrikLibrary()` as the default fixture for storage, rest, slots, isolation. | Synthetic 2014 Light Cleric **and** non-cleric sheets. Keep a few named-Adrik restore tests that load **fixture JSON**, not his real backup. | T |

### 2.2 2014 Cleric / Light Domain (port to engine; do not delete the *rules*)

| Location | What it does | Replace with | Impact |
| --- | --- | --- | --- |
| `identity.ts` `isCleric` | Catalog has Cleric for this ruleset **and** (`classes[].classId === 'cleric'` or, **2014 only**, `identity.className` contains `"cleric"`). 2024 named Cleric is false (empty catalog). | `classes[0].classId` + ruleset + production definition. **Stop using identity strings for mechanics.** | C |
| `identity.ts` `isLightDomain` | Cleric + `subclassId === 'cleric-light'` or 2014 identity subclass contains `"light"`. | `classes[0].subclassId` only. | C |
| `progression.ts` `previewLevelUp` / `applyLevelUp` | `automatedClass: 'cleric' \| 'manual'`. Cleric writes slots, Channel max, Flare max. Others: HP/level only. | `previewEngineProgression` / `applyEngineProgression` + composed slot projection (2.4D-A1). | C |
| `progression.ts` `featuresGainedAtLevel` | Hardcoded 2014 Light Cleric feature **strings** (Radiance, Destroy Undead, Corona, …). | `resolveFeatures` / preview `featuresGained` from definition. Needs **prose** (engine today has names only). | C |
| `calculations.ts` `CLERIC_SLOTS`, `clericSpellSlotsForLevel` | 2014 full-caster table used at live level-up. | Slot registry `full-caster-2014` (already in engine). | C |
| `calculations.ts` `channelDivinityMax`, `wardingFlareMax`, `clericCantripsKnown`, `destroyUndeadCr` | 2014 Cleric / Light math. | Resource max specs + cantrip table + a typed mechanic or feature note for Destroy Undead CR. | C |
| `calculations.ts` `preparedSpellLimit` | Prepared-caster catalog + level (half Paladin/Ranger/Artificer). 2024 Cleric → 0 (not in catalog). | `spellcastingView.preparedLimit`. | C |
| `classRules.ts` `CANTRIPS_AT_2014` | Name-keyed 2014 cantrip table. | Engine row `cantripsKnown` / view `cantripProgression`. | C |
| `spellbook.ts` `togglePrepared` / `toggleCantrip` / `domainSpells` | Live caps; domain ids refused; Light Domain always-prepared from `LIGHT_DOMAIN_UNLOCKS`. | Engine view caps + `selectPrepared` (not built yet) + `alwaysPreparedIds`. | C |
| `data/spellLibrary.ts` `LIGHT_DOMAIN_UNLOCKS` | Light Domain always-prepared ids by min level. | Subclass feature `alwaysPreparedSpells`. | C |
| `resources.ts` `applyShortRest` / `applyLongRest` | Always zero dedicated Channel (short+long) and Flare (long). Harmless when max is 0. | Live rest (HP/slots/custom) **composed with** `applyResourceRest` on engine resources (2.4D-A1). After dedicated-field retirement, Channel/Flare are ordinary engine ids. | C, L (rest itself is shared) |
| `useCharacter.ts` `spendFlare` / `restoreFlare` / `spendChannel` / `restoreChannel` | Mutate dedicated used. | `spendClassResource` / `restoreClassResource`. | C |
| `FeaturesScreen.tsx` | Pips if dedicated max > 0; Radiance if `isLightDomain`; Destroy Undead if **`identity.className === 'cleric'`** (not `isCleric`). | Generic resource pips + feature list from definition. Destroy Undead via features, not className. | C |
| `CombatScreen.tsx` | Flare/Channel if max > 0; Light Domain empty-prepared copy; Warding Flare help text. | Generic resources + `alwaysPreparedIds`. | C |
| `SpellsScreen.tsx` | Entire workbook gated on `isCleric`. Non-cleric: “not a cleric… nothing copied from Adrik.” | Gate on `spellcastingView.kind === 'caster'` **and** a production definition (2.4D-A). | C |
| `SpellDetail.tsx` | “prepared cleric spells” copy. | Neutral prepared-spell copy from view. | C |
| `CharacterScreen.tsx` | Level-up lists prepared cleric spells when `automatedClass === 'cleric'`. | Engine preview fields. | C |
| `classCatalog.ts` 2014 Cleric `implemented: true`, Light Domain `implemented: true` | Means **live** `progression.ts` automation, **not** engine-ready. Notes: “Light Domain is automated for Adrik.” | Engine `origin: 'production'` + `implemented` only when workflows are usable. Catalog stub flag must be split or redefined. | C |
| `classEngine/compatibility.ts` `LEGACY_RESOURCE_IDS`, dedicated used | Maps Channel/Flare onto `ClassResourceView` without writing `classResourceUsage`. | Temporary adapter until DATA_VERSION migrates used counts. | C |
| `classEngine/context.ts` `matchLegacyClericResources` | Null-definition spend/list only for 2014 `classId === 'cleric'`. | Delete with dedicated fields. | C |
| `classEngine/api.ts` | Null definition → legacy Cleric resources. | Require a definition; no null-definition production path. | C |

### 2.3 Shared infrastructure (keep)

Five tabs, `useCharacter` persist queue, `CharacterLibraryRepository`, native Filesystem JSON, SAF export/import, web localStorage adapter, `unrecognized`, `customResources`, generic HP/slots used, `CharacterRecord.ruleset`, `createBlankCharacter`, `emptyLibrary()`, `DATA_VERSION` 3 envelope, PWA, Capacitor. **Do not redesign** these for retirement.

Hill Dwarf extra HP in `previewLevelUp` (`identity.race` contains `"hill dwarf"`) is **race**, not Adrik-name. Out of class-engine scope; keep as race rules later, not as a Cleric special case.

### 2.4 Identity-based mechanical behaviour (must end)

| Check | File | Should become |
| --- | --- | --- |
| `identity.className` contains `"cleric"` | `isCleric` (2014 fallback) | `classes[0].classId` |
| `identity.subclass` contains `"light"` | `isLightDomain` (2014 fallback) | `classes[0].subclassId` |
| `identity.className === 'cleric'` | Features Destroy Undead | Feature grant |
| `identity.className` for cantrips / prepared / hit die | `classRules.ts`, `spellbook.ts` | class id + ruleset |
| `identity.name === 'Adrik Frostbeard'` | `looksLikeAdrik` | gone |
| Unnamed AC 18 / HP 38 | `looksLikeAdrik` | gone |
| `activeCharacterId === ADRIK_LOCAL_ID` | `resetDefault`, `dualWriteAdrik` | gone |

Display names stay on the sheet. They must not select automation.

---

## 3. Current engine capability assessment

**Production registry is empty.** `classCatalog.ts` is the stub list. Engine fixtures (`origin: 'architecture-fixture'`) prove shapes in tests. They are **not** implemented classes.

| Capability | Live today | Engine today | Gap |
| --- | --- | --- | --- |
| Level, HP, hit dice | `applyLevelUp` | `applyEngineProgression` writes level, HP, hitDice, `classes[0].levels`, history. **No** slot/resource max writes. | Compose projection (2.4D-A1). Hill Dwarf HP not in engine. |
| Feature **names** | Hardcoded Light Cleric strings | `resolveFeatures` / preview `featuresGained` | Usable |
| Feature **descriptions** | Hardcoded Features/Combat prose | Names only. No `description` on `FeatureDefinition`. | **Missing content model** |
| Subclass pick / timing | Free-text identity + stored `subclassId` | `selectSubclass` + `subclassLevel` | No UI |
| Required choices | None in live UI | `selectChoice`, pending/invalid | No UI |
| Resource max | Dedicated Channel/Flare rewritten at Cleric level-up | Derived `ResourceMaxSpec` | Need production resources |
| Resource used | Dedicated fields; `classResourceUsage` unused in UI | used-only map; dedicated adapter for two ids | Dual homes until migration |
| Short/long rest | Live rest + dedicated zeros | `applyResourceRest` unused by UI | Composition (A1); live rest still owns HP/slots |
| Spell ability / DC / attack | `calculations.ts` + catalog ability | `spellcastingView` saveDc / spellAttack | Not wired |
| Cantrips | Live table + `toggleCantrip` | Discriminated `cantripProgression` | No `selectPrepared`-style cantrip API in engine public mutate set (live helper remains) |
| Prepared | `togglePrepared` + live cap | View limit; **no** `selectPrepared` | Missing mutate API + replacement budgets (A3) |
| Known / spellbook lists | **No** `knownSpellIds` / `spellbookIds` | Collection kinds exist | Missing fields; first known/book class |
| Always-prepared | Light Domain unlocks + `spells[].kind === 'domain'` | `alwaysPreparedIdsFor` from features | Need Light Domain production features |
| Ordinary slots | Stored max+used; Cleric table at level-up | Registry + `projectSlotUsage` | Not wired; Combat reads stored max |
| Pact Magic | None | Registry; snapshot `spellSlots` null; **no** used field | Missing persist |
| Combat / Features / Spells | Dedicated + `isCleric` | Unused | 2.4D plumbing then content |
| Import / export / restore | Full library + single backup | None (storage is shared) | Keep shared; do not put engine in backup format |
| Multiclass | `classes[]` shape only | Primary class only | Out of scope |
| Mechanic handlers | n/a | Ids registered; **handlers not implemented** | Needed for distinctive rules (Sneak Attack, Rage, …) **after** Cleric port |

`implemented: true` on a fixture means “this fixture is complete enough for engine tests,” not “this class ships.”

---

## 4. Adrik backup and migration assessment

### 4.1 What a current export contains

A `toBackup` / library record of Adrik is a normal `CharacterRecord` + `CharacterState` (DATA_VERSION 3, ruleset `dnd-5e-2014`). Authoritative player facts include: identity (including personality), abilities, HP, AC override, equipment, currency, journal, progression history, `classes[0]` `{ cleric, cleric-light, 5, choices: {} }`, `preparedSpellIds`, `knownCantripIds`, `spellSlots` used **and** max, dedicated Channel/Flare used **and** max, historical `spells[]`, `unrecognized`.

**Legacy-shaped (still stored, not Adrik-only):** `channelDivinity`, `wardingFlare`, historical `spells[]` domain/other rows, identity class/subclass **strings** duplicated with `classes[]`.

**Not required in the file for restore of a complete export:** `createDefaultAdrik`, `looksLikeAdrik`, `classResourceUsage`.

Do **not** put his personal JSON in the repo. Tests should use synthetic Light Clerics and, if needed, a **redacted fixture** with mechanical numbers only.

### 4.2 Does validation accept a current backup?

Yes, if it is an `adrik-companion` (or accepted table) backup at `version <= DATA_VERSION` with a known ruleset. `parseCharacter` + `migrateCharacter` accept DATA_VERSION 3 sheets. Unknown keys go to `unrecognized` and round-trip via `serializeCharacter`. Future schema adds should keep that bag.

### 4.3 If schema changes before restore

| Change | Restore behaviour if we follow this plan |
| --- | --- |
| New optional field | Blank/default; existing JSON loads. |
| Dedicated Channel/Flare removed after migration | Adapter reads old fields if `classResourceUsage` missing; writes new home; **never deletes** unknown keys. |
| `DATA_VERSION` bump | Refuse newer-than-app backups (already). Older: migrate in `migrateCharacter`. |
| Identity-only class, empty `classes[]` | `classLevelsFromIdentity` already rebuilds from names **for that ruleset**. Keep until identity fallbacks are deleted **after** all backups have `classes[]`. |
| Incomplete v1 named Adrik | Today: filled from `createDefaultAdrik`. After looksLikeAdrik removal: **blanks**, not Pelor/Lightbringer. **Product decision.** |

### 4.4 Recommended restore strategy

1. **Marc keeps the original export file unchanged** (library or single-character JSON). The app never overwrites the file on disk except via explicit save/export.
2. Import uses existing merge/replace. Preserve `id` if present (`local-adrik-frostbeard` is fine as an id; it is not a permission).
3. Do not run `looksLikeAdrik` fills. A complete backup already has his fields.
4. After any resource-home migration, keep a read adapter for old dedicated fields; put copies of retired keys into `unrecognized` if dropping them from the typed object, **or** keep them in the JSON with max 0 / unused.
5. Prove restore with a **synthetic** export that matches Adrik’s **mechanical** envelope (level 5, Wis 18, slots 4/3/2, Channel 1, Flare 4, Light Domain ids, empty prepared list) plus a separate test that a **full** fixture with equipment/personality round-trips. Never commit the real campaign backup.

`emptyAdrikLibrary` is **not** the restore route. Fresh install stays empty.

---

## 5. Recommended target architecture

```
CharacterRecord.ruleset  ──►  production ClassEngineDefinition | null
classes[0].classId + subclassId
        │
        ▼
{ kind: 'engine', definition }  or  { kind: 'none' }
```

- **No** name/id/origin gate. Restored Adrik is `{ classId: 'cleric', subclassId: 'cleric-light', ruleset: 2014 }` like any other such sheet.
- Class definitions are **ruleset-specific**. `matchEngineSubject` already refuses cross-ruleset use. Never fill 2024 from 2014 tables.
- Generic APIs: progression, choices, resources, `spellcastingView`, rest composition (2.4D-A1).
- Typed mechanic **handlers** (not just registered ids) for distinctive rules. Cleric Light Domain needs Channel, Flare, always-prepared, Destroy Undead CR — as resources/features/mechanics on the **2014 Cleric definition**, not as `if (adrik)`.
- Resource **max** derived. Resource **used**: one map (`classResourceUsage`). Slot **max** derived then projected to `spellSlots.max` for Combat pips; slot **used** stays `spellSlots[n].used`. Pact used is a later field, not 1–9.
- Feature prose lives on definitions (add `description` or a content table keyed by feature id + ruleset), not in screens.
- Five tabs remain. Native storage remains. `customResources` remain player-authored.
- Catalog `implemented` for stubs must **not** mean engine-ready. Engine `origin: 'production'` + `implemented: true` only when required workflows run.

### Redesign before production classes (other than a first 2014 Cleric port)

1. **Feature descriptions** — otherwise FeaturesScreen cannot drop hardcoded Light Domain copy.
2. **Catalog vs engine definition** — one production registry; stubs cannot stay a second source of `implemented`.
3. **`selectPrepared`** (and cantrip mutate) honouring view caps — before ungating Spells for engine classes.
4. **Null-definition resource API** — remove as a production path.
5. **Do not** make `legacy-cleric-2014` a third long-term kind (§9).

Spell list JSON per `listId` is required before ungating non-Cleric libraries; 2014 Cleric can keep the existing SRD Cleric JSON as `listId: 'cleric'` for 2014 only.

---

## 6. Phased retirement roadmap

Small stages. Each has a removal gate. **No stage deletes live Cleric behaviour until the previous gate is green.**

### Stage R0 — This investigation (now)

Docs only. Do not start D1 or deletions.

### Stage R1 — 2.4D plumbing with a **temporary** compat shim (former D1–D7)

Implement dispatch so screens can later ignore class names, but:

- Target type is `engine | none`.
- Temporary third kind: **`live-helpers`** (today’s `isCleric` / `progression.ts` path). Do **not** ship the name `legacy-cleric-2014` as architecture.
- Adrik and every 2014 Cleric stay on `live-helpers`.
- Sequential composition (2.4D-A1) applies when `engine` is used.
- No 2024 Cleric fill. No dedicated-field deletion. No `looksLikeAdrik` deletion.

**Removal of `live-helpers` is not in R1.**

### Stage R2 — Production 2014 Cleric + Light Domain engine definition

Fill a real `ClassEngineDefinition` (`origin: 'production'`, ruleset 2014): slots via `full-caster-2014`, cantrips, Channel, Flare, Light Domain always-prepared, feature names **and** descriptions, Destroy Undead as a feature/mechanic. Dual-run **tests**: engine view/maxes match live helpers for levels 1–20 on a **synthetic** Light Cleric (Adrik numbers at 5).

Still not wired in UI. Fixtures stay out of the catalog.

### Stage R3 — Point live UI at that definition (`engine` for 2014 Cleric)

Screens use generic pips, feature list, `spellcastingView`. Dedicated fields still **store** Channel/Flare via the compatibility adapter so JSON does not change. `live-helpers` kind unused for Cleric. Other classes still `none`.

**Gate:** synthetic 2014 Light Cleric and restored Adrik backup behave identically on Features/Spells/Combat/rest/level-up 5→6. `isCleric` no longer gates Spells.

### Stage R4 — Migrate resource used-homes (optional DATA_VERSION bump)

Read Channel/Flare used from dedicated fields if present; write `classResourceUsage`. Keep dedicated keys in JSON until a later cleanup (or zero them and retain keys for old readers). **Never drop `unrecognized`.**

**Gate:** round-trip backup from before R4; used counts preserved; Adrik Flare 4 / Channel 1 still display.

### Stage R5 — Delete live Cleric helpers

Remove `progression.ts` Cleric branch, `CLERIC_SLOTS` live writes, `featuresGainedAtLevel`, Features/Combat hardcoded Light copy, `matchLegacyClericResources`, null-definition resource route, `isCleric` / `isLightDomain` **mechanical** uses. Identity strings remain display-only.

**This is when the 2.4D-A / R1 dispatcher’s `live-helpers` kind is removed.** Only `engine | none` remains.

### Stage R6 — Delete Adrik-as-architecture

Remove `looksLikeAdrik` fills, `createDefaultAdrik` from parse/storage/corrupt-reset, `dualWriteAdrik`, `resetDefault`, “replace with Adrik’s default”, `emptyAdrikLibrary` from production (tests may keep a renamed synthetic). `libraryFromLegacyPayload` assigns a new UUID, not `ADRIK_LOCAL_ID`. Keep `ADRIK_LOCAL_ID` as a **recognised import id** only if we still want merge-stability for his existing file.

**Gate:** empty first install; import of a complete Adrik JSON (synthetic full sheet) restores gear, personality, numbers; he plays as any 2014 Light Cleric 5; **no** code path branches on his name.

### Stage R7 — Later content (not retirement)

2024 Cleric and other classes on the same engine. Mechanic handlers as needed. Known/spellbook fields when those classes ship. Multiclass still later.

---

## 7. Regression and acceptance tests

Use **synthetic** characters. Do not commit Adrik’s real backup.

| Case | Assert |
| --- | --- |
| Empty first-install library | `emptyLibrary()`; CharactersScreen empty copy; no Adrik invented |
| New 2014 character | `createBlankCharacter` + wrap `dnd-5e-2014`; no Cleric slots unless engine/live Cleric applies |
| New 2024 character | default 2024; `isCleric` false until 2024 catalog exists; no 2014 slot table |
| Multiple characters / switch | Isolation: HP, prepared, ruleset do not leak |
| Generic 2014 Cleric (not named Adrik) | After R3: same automation as any Light Domain 5 |
| Generic 2024 Cleric | After that content exists: 2024 tables only; never 2014 `CLERIC_SLOTS` |
| Resource spend / recharge | Engine used-only; rest composition (A1); Adrik Channel short vs Flare long until R5 |
| Prepare / cantrips | Caps from view; domain/always-prepared excluded; unsupported cannot add |
| Level-up / subclass choices | Required pending blocks apply; projection from **new** level |
| Short / long rest | HP/slots/custom preserved; engine resources on post-live state; prepared ids unchanged |
| Full-library backup/restore | Merge/replace; rulesets preserved |
| Older backup after schema change | Dedicated fields still read; `unrecognized` intact; version > app refused |
| No name-based logic | `grep`/unit: `looksLikeAdrik` gone after R6; `isCleric` does not use `"cleric"` substring; Destroy Undead not `className === 'cleric'` |
| Restored Adrik ≡ generic peer | Same class, ruleset, level, subclass, choices, abilities → same DC, slots, caps, resources. Personality/gear differ as data only |

Until R6, keep existing Adrik number tests (cap 9, slots 4/3/2, cantrips 4, Channel 1, Flare 4, empty prepared). After R6, the same asserts run on a synthetic Light Cleric **and** on an imported fixture whose name is Adrik only as data.

---

## 8. Risks, dependencies, unresolved decisions

**Risks**

- Filling **2024 Cleric first** freezes `live-helpers` and Adrik-as-architecture for longer.
- Deleting `looksLikeAdrik` before a proven complete backup loses recovery of **incomplete v1** named sheets.
- `libraryFromLegacyPayload` → `ADRIK_LOCAL_ID` can mis-id a non-Adrik v1 file.
- Engine features without descriptions recreate hardcoded screens.
- Dual resource homes during R3–R4 if spend writes both or neither.
- Catalog `implemented: true` misread as engine-ready.

**Dependencies**

- 2.4D-A1 sequential composition.
- Production 2014 Cleric definition (R2) before deleting live helpers (R5).
- Feature description field or content pack before FeaturesScreen retirement.
- Native storage/backup untouched.

**Unresolved (product)**

1. **Port 2014 Light Cleric before 2024 Cleric?** This investigation **recommends yes** for retirement. Confirm.
2. **Incomplete v1 Adrik files:** keep a one-time named recovery, or require a complete JSON export?
3. **When to bump `DATA_VERSION`** for Channel/Flare migration vs keep adapter indefinitely.
4. **Feature prose storage:** on `FeatureDefinition` vs separate content files.
5. **Keep `local-adrik-frostbeard` as his id** after R6 for merge stability?
6. **`selectPrepared` / Long Rest replacement** vs live unrestricted prepare (do not tighten Adrik/2014 Cleric without an explicit rules decision).
7. **Hill Dwarf HP** in class level-up vs a later race engine.

---

## 9. Explicit recommendation: 2.4D-A dispatcher

**Change the 2.4D-A design.** Do not treat `legacy-cleric-2014` as a lasting architecture.

| Phase | Dispatcher |
| --- | --- |
| Long term (after R5) | `{ kind: 'engine', definition } \| { kind: 'none' }` only |
| 2.4D plumbing (R1) | Same two kinds **plus** temporary `{ kind: 'live-helpers' }` for today’s `progression.ts` / `isCleric` path |
| Naming | Prefer `live-helpers` over `legacy-cleric-2014` so it reads as a shim with a deletion gate (R5) |

Keep from 2.4D-A: screen homes, no new tabs, no duplicate slot/resource maxes, no silent ruleset fallback, no fixtures in production, A1 sequential composition, do not mark a class implemented until workflows work, do not implement 2024 Cleric in 2.4D.

Drop from 2.4D-A as **end state:** a permanent third kind that means “Adrik’s app.” After R3, 2014 Cleric (including restored Adrik) is `engine`. After R5, the shim is gone.

**2.4D D1, if approved after this review, must document `live-helpers` as temporary and must not add new Cleric-only APIs.** Retirement stages R2–R6 are **not** D1–D7.

---

*End of Milestone 2.4D-B. Stop for review. Do not implement the retirement plan. Do not begin D1.*
