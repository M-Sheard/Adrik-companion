# Adrik Companion — Milestone 2.7A investigation

Remaining 2014 Player’s Handbook classes and subclasses after Barbarian and Monk shipped. **Investigation only. No application code, schema, UI, tests, or Adrik-table changes.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `df119cb` (Milestone 2.6B SHA pointer) |
| Investigation commit | `INVESTIGATION_HASH` |
| Related | [2.6B Barbarian and Monk](ADRIK-COMPANION-MILESTONE-2.6B-REPORT.md), [2.6A remaining-class investigation](ADRIK-COMPANION-MILESTONE-2.6A-INVESTIGATION.md), [2.5 Fighter and Rogue](ADRIK-COMPANION-MILESTONE-2.5-REPORT.md), [2.4C-B spellcasting foundations](ADRIK-COMPANION-MILESTONE-2.4C-B-REPORT.md), [2.4C-A3 spell selection policy](ADRIK-COMPANION-MILESTONE-2.4C-A3-SPELL-SELECTION-POLICY.md) |
| Scope | 2014 PHB baseline. No 2024 classes. No multiclassing. No generic scripting. |

---

## Recommendation in one page

The class engine does **not** need a rewrite. Five 2014 classes already run on `resolveClassAutomation` → `engine`. What remains is **seven PHB classes**, all casters, and a short list of **additive** foundations.

2.6B closed the martial gaps that 2.6A named: Unarmoured Defence AC, unlimited Rage, Ki, Martial Arts / Rage scaling readouts. Those must not be reopened.

The remaining work is gated by **spellcasting collections**, not by progression or resources:

| Next honest class | Why this next | What it must not include |
| --- | --- | --- |
| **Paladin + Oath of Devotion** | Same live Cleric path: class-list, prepare, replace-all on long rest, always-prepared oath spells, Channel Divinity. First use of the existing half-caster table. | 2024 replace-one. Cleric spell JSON. Ancients/Vengeance in the same drop. |
| **Druid + Circle of the Land** | Second prepared class-list caster. Wild Shape as **uses + text**, including unlimited at 20. | Moon form combat. |
| **Ranger + Hunter** | Smallest **known** caster. Opens `knownSpellIds`. | Beast Master companion. |
| Later | Bard, Wizard, Sorcerer, Warlock | Magical Secrets any-list, spellbook, Font of Magic slot conversion, Pact Magic sheet field |

Do not implement every PHB subclass. Store-only stubs remain the contract (Champion, Assassin, Totem, Shadow, Four Elements already prove this).

**Recommended Milestone 2.7B:** 2014 Paladin 1–20 + Oath of Devotion. Promote `half-caster-2014` to production. Paladin spell list (not the Cleric list). Lay on Hands as a typed resource maximum. Filter the Spells tab by engine `listId`. No `DATA_VERSION` bump if Paladin only uses `preparedSpellIds` and `classResourceUsage`.

---

## 1. Current implementation inventory

### 1.1 How “implemented” is decided

A class or subclass is **fully implemented** only when all of these are true:

1. A production `ClassEngineDefinition` / subclass with `origin: 'production'` and `implemented: true`.
2. `engineDefinitionFor(id, ruleset)` returns it for `dnd-5e-2014`.
3. `resolveClassAutomation` is `engine` for a matching sheet.
4. 1–20 features, resources, and required choices actually resolve.

Catalog `implemented: true` is a **pointer** to that engine row. A catalog stub with `implemented: false` is **catalogue-only**. Architecture fixtures (`origin: 'architecture-fixture'`) never dispatch.

2024 class catalog is empty. 2024 sheets are `none`.

### 1.2 Fully implemented (production engine)

| Class | Subclass | Hit die | Subclass level | Distinctive live behaviour |
| --- | --- | --- | --- | --- |
| Cleric | Light Domain | d8 | 1 | Full caster, class-list prepare, long-rest replace-all, domain always-prepared, Channel Divinity, Warding Flare |
| Fighter | Battle Master | d10 | 3 | Fighting Style, Second Wind, Action Surge, Extra Attack, Indomitable, superiority dice and maneuvers |
| Rogue | Thief | d8 | 3 | Expertise, Sneak Attack dice display, Cunning Action through 20, Stroke of Luck |
| Barbarian | Path of the Berserker | d12 | 3 | Rage uses, unlimited Rage at 20, Rage damage readout, Unarmoured Defence 10+Dex+Con, Berserker features as text |
| Monk | Way of the Open Hand | d8 | 3 | Ki = level, short-rest Ki, Martial Arts die, Unarmoured Defence 10+Dex+Wis (no shield extras), Open Hand Technique described not resolved |

These five are the only classes `productionClassDefinitions()` returns.

### 1.3 Catalogue-listed, not implemented (store-only on an implemented class)

Selectable at creation. Stored on `classes[0].subclassId`. **Grant no automated subclass features.**

| Parent class | Subclass ids | Honest status |
| --- | --- | --- |
| Cleric | Knowledge, Life, Nature, Tempest, Trickery, War | Domain name stored. No domain spells, no Channel options. |
| Fighter | Champion, Eldritch Knight | Named. EK has **no** third-caster spellcasting. |
| Rogue | Assassin, Arcane Trickster | Named. AT has **no** spellcasting. |
| Barbarian | Path of the Totem Warrior | Named. No spirit choices. |
| Monk | Way of Shadow, Way of the Four Elements | Named. No ki-spell list, no disciplines. |

### 1.4 Remaining 2014 PHB classes (catalogue-only, dispatcher `none`)

| Class | Catalog id | Spellcasting stub | Subclass level | Catalog subclasses (all `implemented: false`) |
| --- | --- | --- | --- | --- |
| Bard | `bard` | full / known / Cha | 3 | Lore, Valor |
| Druid | `druid` | full / prepared / Wis | 2 | Land, Moon |
| Paladin | `paladin` | half / prepared / Cha | 3 | Devotion, Ancients, Vengeance |
| Ranger | `ranger` | half / known / Wis | 3 | Hunter, Beast Master |
| Sorcerer | `sorcerer` | full / known / Cha | **1** | Draconic Bloodline, Wild Magic |
| Warlock | `warlock` | pact / pact / Cha | **1** | Archfey, Fiend, Great Old One |
| Wizard | `wizard` | full / prepared / Int | 2 | Eight PHB schools |

Wizard is a remaining 2014 PHB class even though the 2.7A brief listed the six non-Wizard casters first. It belongs in this inventory.

Creation already lists all twelve 2014 classes. Unimplemented rows are labelled “not automated”. 2024 creation is Custom / Homebrew only.

### 1.5 Partial / legacy support that can affect later work

| Item | Status | Risk if ignored |
| --- | --- | --- |
| `preparedSpellIds` / `knownCantripIds` / `spellSlots` | Live for Cleric | Paladin/Druid can reuse. Bard/Ranger/Sorcerer/Warlock **cannot** honestly reuse prepared ids as a known list. |
| `classResourceUsage` | Canonical used-counts | Do not add `rage`/`ki`/`layOnHands` dedicated fields. Rage and Ki already live here. |
| Dedicated `channelDivinity` / `wardingFlare` | Schema leftovers, zeroed for engine Clerics | Paladin Channel Divinity must use `classResourceUsage`, same as Cleric. |
| Spell library | SRD Cleric JSON + `customLibrarySpells` | Spells tab still lists **all** Cleric SRD spells. `listId` exists on the engine view and is **not** used as a picker filter. Paladin must not prepare Cleric spells. |
| `isCleric` / `isLightDomain` | Still in identity helpers | New casters must go through the engine view, not Cleric-named branches. |
| `full-caster-2014` | Production slot table | Cleric uses it. Bard/Druid/Sorcerer/Wizard can share numbers. |
| `half-caster-2014` / `third-caster-2014` / `pact-2014` | **Architecture-fixture origin** | Numbers exist. Production Paladin/Ranger/EK/Warlock must promote the 2014 tables they need. |
| Unarmoured Defence AC | Live, mechanic-driven | Draconic Bloodline is **13 + Dex**, not 10+Dex+ability. Do not fake it as Monk/Barbarian UD. |
| Unlimited resources | Live (Rage 20) | Archdruid Wild Shape and similar can reuse `{ kind: 'unlimited' }`. |
| Scaling readouts | Rage damage, Martial Arts die, Unarmoured Movement, Sneak Attack, Destroy Undead | Bardic Inspiration die and Lay on Hands pool size should use this, not new hardcoded panels. |
| Fighting Style choice | Fighter production options | Paladin and Ranger should **reuse option ids** where the PHB options match, not copy-paste a second list. Paladin’s 2014 list is Defense, Dueling, Great Weapon Fighting, Protection. Ranger’s is Archery, Defense, Dueling, Two-Weapon Fighting. |
| Registered but inert mechanics | `pact-magic`, `arcane-recovery` named in `mechanics.ts` | Names exist. Handlers do not run. Warlock/Wizard still need real slot writes, not a mechanic-id tick. |
| Expertise | Rogue | Bard Expertise at 3 and 10 can reuse `pickByMinLevel` + skill-proficiency requirements. |
| Extra Attack mechanic | Fighter, Barbarian, Monk, Battle Master Valor later | Display-only. Reuse. |
| `DATA_VERSION` 3 | Unchanged through 2.6B | Bump only when adding required sheet fields (`knownSpellIds`, `spellbookIds`, pact usage). |
| Architecture fixtures | Tests only | Never register them in `engineDefinitionFor`. |

### 1.6 What the live engine already gives a new class for free

1–20 rows, ASI events, Features text, subclass at `subclassLevel`, choices including growing `pickByMinLevel`, resources (fixed, ability-mod, proficiency, class-level, table, **unlimited**), rest via `applyCharacterRest`, Combat pips, creation lists, backup/restore, `CharacterRecord.ruleset` gating.

Playable still means: features listed, resources tracked, required choices presented, spell caps/slots if any, distinctive numbers displayed. It does **not** mean the app rolls attacks, applies smite damage, or runs Wild Shape combat.

---

## 2. Remaining 2014 PHB class and subclass inventory

Complexity is relative to **Fighter + Battle Master ≈ 3**.

### 2.1 Paladin

| | |
| --- | --- |
| Hit die / saves | d10; Wisdom, Charisma |
| Subclass | 3rd (Sacred Oath) |
| Core 1–20 | Divine Sense, Lay on Hands (HP pool = 5 × Paladin level), Fighting Style, Spellcasting from 2nd, Divine Smite (spend ordinary slots; display), Divine Health, Extra Attack, Aura of Protection, Aura of Courage, Improved Divine Smite, Cleansing Touch (Cha-mod uses) |
| Resources | Lay on Hands pool; Cleansing Touch; oath Channel Divinity (short rest). Divine Sense is 1 + Cha, long rest, or can stay text. |
| Spellcasting | `half-caster-2014` from **level 2** (not 1). Class-list. Cha. Preparation `ability-plus-level` with **halved** class level, minimum 1. **2014 PHB: change the whole prepared list after a long rest** (same as Cleric). No cantrips. Oath spells = `alwaysPreparedSpells`. `FIXTURE_PALADIN_2014` already declares this exact shape — production should copy it, not the 2024 Paladin fixture (table cap + replace-one). |
| Creation | Subclass required at 3. Fighting Style at 2. |
| UI | Existing prepare window. Lay on Hands is a **pool of hit points**, not a 1-use pip. Do not render 100 Combat pips at level 20; spend-an-amount UI or a compact remaining/max readout. Spells tab **must filter by `listId: paladin`**. |
| Shared systems | Channel Divinity pattern (**Paladin is 1 use / short rest from 3rd**, not Cleric’s 1/2/3 table), Fighting Style choice UI with the **2014 Paladin subset** (Defense, Dueling, Great Weapon Fighting, Protection — not Archery or Two-Weapon Fighting), Extra Attack, always-prepared grants, long-rest prepare lock |

**Oath of Devotion** — Channel Divinity (Sacred Weapon, Turn the Unholy), oath spell list, Aura of Devotion, Purity of Spirit, Holy Nimbus. **Medium.** Best first oath.

**Oath of the Ancients / Vengeance** — same shape. Store in 2.7B. Implement later as small drops.

**Gap unique to Paladin:** `ResourceMaxSpec` has no `class-level-times` (Lay on Hands = level × 5). Prefer a tiny typed extension over a Paladin-only function. Do not invent a dedicated `layOnHands` sheet field.

**Do not import 2024 Paladin replace-one.** A3 documented 2024 Paladin/Ranger as replace-one. 2014 Paladin is replace-all after a long rest.

### 2.2 Druid

| | |
| --- | --- |
| Hit die / saves | d8; Intelligence, Wisdom |
| Subclass | **2nd** (Druid Circle) — creation already supports subclassLevel ≠ 1 or 3 |
| Core 1–20 | Full caster, class-list prepared (Wis + level), rituals, Wild Shape (2/short rest; CR/swim/fly by level), Timeless Body, Beast Spells, Archdruid (unlimited Wild Shape) |
| Resources | Wild Shape: fixed 2, short rest; unlimited at 20 (reuse Rage’s unlimited pattern). |
| Spellcasting | Same architecture as 2014 Cleric. Needs a **Druid list**, not Cleric JSON. |
| Distinctive | Wild Shape forms. Natural Recovery (Land) restores slot levels — same family as Arcane Recovery. |

**Circle of the Land** — land-type choice, always-prepared circle spells, Natural Recovery, Land’s Stride, Nature’s Ward, Nature’s Sanctuary. **Medium** if Wild Shape is uses + limitation text (no form library).

**Circle of the Moon** — Combat Wild Shape, Circle Forms, Elemental Wild Shape. **High.** Form HP and beast stat blocks are a new subsystem. Store-only until a later dedicated drop.

Druid is the second prepared class-list caster. It should follow Paladin so list filtering and non-Cleric JSON exist, but it must not wait on known spells.

### 2.3 Ranger

| | |
| --- | --- |
| Hit die / saves | d10; Strength, Dexterity |
| Subclass | 3rd |
| Core 1–20 | Favored Enemy, Natural Explorer, Fighting Style, **known** half-caster from 2nd, Primeval Awareness (spend a slot), Extra Attack, Land’s Stride, Hide in Plain Sight, Vanish, Feral Senses, Foe Slayer |
| Spellcasting | `half-caster-2014`, `collection: known`, `preparation: none`, no cantrips, `spellsKnown` table. 2014 replaces one known spell when **gaining a Ranger level**. That is **not** `PreparationChange`. |
| Creation | Favored Enemy and terrain are choices. Subclass at 3. |

**Hunter** — exclusive choice groups at 3, 7, 11, 15. **Medium** once known spells exist. First Ranger subclass.

**Beast Master** — companion creature, action economy, HP. **High.** Defer.

Ranger is blocked on `knownSpellIds`. It is the smallest known caster and should open that field.

### 2.4 Bard

| | |
| --- | --- |
| Hit die / saves | d8; Dexterity, Charisma |
| Subclass | 3rd |
| Core 1–20 | Full **known** caster, rituals if known, Bardic Inspiration (Cha-mod uses; die d6→d12; long rest, then short rest from 5th Font of Inspiration), Jack of All Trades, Song of Rest, Expertise at 3 and 10, Magical Secrets at 10/14/20 (Lore also at 6), Countercharm |
| Spellcasting | `full-caster-2014`, known, cantrip table 2/3/4. Known-list replacement on class level. |
| Distinctive | Jack of All Trades (half proficiency on non-proficient checks — calculations hook like Expertise). Magical Secrets (any class list). Font of Inspiration flips Inspiration recharge at 5. |

**College of Valor** — armour/weapons, Combat Inspiration, Extra Attack, Battle Magic. **Medium-high** after known spells. Martial extras are already modelled.

**College of Lore** — extra skills, Cutting Words, extra Magical Secrets at 6. **High** because Magical Secrets is the hard part.

Do not start Bard before `knownSpellIds`. Magical Secrets must not silently offer the Cleric list. Honest v1: class feature text plus a note that extra known spells from other lists are recorded on the sheet, not picked from a universal library.

### 2.5 Sorcerer

| | |
| --- | --- |
| Hit die / saves | d6; Constitution, Charisma |
| Subclass | **1st** |
| Core 1–20 | Full known caster, Font of Magic (sorcery points = level from 2nd), Metamagic (2, then 3, then 4 options), Sorcerous Restoration |
| Spellcasting | `full-caster-2014`, known, cantrips 4/5/6. |
| Distinctive | **Flexible Casting** converts SP ↔ spell slots. That mutates `spellSlots` **and** a resource. Metamagic is a growing choice list with SP costs. |

**Draconic Bloodline** — ancestor choice, extra HP, **13 + Dex** unarmoured (not current UD), Elemental Affinity, wings, presence. **Medium** after known spells. Needs a UD `base` param, not a class-name branch.

**Wild Magic** — d100 surge table, Tides of Chaos. **High.** Defer the surge table.

Do not treat Font of Magic as “another Ki pip.” Slot conversion is the real gap.

### 2.6 Warlock

| | |
| --- | --- |
| Hit die / saves | d8; Wisdom, Charisma |
| Subclass | **1st** |
| Core 1–20 | Pact Magic, Eldritch Invocations (`pickByMinLevel` + large catalog with prerequisites), Pact Boon at 3 (Chain / Blade / Tome), Mystic Arcanum 11/13/15/17, Eldritch Master |
| Spellcasting | `pact-2014` snapshot `{ slotLevel, count }` is the correct model. Known warlock spells. Pact slots recharge on **short** rest. Must **not** be written into ordinary 1–9 `spellSlots` rows (a level-5 Warlock has two 3rd-level slots, not a full-caster pyramid). |
| UI | Pact pips (count at current slot level). Invocation picker. Combat must not show empty 1st–9th Cleric-style slots as the Warlock’s casting. |

**The Fiend** — expanded spells (added to the warlock list in 2014, not always-prepared), Dark One’s Blessing, Dark One’s Own Luck, Fiendish Resilience, Hurl Through Hell. Best first patron once Pact Magic exists.

**Archfey / Great Old One** — same shape. Store in the first Warlock drop.

Warlock is the largest remaining **architecture** class: pact storage + invocation catalog + known spells. Last of the nine.

### 2.7 Wizard (remaining PHB class)

| | |
| --- | --- |
| Hit die / saves | d6; Intelligence, Wisdom |
| Subclass | 2nd |
| Core 1–20 | Spellbook, prepare Int + Wizard level **from the book**, rituals from the book, Arcane Recovery, cantrips 3/4/5, Spell Mastery, Signature Spells |
| Spellcasting | `full-caster-2014`, `collection: spellbook`, prepare ability-plus-level, replace-all on long rest, `ritual: book`. Needs `spellbookIds` plus `preparedSpellIds` as a subset. |
| Distinctive | Arcane Recovery restores slot levels (writes `spellSlots[].used`). |

**School of Evocation** — Sculpt Spells, Potent Cantrip, Empowered Evocation, Overchannel. Best first school.

Other PHB schools stay store-only until the book exists. Divination Portent and Abjuration Arcane Ward are distinctive toys, not required with the class body.

### 2.8 Additional PHB subclasses on classes that already dispatch

These are **not** remaining classes. They are the PHB baseline still missing on Cleric, Fighter, Rogue, Barbarian, and Monk.

| Subclass | Shared mechanics that make it straightforward | Still hard |
| --- | --- | --- |
| **Champion** | Feature text, extra Fighting Style (reuse choice), Improved Critical as display | None |
| **Assassin** | Feature text only | None |
| **Life Domain** | `alwaysPreparedSpells`, `heal-bonus-on-spell` already registered, Channel option, Preserve Life as a spend | Needs Life domain spell ids in the Cleric list (already in SRD) |
| Other Cleric domains | Same domain pattern as Light | Several want unique Channel UI; Trickery/War have more moving parts |
| **Oath of Ancients / Vengeance** | Same as Devotion once Paladin exists | Separate oath lists |
| **Totem Warrior** | Choice groups at 3/6/14 | Three exclusive spirit lists |
| **Way of Shadow** | Ki pool exists | Ki-cost spell display |
| **Four Elements** | Ki pool exists | Discipline catalog — defer |
| **Eldritch Knight / Arcane Trickster** | Parent class exists | Third-caster table + mixed known/prepared. Explicitly deferred in 2.5. |

PHB baseline vs later books: this investigation does not schedule Xanathar’s, Tasha’s, or Sword Coast subclasses (Storm Herald, Drunken Master, Forge Domain, Hexblade, etc.). Those are optional future expansion after the PHB nine are honest.

### 2.9 Comparison

| Class / first subclass | Complexity | Engine gaps | Dependencies | Effort | Proposed batch |
| --- | --- | --- | --- | --- | --- |
| Paladin + Devotion | Medium | Half-caster production; Paladin list; Lay on Hands formula; listId filter | Cleric prepare path | 3 | **2.7B** |
| Druid + Land (Wild Shape uses) | Medium | Druid list; unlimited Wild Shape at 20 | Paladin/Cleric list pattern | 3 | **2.7C** |
| Moon | High | Form combat | Druid body | 5 | Defer |
| Ranger + Hunter | Medium-high | `knownSpellIds`; Ranger list; known-list replace-one on level | Half-caster production | 3.5 | **2.7D** |
| Beast Master | High | Companion | Ranger body | 5 | Defer |
| Bard + Valor | High | Known spells; Inspiration die; Jack of All Trades; Magical Secrets honesty | Known-spell field | 4 | **2.7E** |
| Lore | High | Extra Magical Secrets | Bard body + other lists | 3 | Later |
| Wizard + Evocation | High | `spellbookIds`; Arcane Recovery | Full-caster list pattern | 4 | **2.7F** |
| Sorcerer + Draconic | High | Known spells; SP ↔ slots; 13+Dex AC | Known-spell field | 5 | **2.7G** |
| Wild Magic | High | Surge table | Sorcerer body | 3 | Defer |
| Warlock + Fiend | High | Pact sheet field; invocations; known spells | Schema discussion | 5 | **2.7H** |
| Champion / Assassin / Life | Low–medium | Almost none / domain spells | Parent class (done) | 1–2 | Opportunistic |
| EK / Arcane Trickster | High | Third-caster + mixed lists | Wizard/Warlock patterns | 4 | Defer |

---

## 3. Shared mechanics and architectural gaps

### 3.1 Closed by 2.6B (do not rebuild)

- Unarmoured Defence from mechanic `abilities` (Barbarian Con, Monk Wis; shields; AC override).
- `{ kind: 'unlimited' }` resources and Features/Combat “Unlimited” copy.
- `scalingReadoutsFromFeatures` for declared tables.
- Rage and Ki on `classResourceUsage`.

### 3.2 Must open with the first remaining class (Paladin)

1. **Promote `half-caster-2014` to production origin.** Numbers already live in `slotTables.ts`.
2. **Class spell lists as data**, parallel to `srdClericSpells.json`, keyed by engine `listId`.
3. **Spells tab filter by `listId`.** Today `allLibrarySpells()` is the Cleric SRD plus custom spells. Without a filter, a Paladin would be offered Cleric spells. This is the highest-risk UI gap in 2.7B.
4. **Lay on Hands maximum** (`class level × 5`). Small `ResourceMaxSpec` extension.
5. Keep 2014 Paladin `preparationChange: replace all on long rest`. Do not use 2024 replace-one.

No `knownSpellIds`. No pact field. No `DATA_VERSION` bump if those two stay unused.

### 3.3 Additive sheet fields (later; likely `DATA_VERSION` 4)

| Field | Classes | Why not `preparedSpellIds` |
| --- | --- | --- |
| `knownSpellIds` | Ranger, Bard, Sorcerer, Warlock | Known list is not a prepare cap. Replacement is on class level, not long rest. |
| `spellbookIds` | Wizard | Prepared ids must be a subset of the book. |
| Pact usage | Warlock | `{ slotLevel, count, used }` (or equivalent). Do not smash into `spellSlots[1]`–`[9]`. |

2.4C-A3 already separated **known-list replacement** from `PreparationChange`. Honour that.

Optional fields with parse defaults can avoid a bump if Marc prefers to stay on version 3 (same rule as `classResourceUsage`). That is an approval item, not a decision this investigation makes.

### 3.4 Cannot represent cleanly today (typed extensions, not a scripting framework)

| Gap | First class that needs it | Recommended shape |
| --- | --- | --- |
| Pact Magic vs ordinary slots | Warlock | Pact table (exists) + sheet usage field. Combat/Spells render pact snapshot, not 1–9 pyramids. |
| Known vs prepared | Ranger | New id list + known-list replace-one on class level. |
| Spellbook vs prepared | Wizard | `spellbookIds` + existing prepare UI restricted to the book. |
| Wild Shape transformations | Moon (not Land v1) | Defer forms. Land v1: uses + CR/speed text. |
| Font of Magic conversion | Sorcerer | Explicit slot-create / slot-burn helpers writing `spellSlots` and SP. Not a generic “resource script.” |
| Fighting styles / invocations / Metamagic | Paladin, Warlock, Sorcerer | Existing `ChoiceDefinition` + `pickByMinLevel`. Invocations need a large option catalog with `requires`. |
| Unique subclass resources | Light already did Flare; Devotion Channel options; Portent; Arcane Ward | Ordinary resources or display. Do not add dedicated CharacterState fields. |
| Draconic 13+Dex | Sorcerer | Optional `base` on `unarmoured-defence`. Not a class-name AC branch. |
| Jack of All Trades | Bard | Calculations hook similar to Expertise. |
| Magical Secrets | Bard | Wait for multiple lists, or honest “record on sheet” until then. |

### 3.5 Do not build

- A generic rules scripting language
- Wild Shape form library / Moon combat in the Druid body drop
- Beast Master companion
- Four Elements discipline engine
- Warlock invocation catalog before Pact Magic storage
- Third-caster EK / Arcane Trickster
- 2024 classes
- Multiclass slot math
- Cloud accounts, campaigns, shared combat
- Feeding any class the Cleric list because it is convenient

---

## 4. Recommended implementation batches

Smallest coherent set. Two martials per drop (2.5, 2.6B) no longer applies: every remaining class is a caster. Do not combine Paladin with Ranger to “finish half-casters” — they use different collections.

### 2.7B — Paladin + Oath of Devotion

- **Includes:** Paladin 1–20, Devotion implemented, Ancients and Vengeance store-only.
- **Why together:** One class body and one oath is the same size as 2.5’s Fighter + Battle Master, but on the Cleric spell path.
- **Shared mechanics introduced:** production half-caster table; per-list spell JSON; Spells `listId` filter; Lay on Hands max formula.
- **Depends on:** live Cleric prepare/rest/slots. Not on known spells.
- **Risks:** Cleric-list leakage; 2024 replace-one accidentally applied; Lay on Hands as 100 Combat pips; Fighting Style option set copied wholesale from Fighter (Archery / Two-Weapon Fighting are not 2014 Paladin styles); Spellcasting granted at level 1 instead of 2.
- **User-facing when done:** create a 2014 Devotion Paladin, track Lay on Hands and Channel Divinity, prepare Paladin spells after a long rest, see oath spells always prepared, level 1–20. Adrik and existing martials unchanged.

### 2.7C — Druid + Circle of the Land

- **Includes:** Druid 1–20, Land implemented (land-type choice + circle spells), Moon store-only, Wild Shape uses + text, unlimited Wild Shape at 20.
- **Why together:** Second prepared class-list caster. Proves list filtering is not Paladin-only. Land reuses `alwaysPreparedSpells`.
- **Shared mechanics:** Druid list JSON; Wild Shape resource; optional Natural Recovery as displayed slot restore (or text in v1).
- **Depends on:** 2.7B list pipeline.
- **Risks:** Pressure to ship Moon forms; using Paladin or Cleric spells; Archdruid unlimited as 99.
- **User-facing:** Land Druid with prepare window, Wild Shape pips, circle spells. No beast sheet.

### 2.7D — Known spells + Ranger + Hunter

- **Includes:** additive `knownSpellIds` (schema discussion), Ranger 1–20, Hunter implemented, Beast Master store-only, Ranger list, known-list replace-one on class level.
- **Why together:** Ranger is the smallest known caster. The field without a class would be an empty foundation. Hunter is Fighting-Style-like choices.
- **Shared mechanics:** known-spell storage and UI; known-list replacement (not `PreparationChange`); reuse half-caster table.
- **Depends on:** 2.7B half-caster production. Not on Druid, but 2.7C first keeps prepared casters complete before opening a second collection kind.
- **Risks:** Reusing `preparedSpellIds` for known spells (breaks rest lock and caps); Ranger prepare window appearing because Paladin used it.
- **User-facing:** Hunter Ranger with a known list, half-caster slots, Favored Enemy/terrain choices.

### 2.7E — Bard + College of Valor

- **Includes:** Bard 1–20, Valor implemented, Lore store-only, Bard list, Bardic Inspiration (uses + die readout), Expertise, Font of Inspiration recharge at 5.
- **Why together:** Known full caster on the 2.7D field. Valor’s martial extras are already in the engine. Lore’s extra Magical Secrets is not required to make a Bard playable if Magical Secrets is honest text.
- **Shared mechanics:** Inspiration resource; optional Jack of All Trades hook; Magical Secrets policy (approval item).
- **Depends on:** 2.7D known spells.
- **Risks:** Magical Secrets offering Cleric spells; Inspiration recharge modelled as two conflicting resources.
- **User-facing:** Valor Bard with known spells, inspiration pips, Extra Attack.

### 2.7F — Wizard + School of Evocation

- **Includes:** `spellbookIds`, Wizard 1–20, Evocation implemented, other schools store-only, Wizard list, Arcane Recovery.
- **Why together:** Prepare UI already exists; the missing piece is the book collection. Evocation is display-heavy, not a new resource kind.
- **Depends on:** list pipeline (2.7B). Can follow 2.7D/E or swap with 2.7E if Marc prefers the book before Bard. Do not start before Paladin lists exist.
- **Risks:** Prepared ids not subset of the book; copying gold/time rules over-automated.
- **User-facing:** Evoker with a spellbook and a prepared subset.

### 2.7G — Sorcerer + Draconic Bloodline

- **Includes:** Sorcerer 1–20, Draconic implemented, Wild Magic store-only, Font of Magic, Metamagic choices, Flexible Casting, 13+Dex unarmoured for Draconic.
- **Why together:** Known full caster plus the one remaining conversion mechanic. Wild Magic surges are a different product.
- **Depends on:** 2.7D known spells; UD `base` extension.
- **Risks:** Slot conversion corrupting Cleric/Paladin slot rows; treating SP as Ki.
- **User-facing:** Draconic Sorcerer with known spells, sorcery points, metamagic picks, convert SP ↔ slots.

### 2.7H — Warlock + The Fiend

- **Includes:** Pact usage field, Warlock 1–20, Fiend implemented, Archfey and GOO store-only, invocation catalog (PHB), Pact Boon choice, known warlock spells, Mystic Arcanum as high-level known (or displayed) spells.
- **Why together:** Pact Magic plus invocations is one architecture; splitting them leaves a dishonest Warlock.
- **Depends on:** 2.7D known spells; schema discussion for pact usage.
- **Risks:** Ordinary 1–9 slot pips; invocation prerequisite bugs; Tome/Chain as fake companions.
- **User-facing:** Fiend Warlock with pact slots on short rest, invocations, patron features.

### Opportunistic small drops (not numbered unless Marc wants one)

Champion, Assassin, Life Domain, second Paladin oath, Totem, Shadow. These do not unlock remaining classes. They can sit between 2.7B–2.7H if a small reviewable drop is preferred.

Do **not** schedule Moon, Beast Master, Four Elements, Wild Magic surges, EK, or Arcane Trickster in this sequence.

---

## 5. Dependencies, risks, and testing

### 5.1 Cross-batch dependencies

```
2.6B (done) martials + UD + unlimited resources
    └── 2.7B Paladin + listId filter + half-caster production
            ├── 2.7C Druid + Land
            ├── 2.7F Wizard + book (after lists; independent of known spells)
            └── 2.7D knownSpellIds + Ranger + Hunter
                    ├── 2.7E Bard + Valor
                    ├── 2.7G Sorcerer + Draconic
                    └── 2.7H Warlock + Fiend
```

### 5.2 Preservation requirements (every batch)

- Existing character records and library backups parse.
- Adrik remains an ordinary 2014 Light Domain Cleric: level 5, 38 HP, AC override 18, Wis 18, breastplate 16 calculated.
- Cleric / Fighter / Rogue / Barbarian / Monk production definitions are not rewritten to “support” a later class.
- `CharacterRecord.ruleset` remains the only ruleset authority.
- Resource used-counts stay in `classResourceUsage`.
- Local-first storage and SAF/web backup stay as they are.
- No 2024 classes, no multiclassing, no cloud, no Adrik-table edits.

### 5.3 Testing requirements for each implementation batch

- Class 1–20 unlock for the implemented subclass.
- Store-only siblings grant no automated features.
- Resources: max, spend, correct rest, unlimited where PHB says unlimited (not 99).
- Spellcasting: list isolation (Paladin must not prepare Cleric spells; Druid must not either).
- Creation and subclass timing (Paladin 3, Druid 2, Sorcerer/Warlock 1).
- Save / reopen / backup restore.
- Regression: Adrik, Light Cleric, Battle Master, Thief, Berserker, Open Hand Monk.
- Full suite, lint, production build, `cap sync`, Android debug assemble.

### 5.4 Risks

| Risk | Mitigation |
| --- | --- |
| Spells tab offers the Cleric SRD to every new caster | `listId` filter in 2.7B before Paladin can prepare anything |
| 2014 Paladin given 2024 replace-one | Explicit `quantity: 'all'` on long rest; tests |
| Known spells stuffed into `preparedSpellIds` | Refuse that shortcut in 2.7D |
| Pact Magic as `spellSlots[3].max = 2` | Separate pact usage; tests that 1st/2nd max stay 0 |
| Moon / Beast Master / Four Elements scoped into a class body | Store-only, same as Champion |
| Font of Magic or Magical Secrets rushed so the class “looks done” | Wrong pips are worse than `none` |
| Fighting Style duplicated per class with conflicting ids | Shared option ids where the PHB options match; Paladin subset |
| Schema bump that invalidates Adrik backups | Additive optional fields; parse defaults; bump only if required |
| Identity helpers (`isCleric`) leaking into Paladin | Engine view only |

---

## 6. Explicit exclusions and assumptions

**Excluded from 2.7A–2.7H as specified:**

- All 2024 PHB classes and 2024 preparation policies
- Multiclassing, pact/multiclass slot combining, extra hit-die pools
- Cloud accounts, campaigns, party view, shared combat
- Adrik-table
- Non-PHB subclasses (Xanathar’s, Tasha’s, SCAG, etc.)
- Automatic combat resolution (smite damage, Wild Shape attacks, Metamagic application, invocation effects)
- Generic rules scripting
- Rewriting Cleric, Fighter, Rogue, Barbarian, or Monk to make later classes easier

**Assumptions:**

- “Playable” is sheet automation, not a VTT combat engine.
- One implemented subclass per new class is enough for a batch; PHB siblings stay visible as unsupported.
- 2014 Paladin preparation is replace-all after a long rest (PHB), not 2024 replace-one.
- Spell lists are SRD-legal class lists, not the full PHB where the SRD is thinner; custom spells remain available as today.
- `DATA_VERSION` stays 3 until Marc approves an additive field that cannot default safely.
- ChatGPT remains architect; this document is evidence for that review, not an implementation licence.

---

## 7. Decisions that need Marc’s approval

1. **Confirm 2.7B is Paladin + Oath of Devotion**, not Druid first and not a known-caster first.
2. **Confirm Spells `listId` filtering is in 2.7B**, even though it touches Spells UI used by Cleric. Cleric must still see the Cleric list; Adrik must not change.
3. **Lay on Hands:** approve a small `ResourceMaxSpec` extension (level × N) versus a Paladin-only helper. Recommendation: typed extension.
4. **Wild Shape v1:** uses + text only (no form library). Moon deferred.
5. **When `knownSpellIds` lands (2.7D):** stay on `DATA_VERSION` 3 with an optional field, or bump to 4. Recommendation: optional field, version 3, same as `classResourceUsage`, unless parse cannot default it cleanly.
6. **Magical Secrets in 2.7E:** honest “record on the Character tab” until multiple class lists exist, versus blocking Bard until every list is loaded.
7. **Opportunistic Champion / Assassin / Life Domain** between caster batches: yes/no. They do not unlock remaining classes.
8. **Wizard vs Bard order after Ranger:** this note puts Bard (2.7E) before Wizard (2.7F) so known spells stay in one run of work. Swap if the spellbook is more useful at the table.

No application code is licensed by this report until those points are agreed.

---

## 8. Confirmation: no application code was changed

This milestone is documentation only.

- No files under `src/` were edited.
- No tests were added or run as part of implementing classes.
- `DATA_VERSION`, production engines, catalogs, and Adrik-table were not modified.
- The deliverable is this report and the project-status pointer to it.

Existing production engines (Cleric / Light, Fighter / Battle Master, Rogue / Thief, Barbarian / Berserker, Monk / Open Hand) are unchanged. Existing backups and class-engine resolution are unchanged.
