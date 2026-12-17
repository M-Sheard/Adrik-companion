# Adrik Companion — Milestone 2.4C-A2 spellcasting architecture clarifications

Investigation only. **No application code, tests, character data, or Adrik-table changes.** Answers four review questions on [2.4C-A](ADRIK-COMPANION-MILESTONE-2.4C-A-SPELLCASTING-ARCHITECTURE-REPORT.md). Do not start 2.4C-B until this note is reviewed.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Parent report | [2.4C-A](ADRIK-COMPANION-MILESTONE-2.4C-A-SPELLCASTING-ARCHITECTURE-REPORT.md) |
| Investigation commit | (this commit) |

---

## 1. Recommended data model

The 2.4B `PreparedModel` (`'table' | 'mod-plus-level' | 'known' | 'spellbook' | 'pact' | 'none'`) mixes **where spells come from** with **how many may be prepared**. A Wizard needs all three of: a spellbook, a prepared subset, and a cap that is not “spellbook”.

Replace `prepared` with two independent fields on the engine `SpellcastingDefinition`. Do not add CharacterState fields in 2.4C-B.

### 1.1 Spell collection

What the character may draw ordinary (non-always-prepared) spells from.

```ts
type SpellCollection =
  | { kind: 'class-list' }   // whole class list (listId) is eligible to prepare
  | { kind: 'known' }        // a limited known list on the sheet
  | { kind: 'spellbook' }    // a book on the sheet; prepare a subset of the book
  | { kind: 'none' }
```

| `kind` | Sheet home (when that class is implemented) | Selectable set |
| --- | --- | --- |
| `class-list` | `preparedSpellIds` | `listId` library, minus always-prepared |
| `known` | future `knownSpellIds` | ids the player has learned |
| `spellbook` | future `spellbookIds` + `preparedSpellIds` | prepare only ids that are in the book |
| `none` | none | — |

Always-prepared grants stay on features. They are not a collection kind.

Cantrips stay `knownCantripIds` plus `cantrips: 'table' | 'none'`. They are not a fourth collection kind.

### 1.2 Preparation rules

How many ordinary spells may be prepared. Independent of collection and of `slotProgression`.

```ts
type PreparationLimit =
  | {
      kind: 'ability-plus-level'
      /** Defaults to SpellcastingDefinition.ability when omitted. */
      ability?: Ability
      level: LevelContribution
      minimum: number
    }
  | { kind: 'table' }   // ClassLevelRow.preparedSpells (or a named prepared-cap table)
  | { kind: 'none' }    // known casters: no prepare step; cap is spellsKnown
```

```ts
type LevelContribution =
  | { kind: 'class-level' }                         // full caster contribution: class level
  | { kind: 'class-level-halved'; round: 'down' }   // 2014 Paladin: floor(class level / 2)
```

Do **not** infer `class-level-halved` from `slotProgression: 'half'`. 2014 Ranger is a half-caster and does **not** prepare.

Known-spell count is not a preparation rule. It is `ClassLevelRow.spellsKnown` (or a known-spell table) used only when `collection.kind === 'known'`.

No other preparation kinds are required for the listed classes. Do not add a `'pact'` preparation kind: Pact Magic is slot progression, not a prepare formula.

### 1.3 How a limit is computed

Driven only by the definition + class level + ability scores. No class-id or class-name branches.

**`ability-plus-level`**

```
contribution =
  level.kind === 'class-level'
    ? classLevel
    : Math.floor(classLevel / 2)        // round: 'down'
cap = max(minimum, contribution + abilityModifier(ability))
```

2014 Paladin 5, Cha 16 (`+3`), `minimum: 1`: `max(1, floor(5/2) + 3) = 5`.  
2014 Cleric 5, Wis 18 (`+4`), full class level: `max(1, 5 + 4) = 9` (Adrik).

**`table`**

```
cap = row.preparedSpells   // required on an implemented definition whenever kind is 'table'
```

Level 1 Wis 18 2024 Cleric fixture is **4**, not `1+4=5`.

**`none`**

No prepared cap. Ordinary prepared toggles are not used. Known cap is `row.spellsKnown` when collection is `known`.

Half-caster **slots** still come from the half-caster slot table. That is unrelated to this cap.

### 1.4 Engine definition shape (2.4C-B types)

```ts
spellcasting: {
  ability: Ability
  slotProgression: 'full' | 'half' | 'third' | 'pact' | 'none'
  slotTableId?: string          // required for full | half | third
  pactTableId?: string          // required for pact
  collection: SpellCollection
  preparation: PreparationLimit
  listId: string
  cantrips: 'table' | 'none'
  ritual: 'prepared' | 'book' | 'none'
  replaceCantripOnLevelUp?: boolean
}
```

`slotProgression` names which **registry table** to load. It does not choose preparation math.

Catalog stubs (`preparedStyle: 'prepared' | 'known' | 'pact'`) stay as they are until a class is ported. Live `preparedSpellLimit` is unchanged except for the cantrip fail-open in §4.

---

## 2. Examples

Always-prepared lists are omitted unless they change the model. Ruleset is explicit. These are definition sketches, not production catalog fill.

### 2014 Cleric

| | |
| --- | --- |
| Collection | `{ kind: 'class-list' }` (`listId: 'cleric'`) |
| Preparation | `{ kind: 'ability-plus-level', level: { kind: 'class-level' }, minimum: 1 }` (Wis) |
| Slots | `slotProgression: 'full'`, `slotTableId: 'full-caster-2014'` |
| Cantrips | `'table'` |
| Sheet | `preparedSpellIds`; live Adrik cap 9 at level 5 Wis 18 |

Light Domain always-prepared stays a feature grant on the live path (`LIGHT_DOMAIN_UNLOCKS`) until 2014 Cleric is ported.

### 2024 Cleric

| | |
| --- | --- |
| Collection | `{ kind: 'class-list' }` |
| Preparation | `{ kind: 'table' }` — `preparedSpells` column (4 at 1st with any Wis) |
| Slots | `slotProgression: 'full'`, `slotTableId: 'full-caster-2024'` |
| Cantrips | `'table'` |

Same collection as 2014 Cleric. Different cap. Different slot table id. No `level + Wis`.

### 2014 Wizard

| | |
| --- | --- |
| Collection | `{ kind: 'spellbook' }` |
| Preparation | `{ kind: 'ability-plus-level', level: { kind: 'class-level' }, minimum: 1 }` (Int) |
| Slots | `slotProgression: 'full'`, `slotTableId: 'full-caster-2014'` (same table as 2014 Cleric) |
| Ritual | `'book'` |

The book (`spellbookIds`) is not the cap. The cap is Int + wizard level. Prepared ids must be a subset of the book. That is why collection and preparation are separate.

### 2024 Wizard

| | |
| --- | --- |
| Collection | `{ kind: 'spellbook' }` |
| Preparation | `{ kind: 'table' }` — Wizard **Prepared Spells** column, not Cleric’s column and not `level + Int` |
| Slots | `slotProgression: 'full'`, `slotTableId: 'full-caster-2024'` |
| Ritual | `'book'` |

Still a spellbook. Cap is a table. Do not reuse 2014 Wizard math or 2024 Cleric’s prepared column.

### 2014 Paladin

| | |
| --- | --- |
| Collection | `{ kind: 'class-list' }` |
| Preparation | `{ kind: 'ability-plus-level', level: { kind: 'class-level-halved', round: 'down' }, minimum: 1 }` (Cha) |
| Slots | `slotProgression: 'half'`, `slotTableId: 'half-caster-2014'` (first slots at class 2) |
| Cantrips | `'none'` → cap **0** |

Half slots and halved **preparation level** happen to coincide. Both are declared. Neither is inferred from the other.

### 2014 Ranger

| | |
| --- | --- |
| Collection | `{ kind: 'known' }` |
| Preparation | `{ kind: 'none' }` |
| Known cap | `spellsKnown` on the Ranger table (starts class 2) |
| Slots | `slotProgression: 'half'`, `slotTableId: 'half-caster-2014'` (same slot table as Paladin) |
| Cantrips | `'none'` |

Same slot table as Paladin. Not a prepared caster. `preparedSpellLimit` must not return `floor(level/2)+Wis` for this class. Today’s live helper would, if Ranger were ever marked `preparedStyle: 'prepared'`; the catalog correctly says `known`. The engine must keep that split.

### Bard

**2014 Bard**

| | |
| --- | --- |
| Collection | `{ kind: 'known' }` |
| Preparation | `{ kind: 'none' }` |
| Known cap | `spellsKnown` column |
| Slots | `slotProgression: 'full'`, `slotTableId: 'full-caster-2014'` |

**2024 Bard** (for isolation; not 2.4C-B fill)

| | |
| --- | --- |
| Collection | `{ kind: 'class-list' }` |
| Preparation | `{ kind: 'table' }` |
| Slots | `slotProgression: 'full'`, `slotTableId: 'full-caster-2024'` |

Full caster in both years. Collection and preparation both change. Slot table id changes with ruleset.

### Warlock

**2014 Warlock**

| | |
| --- | --- |
| Collection | `{ kind: 'known' }` |
| Preparation | `{ kind: 'none' }` |
| Slots | `slotProgression: 'pact'`, `pactTableId: 'pact-2014'` — **not** `slotTableId`, **not** `spellSlots` 1–9 |

**2024 Warlock** (isolation only)

| | |
| --- | --- |
| Collection | `{ kind: 'class-list' }` |
| Preparation | `{ kind: 'table' }` |
| Slots | `slotProgression: 'pact'`, `pactTableId: 'pact-2024'` |

Pact remains a slot model. 2024 Warlock preparing from a list does not put pact slots into `CharacterState.spellSlots`.

### Contrast that forbids `slotProgression → preparation` inference

| Class | Slots | Collection | Preparation |
| --- | --- | --- | --- |
| 2014 Paladin | half | class-list | ability-plus-level, halved class level, min 1 |
| 2014 Ranger | half | known | none (known table) |
| 2024 Ranger (later) | half | class-list | table |

Three half-casters, three preparation stories. The definition must say so.

---

## 3. Slot progression source of truth

**Decision: a ruleset-keyed registry is the only authoritative source of ordinary slot maximums and Pact Magic maximums.**

`ClassLevelRow.spellSlots`, `pactSlotLevel`, and `pactSlotCount` must not remain a second authority. 2.4C-B should stop treating those row fields as source data. Snapshots **derive** slot arrays from the registry at a class level.

### 3.1 Why not keep both

2.4C-A allowed `slotTableId` plus per-row `spellSlots`. `completeProgression` already copies the previous row’s vector when a level omits it. That is three ways to state the same 1st-level Cleric row. They can disagree. Review asked for one.

### 3.2 Registry

```ts
// Ordinary 1–9 maxes. Index 0 = 1st-level slots.
type SlotTable = Record<number /* class level 1–20 */, number[]>

// Pact: one slot level and a count, not nine rows.
type PactTable = Record<number, { slotLevel: number; count: number }>
```

Ids include the ruleset, for example `full-caster-2014`, `full-caster-2024`, `half-caster-2014`, `third-caster-2014`, `pact-2014`. A 2024 full caster must not load `full-caster-2014`.

Fixtures register tables with `origin: 'architecture-fixture'` (or live in the fixture module). Production tables are added only when a class is filled. Missing id → `engineReadiness` failure, not a silent empty table.

### 3.3 Validation

`engineReadiness(definition)` (extend, do not replace, the 1–20 row rule):

| `slotProgression` | Required | Forbidden |
| --- | --- | --- |
| `full` \| `half` \| `third` | `slotTableId` present in the registry; table has exactly one vector per level 1–20; each vector is length 1–9 (trailing zeros allowed) | `pactTableId`; row-authored `spellSlots` |
| `pact` | `pactTableId` present; table has level, count for 1–20 | `slotTableId`; ordinary `spellSlots` on rows |
| `none` | neither id | any slot / pact columns |

If a leftover row still contains `spellSlots` during 2.4C-B, readiness **fails** (do not merge, do not prefer one side). Pact snapshot stays `spellSlots: null`.

Registry tables are themselves checked: no level outside 1–20, no missing level, pact `count >= 0`, `slotLevel` in 1–9.

### 3.4 Reuse, isolation, fixtures, readability

- **Reuse.** 2014 Cleric, Wizard, Bard, Druid, Sorcerer share `full-caster-2014`. Paladin and Ranger share `half-caster-2014`. One edit, one test.
- **Ruleset isolation.** Different ids. `matchEngineSubject` already blocks a 2014 sheet from a 2024 definition; the table id must not be the only guard, but it must not be shared across rulesets.
- **Fixtures.** A fixture that needs a one-off table registers `fixture-full` next to the fixture. It does not paste twenty slot arrays into progression rows.
- **Readability.** Rows keep features, events, cantrips, prepared/known caps, resource values. Slot maxes are looked up by level from the named table. Preview still **shows** from/to slot arrays via `spellcastingSnapshot`.

Pact Magic is a separate registry and a separate usage home (still no `pactSlots` field in 2.4C-B). Ordinary and pact are never stored in one 1–9 map.

---

## 4. Cantrip fallback

### 4.1 Current behaviour

`cantripLimit(state, ruleset)` calls `cantripsKnownForClass`. That function returns a 2014 table value for cleric/wizard/druid/bard/sorcerer/warlock **only**. Anything else — including every 2024 sheet — returns `null`, and `cantripLimit` returns **99**.

Adrik is 2014 Cleric level 5 → **4**. That path must stay.

99 is a fail-open: unsupported classes and rulesets can accept unlimited `knownCantripIds` if `toggleCantrip` runs. Spells UI currently gates the picker on `isCleric`, so 2024 Cleric does not show it, but SpellDetail and the helper still use 99.

### 4.2 Recommendation

**Unsupported or missing progression → 0, not 99.** Never copy a 2014 table onto a 2024 sheet.

| Situation | Result | Why |
| --- | --- | --- |
| 2014 Cleric / Wizard / … in `CANTRIPS_AT_2014` | existing 3 / 4 / 5 | Adrik unchanged |
| `cantrips: 'none'` (Paladin, Ranger, Fighter, Barbarian) | **0** | legitimate zero; adding a cantrip is invalid |
| 2024 sheet, no engine / catalog cantrip table | **0** | unsupported, not unlimited, not 2014 fallback |
| Engine `cantrips: 'table'` but row/table missing | `engineReadiness` **fails** | implemented definition must not ship a hole |
| Engine `cantrips: 'table'` with a number | that number | including 0 if a table ever said 0 |

Live helper after 2.4C-B (when that slice is approved):

```ts
const known = cantripsKnownForClass(name, level, ruleset)
if (known != null) return known
return 0
```

Engine view never uses 99. `cantrips: 'none'` and “table says 0” are both 0; the view still tells them apart (`cantrips: 'none'` vs `'table'` with value 0) so UI can hide the picker vs show an empty cap.

Do not use 2014 `CANTRIPS_AT_2014` when `ruleset !== dnd-5e-2014`. That function already returns null for 2024; the fix is only the 99.

### 4.3 When to change it

**Correct the live `cantripLimit` 99 in 2.4C-B**, together with the engine view.

It is a small safety change, not a UI redesign. Adrik still hits the 2014 Cleric row. 2014 Wizard-by-name still hits the wizard row. Paladin/Ranger/Fighter/2024 go from 99 to 0, which matches “do not grant unlimited cantrips”. Non-cleric sheets already lack a cantrip picker; they can still store custom library **text** without stuffing `knownCantripIds`.

Deferring leaves a documented fail-open until SpellsScreen is ungated. That is worse: the first non-Cleric or 2024 picker would inherit 99.

Do not bump `DATA_VERSION`. Existing sheets with extra cantrip ids (unlikely) would simply be over cap; do not delete ids on parse.

---

## 5. Compatibility implications for Adrik

| Behaviour | 2.4C-A2 effect |
| --- | --- |
| Prepared cap 9 (level 5, Wis 18) | Unchanged. Live `preparedSpellLimit` stays. Engine 2014 Cleric fixture uses `ability-plus-level` + full class level and must test **9**, not a table 9. |
| Spell slots 4 / 3 / 2 and 5→6 third-level 3 | Unchanged. Live `CLERIC_SLOTS` / `applyLevelUp` stay until a later port. |
| Cantrips 3 known, 4th allowed, 5th blocked | Unchanged. 2014 Cleric remains in `CANTRIPS_AT_2014`. |
| Empty `preparedSpellIds`; domain unlocks; `spells[]` historical notes | Unchanged. |
| `DATA_VERSION` 3 | Unchanged. No new sheet fields. |
| Engine apply still does not write `spellSlots` | Unchanged in 2.4C-B. |

The 99→0 change does not apply to Adrik. Tests in `spellbook.test.ts` / `calculations.test.ts` / `ruleset.test.ts` must stay green.

---

## 6. Remaining unresolved decisions

Still out of this note (unchanged from 2.4C-A unless noted):

1. When (if ever) 2014 Cleric leaves `progression.ts` for the engine.
2. Third-caster spellcasting attached to a **subclass** (EK / AT), not a class `slotTableId`.
3. Pact **usage** persistence (`{ used }` only vs projected max) at first Warlock, not 2.4C-B.
4. Spell-list JSON layout per `listId`.
5. Whether stored `spellSlots.max` remains a write-through projection when engine apply is later wired.

**Resolved here:** collection vs preparation split; explicit Paladin vs Ranger math; registry as sole slot authority; cantrip 99 replaced by 0, in 2.4C-B.

---

## 7. Implementation implications for 2.4C-B

Do not start 2.4C-B until this clarification is approved. When it is:

**Do**

- Split engine `PreparedModel` into `collection` + `preparation` (types, fixtures, snapshot).
- Add slot and pact **registries**; derive snapshot slot arrays from them.
- Fail `engineReadiness` if row-level `spellSlots` / pact columns are still used as data, or if the required table id is missing.
- Dispatcher: `ability-plus-level` (full vs halved class level, `minimum`), `table`, `none`. No class-name switches.
- Fixtures: 2014/2024 Cleric, 2014/2024 Wizard sketches, Paladin half+prepare, Ranger half+known, Bard known, Warlock pact. Paladin vs Ranger is a required test pair.
- Engine cantrip cap from `cantrips` + row; live `cantripLimit` null → **0**.
- Adrik live-path regressions.

**Do not**

- Reroute `previewLevelUp` / `applyLevelUp` / SpellsScreen.
- Add `knownSpellIds`, `spellbookIds`, or `pactSlots` to `CharacterState`.
- Fill production 2024 catalog rows.
- Infer preparation from `slotProgression`.
- Keep a second authoritative copy of slot maxes on `ClassLevelRow`.
- Touch Adrik-table or bump `DATA_VERSION`.

*End of Milestone 2.4C-A2. Stop for review.*
