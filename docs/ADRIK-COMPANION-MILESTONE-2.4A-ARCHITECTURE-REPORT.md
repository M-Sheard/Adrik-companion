# Adrik Companion — Milestone 2.4A architecture report

Generic class engine investigation. **Investigation only. Implementation has not started.** No application code, schema, UI, dependency, or Adrik-table changes in this milestone.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `f1bb696` (Milestone 2.3C2B implementation) |
| Related docs | [CLASS-SYSTEM.md](CLASS-SYSTEM.md), [Milestone 2.2](ADRIK-COMPANION-MILESTONE-2.2-REPORT.md) |
| Next milestone | 2.4B — only after architectural review and approval |

---

## Recommendation in one page

Keep the existing catalog *idea* (definitions live off the sheet, keyed by `CharacterRecord.ruleset`). Do **not** treat today’s `ClassDefinition` as sufficient. It is a stub: feature names and resource formulas with almost no grant, choice, scaling, or mechanic model.

**Recommended architecture: hybrid (option B).** Declarative, ruleset-scoped class definitions plus a small, typed set of mechanic handlers in TypeScript. Not a plugin framework. Not a scripting language. Not twelve class engines. Not a Cleric engine with extra names.

**First implementation target:** 2024 Cleric class body and **Life Domain**, sourced from SRD 5.2 (CC-BY-4.0). Light, Trickery, and War Domains are **PHB 2024 only** — catalog them as content-gated stubs; do not invent or paste non-SRD mechanics.

**2014 Light Domain Cleric (Adrik) stays on the existing dedicated path** until a later, explicit port. Dual-write adapters can read `wardingFlare` / `channelDivinity` so the engine API is generic without migrating Adrik.

**Do not begin 2.4B until this design is approved.**

---

## 1. Current architecture assessment

### 1.1 Intended layering (already documented)

The Milestone 2 shape in `docs/CLASS-SYSTEM.md` is still the right *separation*:

| Layer | Lives in | Holds |
| --- | --- | --- |
| Library envelope | `CharacterRecord` | `id`, `ruleset` (authoritative), unused `ownerUserId` / `campaignId` |
| Presentation | `CharacterState.identity` | Display name, race, class **label**, subclass **label**, character level |
| Membership | `CharacterState.classes[]` | Catalog ids, per-class levels, `choices` |
| Definitions | `src/data/classCatalog.ts` | Hit die, spellcasting tags, resource *definitions*, feature *names* |
| Persistence | repository + `storage.ts` | Versioned library JSON (web localStorage / native files) |

That split is sound. The problem is that **definitions are too thin**, and **runtime still special-cases Cleric**.

### 1.2 End-to-end flow today

```
CharacterRecord.ruleset
  → CharacterRecord.state  (CharacterState)
       identity.className / subclass / level
       classes[]  (catalog ids; Adrik: cleric / cleric-light / 5)
  → identity.ts
       isCleric / isLightDomain / spellcastingAbility / hitDieForClass
       catalog lookup is always passed the record’s ruleset
  → calculations.ts
       proficiency from identity.level
       preparedSpellLimit = level + ability mod (half-casters: floor(level/2))
       CLERIC_SLOTS table, channelDivinityMax, wardingFlareMax
  → spellbook.ts / spellLibrary.ts
       prepared lists; LIGHT_DOMAIN_UNLOCKS hardcoded
  → progression.ts
       previewLevelUp / applyLevelUp
       automated only if isCleric(state, ruleset)
       otherwise “manual” HP + notes
  → resources.ts
       dedicated wardingFlare + channelDivinity reset on rest
       customResources restored by recharge tag
  → useCharacter.patch / persist
       CharacterLibraryRepository save
```

Screens that still encode Cleric/Light Domain:

- `FeaturesScreen` — Warding Flare and Channel Divinity UI if `max > 0`; Destroy Undead CR from `destroyUndeadCr`
- `CombatScreen` — same dedicated resource pips
- `SpellsScreen` — `isCleric` / `isLightDomain`
- `CharacterScreen` — `previewLevelUp`; feature list is whatever progression returns

### 1.3 What the catalog actually contains

`ClassDefinition` today:

- `hitDie`, `savingThrows`, `subclassLevel`
- `spellcasting?: { ability, progression: full|half|third|pact, preparedStyle: prepared|known|pact|none }`
- `resources: ClassResourceDefinition[]` with `maxFormula: level | ability-mod | proficiency | fixed | table`
- `features: FeatureGrant[]` = `{ id, name, level, subclassId?, choiceCount, choicePrompt? }`
- `subclasses[]` with `implemented: boolean`
- `implemented` on the class (Cleric 2014 is the only `true`)

Filled: twelve **2014** PHB classes. **Light Domain** is the only implemented subclass. **`PHB_2024` is `[]`.** `classCatalog(ruleset)` filters by `entry.ruleset`; `classIdFromName('Cleric', 2024)` is `null`. 2024 sheets show `rulesetLimitationNote` instead of silently using 2014 rows.

That isolation is correct and must stay.

### 1.4 What is actually computed

| Topic | Behaviour |
| --- | --- |
| Hit dice | One `{ die, max, used }` on the sheet; die from catalog/name |
| Spell DC / attack | Catalog spellcasting ability of **primary** class (`classes[0]`), plus overrides |
| Prepared cap | 2014 formula only: class level + ability mod. Domain spells excluded via `isDomainSpellId` (Light list) |
| Spell slots on level-up | Hardcoded `CLERIC_SLOTS` (2014 full caster) if `isCleric` |
| Channel Divinity | Dedicated field; max from `channelDivinityMax` (2014 1/2/3 table); short rest restores **all** |
| Warding Flare | Dedicated field; max Wisdom mod (min 1); long rest |
| Level-up features | `featuresGainedAtLevel` — **hardcoded 2014 Light Cleric strings** |
| ASI | `hasAsiAtLevel` — 4, 8, 12, 16, **19** (2014). 2024 Cleric uses Epic Boon at 19, not ASI |
| Other classes | Manual level-up; no slots/resources injected (regression test: Rogue) |

### 1.5 Tests that encode the current contract

- `classCatalog.test.ts` — 12 2014 ids, empty 2024 catalog, Adrik `classes[]`, wizard vs fighter DC, `classIdFromName` ruleset-scoped
- `progression.test.ts` — Adrik 5→6 slots/HP/channel; Rogue does not get Cleric slots or Flare
- `ruleset.test.ts` — 2024 default, 2014 Adrik, no silent conversion
- Storage / backup tests do not assert class engine behaviour

There is no 1–20 table test, no feature-choice test, no 2024 progression test, and no resource-instantiation test against the catalog.

### 1.6 Verdict on the existing `ClassDefinition`

It is **not** a class engine. It is a labelled stub that helped Milestone 2 put ids in the right place. Missing, among other things:

- Per-level progression tables (slots, cantrips, prepared counts, class-specific columns)
- Feature *effects* (mechanics), improvements, and features-that-grant-features
- Choice options, prerequisites, and exclusive groups
- Resource recharge richer than `short | long | dawn | manual`
- Instantiation of catalog resources onto the sheet
- Spellcasting styles beyond a three-field tag (spellbook, 2024 prepared *table*, Pact Magic slot *level*, always-prepared lists)
- Ruleset-specific class rows for the same `classId` (2024 Cleric ≠ 2014 Cleric)

Building 2024 Cleric by extending `featuresGainedAtLevel` and adding more dedicated fields would be a Cleric-specific engine. That is explicitly out of scope for this design.

---

## 2. Identified technical limitations

These match `CLASS-SYSTEM.md` and the code. The engine must address them without rewriting identity, the library envelope, or native storage.

### 2.1 One hit-die type per character

`hitDice: { die, max, used }` cannot represent Fighter 2 / Wizard 1 (d10 + d8). `classes[]` already has per-class levels.

**Engine approach:** keep the current object as the **single-class view**. Add optional `hitDicePools: { classId, die, max, used }[]` later, when multiclass is in scope. Single-class 2024 Cleric continues to write both `hitDice.die = 8` and `hitDice.max = cleric level`. No multiclass in 2.4.

### 2.2 One spell-slot table

`spellSlots` is one 1–9 map. That matches 2014/2024 **prepared/known slot casters**. It does **not** match:

- Warlock **Pact Magic** (slot *level* scales; count is 1–4; short-rest all)
- 2014 multiclass combined slots + Pact Magic side-by-side
- Alternative resources (Sorcery Points, 2024 Channel Divinity as a non-slot caster resource)

**Engine approach:** keep `spellSlots` as the Leveled Spellcasting table. Add optional `pactSlots: { slotLevel, max, used }` when Pact Magic is implemented. Do not overload `spellSlots[1]` for warlock slots.

### 2.3 Dedicated Cleric fields

`wardingFlare` and `channelDivinity` are first-class `CharacterState` fields. Catalog already *defines* `channel-divinity` and `warding-flare`, but rest/level-up/UI never instantiate `customResources` from those definitions.

**Engine approach:** all class/subclass resources become **instances** (`ClassResourceInstance`, stored in `customResources` or a dedicated `classResources` array — see §5). A thin **compatibility adapter** maps:

- `channel-divinity` ↔ `state.channelDivinity`
- `warding-flare` ↔ `state.wardingFlare`

2014 Adrik keeps working with no field migration. 2024 Cleric uses the generic instance for Channel Divinity and does not create Warding Flare unless Light Domain content is later supplied.

**Do not remove the dedicated fields in 2.4.** Removal is a later `DATA_VERSION` migration.

### 2.4 `identity.level` versus `classes[].levels`

Playable level is `identity.level`. `applyLevelUp` sets `identity.level` and `classes[0].levels` together. `totalClassLevels` exists but is unused for proficiency/slots.

**Engine approach for single-class 2.4:** continue keeping them in sync for the class being levelled. Proficiency and full-caster slots use **that class’s levels**, not a second source of truth. Multiclass summing is a later milestone; do not implement it now, but do not have Cleric-only write paths that other classes cannot reuse.

### 2.5 Feature choices stored, not selectable

`ClassLevel.choices: Record<string, string[]>` is the right persistence shape. There is no picker, no option catalog, and no resolver that turns a choice into proficiencies or extra cantrips.

**Engine approach:** catalog owns option ids; the sheet stores selected ids only. UI in a later slice. Engine resolvers must work from stored choices even before UI exists (tests inject choices).

### 2.6 Catalog resources not instantiated

Rage, Ki, Bardic Inspiration, Channel Divinity, etc. exist as definitions. Only Flare/Channel are live, and they bypass the catalog.

**Engine approach:** `syncClassResources(state, ruleset)` derives maxes from definitions + level + abilities + choices, upserts instances, preserves `used` (clamped). Called from create, load/migrate, and level-up.

### 2.7 Progression is Cleric-specific

`previewLevelUp` / `applyLevelUp` branch on `isCleric`. Feature strings, slot table, Destroy Undead, 2014 ASI-at-19, and Light Domain filters are inlined.

**Engine approach:** replace the branch with `classDefinition(id, ruleset)?.implemented` plus generic preview built from the progression table. 2014 Cleric remains `implemented: true` via an **adapter** that reproduces current numbers, not via new 2024 math.

### 2.8 Features versus combat calculations

Combat uses dedicated fields and a few helpers (`destroyUndeadCr`, Lightbringer weapon). There is no feature→modifier pipeline. Disciple of Life, Rage resistance, Sneak Attack dice, Unarmoured Defence, and Potent Spellcasting cannot be expressed today.

**Engine approach:** features reference **mechanic ids**. Combat/spell/heal pipelines ask the mechanic registry. Features without a mechanic are display-only (name + player-facing summary sourced from SRD or a content pack).

### 2.9 2014 prepared-spell formula is the only prepared math

`preparedSpellLimit` is always `level + abilityMod` (or half level). **2024 Cleric uses a table column** (4 at 1st, 22 at 20th) and always-prepared subclass spells do not count against it. Using the 2014 formula on a 2024 Cleric would be a silent ruleset mix.

This is the sharpest existing bug-waiting-to-happen if 2024 Cleric were implemented on the current functions.

### 2.10 Channel Divinity recharge is 2014-shaped

`applyShortRest` sets `channelDivinity.used = 0` (restore **all**). 2024 Cleric: restore **one** use on a Short Rest, **all** on a Long Rest. `ResourceRecharge` cannot express that.

---

## 3. Recommended class-engine architecture

### 3.1 Options compared

#### Option A — Data-driven definitions + reusable calculation handlers

Every feature is data: tables, formulas, and a handful of generic handlers (`ability-mod`, `table[level]`, `grant-proficiency`). Complex features are encoded as configuration.

| | |
| --- | --- |
| Maintainability | Good for tables; poor once handlers grow into a private language |
| Testability | Tables are easy to snapshot; formula DSLs are not |
| Extensibility | Fast for “another column on the class table”; slow for unique features |
| Type safety | Weak unless every config shape is a discriminated union (at which point it *is* option B) |
| Adding classes | Copy a JSON table; then discover the 8th special case |
| Abstraction risk | High — temptation to invent expression syntax for Disciple of Life, Divine Spark dice, Pact Magic, invocations |
| Logic-spread risk | Medium — handlers still need to live somewhere; they tend to leak into screens as `switch (featureId)` |

A pure data engine that covers Rage, Sneak Attack, Spellbook, Pact Magic, and Divine Order **is** a scripting language. The project did not ask for one.

#### Option B — Hybrid: declarative catalog + typed mechanic modules (recommended)

**Data** describes identity of the class: levels, tables, which features appear, which resources exist, which choices exist, which spells are always prepared, which mechanic ids fire.

**Code** implements a **closed, typed** set of mechanics (`grant-armor-training`, `heal-bonus-on-spell`, `sneak-attack-dice`, `pact-slots`, …). Adding a class is mostly data. Adding a *new kind of effect* is a small TypeScript module plus tests.

| | |
| --- | --- |
| Maintainability | Catalog rows stay reviewable; weird math has a named function |
| Testability | Table snapshots *and* mechanic unit tests |
| Extensibility | New class: catalog. New effect type: one mechanic. No twelfth progression.ts |
| Type safety | `MechanicId` is a union; params are per-id |
| Adding classes | 2024 Cleric first; Barbarian/Rogue share resources + modifiers; Wizard adds spellbook style; Warlock adds pact progression |
| Abstraction risk | Low if the mechanic set stays small and we refuse a formula interpreter |
| Logic-spread risk | Low if screens only render *resolved* features/resources and never switch on `cleric` |

**Rejected:** a plugin/scripting host, per-class React trees, or “ClericEngine” with a facade.

### 3.2 Runtime modules (proposed; not implemented)

All lookups take `ruleset: RulesetId`. Catalog helpers already do. New code must not default the ruleset to 2014.

```
src/data/classCatalog.ts          — ClassDefinition (widened), still off the sheet
src/data/rulesets/dnd-5e-2014/    — existing 2014 rows (moved later, not required in 2.4B)
src/data/rulesets/dnd-5e-2024/    — 2024 Cleric when implementation starts
src/logic/classEngine/
  resolve.ts                      — features, choices, subclass gates
  resources.ts                    — instantiate / sync maxes / recharge
  spellcasting.ts                 — slots, prepared/known/pact/spellbook
  progression.ts                  — preview + apply from tables
  mechanics/registry.ts           — MechanicId → handler
  compatibility.ts                — dedicated field adapters for Adrik
```

Existing `src/logic/progression.ts` and Cleric helpers remain the **2014 Cleric adapter** until that class is ported. 2024 sheets must not call `clericSpellSlotsForLevel` / `channelDivinityMax` / `featuresGainedAtLevel`.

### 3.3 Definition model (catalog, not character)

Widen `ClassDefinition` (same file or split per ruleset). Character JSON still holds only ids, levels, and choice ids.

**ClassDefinition** (per `classId` **and** `ruleset`):

- Core traits: `hitDie`, `savingThrows`, `primaryAbilities`, `subclassLevel`, armour/weapon training granted at 1st
- `progression: ClassLevelRow[1..20]` — proficiency is global (same 2014/2024 table by character level), plus class columns
- `features: FeatureDefinition[]`
- `resources: ResourceDefinition[]`
- `spellcasting: SpellcastingDefinition | null`
- `subclasses: SubclassDefinition[]`
- `implemented: boolean` — automation complete enough for level-up
- `contentSource: 'srd-5.2' | 'srd-5.1' | 'phb-gated' | 'user'`

**ClassLevelRow** (example columns; a class uses only what it needs):

- `level`, `featureIds[]`
- `cantripsKnown?`, `preparedSpells?`, `spellsKnown?`
- `spellSlots?: number[]` (levels 1–9) **or** a shared table id (`full-caster-2024`, `full-caster-2014`, `half-caster-2014`, …)
- `resourceValues?: Record<resourceId, number>` (Channel Divinity uses, Rage uses, …)
- `pactSlotLevel?`, `pactSlotCount?`

Shared slot tables live once. 2014 and 2024 full-caster slot columns are **not assumed identical**; they must be separate table ids even if many rows match.

**FeatureDefinition:**

- `id`, `name`, `level`, `source: 'class' | 'subclass'`
- `subclassId?`
- `grant: 'automatic' | 'choice' | 'improvement'`
- `improvesFeatureId?` — e.g. Blessed Strikes → Improved Blessed Strikes
- `grantsFeatureIds[]` — Channel Divinity grants Divine Spark and Turn Undead
- `choice?: ChoiceDefinition`
- `resourceIds[]`
- `alwaysPreparedSpells?: { spellId, minClassLevel }[]`
- `mechanics: MechanicRef[]`
- `summary?` — short SRD-derived or user-provided text; **never** paste PHB-only wording

**ChoiceDefinition:**

- `id`, `prompt`, `pick: number`
- `options: { id, name, mechanics[], grantsFeatureIds[], resourceIds[] }[]`
- `requires?: { featureId, optionId }[]` — later choices that depend on Divine Order, Fighting Style, etc.

**ResourceDefinition:**

- `id`, `name`
- `recharge: ResourceRechargePolicy`
- `max: ResourceMaxSpec`
- `grantedBy: { featureId } | { minLevel }`

**ResourceMaxSpec** (data, not a language):

```
{ kind: 'fixed', value }
{ kind: 'ability-mod', ability, min? }          // Warding Flare
{ kind: 'proficiency' }
{ kind: 'class-level' }                         // Ki, 2014 Sorcery Points
{ kind: 'table', column: resourceId }           // from ClassLevelRow.resourceValues
{ kind: 'mechanic', mechanicId }                // rare; e.g. Lay on Hands pool
```

**ResourceRechargePolicy:**

```
{ short: 'all' | 'one' | 'none'; long: 'all' | 'one' | 'none'; dawn?: 'all' | 'none' }
```

This is the minimum change that supports 2014 Channel Divinity (`short: all`), 2024 Channel Divinity (`short: one`, `long: all`), Rage (`long: all`), and Warding Flare (`long: all`). Divine Intervention’s “2d4 Long Rests after Wish” is **not** this policy — it is a mechanic with its own cooldown field (see §4 and §7).

**SpellcastingDefinition** (do **not** assume one calculation):

| Field | Purpose |
| --- | --- |
| `ability` | Spellcasting ability |
| `slotProgression` | `full` \| `half` \| `third` \| `pact` \| `none` |
| `listId` | Spell list key (`cleric`, `wizard`, …), ruleset-scoped |
| `prepared` | `table` (2024 Cleric column) \| `mod-plus-level` (2014 Cleric) \| `known` \| `spellbook` \| `pact` \| `none` |
| `cantrips` | `table` column or `none` |
| `ritual` | `prepared` \| `book` \| `none` |
| `slotTableId` | Which shared slot table |
| `pactTableId` | Warlock only |
| `replaceCantripOnLevelUp` | 2024 Cleric allows replacing a cantrip when gaining a Cleric level |

Always-prepared spells (domain, oath, patron extra spells) are feature data, not a second prepared-cap formula.

### 3.4 Sheet model (character)

Unchanged conceptually:

- `classes[].classId` / `subclassId` / `levels` / `choices`
- Prepared/known spell **ids** on the sheet (`preparedSpellIds`, `knownCantripIds`, future `spellbookIds`)
- Resource **usage** on the sheet; **maxes** derived

The engine **resolves**:

```
ResolvedClass =
  definition
  + granted features (level + subclass + choices)
  + resource instances (id, max, used, recharge)
  + spellcasting view (slots, cap, lists, always-prepared)
  + mechanic list (for calculations)
```

Screens render `ResolvedClass`. They do not call `isCleric` for layout except through “has resource X” / “has mechanic Y” / “implemented progression”.

### 3.5 Mechanic registry (code)

A mechanic is a typed handler, not a stringly-typed script.

Examples that **must** stay in code (see also §4):

- Healing modifiers (Disciple of Life, Blessed Healer, Supreme Healing)
- Unarmoured Defence formulas
- Sneak Attack dice by Rogue level
- Rage damage and resistance while raging
- Extra Attack / Action Surge
- Arcane Recovery slot restoration
- Pact Magic slot level + invocation count
- Divine Spark dice by Cleric level
- 2024 Channel Divinity “restore one on short rest”
- Spellbook prepared-from-book

Examples that **are** data:

- “At level N, grant feature F”
- “Channel Divinity uses = table column”
- “Always prepare these spell ids at subclass levels”
- “Choice Divine Order → Protector grants martial weapons + heavy armour training”
- “Cantrips known = 3/4/5 at levels 1/4/10”

**Rule:** if a designer would write an exception paragraph, it is a mechanic. If it is a number on the class table or a list of grants, it is data.

### 3.6 Level-up

Generic algorithm (single class, levels 1–20):

1. Read `classDefinition(primary.classId, ruleset)`. If missing or `implemented === false`, keep today’s **manual** preview (HP + notes only). 2024 empty catalog stays manual.
2. Build preview from `progression[to]` vs `progression[from]`: new feature ids, slot maxes, resource maxes, cantrip/prepared caps, ASI/feat/Epic Boon flags from **that class’s** row (not a global `hasAsiAtLevel`).
3. Collect **pending choices** (Divine Order at 1, subclass at `subclassLevel`, Blessed Strikes at 7, …). Preview lists them; apply may proceed with empty choices only if the feature allows deferral. Tests should prefer requiring the choice when the feature is `grant: 'choice'`.
4. Apply: bump `identity.level` and the relevant `classes[].levels`, merge slot maxes, `syncClassResources`, append `progression.history`. HP gained remains player-entered (rolled or average), as today.

2014 Cleric automation is reproduced either by filling 2014 catalog rows *and* marking the class implemented, or by keeping the current functions behind `compatibility.ts` until that fill is scheduled. **2.4 must not regress Adrik.** Recommendation: leave 2014 functions in place; route 2024 implemented classes through the engine only.

### 3.7 Calculations integration

Replace ad-hoc `isCleric` math with:

- `spellcastingView(state, ruleset)` — DC, attack, prepared cap, slot maxes
- `resourceView(state, ruleset)` — includes adapters
- `mechanicModifiers(state, ruleset)` — e.g. heal bonus, AC formula hooks

`preparedSpellLimit` becomes a dispatcher on `SpellcastingDefinition.prepared`. 2014 Cleric keeps `mod-plus-level`. 2024 Cleric uses `table`. A 2024 character must never enter the 2014 function.

Proficiency bonus stays `proficiencyBonus(identity.level)` (same 2014/2024 table). That is character level, not class column, until multiclass (still character level).

---

## 4. Example class designs demonstrating generality

Conceptual mappings only. Not an implementation.

### 4.1 Cleric (2024) — prepared table, Divine Order, Channel Divinity, subclass at 3

| Need | Engine mapping |
| --- | --- |
| d8 hit die, Wis/Cha saves | Class core traits |
| Spellcasting 1–20 | `slotProgression: full`, `slotTableId: full-caster-2024`, `prepared: table`, cantrips table 3/4/5 |
| Divine Order (1) | Choice feature; Protector → `grant-weapon-proficiency` + `grant-armor-training`; Thaumaturge → extra cantrip + `skill-check-bonus` (Wis mod to Arcana or Religion) |
| Channel Divinity (2) | Resource table column 2/3/4; recharge `{ short: 'one', long: 'all' }`; grants Divine Spark + Turn Undead features |
| Divine Spark scaling | Mechanic: d8 count from Cleric levels 2/7/13/18 |
| Subclass (3) | `subclassLevel: 3`; cannot resolve subclass features before 3 |
| ASI 4/8/12/16, Epic Boon 19 | Feature flags on those rows — **not** `hasAsiAtLevel` (which includes 19 as ASI) |
| Sear Undead (5) | Mechanic on Turn Undead |
| Blessed Strikes (7) | Choice: Divine Strike vs Potent Spellcasting; improvement feature at 14 reads the stored choice |
| Divine Intervention (10/20) | Mechanic + special cooldown (not a normal resource). L20 Wish uses `cooldownLongRestsRemaining` |
| Life Domain | Subclass features + always-prepared list; healing mechanics |

**Special logic (code):** Divine Spark dice, Channel Divinity short-rest-one, 2024 prepared table, Divine Intervention cooldown, Disciple of Life / Preserve Life / Blessed Healer / Supreme Healing, Sear Undead.

**Data:** level table, choice options, always-prepared ids, resource column.

### 4.2 Barbarian — Rage uses and scaling, damage and defence

| Need | Engine mapping |
| --- | --- |
| d12, Str/Con saves | Core traits |
| Rage uses | Resource `table` (2014: 2…unlimited at 20; 2024 table differs — **separate ruleset row**) |
| Rage damage bonus | Mechanic keyed by class level table |
| Resistance while raging | Mechanic; runtime flag `raging` is **instance state** (not a catalog field). Store as a boolean on the resource instance or a combat effect, not a new CharacterState first-class field per class |
| Unarmoured Defence | Mechanic: AC = 10 + Dex + Con (2014) — 2024 formula must come from 2024 SRD when that class is implemented |
| Reckless / Extra Attack / Brutal Critical | Features + small combat mechanics |

**Special logic:** Unarmoured Defence AC; rage damage; resistance while the Rage instance is active. **Data:** Rage use table, feature levels.

A Barbarian must not receive `spellSlots` fills or Channel Divinity.

### 4.3 Rogue — Sneak Attack scaling, Cunning Action, choices

| Need | Engine mapping |
| --- | --- |
| Sneak Attack | Mechanic: dice from Rogue level table (1d6 at 1, …). Display + optional damage helper. Not a resource with uses |
| Cunning Action | Automatic feature; no resource |
| Expertise / Roguish Archetype | Choice features; Expertise is a skill-id picker stored in `choices` |
| Arcane Trickster (later) | Subclass with `slotProgression: third` — **different spellcasting definition from Cleric** |

**Special logic:** Sneak Attack dice; third-caster slots when that subclass is implemented. **Data:** dice table, feature list.

### 4.4 Wizard — Spellbook, prepared spells, Arcane Recovery

| Need | Engine mapping |
| --- | --- |
| Spellbook | `prepared: 'spellbook'`. Sheet stores `spellbookIds` (additive field when Wizard is implemented). Prepared cap is a **different formula/table** from Cleric; 2014 is `level + Int mod` from the book; 2024 uses the Wizard table — do not reuse Cleric `preparedSpellLimit` |
| Cantrips | Table |
| Arcane Recovery | Mechanic: restore slot levels equal to `ceil(wizardLevel/2)`, restrictions on 6th+ as per that ruleset’s SRD |
| Ritual from book | `ritual: 'book'` |
| Subclass (3 in 2024) | School features; some alter recovery or preparation |

**Special logic:** Arcane Recovery; spellbook add/copy (UI + list). **Data:** slot table, cantrip table, feature grants.

### 4.5 Warlock — Pact Magic, invocations, pact boons

| Need | Engine mapping |
| --- | --- |
| Pact Magic | `slotProgression: 'pact'`. **Not** `spellSlots` 1–9. Optional `pactSlots: { slotLevel, max, used }` |
| Short rest | Pact slots recharge `{ short: 'all', long: 'all' }` |
| Invocations | Choice feature with `pick` scaling by table; options have prerequisites (`requires` class level or other invocation ids) |
| Pact Boon (2014) / Magical Cunning etc. (2024) | Choice / features on the **ruleset-specific** class row |
| Mystic Arcanum | Separate from Pact slots — either high-level resources or always-prepared once/day features |

**Special logic:** Pact slot level/count; invocation prerequisite graph; never run full-caster slot merge for a straight Warlock. **Data:** pact table, invocation option list (SRD invocations only unless a content pack is supplied).

This is the class that proves `SpellcastingDefinition.slotProgression` must not collapse to “use CLERIC_SLOTS”.

### 4.6 Fighter — Fighting styles, Action Surge, subclass features

| Need | Engine mapping |
| --- | --- |
| Fighting Style | Choice at 1 (and again at later levels in 2024). Options are mechanic refs (Archery +2 ranged, Defence +1 AC in armour, …) |
| Second Wind | Resource; 2014 1/short rest; 2024 uses/dice differ — separate ruleset row |
| Action Surge | Resource table (1, then 2 at 17 in 2014). Mechanic: extra Action in combat tracker |
| Extra Attack 5/11/20 | Mechanic: attacks per Attack action |
| Subclass at 3 | Champion crit range, Battle Master dice (resource + maneuvers as choices), Eldritch Knight third-caster |

**Special logic:** Action Surge; Extra Attack count; Battle Master superiority dice; Eldritch Knight spellcasting. **Data:** style options, resource tables.

### 4.7 What must not be forced into data-only configuration

| Feature | Why it stays in code |
| --- | --- |
| Disciple of Life / Blessed Healer / Supreme Healing | Intercepts healing from spells and Channel Divinity |
| Divine Spark / Sear Undead | Dice scale with class level; Turn Undead interaction |
| Divine Intervention Wish cooldown | 2d4 long rests — not `ResourceRechargePolicy` |
| Rage (active), Unarmoured Defence | Conditional AC and resistance |
| Sneak Attack | Dice by class level, situational |
| Arcane Recovery / Pact slots | Slot restoration and a second slot system |
| Spellbook preparation | Two lists (book vs prepared) |
| Invocations with prerequisites | Graph, not a flat `choiceCount` |
| Action Surge / Extra Attack | Combat action economy |
| 2014 vs 2024 prepared math | Different definitions; dispatcher, not one formula with flags |
| Multiclass slot combination (later) | PHB multiclass table — dedicated calculator |

If a future class only needs “N uses, long rest, shown as pips”, it should add **zero** mechanics.

---

## 5. Proposed data-model changes

**This milestone does not change the schema.** Recommendations for implementation milestones:

### 5.1 Additive CharacterState fields (when needed)

| Field | When | Purpose |
| --- | --- | --- |
| `classResources?: ClassResourceInstance[]` | 2.4C, if we do not overload `customResources` | Engine-owned uses; `customResources` stay player-defined |
| Extend `CustomResource` with optional `source: 'class' \| 'player'`, `rechargePolicy`, `classId` | Alternative to a new array | Less migration; must not break player-made resources |
| `pactSlots?: { slotLevel: number; max: number; used: number }` | First Warlock implementation, **not** 2024 Cleric | Pact Magic |
| `hitDicePools?: { classId; die; max; used }[]` | First multiclass implementation | Multiple die types |
| `spellbookIds?: string[]` | First Wizard implementation | Book vs prepared |
| `knownSpellIds?: string[]` | Bard/Ranger/Sorcerer/Warlock known lists | Distinct from prepared |
| `mechanicState?: Record<string, unknown>` | Only if required (rage active, DI cooldown) | Prefer combat `effects` or resource notes first |

**Preferred for 2024 Cleric:** do **not** add `pactSlots`, `hitDicePools`, or `spellbookIds`. Add resource instances (new array **or** tagged `customResources`) and choice ids (already on `classes[].choices`). Store Divine Intervention cooldown as a resource instance with `recharge: manual` plus mechanic, or as a small optional `mechanicState.divineIntervention`.

**Dedicated fields:** keep `wardingFlare` and `channelDivinity`. Adapter dual-writes Channel Divinity for 2014. 2024 Channel Divinity can live only in `classResources` **or** dual-write `channelDivinity` for UI reuse. Dual-write is safer for Features/Combat screens that already bind those fields; a follow-up milestone generalises the UI to `classResources`.

Recommendation: **2.4 Cleric implementation dual-writes `channelDivinity` for the 2024 Cleric resource** so existing pips work, and also writes a generic instance. Do **not** dual-write Warding Flare onto 2024 characters.

### 5.2 Catalog-only changes (no CharacterState change)

Widening `ClassDefinition` / `FeatureGrant` / `ClassResourceDefinition` is **not** a `DATA_VERSION` change. Definitions are not stored on the character. This is the bulk of 2.4B.

### 5.3 `DATA_VERSION` and existing characters

Current: `DATA_VERSION = 3`. `migrateCharacter` fills missing arrays, synthesises `classes[]` from identity, and Light-Domain-specific cantrips/domain spells.

| Change | Bump version? | Existing characters |
| --- | --- | --- |
| Wider catalog types | No | Unaffected |
| Optional new fields with parse defaults | **Prefer no bump** if `parseCharacter` treats absence as “old shape” and Adrik round-trips byte-identical except `version` | Adrik preserved |
| New required fields or removing `wardingFlare` / `channelDivinity` | **Yes, DATA_VERSION 4** | `migrateCharacter` copies dedicated fields into instances, leaves dedicated fields populated until a later removal milestone |
| Changing meaning of `preparedSpellIds` or domain `kind` | Yes | Explicit migration; 2014 Light domain spells stay `kind: 'domain'` |

**Recommendation:** keep **DATA_VERSION 3** through 2024 Cleric v1 if all sheet additions are optional and parse defaults them. Bump to 4 only when removing dedicated Cleric fields or introducing required resource instances. Backup format (`adrik-companion-library` formatVersion 1) does not need a bump for optional character fields; records already wrap `CharacterState`.

**Adrik preservation:** no change to `createDefaultAdrik()`, his numbers, 2014 ruleset, Light Domain domain-spell list, or dedicated Flare/Channel. Regression tests listed in §9.

**Unrecognized fields:** continue to round-trip via `unrecognized`.

### 5.4 Identity and multiclass (out of 2.4 implementation)

Do not change `identity.className` into an id. Labels stay presentation. `classes[]` stays membership. Do not auto-sum multiclass levels in this programme of work.

---

## 6. Ruleset compatibility strategy

Authoritative value remains **`CharacterRecord.ruleset` only** (`dnd-5e-2014` | `dnd-5e-2024`). `CharacterState` does not store a second copy. Milestone 2.2 rules stand.

### 6.1 Lookup rules (hard)

1. `classCatalog(ruleset)`, `classDefinition(id, ruleset)`, spell lists, slot tables, and mechanics are all keyed by ruleset.
2. If a 2024 definition is missing, **do not** fall back to 2014. Manual level-up + limitation note (already implemented).
3. If a 2014 definition is missing for a 2014 sheet, do not use 2024.
4. Same `classId` (`cleric`) **must** exist as two definitions. 2024 Cleric is not an overlay of 2014 Cleric.
5. Feature ids should include ruleset or be unique per definition document (`cleric-2024-divine-order` vs `cleric-2014-domain`) so choices never collide across rulesets if a file were mis-tagged.
6. Tests: `classIdFromName('Cleric', 2024)` currently `null`; after 2024 fill it returns `cleric` **and** `classDefinition('cleric', 2024).subclassLevel === 3` while 2014 remains `1`.

### 6.2 Defaults and selection

- New characters continue to default to 2024 (`DEFAULT_NEW_CHARACTER_RULESET`).
- 2014 remains selectable at creation.
- Existing records keep stored ruleset; missing → 2014; unknown → reject.

### 6.3 Adrik (2014 Light Domain Cleric)

Adrik is the regression fixture:

- `ruleset: dnd-5e-2014`
- `classes: [{ classId: 'cleric', subclassId: 'cleric-light', levels: 5, choices: {} }]`
- Dedicated Warding Flare (Wis mod) and Channel Divinity (2014 1-use at 5, all on short rest)
- 2014 domain spells from `LIGHT_DOMAIN_UNLOCKS`
- 2014 prepared cap `level + Wis`
- 2014 Destroy Undead, not 2024 Sear Undead
- Level-up 5→6: 3rd-level slots max 3, Channel Divinity max 2, Improved Warding Flare in the **string list**, HP 38+entered

The 2024 engine path must not run on his record. `isLightDomain` 2014 fallback (name contains “light”) stays until 2014 is ported.

### 6.4 Content files

Spell JSON today is **2014 SRD Cleric** (`srdClericSpells.json`) with 2014 attribution. 2024 Cleric lists differ (SRD 5.2 Cleric list). Implementation must not feed 2024 preparation from the 2014 list without a 2024 list module. Mixing lists would be a ruleset bug.

Plan: `src/data/spells/dnd-5e-2014/` and `src/data/spells/dnd-5e-2024/` (or equivalent) with existing file remaining the 2014 Cleric set. 2024 list populated from SRD 5.2 names/schools (and SRD spell text where used), not from PHB.

---

## 7. 2024 Cleric implementation design

Not implemented in this milestone. Design only. Mechanical facts below are from **SRD 5.2** (CC-BY-4.0). Flavour text is not copied into the app design beyond what is required to name features.

### 7.1 Core traits (SRD 5.2)

- Hit Point Die: d8 per Cleric level
- Saving throws: Wisdom, Charisma
- Spellcasting ability: Wisdom
- Holy Symbol as focus
- Subclass: **level 3** (2014 was level 1 — Adrik’s domain at 1 is 2014-only)

### 7.2 Class table (SRD 5.2 — implement as `ClassLevelRow`s)

| Level | Features (names) | Channel Divinity | Cantrips | Prepared | Slots 1–9 (abbrev.) |
| --- | --- | --- | --- | --- | --- |
| 1 | Spellcasting, Divine Order | — | 3 | 4 | 2 |
| 2 | Channel Divinity | 2 | 3 | 5 | 3 |
| 3 | Cleric Subclass | 2 | 3 | 6 | 4/2 |
| 4 | Ability Score Improvement | 2 | 4 | 7 | 4/3 |
| 5 | Sear Undead | 2 | 4 | 9 | 4/3/2 |
| 6 | Subclass feature | 3 | 4 | 10 | 4/3/3 |
| 7 | Blessed Strikes | 3 | 4 | 11 | 4/3/3/1 |
| 8 | ASI | 3 | 4 | 12 | 4/3/3/2 |
| 9 | — | 3 | 4 | 14 | 4/3/3/3/1 |
| 10 | Divine Intervention | 3 | 5 | 15 | 4/3/3/3/2 |
| 11 | — | 3 | 5 | 16 | 4/3/3/3/2/1 |
| 12 | ASI | 3 | 5 | 16 | (same) |
| 13 | — | 3 | 5 | 17 | …/1/1 |
| 14 | Improved Blessed Strikes | 3 | 5 | 17 | |
| 15 | — | 3 | 5 | 18 | |
| 16 | ASI | 3 | 5 | 18 | |
| 17 | Subclass feature | 3 | 5 | 19 | 9th slot appears |
| 18 | — | 4 | 5 | 20 | |
| 19 | Epic Boon | 4 | 5 | 21 | |
| 20 | Greater Divine Intervention | 4 | 5 | 22 | 4/3/3/3/3/2/2/1/1 |

Prepared counts are **table values**, not Wisdom + level. Always-prepared subclass spells are extra.

Cantrip replacement: on each Cleric level-up the player may replace one cantrip (engine: optional note + known-cantrip list edit; not a hidden auto-swap).

### 7.3 Feature-by-feature

**Spellcasting (1).** Full caster, Wisdom, prepared-from-list using the table, long-rest slots. Changing prepared list on Long Rest — already a sheet behaviour; bind the cap to the 2024 table.

**Divine Order (1).** Choice stored as `choices['cleric-2024-divine-order']`.

- `protector`: martial weapon proficiency + heavy armour training (mechanics; also affect AC equipment rules already in `calculations.ts`).
- `thaumaturge`: +1 cantrip known from Cleric list (adds to cap, not a free pick of any school); bonus to Intelligence (Arcana or Religion) checks equal to Wisdom modifier (minimum +1). Skill bonus is a mechanic; which skill is a nested choice or a single option id (`thaumaturge-arcana` / `thaumaturge-religion`).

**Channel Divinity (2).** Resource max from table. Recharge: **one** use on Short Rest, **all** on Long Rest. Starting effects: Divine Spark, Turn Undead. Further options come from subclass features (Preserve Life, etc.) via `grantsFeatureIds`.

**Divine Spark.** Mechanic: Magic action; 1d8 + Wis; heal or Con save necrotic/radiant; extra d8 at Cleric 7/13/18. Needs a small combat/heal helper, not only a pip.

**Turn Undead.** Save DC = spell save DC. Duration/conditions: display + optional tracker; full condition automation is not required for v1 (same spirit as today’s Turn Undead copy on Features).

**Subclass (3).** `subclassId` may be `null` at levels 1–2. Level-up to 3 **requires** a subclass pick for implemented domains. Features of the subclass with `level <= class level` all apply (late pick still grants 3rd-level features).

**ASI (4, 8, 12, 16).** Choice recorded as notes and/or future feat ids. Engine flags `pendingFeat: 'asi'`. Does not auto-change ability scores unless a later feat system exists. **Do not fire at 19.**

**Sear Undead (5).** Mechanic attached to Turn Undead: extra radiant = Wis mod d8s (min 1d8) on a failed save; does not end the turn. **Not** 2014 Destroy Undead CR table. Features UI must not show `destroyUndeadCr` on 2024 Clerics.

**Blessed Strikes (7).** Choice: `divine-strike` (once per turn +1d8 necrotic or radiant on a weapon hit) or `potent-spellcasting` (Wis mod to Cleric cantrip damage). If a legacy subclass text granted one of these, SRD says use only the chosen option — engine stores one option id.

**Divine Intervention (10).** Once per Long Rest: cast a Cleric spell of level 5 or lower that is not a Reaction, no slot, no material. Resource max 1, recharge long, plus “spell picker” UI later. v1 can be a use pip + notes.

**Improved Blessed Strikes (14).** Reads Blessed Strikes choice: Divine Strike → 2d8; Potent Spellcasting → temp HP = 2 × Wis mod when a cantrip damages.

**Epic Boon (19).** `pendingFeat: 'epic-boon'`. Boon of Fate is SRD-recommended; feat catalog is a later system. Record as choice/notes.

**Greater Divine Intervention (20).** May choose *Wish*. If so, cannot use Divine Intervention until 2d4 Long Rests complete. Mechanic state: `longRestsRemaining` on that resource. *Wish* is SRD 5.2; still do not auto-resolve Wish effects.

### 7.4 Subclasses — intended four, content-gated three

#### Life Domain — **SRD 5.2, implementable**

| Level | Feature | Engine |
| --- | --- | --- |
| 3 | Life Domain Spells | Always-prepared: 3 Aid, Bless, Cure Wounds, Lesser Restoration; 5 Mass Healing Word, Revivify; 7 Aura of Life, Death Ward; 9 Greater Restoration, Mass Cure Wounds. Do not count against prepared table. |
| 3 | Disciple of Life | Mechanic: when a **spell slot** spell restores HP, extra HP = 2 + slot level (same turn) |
| 3 | Preserve Life | Channel Divinity option. Pool = 5 × Cleric level; Bloodied creatures within 30 ft; cannot exceed half max HP |
| 6 | Blessed Healer | Mechanic: after slot spell heals **others**, self HP = 2 + slot level |
| 17 | Supreme Healing | Mechanic: healing dice from spells or Channel Divinity use maximum |

Life Domain is the proof that subclass features, always-prepared spells, and Channel Divinity *options* share the generic model.

#### Light Domain — **PHB 2024, not in SRD 5.2**

Public indexes list 2024 Light Domain as PHB-only (Warding Flare, Radiance of the Dawn, Improved Warding Flare, Corona of Light, domain spells). **Do not implement mechanics from memory or paste PHB text.**

Catalog row: `id: cleric-light`, `ruleset: dnd-5e-2024`, `implemented: false`, `contentSource: 'phb-gated'`. UI: selectable as a label only if product wants the name visible; **no automation**. Do not reuse 2014 `LIGHT_DOMAIN_UNLOCKS` or `wardingFlare` for 2024 Light — 2024 feature timing and text differ (subclass at 3, not 1).

If Marc later supplies a licensed content pack or user-authored summaries, fill mechanics under the same ids without changing the engine.

#### Trickery Domain — **PHB 2024, not in SRD 5.2**

Same gating. Expected generic hooks (when content exists): always-prepared list, Blessing of the Trickster-style choice, Invoke Duplicity as a Channel Divinity / concentration-like combat effect. Until then: stub.

#### War Domain — **PHB 2024, not in SRD 5.2**

Same gating. Expected hooks: always-prepared list, Guided Strike / War Priest as resource-or-choice mechanics, extra attack-adjacent features. Until then: stub.

### 7.5 Resources (2024 Cleric)

| Resource | Max | Recharge | Notes |
| --- | --- | --- | --- |
| Channel Divinity | Table 2 / 3 / 4 | Short: one; Long: all | Shared by Divine Spark, Turn, Preserve Life, … |
| Divine Intervention | 1 | Long rest, except Wish path | Mechanic overrides |
| (Thaumaturge extra cantrip) | — | — | Not a resource; modifies cantrip cap |
| Preserve Life pool | Derived 5 × level | Per Channel Divinity spend | Not a second daily resource |

Do not create 2014 Warding Flare on a 2024 Life Cleric.

### 7.6 UI impact (later milestones, not 2.4A)

- Level-up preview from engine tables
- Choice pickers: Divine Order, subclass, Blessed Strikes
- Features screen: generic resource pips from instances; Channel Divinity option list
- Spells screen: prepared cap from table; always-prepared locked
- Combat: optional helpers for Spark/Preserve Life — can lag class math

Creation: 2024 Cleric at 1 must prompt Divine Order. Subclass prompt at 3, not at 1.

### 7.7 What 2024 Cleric v1 can ship without

- Multiclass
- Feat catalog / Epic Boon automation
- Full Turn Undead condition engine
- Light / Trickery / War mechanics
- Port of 2014 Cleric onto the new catalog
- Guided character creator
- Any cloud/account work

---

## 8. Content licensing and source limitations

### 8.1 What may be sourced from SRD 5.2 (CC-BY-4.0)

[SRD 5.2](https://www.dndbeyond.com/srd) includes:

- Cleric class features listed in §7 (Spellcasting through Greater Divine Intervention)
- Cleric spell list
- **Life Domain** (Disciple of Life, Preserve Life, Blessed Healer, Supreme Healing, domain spell names)
- Shared rules needed for those features (conditions names, Bloodied, spell text that appears in SRD)

Required attribution (already used in spirit for 2014 spells):

> This work includes material from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License.

Do not add extra Wizards attribution beyond the licence terms.

2014 content already in-app uses SRD 5.1 / 5e-bits Cleric spells (CC-BY-4.0) for Adrik. Keep that attribution on 2014 spell text. Do not retag it as 5.2.

### 8.2 What must not be embedded

- **Light, Trickery, and War Domain** 2024 feature text, domain spell tables, and numbers from the Player’s Handbook
- 2024 PHB flavour, deity lore, and non-SRD spells
- Invented “close enough” mechanics for gated subclasses

The architecture still **names** those subclasses as product scope and leaves `implemented: false`.

### 8.3 User-provided / separately licensed material

A later content-pack shape (not in 2.4): JSON that fills a gated `SubclassDefinition` under the same engine types, loaded only for that ruleset, never mixed into 2014. Until then, players can use identity labels and manual notes — same as today’s non-Cleric classes.

### 8.4 Implementation rule

Code may store **ids, numeric tables, and SRD-derived summaries**. It must not paste PHB prose. Tests may use SRD numbers. Tests must not require PHB-only numbers.

---

## 9. Testing strategy

### 9.1 Layers

| Layer | What |
| --- | --- |
| Catalog fixtures | Frozen 2024 Cleric table + Life Domain grants; frozen 2014 Cleric/Light as adapter fixtures |
| Engine unit tests | `resolveFeatures`, `syncClassResources`, `spellcastingView`, `previewLevelUp`, `applyLevelUp` |
| Mechanic tests | Healing pipeline, Divine Spark dice, recharge-one, Divine Order grants |
| Ruleset isolation | Same helper names, different rows; no 2014 Destroy Undead on 2024; no 2024 prepared table on Adrik |
| Character compatibility | `parseCharacter` / `migrateCharacter` / `createDefaultAdrik` |
| Backup / restore | Library export/import still round-trips Adrik and a 2024 Cleric fixture |
| UI (later) | Choice pickers, resource pips; Playwright not required in early engine milestones |

### 9.2 Must-cover cases

**Progression 1–20.** For 2024 Cleric, snapshot each level: feature ids, CD max, cantrips, prepared cap, slot row, ASI vs Epic Boon. Loop `for (level = 1; level <= 20)`.

**Feature grants.** Automatic at the right level; not before. Improvement features do not appear without the base choice.

**Choices.** Divine Order Protector vs Thaumaturge (cantrip cap differs). Blessed Strikes choice changes level-14 improvement. Subclass null until 3; Life Domain spells appear at 3/5/7/9.

**Resources.** CD max 0 at 1, 2 at 2, 3 at 6, 4 at 18. Short rest: used 2→1 (not 0). Long rest: used → 0. Ability-mod and table maxes. Do not instantiate Warding Flare on Life Domain.

**Spellcasting.** Prepared cap 4 at 1 with Wis 18 (proves **not** 1+4=5 2014 math). Domain spells extra. 2014 Adrik Wis 18 level 5 prepared remains **9**.

**Level-up.** Preview does not mutate. Apply writes history, HP, slots, resources, `identity.level` and `classes[0].levels`. Manual class (Rogue 2014) still gets no Cleric slots.

**Ruleset isolation.** `classDefinition('cleric', 2024)` ≠ 2014 row. 2024 sheet cannot use `featuresGainedAtLevel` strings (Destroy Undead, Improved Warding Flare at 6). 2014 sheet cannot use Sear Undead or Divine Order.

**Adrik regression.** Level 5, 38 HP, AC override 18, Wis 18, flare max 4, channel max 1, domain spells locked, 5→6 channel max 2 and 3rd-level slots 3. Backup merge/replace still works. `DATA_VERSION` still 3 unless a bump is approved.

**Backup.** 2024 Cleric with `classes[].choices` round-trips. Old backups without new optional fields still parse.

### 9.3 Highest-value edge cases

1. Level 1 2024 Cleric: no subclass, no Channel Divinity, Divine Order pending.
2. Level 2→3: subclass required for Life automation; spells always prepared at 3.
3. Short rest with 0 used and with 1 used (restore one, not below 0).
4. Thaumaturge cantrip cap vs Protector (armour training only).
5. Prepared list counting: always-prepared ids excluded from cap (today Light uses `isDomainSpellId` — generalise).
6. 2024 Cleric with `identity.level` 5 but empty `classes[]` (legacy-shaped) — migrate/fill without applying 2014 Light domain.
7. Dual-write: spending Channel Divinity via adapter keeps dedicated field and instance in sync if both exist.
8. `implemented: false` subclass selected as a label: no invented features, no crash.
9. Epic Boon at 19, not ASI; 2014 still ASI at 19.
10. Wish cooldown: long rests decrement DI lockout without resetting other resources incorrectly.

### 9.4 Regression suite for Adrik (gate every engine PR)

Reuse and extend `progression.test.ts`, `classCatalog.test.ts`, `ruleset.test.ts`, defaults tests, backup tests. Add an explicit `adrik2014.regression.test.ts` snapshot of resolved 2014 Light Cleric view so 2024 work cannot retune his math.

---

## 10. Recommended implementation milestones

Do **not** start these until this report is approved. Do **not** treat them as 2.4A work.

Suggested sequence (2.4B–2.4H). Storage, native Android, accounts, and Adrik-table stay out of every slice.

### 2.4B — Shared progression and feature foundations

| | |
| --- | --- |
| **Scope** | Widen catalog types (`FeatureDefinition`, `ClassLevelRow`, `ChoiceDefinition`). Resolver: granted features for a `CharacterState` + ruleset. Empty 2024 catalog still empty of *content*, but types can hold a Cleric. Keep 2014 catalog behaviour identical. |
| **Depends on** | Approval of this report |
| **Deliverables** | Types + `resolveFeatures` + tests with **fixtures** (not shipped 2024 content if preferred: tests may use a local fixture object). No UI. No schema bump. |
| **Tests** | Feature grant by level; subclass gate; ruleset keying; Adrik resolve still sees 2014 Light names if wired, or skip 2014 port and only test fixtures |
| **Out of scope** | Resources, spellcasting math, Cleric fill, UI, DATA_VERSION, Adrik changes |

### 2.4C — Resource and choice systems

| | |
| --- | --- |
| **Scope** | `ResourceDefinition` + `ResourceRechargePolicy` including `short: 'one'`. `syncClassResources`. Choice persistence using existing `classes[].choices`. Adapter for dedicated Channel/Flare **read path**. |
| **Depends on** | 2.4B |
| **Deliverables** | Resource instances; rest helpers that consume policy; tests for table/ability-mod/proficiency/fixed maxes |
| **Tests** | Short-rest-one; long-rest-all; clamp used; 2014 `applyShortRest` Channel still all-restore for Adrik |
| **Out of scope** | 2024 Cleric content; generalising FeaturesScreen; removing dedicated fields |

### 2.4D — Spellcasting foundations

| | |
| --- | --- |
| **Scope** | `SpellcastingDefinition` dispatcher: `mod-plus-level` vs `table` vs `known` vs `spellbook` vs `pact` (pact types + tests with fixtures; no Warlock content). Shared slot table registry. Always-prepared ids. Cantrip caps. |
| **Depends on** | 2.4B (2.4C optional but recommended first so CD is not special-cased again) |
| **Deliverables** | `spellcastingView`; `preparedSpellLimit` routes by definition; 2014 Cleric still `mod-plus-level` |
| **Tests** | 2014 Adrik prepared 9; fixture 2024 table cap 4 at level 1 Wis 18; fighter 0; pact fixture does not fill `spellSlots[9]` |
| **Out of scope** | 2024 spell list JSON dump beyond what tests need; Wizard book UI; multiclass slot combiner |

### 2.4E — 2024 Cleric class body (SRD) without gated subclasses

| | |
| --- | --- |
| **Scope** | Fill `classDefinition('cleric', 2024)` levels 1–20, Divine Order, Channel Divinity (Spark, Turn), Sear Undead, Blessed Strikes, DI, Epic Boon, Greater DI. Spell list from SRD 5.2. `implemented: true` for the **class**. Life Domain may ship here or in 2.4F. |
| **Depends on** | 2.4B–D |
| **Deliverables** | Catalog rows; level-up preview/apply for 2024 Cleric; attribution; limitation note **clears** for 2024 Cleric only |
| **Tests** | Full 1–20 snapshot; Divine Order both options; recharge-one; no Destroy Undead; no Flare; Adrik unchanged |
| **Out of scope** | Light/Trickery/War mechanics; 2014 rewrite; feat catalog; character creator |

### 2.4F — Life Domain (SRD) + subclass hooks

| | |
| --- | --- |
| **Scope** | Life Domain spells, Disciple of Life, Preserve Life, Blessed Healer, Supreme Healing. Healing pipeline mechanics. Subclass at 3. |
| **Depends on** | 2.4E |
| **Deliverables** | `cleric-life` 2024 `implemented: true`; heal helpers; tests |
| **Tests** | Always-prepared vs cap; Preserve Life pool 5×level; Supreme Healing max dice; 2014 Light not affected |
| **Out of scope** | Other domains; full combat automation for Turn Undead |

### 2.4G — Content-gated Light / Trickery / War stubs

| | |
| --- | --- |
| **Scope** | Catalog stubs, `contentSource: 'phb-gated'`, `implemented: false`. Optional UI copy: “Subclass rules not in this version.” No PHB numbers. |
| **Depends on** | 2.4E |
| **Deliverables** | Four names visible; selecting them does not crash and does not grant fake features |
| **Tests** | Stub selection; no 2014 Light unlocks on 2024 Light label |
| **Out of scope** | Implementing those domains |

### 2.4H — Regression, compatibility, dual-write hardening

| | |
| --- | --- |
| **Scope** | Adrik snapshot tests; backup round-trip of 2024 Cleric; `migrateCharacter` for optional fields; Features/Combat pips via adapter; documentation (`CLASS-SYSTEM.md` update, PROJECT_STATUS). |
| **Depends on** | 2.4E (and 2.4F if Life shipped) |
| **Deliverables** | Green Adrik + 2024 Life fixtures; no DATA_VERSION bump unless required by approved schema adds |
| **Tests** | §9.4 suite; library backup formatVersion still 1 |
| **Out of scope** | Removing `wardingFlare` / `channelDivinity`; native storage changes; 2.5+ classes |

### Alternative sequencing

If review wants a thinner first code drop: merge 2.4B+C types without a public 2024 Cleric row, then 2.4E. Do **not** implement 2024 Cleric before resources and spellcasting dispatch exist — that would recreate `progression.ts` special cases.

**Explicitly not a milestone in this series:** twelve classes, multiclass, feat engine, cloud, Adrik-table, 2014→2024 conversion, deleting dedicated Cleric fields.

---

## 11. Risks and unresolved decisions

### 11.1 Risks

| Risk | Mitigation |
| --- | --- |
| 2024 Cleric implemented by copying 2014 helpers | Dispatcher tests that fail if Wis 18 level 1 prepared cap is 5 |
| Gated subclasses implemented from memory | Stubs only; licence section; no numbers in tests for those domains |
| Channel Divinity dual-write drifts | Single `spendResource('channel-divinity')` used by UI |
| Engine used on Adrik accidentally | Route by `record.ruleset` + `implemented` flags; Adrik snapshot CI |
| Mechanic registry becomes a kitchen sink | New `MechanicId` requires a test and a one-line justification in the PR |
| 2024 spell list silently uses 2014 JSON | Separate modules; attribution strings differ |
| `hasAsiAtLevel` applied to 2024 | Class row flags only |
| Short-rest-one implemented only for Cleric | Policy on `ResourceDefinition`, tested with a non-Cleric fixture |
| Scope creep into Wizard/Warlock | Fixtures for spellbook/pact in 2.4D tests; no catalog fill |

### 11.2 Unresolved decisions (need product/architecture sign-off)

1. **Where resource instances live:** new `classResources[]` vs tagged `customResources`. Recommendation: **new `classResources[]`** so player-defined resources stay untouched; dual-write dedicated fields for UI. This is an optional field; parse default `[]`.
2. **Whether 2.4E includes Life Domain or waits for 2.4F.** Recommendation: **Life in 2.4F** so the class body can ship and be reviewed without healing-pipeline work. Acceptable to merge if review wants one Cleric drop.
3. **2024 Light/Trickery/War names in the picker** while `implemented: false`. Recommendation: **show names, block automation**, same as today’s stub 2014 domains.
4. **DATA_VERSION 3 vs 4** when adding `classResources`. Recommendation: **stay on 3** with optional field + parse default; bump only on dedicated-field removal.
5. **2014 Cleric port onto the engine.** Recommendation: **not in 2.4**. Keep current functions as the 2014 adapter. A later 2.4I/2.5 could port Light Domain 2014 without changing Adrik’s stored numbers.
6. **FeaturesScreen rewrite vs dual-write.** Recommendation: dual-write Channel Divinity first; generic pips in 2.4H or a UI milestone.
7. **Content pack format** for PHB-gated subclasses. Defer; do not design a marketplace.
8. **Combat helpers** (Divine Spark roll, Preserve Life splitter). v1 may be pips + notes; helpers are not required to call the class “implemented” for **level-up and resources**, but Life Domain healing mechanics should be tested even if the combat UI is minimal.
9. **Cantrip replacement on level-up** — auto UI vs notes only. Recommendation: notes + editable known-cantrip list in the spells screen; no forced prompt in v1.
10. **Nested Thaumaturge skill choice** (Arcana vs Religion) vs a single combined option id. Recommendation: two option ids under Divine Order (`thaumaturge-arcana`, `thaumaturge-religion`) to avoid nested pickers in v1.

### 11.3 Explicit non-goals (until asked)

- Application code in 2.4A (this document only)
- Schema migration now
- Adrik-table changes
- Accounts, cloud, campaigns, SQLite, IndexedDB
- Twelve-class implementation
- Silent 2014→2024 conversion
- Beginning 2.4B before approval

---

## Appendix A — Current class-specific assumption map

| Location | Assumption |
| --- | --- |
| `calculations.ts` `CLERIC_SLOTS` | 2014 full-caster table named for Cleric |
| `channelDivinityMax` / `wardingFlareMax` | 2014 CD 1/2/3; Flare = Wis mod |
| `clericCantripsKnown` | 2014 3/4/5 |
| `destroyUndeadCr` | 2014 Destroy Undead |
| `hasAsiAtLevel` | ASI at 19 |
| `preparedSpellLimit` | 2014 mod+level; Light domain exclusion via `isDomainSpellId` |
| `progression.ts` `featuresGainedAtLevel` | 2014 Light Cleric copy |
| `previewLevelUp` / `applyLevelUp` | `isCleric` vs manual |
| `resources.ts` `applyShortRest` | CD used = 0 (all) |
| `spellLibrary.ts` `LIGHT_DOMAIN_UNLOCKS` | 2014 Light spells at 1/3/5/7/9 |
| `identity.ts` | Name fallbacks for 2014 Cleric/Light |
| `FeaturesScreen` / `CombatScreen` | Dedicated Flare/Channel UI |
| `classCatalog.ts` | 2024 empty; 2014 Cleric `subclassLevel: 1` |
| `CharacterState` | `wardingFlare`, `channelDivinity`, single `hitDice.die` |

## Appendix B — SRD 5.2 attribution reminder

Implementation milestones that ship 2024 Cleric or Life Domain text/tables must include the SRD 5.2 CC-BY-4.0 attribution in the app’s legal/content note (alongside the existing 2014 spell attribution). This investigation did not add that string to the product.

---

*End of Milestone 2.4A report. Stop for architectural review. Do not begin 2.4B.*
