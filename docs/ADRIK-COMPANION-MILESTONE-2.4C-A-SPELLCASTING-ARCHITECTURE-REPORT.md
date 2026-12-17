# Adrik Companion — Milestone 2.4C-A spellcasting architecture report

Investigation only. **No application code, character data, tests, or Adrik-table changes.** 2024 Cleric has not been implemented.

This report follows Milestone 2.4B (generic class engine foundations). In the 2.4A sequence, spellcasting was labelled **2.4D**. Resource and choice foundations from original 2.4C shipped inside 2.4B. The next code drop, after review of this report, is **2.4C-B — spellcasting engine foundations**.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `bab5f2d` (2.4B final choice validation correction) |
| Investigation commit | `a9e031b` |
| Related | [2.4A class engine architecture](ADRIK-COMPANION-MILESTONE-2.4A-ARCHITECTURE-REPORT.md), [2.4B class engine report](ADRIK-COMPANION-MILESTONE-2.4B-REPORT.md) |

---

## 1. Current implementation audit

### 1.1 Two spellcasting stacks

The live app and the 2.4B engine are not wired together.

| Stack | Where | What it does today |
| --- | --- | --- |
| **Live 2014 Cleric path** | `calculations.ts`, `progression.ts`, `spellbook.ts`, `identity.ts`, `classRules.ts`, `classCatalog.ts` | Slot tables, prepared cap, cantrips, DC/attack, Light Domain always-prepared, level-up merge |
| **Class engine** | `src/logic/classEngine/` | Declarative `SpellcastingDefinition` + per-level table columns; `spellcastingSnapshot` / `spellcastingDelta` only. No prepared math, no slot writes, no UI |

`applyEngineProgression` never writes `spellSlots`. Tests assert that after a Wizard fixture apply, `spellSlots[1].max` stays `0`. Live `applyLevelUp` writes slots only when `automatedClass === 'cleric'`.

The production catalog and the engine use **two different types both named `SpellcastingDefinition`**.

Catalog (`src/data/classCatalog.ts`):

```ts
{ ability, progression: 'full' | 'half' | 'third' | 'pact' | 'none', preparedStyle: 'prepared' | 'known' | 'pact' | 'none' }
```

Engine (`src/logic/classEngine/types.ts`):

```ts
{ ability, slotProgression, prepared: 'table' | 'mod-plus-level' | 'known' | 'spellbook' | 'pact' | 'none',
  listId, slotTableId?, pactTableId?, cantrips: 'table' | 'none', ritual, replaceCantripOnLevelUp? }
```

Catalog tags are enough for DC/attack and a 2014 prepared-style gate. They cannot represent 2024 prepared **tables**, spellbooks, Pact Magic slot **level**, or always-prepared grants. Engine types can. Production classes are still catalog stubs; only 2014 Cleric `implemented: true` drives live automation.

### 1.2 How spell slots are stored and calculated

`CharacterState.spellSlots` is `Record<1–9, { max: number; used: number }>`. `emptySpellSlots()` is nine `{ max: 0, used: 0 }` rows.

**Maximums (live path).** `CLERIC_SLOTS` in `calculations.ts` is a hardcoded 2014 full-caster table. `clericSpellSlotsForLevel(level)` copies that row into a `SpellSlots` object with `used: 0`. Non-Clerics keep whatever is stored; `previewLevelUp` for a non-Cleric returns the current `state.spellSlots` unchanged and does not invent slots.

**Usage.** `spendSpellSlot` / `restoreSpellSlot` / `remainingSlots` in `resources.ts` mutate `used` only, clamped to `max`. Combat, Spells, and SpellDetail pips call `store.spendSlot` / `restoreSlot`. Long rest calls `restoreAllSpellSlots` (all `used → 0`). Short rest does **not** restore ordinary slots.

**Level-up.** `applyLevelUp` for automated Cleric runs `mergeSpellSlotMaxes(current, preview.spellSlots)`. That copies the new **max** and sets `used = min(max, previous used)`. Valid expended slots survive an increase. If a maximum ever fell, excess `used` would clamp. The live 2014 table never decreases a row once gained.

**Engine.** `ClassLevelRow.spellSlots?: number[]` is a 1–9 max vector (index 0 = 1st-level). Pact Magic rows use `pactSlotLevel` / `pactSlotCount` instead and leave ordinary `spellSlots` null in snapshots. `spellcastingSnapshot` reads tables; it does not merge usage onto the sheet.

**Pact Magic.** Catalog marks Warlock `progression: 'pact'`. Nothing fills slots. There is no `pactSlots` field on `CharacterState`. Combat/Spells UI only render `spellSlots` rows with `max > 0`, so a Warlock with empty 1–9 rows has no pips.

### 1.3 Prepared spells, known spells, cantrips

Four overlapping representations:

| Store | Role today |
| --- | --- |
| `preparedSpellIds: string[]` | Ordinary prepared library ids. Parse **drops** Light Domain library ids. Adrik ships **empty**. |
| `knownCantripIds: string[]` | Cantrip library ids. Adrik: `light`, `sacred-flame`, `thaumaturgy`. |
| `spells: Spell[]` | Legacy sheet list: cantrips, `kind: 'domain'` entries with ids like `domain-burning-hands`, and `kind: 'other'` historical notes. Not the library. |
| `customLibrarySpells` | Extra library text. Merged with `srdClericSpells.json` in `allLibrarySpells`. |

There is **no** `knownSpellIds` and **no** `spellbookIds`. Known casters and Wizard books have nowhere to persist distinct from `preparedSpellIds`.

`togglePrepared` (`spellbook.ts`) prepares/unprepares library ids, refuses cantrips and `isDomainSpellId`, and enforces `preparedSpellLimit`. `toggleCantrip` enforces `cantripLimit`.

Adrik’s current prepared list is **not** pre-filled. Historical spells live on `spells[]` as unprepared `kind: 'other'`. Domain spells on `spells[]` use `domain-*` ids; the always-prepared UI uses **library** ids (`burning-hands`, …) from `LIGHT_DOMAIN_UNLOCKS`.

### 1.4 Preparation limits

`preparedSpellLimit(state, ruleset)` (`calculations.ts`):

1. Resolve spellcasting ability (override, else catalog via primary `classId`, else `identity.className`).
2. Require `isPreparedCasterClass(identity.className, ruleset)` — catalog `preparedStyle === 'prepared'` for **this ruleset only**.
3. Level = `identity.level`, except `classId` paladin / ranger / artificer uses `floor(level / 2)`.
4. Return `max(1, level + abilityMod)`.

Consequences:

- 2014 Adrik (Cleric, Wis 18, level 5) = **9**. Tests lock this.
- 2024 catalog is empty, so a 2024 character named Cleric is **not** a prepared caster and the limit is **0**. Isolation is accidental (empty catalog), not a dispatcher.
- Catalog Wizard is `preparedStyle: 'prepared'`, so if it were ever called it would use the **Cleric-shaped** `level + Int` formula against the full list, not a spellbook.
- 2024 Cleric uses a **table column**, not Wisdom + level. Feeding Adrik’s helper to a 2024 Cleric would mix rulesets.

`previewLevelUp` for Cleric does not call `preparedSpellLimit`; it hardcodes `to + wisMod`. Same 2014 formula, second copy.

Engine `prepared: 'table'` reads `ClassLevelRow.preparedSpells`. `prepared: 'mod-plus-level'` is a tag only — `spellcastingSnapshot` returns `preparedSpells: null` for that model. 2.4B explicitly does not compute 2014 prepared math.

### 1.5 Always-prepared spells

Live path is **2014 Light Domain only**:

- `LIGHT_DOMAIN_UNLOCKS` in `spellLibrary.ts` (min character level → library id).
- `isLightDomain` requires a 2014 Cleric (catalog present) plus `cleric-light` or identity subclass containing `"light"`.
- `domainSpells(state, ruleset)` lists unlocked library spells.
- `togglePrepared` refuses those ids.
- Parse strips them from `preparedSpellIds`.
- `migrateCharacter` / `ensureDomainSpells` keep `kind: 'domain'` rows on `spells[]` for Light Domain sheets.

Engine features may list `alwaysPreparedSpells?: { spellId, minClassLevel }[]`. `resolveFeatures` copies that onto `ResolvedFeature`. Nothing in the public engine API turns those grants into a prepared view, and nothing excludes them from a cap. The Cleric fixture includes a Life-domain example (`cure-wounds` at class level 3) as data only.

### 1.6 Spellcasting ability, save DC, attack

`spellcastingAbility(state, ruleset)` (`identity.ts`): override, else catalog ability for `classes[0].classId`, else catalog by `identity.className`. No cross-ruleset fallback.

`calculatedSpellSaveDc` = `8 + proficiency + abilityMod`. `calculatedSpellAttack` = `proficiency + abilityMod`. Overrides exist on the sheet. Adrik: DC **15**, attack **+7**.

Proficiency uses `identity.level`, not `classes[0].levels`. Fine while they stay in sync.

Non-casters and 2024 blanks (no catalog row) return ability `null` and DC/attack **0**.

### 1.7 Level progression and spellcasting

**Live `previewLevelUp` / `applyLevelUp`:** if `isCleric(state, ruleset)`, fill 2014 slot table, Channel Divinity max, Light Domain flare, `to + wisMod` prepared cap, `clericCantripsKnown`, Destroy Undead CR, Light Domain feature strings. Otherwise `automatedClass: 'manual'` — HP notes only, **no** slot writes.

`isCleric` is false for 2024 because `classDefinition('cleric', 2024)` is null. A 2024 sheet named Cleric never enters the 2014 slot merger.

**Engine:** preview reports `spellcasting` deltas (cantrips, prepared table, known, ordinary slots, pact slots). Apply still does not write them.

Cantrip **replacement** (`replaceCantripOnLevelUp` on the engine definition) is a flag with no handler. Live `toggleCantrip` allows swapping at any time up to the cap; it is not a level-up replacement workflow.

### 1.8 Behaviours specific to 2014 Cleric

- `CLERIC_SLOTS`, `clericSpellSlotsForLevel`, `clericCantripsKnown`
- `featuresGainedAtLevel` (Destroy Undead, Radiance of the Dawn, Corona of Light, …)
- `isCleric` / `isLightDomain` name fallbacks **only** on 2014
- `LIGHT_DOMAIN_UNLOCKS`, `isDomainSpellId`, `domainSpells`, `ensureDomainSpells`
- Spells screen prepared/slots/cantrip/domain panels gated on `isCleric` / `isLightDomain`
- Spell library JSON is the **2014 SRD Cleric list** for every sheet
- `cantripsKnownForClass` 2014 table includes cleric, wizard, druid, bard, sorcerer, warlock — not paladin/ranger, and **null for 2024**
- Catalog Cleric is the only `implemented: true` class; Light Domain the only implemented subclass

### 1.9 Duplicated, conflicting, or implicit sources of truth

| Fact | Sources | Conflict |
| --- | --- | --- |
| Prepared cap | `preparedSpellLimit`; `previewLevelUp` `to + wisMod`; engine `preparedSpells` column | 2014 formula copied; 2024 table unused in live math |
| Cantrip cap | `clericCantripsKnown`; `CANTRIPS_AT_2014` in `classRules.ts`; engine `cantripsKnown` | Two 2014 tables; 2024 falls through to **99** in `cantripLimit` |
| Slot max | Stored `spellSlots[n].max`; `CLERIC_SLOTS`; engine row `spellSlots` | Live UI reads **stored** max. Engine derives and does not write |
| Always-prepared | `LIGHT_DOMAIN_UNLOCKS`; `spells[].kind === 'domain'`; engine `alwaysPreparedSpells` | Different ids (`burning-hands` vs `domain-burning-hands`) |
| Spellcasting ability | Catalog stub; engine definition; `spellcastingAbilityOverride` | Engine unused in DC/attack |
| Prepared vs known vs book | Catalog `preparedStyle`; engine `PreparedModel` | Catalog Wizard is `prepared`, engine fixture is `spellbook` |
| Class identity | `identity.className` vs `classes[0].classId` | Prepared-caster gate uses **name**; half-caster exception uses **id** |
| Level | `identity.level` vs `classes[0].levels` | Slot/prepared/cantrip math uses identity |

`cantripLimit` returning 99 when the 2014 table does not apply is the sharpest live foot-gun for a 2024 sheet that later gains a cantrip picker.

---

## 2. Existing technical debt and constraints

1. **`CharacterState.spellSlots` stores max and used.** Live UI and rest/level-up assume stored max. Replacing the field would break Adrik backups. Treat stored **used** as the usage home; treat stored **max** as a compatibility projection of derived max for the live Cleric path.
2. **Do not add `spellSlotUsage` or dual-write Pact into `spellSlots[1]`.** That recreates the Channel Divinity dual-write problem 2.4B just closed.
3. **Adrik `preparedSpellIds` is empty by design.** Do not backfill from `spells[]` `kind: 'other'`. Those are historical notes.
4. **Library is Cleric-shaped.** `allLibrarySpells` always includes 2014 SRD Cleric spells. Other classes must not silently share that list as their class list. `listId` on the engine definition is the future filter key; content packs come later.
5. **`DATA_VERSION` is 3.** `classResourceUsage` was additive without a bump. Same rule for later optional spell fields.
6. **Engine is not on the live path.** 2.4C-B must not reroute `previewLevelUp` / `applyLevelUp` / SpellsScreen until a later wiring milestone. Adrik stays on the 2014 helpers.
7. **Multiclass deferred.** `classes[]` exists; slot combiner, pact + leveled mix, and split hit dice do not. Interfaces may accept primary class only.
8. **Third-casters are subclasses** (Eldritch Knight, Arcane Trickster). Engine `spellcasting` sits on the **class** definition, not the subclass. Do not invent subclass spellcasting overlay in 2.4C-B.
9. **Adrik-table is frozen.** Companion-only.
10. **A class is not complete until its spellcasting can be managed in the app.** Catalog stubs without an engine view and a UI model are not “implemented”.

---

## 3. Recommended target architecture

### 3.1 Separate concerns (do not collapse these)

| Concern | Authoritative home | Derived? |
| --- | --- | --- |
| Progression tables (slot max, pact max, cantrip cap, prepared/known table, list id, ability, ritual rule) | `ClassEngineDefinition` + `ClassLevelRow` | n/a (data) |
| Always-prepared grants | Feature / subclass feature `alwaysPreparedSpells` | Resolved with features |
| Ordinary prepared picks | `preparedSpellIds` | no |
| Known spells (Bard, Sorcerer, Ranger 2014, Warlock) | future optional `knownSpellIds` | no |
| Spellbook contents | future optional `spellbookIds` | no |
| Cantrips known | `knownCantripIds` | no |
| Ordinary slot **usage** | `spellSlots[n].used` | no |
| Ordinary slot **maximum** | Definition table (engine) / `CLERIC_SLOTS` (live 2014 Cleric until wired) | yes |
| Pact usage | future optional `pactSlots.used` (first Warlock) | no |
| Pact maximum | Definition `pactSlotLevel` / `pactSlotCount` | yes |
| Spell text | Library keyed by `listId` + `customLibrarySpells` | n/a |
| Historical notes | `spells[]` `kind: 'other'` | not engine input |

One mutable home per fact. Maximums are not copied into a second usage map.

### 3.2 Public engine boundary

Add (in 2.4C-B, after review) a gated view next to 2.4B’s `EngineSubject` + `matchEngineSubject`:

```ts
spellcastingView(subject, definition, atLevel?: number)
  → { ok: true, value: SpellcastingView } | { ok: false, errors }
```

Proposed `SpellcastingView` (read model, not a new persisted blob):

- `ability`, `slotProgression`, `prepared`, `listId`, `ritual`
- `saveDc`, `spellAttack` (same formulas as today, using the **definition** ability, still honouring sheet overrides)
- `cantripsKnown` (table or `none`)
- `preparedLimit` (dispatcher — section 4)
- `spellsKnownLimit` (known model only)
- `slotMaxes: number[9]` or `null` if pact/none
- `pact: { slotLevel, max } | null`
- `alwaysPreparedIds: string[]` from **granted** features at `atLevel`
- `ordinaryPreparedIds` / `knownCantripIds` mirrored from the sheet for counting
- `ordinaryPreparedCount` excluding always-prepared ids

Mutations stay typed:

- Keep live `togglePrepared` / `toggleCantrip` for 2014 Cleric until wiring.
- Engine helpers `selectPrepared` / `selectCantrips` (later) take `EngineSubject` + definition, validate cap, refuse always-prepared ids, return `{ ok, state }` like `selectChoice`.

Do not replace `preparedSpellLimit` globally in 2.4C-B. Add the dispatcher **inside the engine**. Prove with fixtures that 2024-table cap ≠ 2014 `level+Wis`. Keep calling the old function from UI.

### 3.3 How existing engine fields support each model

| Model | `slotProgression` | `prepared` | Row columns | Sheet usage |
| --- | --- | --- | --- | --- |
| Full caster (Cleric, Druid, Bard, Wizard, Sorcerer) | `full` | see below | `spellSlots` 1–9 | `spellSlots[].used` |
| Half caster (Paladin, Ranger) | `half` | `mod-plus-level` or `known` or `table` | half-caster slot vector | same |
| Third caster (EK / AT — later) | `third` on a **subclass** overlay (unresolved; not 2.4C-B) | `known` typically | third-caster vector | same |
| Pact Magic | `pact` | `pact` or `known` | `pactSlotLevel`, `pactSlotCount` | not `spellSlots` |
| Prepared from class list (2014 Cleric/Druid/Paladin) | full/half | `mod-plus-level` | cantrips table | `preparedSpellIds` |
| Prepared from 2024 table (2024 Cleric/Druid/…) | full/half | `table` | `preparedSpells` | `preparedSpellIds` |
| Known (2014 Bard/Ranger/Sorcerer/Warlock) | full/half/pact | `known` | `spellsKnown` | future `knownSpellIds` |
| Spellbook | `full` | `spellbook` | optional prepared table or mod+level | future `spellbookIds` + `preparedSpellIds` |
| Cantrips | `cantrips: 'table'` | — | `cantripsKnown` | `knownCantripIds` |
| Always-prepared | — | — | feature grants | not in `preparedSpellIds` |
| Subclass spells | — | — | subclass feature `alwaysPreparedSpells` | same |
| Spell replacement / learning | `replaceCantripOnLevelUp`; known/spellbook learn counts on rows | mechanic only if the rule is not “cap + player pick” | — | mutations at level-up |

`slotTableId` / `pactTableId` should name **shared registries** (full 2014, full 2024, half 2014, half 2024, pact 2014, …) so class rows do not each paste a private copy of the same PHB table. 2.4B fixtures inlined a `FULL_CASTER_SLOTS` object; 2.4C-B should extract a registry keyed by id + ruleset, still fixture-only until production fill.

### 3.4 What is generic vs typed mechanics

**Generic (data + dispatcher):**

- Slot max from `slotProgression` + registry / row
- Pact max from pact columns (never merged into 1–9)
- Prepared cap: `mod-plus-level` | `table` | `known` (cap only) | `spellbook` (cap from table or mod+level) | `none`
- Cantrip cap from row
- Always-prepared union from granted features
- Ritual eligibility tag (`prepared` vs `book`)
- Level-up slot max merge / clamp used
- DC / attack from definition ability

**Typed mechanics** (only when the rule is not a table or a list):

- `pact-magic` — already registered; handler later for “these slots are all one level”
- `arcane-recovery` — recover slot levels, not a second slot table
- `heal-bonus-on-spell` — Disciple of Life etc. (2024 Life, after Cleric fill)
- Spell replacement that is not “player may change known list up to cap” (e.g. forced swap of one spell on level-up with school restrictions)
- Mystic Arcanum / once-per-long-rest high spells (Warlock later): resource or always-prepared-with-resource, not ordinary slots

Do not invent an expression language. Do not add a mechanic for “prepared cap is level + Wis”.

---

## 4. Proposed data-model changes

### 4.1 Milestone 2.4C-B (next code drop): none

Keep `DATA_VERSION` **3**. Do not add `pactSlots`, `knownSpellIds`, or `spellbookIds` until a class that needs them is implemented. Parse already ignores unknown fields via `unrecognized`.

Engine view + registry + tests against **existing** fields and fixtures only.

### 4.2 Compatibility projection for `spellSlots.max`

Until the live Cleric path is wired to the engine:

- Continue writing `spellSlots[n].max` in `applyLevelUp` for 2014 Cleric.
- Engine apply continues **not** writing slots.
- When a later milestone wires engine apply for a class, it may project derived maxes onto `spellSlots` with the same `mergeSpellSlotMaxes` clamp so Combat/Spells pips keep working **without** a UI redesign.

Never store derived max in `classResourceUsage`.

### 4.3 Later additive fields (not 2.4C-B)

| Field | First needed | Parse |
| --- | --- | --- |
| `pactSlots?: { slotLevel: number; max: number; used: number }` | First Warlock implementation | Omit = not a pact caster. `max` is a projection; `used` is authoritative. Alternatively persist only `{ used }` and derive the rest — prefer that if UI is updated to the view; if UI still reads stored max, keep the 2.4B resource pattern: **used only**, view supplies max. **Recommendation:** used-only `{ used: number }` plus view for max/level, to avoid a second max+used blob. If Combat still needs stored max before UI work, write a projection in apply like ordinary slots. |
| `knownSpellIds?: string[]` | First known caster managed in-app | Omit = empty |
| `spellbookIds?: string[]` | First Wizard managed in-app | Omit = empty |

Do not reuse `preparedSpellIds` for known lists or books. The names would lie and Light Domain filtering would corrupt them.

Do not put Pact usage in `spellSlots[1]`.

### 4.4 Leave `spells[]` alone

It remains Adrik’s historical/domain sheet. Engine code must not read `kind`/`prepared`/`locked` as the prepared list. New classes should not be required to populate it.

---

## 5. Spell-slot architecture

### 5.1 Ordinary slots

```
max[level] = registry[definition.slotTableId][classLevel][slotLevel]
           or row.spellSlots copied from that registry
used[level] = CharacterState.spellSlots[slotLevel].used
remaining = max(0, max - used)
```

`slotProgression: 'none' | 'pact'` → all ordinary maxes 0 / snapshot `spellSlots: null`.

Half and third registries are separate tables (first slot at class 2 / 3), not `floor(fullTable[level/2])` hacks, because PHB tables are not exact halves.

### 5.2 Pact Magic

Independent. Snapshot already returns `{ slotLevel, count }` and **null** ordinary slots (Warlock fixture tests). Usage home is **not** `spellSlots`. Until Warlock ships, tests only assert tables; no sheet field.

### 5.3 Level-up without losing usage

Reuse `mergeSpellSlotMaxes` semantics: new max from the table; `used = min(newMax, oldUsed)`. Engine preview already shows from/to slot arrays. Apply (when wired) projects maxes; it must not reset `used` to 0.

### 5.4 Maximum decreases

Uncommon for PHB class tables; relevant if a character is rebuilt or a house-rule table shrinks. Clamp `used` down. Do not invent overflow storage.

### 5.5 Rest

Long rest: `used → 0` on ordinary slots (live `applyLongRest` already). Pact slots later: also long rest (and Warlock 2014 short-rest **all** pact slots — that is pact-specific rest policy, a mechanic or a recharge tag on the pact view, **not** `restoreAllSpellSlots`).

Do not call engine rest from `applyLongRest` in 2.4C-B. Same split as 2.4B class resources.

---

## 6. Prepared and known spell architecture

Dispatcher on `definition.spellcasting.prepared` (engine), never on class id strings.

| Model | Cap | Selectable set | Consumes cap? |
| --- | --- | --- | --- |
| `mod-plus-level` | `max(1, classLevel + abilityMod)` — half-casters use **half-caster class level** as in PHB (Paladin/Ranger), not a catalog name check | Class list (`listId`) minus always-prepared | ordinary ids only |
| `table` | `row.preparedSpells` | same | same |
| `known` | `row.spellsKnown` | class list; learning/replacement at level-up | `knownSpellIds` (later) |
| `spellbook` | 2014: `classLevel + Int mod`; 2024 Wizard: table column on **that** definition — not Cleric’s table | `spellbookIds` | `preparedSpellIds` |
| `pact` | known-style cap from Warlock table | Warlock list | `knownSpellIds` later |
| `none` | 0 | — | — |

Always-prepared ids from granted features (class and subclass, `minClassLevel` respected) are **shown locked** and **excluded** from the cap. Generalise `isDomainSpellId` to `isAlwaysPreparedId(view, id)` rather than a Light Domain hardcoded set.

Cantrips: `knownCantripIds` vs `cantripsKnown`. Always-known cantrips (e.g. Light Domain *Light* is **not** always-known in 2014; Light is a chosen cantrip on Adrik). Subclass cantrips that are granted should use always-prepared-style grants with `level: 0`, still not counting against the cantrip cap if the feature says so — express that as a grant flag later; do not special-case Light.

Spell learning/replacement:

- Prepared list: change on long rest (already implied by sheet behaviour; cap enforced on toggle).
- Known list: add when `spellsKnown` increases; optional replace-one-on-level-up as a **progression event**, not a free toggle, if the class says so.
- Spellbook: copy/learn into `spellbookIds`; prepare a subset.
- Cantrip replace on ASI/level: `replaceCantripOnLevelUp` gates a **one-for-one** swap in the level-up apply payload later. 2.4C-B only exposes the flag on the view.

No class-name `if (cleric)` in the dispatcher. Light Domain remains a **2014 live adapter** until 2014 Cleric is ported onto the engine (not required for 2.4C-B).

---

## 7. Compatibility and migration strategy

| Requirement | Strategy |
| --- | --- |
| Isolate 2014 / 2024 | Engine definitions carry `ruleset`. `matchEngineSubject` already rejects mismatches. Catalog `classCatalog(ruleset)` does not fall back. 2.4C-B tests: 2014 Adrik prepared 9 vs 2024 fixture table 4 at level 1 Wis 18. |
| Preserve Adrik 2014 Light Cleric | Do not change `createDefaultAdrik`, `CLERIC_SLOTS`, `preparedSpellLimit`, `togglePrepared`, `applyLevelUp`, domain unlocks, or Spells/Combat Cleric gates in 2.4C-B. Regression tests listed in §9 stay the source of truth. |
| No silent ruleset fallback | Never call 2014 helpers when `subject.ruleset` is 2024. Empty 2024 catalog already forces limit 0 / manual level-up; keep that until a 2024 definition exists. |
| Imported data / backups | No `DATA_VERSION` bump. Missing optional fields remain missing. `preparedSpellIds` / `knownCantripIds` / `spellSlots` round-trip unchanged. |
| Multiclass | View uses primary class only (`classes[0]`), same as 2.4B apply. No combiner. |
| Channel / Flare | Untouched. Spellcasting engine does not spend those resources. |

When 2024 Cleric is later filled, it gets its **own** `ClassEngineDefinition` with `ruleset: dnd-5e-2024`. It must not import `CLERIC_SLOTS` or `clericCantripsKnown`.

---

## 8. UI implications

**Do not redesign in 2.4C-B.** The engine can exist with zero screen changes.

### 8.1 What the UI does today

`SpellsScreen` is a 2014 Cleric workbook: prepared count, cantrip count, 1–9 pips, Light Domain group, SRD Cleric library, filters — all behind `isCleric` / `isLightDomain`. Non-clerics get a sentence and “Add a spell not in the SRD list”.

`CombatScreen` shows 1–9 pips if `isSpellcaster` **or** any stored `max > 0`, and a prepared/cantrip/domain casting list. `SpellDetail` prepare/cast uses the same helpers and ordinary slots only. `CharacterScreen` shows DC/attack and Cleric level-up slot preview. `FeaturesScreen` rest copy mentions restoring spell slots on long rest.

### 8.2 Minimum later UI change (not 2.4C-B)

Replace `if (cleric)` with “this sheet has a spellcasting view”:

- Prepared cap and lists from the view’s model (`table` / `mod-plus-level` / `known` / `spellbook`).
- Always-prepared group from `alwaysPreparedIds` (not `isLightDomain` alone).
- Slot pips from view maxes; read `used` from `spellSlots`.
- Pact pips as a **separate** row (“Pact slots · 3rd-level × 2”), not stuffed into Level 1.

Existing pip, prepare toggle, and library search components can stay.

### 8.3 Workflows vs engine vs later UI

| Workflow | Engine (2.4C-B+) | UI (later, per class completeness) |
| --- | --- | --- |
| Learn / unlearn known spells | cap + id list validation | known-spell picker |
| Prepare / unprepare | cap, exclude always-prepared | existing toggle, ungated from Cleric |
| Spellbook | book list vs prepared list | two groups; add-to-book |
| Replace spells / cantrips | level-up payload / flag | level-up step, not free Combat toggle unless the class allows |
| Always-prepared | derived from features | locked group (Light Domain is the prototype) |
| Ordinary slots | derived max, stored used | existing pips |
| Pact slots | derived max/level | new pip row when Warlock ships |

A class must not be marked production-`implemented` until the workflows it needs exist.

---

## 9. Test and regression plan

Do **not** implement production classes in 2.4C-B. Use architecture fixtures (extend 2.4B fixtures; keep `origin: 'architecture-fixture'` out of `classCatalog`).

### 9.1 Matrix

| Subject | Ruleset | What to prove |
| --- | --- | --- |
| **Adrik** (live path, not engine) | 2014 | Prepared cap 9; DC 15; attack +7; slots 4/3/2 at 5; 3rd-level 3 after 5→6; cantrips 4 at 5 (3 known + 1 allowed); domain spells excluded from cap; `preparedSpellIds` stays empty until toggled; backup round-trip; `classResourceUsage` absent |
| **2024 Cleric fixture** | 2024 | `prepared: table`; level 1 Wis 18 cap **4**, not 5; `replaceCantripOnLevelUp`; ordinary slots from full table; always-prepared from Life feature at 3; engine rejects Adrik `ruleset` 2014 |
| **Wizard fixture** | 2014 | `prepared: spellbook`; ritual `book`; apply does not fill `spellSlots` until wiring; snapshot slots at 5 are `[4,3,2]` |
| **Bard fixture** (add in 2.4C-B) | 2014 | `prepared: known`; `spellsKnown` column; Cha ability; full slots |
| **Druid fixture** (add) | 2014 | `mod-plus-level` Wis; full slots; no Light Domain unlocks |
| **Paladin fixture** (add) | 2014 | `slotProgression: half`; prepared cap uses half-caster level; first slots at class 2 |
| **Ranger fixture** (add) | 2014 | `half` + `known` (2014); must not use Paladin prepared formula |
| **Warlock fixture** (exists) | 2014 | `pact`; `spellSlots` snapshot null; pact 2nd level count 2 at class 3; no `spellSlots[9]` |
| **Third-caster fixture** (add, e.g. EK-shaped) | 2014 | `third` slot table; known cap; **class-level fixture only** — do not ship EK content |

### 9.2 Edge cases

- **Level changes:** preview from/to slot arrays; merge used; 4→5 cantrip 3→4 where the table says so.
- **Ability modifier changes:** `mod-plus-level` cap moves with Wis/Int/Cha; `table` cap does **not**.
- **Prepared over cap after Wis drop:** view reports invalid/over; do not silently delete ids (same spirit as 2.4B invalid choices). Toggle refuses new picks.
- **Slot usage preservation:** spend 2 of 3 third-level; level-up that stays at 3 max keeps used 2; if max went to 1, used becomes 1.
- **Always-prepared:** not in `preparedSpellIds`; not counted; cannot unprepare; 2014 Light still uses `isDomainSpellId` on the live path.
- **Ruleset separation:** 2024 fixture + 2014 subject → `{ ok: false }`; 2024 blank Cleric live path still cap 0 / manual level-up.
- **Backup / restore:** Adrik library backup formatVersion 1; `DATA_VERSION` 3; no new required fields.

### 9.3 Live Adrik tests that must stay green

Existing files: `spellbook.test.ts`, `calculations.test.ts`, `progression.test.ts`, `ruleset.test.ts`, `classEngine.test.ts` Adrik describe, `characterLibrary.test.ts` cantrip/domain isolation. 2.4C-B must not rewrite those assertions.

---

## 10. Phased implementation recommendation

Stop after this investigation until review. Then:

### 2.4C-B — Spellcasting engine foundations (code, no UI, no 2024 Cleric fill)

- Slot table + pact table registry (ruleset-keyed ids).
- `spellcastingView` behind `matchEngineSubject`.
- Prepared-cap dispatcher (`mod-plus-level` / `table` / `known` / `spellbook` / `pact` / `none`).
- Always-prepared ids from resolved features.
- Cantrip cap from rows; **do not** change live `cantripLimit` 99 fallback except with an explicit live-path fix if review asks (see unresolved).
- `mergeSpellSlotMaxes`-compatible helper for derived max + stored used (unit tests only).
- New fixtures: Bard known, Druid prepared, Paladin half, Ranger half-known, third-caster.
- Tests in §9.1–9.2 against fixtures + Adrik live regressions.
- **Out of scope:** SpellsScreen, `applyLevelUp` reroute, production catalog rows, `DATA_VERSION`, pact/known/spellbook sheet fields, multiclass, Adrik-table.

### After 2.4C-B (unchanged 2.4A intent, renumbered)

- **2.4D** — 2024 Cleric SRD class body (was 2.4E), using the view; still no gated Light/Trickery/War numbers.
- **2.4E** — Life Domain SRD (was 2.4F).
- **UI wiring** — ungated Spells/Combat on `spellcastingView`, not `isCleric`. May travel with 2.4D so 2024 Cleric is actually manageable.
- Pact/known/spellbook **fields** only when those classes are implemented.

Do not implement 2024 Cleric by copying `clericSpellSlotsForLevel` or `preparedSpellLimit`.

---

## 11. Risks and unresolved decisions

### 11.1 Risks

| Risk | Mitigation |
| --- | --- |
| 2024 prepared cap implemented as `level + Wis` | Fixture test: level 1 Wis 18 → 4, not 5 |
| Pact slots written into `spellSlots[1]` | Warlock fixture snapshot `spellSlots === null`; no field in 2.4C-B |
| Live `cantripLimit` 99 on 2024 sheets | Do not enable cantrip UI for 2024 until a table exists; optional live-path patch to return 0 when catalog has no cantrip row |
| Wiring engine apply too early resets Adrik slots | 2.4C-B does not call engine apply from `applyLevelUp` |
| Catalog `preparedStyle: 'prepared'` on Wizard | Engine `PreparedModel` is the long-term source; do not teach live `preparedSpellLimit` to treat Wizard as Cleric |
| Dual `SpellcastingDefinition` types | 2.4C-B documents engine type as canonical; catalog stubs remain until a class is ported |

### 11.2 Unresolved (need Marc / review)

1. **Live `cantripLimit` 99.** Bug for 2024, harmless while the picker is Cleric-gated. Fix in 2.4C-B or wait for wiring?
2. **When 2014 Cleric ports to the engine.** Could stay on `progression.ts` indefinitely while 2024 uses the engine. Porting is a dedicated milestone so Adrik regressions stay isolated.
3. **Third-caster attachment.** Subclass overlay vs a separate class-like definition. Defer until EK/AT are in scope.
4. **Pact usage persistence shape.** Used-only vs `{ slotLevel, max, used }` projection. Decide at first Warlock, not 2.4C-B.
5. **Spell list packs.** One JSON vs per-`listId` files. 2.4C-B can key on `listId` without moving `srdClericSpells.json`.
6. **Whether stored `spellSlots.max` becomes write-through forever.** Long term the view should own max; write-through keeps current pips working. Removing stored max would be a `DATA_VERSION` conversation — not recommended.

Nothing in those decisions blocks 2.4C-B if it stays fixture-and-view only.

---

## 12. Files inspected

### Live spellcasting

- `src/logic/spellbook.ts`
- `src/logic/spellbook.test.ts`
- `src/logic/calculations.ts`
- `src/logic/calculations.test.ts`
- `src/logic/progression.ts`
- `src/logic/progression.test.ts`
- `src/logic/identity.ts`
- `src/logic/classRules.ts`
- `src/logic/resources.ts`
- `src/logic/validate.ts`
- `src/logic/ruleset.ts`
- `src/logic/ruleset.test.ts`
- `src/data/classCatalog.ts`
- `src/data/classCatalog.test.ts`
- `src/data/defaults.ts`
- `src/data/spellLibrary.ts`
- `src/types.ts`

### Class engine (2.4B)

- `src/logic/classEngine/types.ts`
- `src/logic/classEngine/spellcasting.ts`
- `src/logic/classEngine/definition.ts`
- `src/logic/classEngine/resolve.ts`
- `src/logic/classEngine/api.ts`
- `src/logic/classEngine/context.ts`
- `src/logic/classEngine/progression.ts`
- `src/logic/classEngine/resources.ts`
- `src/logic/classEngine/mechanics.ts`
- `src/logic/classEngine/fixtures.ts`
- `src/logic/classEngine/index.ts`
- `src/logic/classEngine/classEngine.test.ts`
- `src/logic/classEngine/fixtures.test.ts`

### UI and hooks

- `src/screens/SpellsScreen.tsx`
- `src/screens/CombatScreen.tsx`
- `src/screens/CharacterScreen.tsx`
- `src/screens/FeaturesScreen.tsx`
- `src/components/SpellDetail.tsx`
- `src/hooks/useCharacter.ts`

### Docs and status

- `docs/ADRIK-COMPANION-MILESTONE-2.4A-ARCHITECTURE-REPORT.md`
- `docs/ADRIK-COMPANION-MILESTONE-2.4B-REPORT.md`
- `docs/CLASS-SYSTEM.md`
- `PROJECT_STATUS.md`

Adrik-table was not opened for edit. Application source was not modified.

---

## 13. Recommendation

Build a **ruleset-aware, class-independent spellcasting view** on the 2.4B engine: declarative tables, a prepared-model dispatcher, always-prepared from features, ordinary slot maxes derived, expended slots remaining in `CharacterState.spellSlots[].used`. Leave the live 2014 Cleric helpers in place until a later wiring milestone. Do not bump `DATA_VERSION`. Do not add Pact/known/spellbook sheet fields yet. Do not implement 2024 Cleric in the next drop.

*End of Milestone 2.4C-A. Stop for review. Do not begin 2.4C-B or 2024 Cleric implementation.*
