# Adrik Companion — Complete 2014 class and subclass architecture audit

Investigation only. No application, test, configuration, or existing-documentation changes were made as part of the investigation itself. This file is the deliverable.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Baseline HEAD when audited | `1fc5c6d` (2.7C proficiency-source SHA pointer) |
| Ruleset | 2014 Player’s Handbook only |
| 2024 / multiclassing / homebrew / extra books | Out of production scope |
| Adrik-table | Frozen; not inspected as a source of truth for this audit |

`CharacterRecord.ruleset` is the sole ruleset authority. Architecture fixtures (`origin: 'architecture-fixture'`) never dispatch in the live app.

Related earlier investigations: [2.7A](ADRIK-COMPANION-MILESTONE-2.7A-INVESTIGATION.md) (written before Paladin, Druid, Ranger, and Bard shipped), [2.6A](ADRIK-COMPANION-MILESTONE-2.6A-INVESTIGATION.md). This document re-verifies the current tree rather than copying those conclusions.

---

## 1. Executive summary

Nine of twelve 2014 PHB classes have a production engine definition and live dispatch through `resolveClassAutomation`. Each of those nine has **one** automated subclass. The remaining three classes — **Wizard, Sorcerer, Warlock** — are catalogue stubs. `engineDefinitionFor` returns `null` for them. The app treats those sheets as `automation.kind === 'none'`.

The class engine does **not** need a rewrite. Known vs prepared collections, Magical Secrets, choice prerequisites, skill-proficiency sources, and half/full caster tables already run in production. What remains is **additive**:

1. **Wizard spellbook** as a real collection, not prepared-from-the-class-list.
2. **Pact Magic** as a distinct slot model, not ordinary 1st–9th `spellSlots`.
3. **Font of Magic** (sorcery points and Flexible Casting).
4. Remaining PHB subclasses, each judged on whether the engine can represent it honestly.

Do not implement a subclass merely because it is easy to put in the catalogue. Stored-only stubs are already the contract for unimplemented subclasses on engine classes.

**2.7C is complete.** It has been reviewed, physically tested on Android, and formally accepted. Remaining-class work can be designed from that baseline; this audit does not start that implementation.

---

## 2. Verified current implementation baseline

### 2.1 How “implemented” is decided

A class or subclass is **fully implemented and usable** only when all of these are true in code:

1. A production `ClassEngineDefinition` / subclass with `origin: 'production'` and `implemented: true`.
2. `engineDefinitionFor(id, 'dnd-5e-2014')` returns it (`src/logic/classEngine/production/index.ts`).
3. `resolveClassAutomation` returns `{ kind: 'engine', definition }` (`src/logic/classAutomation.ts`).
4. Levels 1–20, resources, and required choices actually resolve.

Catalogue `implemented: true` is a pointer to that engine row, not independent proof. A selectable name in creation is **not** implementation. Architecture fixtures prove the type model in tests only.

Combat effects (smite damage, maneuver dice on attacks, Sneak Attack rolls, Rage resistances, and so on) are **intentionally not auto-resolved** on implemented classes. That is a product limit, not a missing class definition. Those features still appear as resolved text and, where relevant, as tracked resources.

### 2.2 Live dispatch

`PRODUCTION_DEFINITIONS` contains exactly nine classes:

`barbarian`, `bard`, `cleric`, `druid`, `fighter`, `monk`, `paladin`, `ranger`, `rogue`

(`src/logic/classEngine/production/index.ts`). Wizard, Sorcerer, and Warlock are absent. 2024 catalogue `PHB_2024` is empty (`src/data/classCatalog.ts`).

### 2.3 Production classes with one automated subclass

| Class | Subclass | Hit die | Subclass level | Spellcasting (live) | Evidence |
| --- | --- | --- | --- | --- | --- |
| Cleric | Light Domain | d8 | 1 | Full, class-list, prepare Wis+level | `cleric2014.ts` |
| Fighter | Battle Master | d10 | 3 | None | `fighter2014.ts` |
| Rogue | Thief | d8 | 3 | None | `rogue2014.ts` |
| Barbarian | Berserker | d12 | 3 | None | `barbarian2014.ts` |
| Monk | Open Hand | d8 | 3 | None | `monk2014.ts` |
| Paladin | Oath of Devotion | d10 | 3 | Half, class-list, prepare from 2nd | `paladin2014.ts` |
| Druid | Circle of the Land | d8 | 2 | Full, class-list, prepare Wis+level | `druid2014.ts` |
| Ranger | Hunter | d10 | 3 | Half, **known**, from 2nd | `ranger2014.ts` |
| Bard | College of Valor | d8 | 3 | Full, **known** | `bard2014.ts` |

This matches the brief’s accepted list. It was re-checked against `engineDefinitionFor` and each production file’s `implemented: true` subclass export.

### 2.4 Remaining core classes (catalogue-only)

| Class | Catalog id | `engineDefinitionFor` | Catalogue `implemented` | Notes in catalogue |
| --- | --- | --- | --- | --- |
| Sorcerer | `sorcerer` | `null` | `false` | “Sorcery points and Metamagic choices are not automated.” |
| Warlock | `warlock` | `null` | `false` | “Pact Magic slots are a separate table and are not automated.” |
| Wizard | `wizard` | `null` | `false` | “Spellbook and school features are not automated.” |

SRD lists already exist for all three (`src/data/spellLibrary.ts`: `wizard`, `sorcerer`, `warlock`) so Magical Secrets can pick from any class list. That is **not** a Wizard/Sorcerer/Warlock implementation.

### 2.5 Count of 2014 PHB subclasses (40)

Each of the 40 PHB subclasses appears in exactly one of the three status tables in §4.

| Status | Count | Where listed |
| --- | ---: | --- |
| Fully implemented and usable (one per production class) | **9** | §4.1 |
| Engine stored-only (`implemented: false` on a production class) | **18** | §4.2 |
| Catalogue-only (parent class has no production engine) | **13** | §4.3 |
| Extra-book / 2024 / homebrew in catalogue | **0** | — |
| **Total** | **40** | |

Stored-only (18) by parent class: Cleric 6 (Knowledge, Life, Nature, Tempest, Trickery, War); Fighter 2 (Champion, Eldritch Knight); Barbarian 1 (Totem Warrior); Monk 2 (Shadow, Four Elements); Paladin 2 (Ancients, Vengeance); Druid 1 (Moon); Ranger 1 (Beast Master); Rogue 2 (Assassin, Arcane Trickster); Bard 1 (College of Lore).

Catalogue-only (13) by parent class: Sorcerer 2 (Draconic Bloodline, Wild Magic); Warlock 3 (The Fiend, The Archfey, The Great Old One); Wizard 8 (Abjuration, Conjuration, Divination, Enchantment, Evocation, Illusion, Necromancy, Transmutation).

---

## 3. Complete class implementation matrix

Legend for the **Status** column:

1. Fully implemented and usable
2. Mechanically implemented but incomplete
3. Descriptive or storage-only (class exists in catalogue / engine list only)
4. Not implemented

| Class | Status | Hit die | Saves | Subclass level | Spellcasting | Required L1 engine choices | Main remaining class-level work |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Barbarian | 1 | d12 | Str, Con | 3 | none | none | Totem Warrior. Fast Movement / Brutal Critical not applied to numbers. |
| Bard | 1 (see gaps) | d8 | Dex, Cha | 3 | known, full | cantrips + 4 known | Ritual flag; class skills / instruments; Lore. |
| Cleric | 1 | d8 | Wis, Cha | 1 | prepared, full | domain + cantrips | Other six domains. Class skills sheet-only. |
| Druid | 1 | d8 | Int, Wis | 2 | prepared, full | cantrips; Land later | Moon. Nonmetal restriction text-only. |
| Fighter | 1 | d10 | Str, Con | 3 | none | Fighting Style | Champion; Eldritch Knight (third-caster). |
| Monk | 1 | d8 | Str, Dex | 3 | none | none | Shadow; Four Elements. Tool/instrument choice not recorded. Diamond Soul does not grant all save proficiencies. |
| Paladin | 1 | d10 | Wis, Cha | 3 | prepared, half from 2 | none at 1; style at 2 | Ancients; Vengeance. Smite/aura combat not resolved. |
| Ranger | 1 | d10 | Str, Dex | 3 | known, half from 2 | Favoured Enemy + Natural Explorer | Beast Master. Humanoid two-races / bonus language not modeled. |
| Rogue | 1 | d8 | Dex, Int | 3 | none | 4 class skills + Expertise | Assassin; Arcane Trickster (spellcasting). |
| Sorcerer | 4 | d6 | Con, Cha | 1 | *catalogue stub: known, full* | — | Entire class. |
| Warlock | 4 | d8 | Wis, Cha | 1 | *catalogue stub: pact* | — | Entire class. Pact Magic must stay distinct. |
| Wizard | 4 | d6 | Int, Wis | 2 | *catalogue stub: prepared, Int* | — | Entire class. Spellbook must stay distinct. |

### 3.1 Accuracy notes on classes already marked complete

These are **not** assumed complete. They were checked in the production files and tests.

**Bard (`bard2014.ts`).** `spellcasting.ritual` is `'none'`. 2014 PHB lets a Bard cast a known ritual as a ritual. That is an inaccuracy, not a missing class. Musical instruments (three) are not granted or chosen. Expertise exists from 3rd; there is no Bard class-skill choice (unlike Rogue). Magical Secrets at 10 / 14 / 20 is implemented, including the 20th pair as additional known spells.

**Ranger.** Favoured Enemy option `humanoids` is a single id. PHB requires choosing two humanoid races and grants a language. Bonus language and the two-race pick are missing.

**Monk.** Proficiencies text mentions artisan’s tools or a musical instrument; there is no engine choice. Diamond Soul (14th) is described; it does not grant every saving-throw proficiency via `grant-proficiency`.

**Druid.** Nonmetal armour/shields are described, not enforced. Wild Shape is uses + CR/movement gates, not beast-form combat.

**Most classes except Rogue.** Starting skill proficiencies are sheet ticks, not engine choices. That is consistent with 2.7C’s Rogue-only class-skill correction. Do not invent a background system to close this.

**Fighting Style (Fighter, Paladin, Ranger).** Recorded; attack and AC math are not applied.

None of these gaps block Wizard / Sorcerer / Warlock, except as regression surfaces.

---

## 4. Complete subclass implementation matrix

Status uses the same 1–4 scale. “Engine fit” is whether **current** types and UI can represent the subclass without a new collection or slot model.

### 4.1 Automated (status 1)

| Subclass | Parent | Select at | Engine fit | Notes |
| --- | --- | --- | --- | --- |
| Light Domain | Cleric | 1 | Existing prepared + always-prepared + resource | Warding Flare tracked. Radiance / Corona described. |
| Battle Master | Fighter | 3 | Existing choices + resources | 16 maneuvers recorded; combat not rolled. |
| Thief | Rogue | 3 | Existing | Subclass features are text. Class skills and Expertise are class features, not Thief. |
| Berserker | Barbarian | 3 | Existing | Frenzy and later features are text. Rage uses tracked. |
| Open Hand | Monk | 3 | Existing | Technique described. Wholeness is a long-rest resource. |
| Oath of Devotion | Paladin | 3 | Existing prepared + always-prepared | Oath spells at 3/5/9/13/17. Channel options described. |
| Circle of the Land | Druid | 2 | Existing prepared + slot recovery | Bonus cantrip and terrain circle spells. Natural Recovery automated. |
| Hunter | Ranger | 3 | Existing choices | Four exclusive pick-1 features. Combat described. |
| College of Valor | Bard | 3 | Existing known + grants | Medium armour / shields / martial weapons recorded. Extra Attack at 6. |

### 4.2 Engine stored-only (status 3)

Selectable at creation. Stored on `classes[0].subclassId`. **Grant no automated subclass features.** UI copy: “Stored only. This subclass has no automated features yet.” (`src/logic/classEngine/resolve.ts`).

| Subclass | Parent | PHB features that would need authoring | Engine fit today | Suitable as a standalone milestone? |
| --- | --- | --- | --- | --- |
| Knowledge Domain | Cleric | Blessings of Knowledge (2 languages + 2 Expertise skills), domain spells, Knowledge of the Ages, Read Thoughts, Potent Spellcasting, Visions of the Past | Choices + Expertise pattern exist | Yes, after a product decision on Expertise vs Rogue/Bard |
| Life Domain | Cleric | Domain spells, Disciple of Life, Preserve Life, Blessed Healer, Divine Strike, Supreme Healing | Always-prepared exists; heal-bonus mechanic id `heal-bonus-on-spell` is registered | Yes — smallest remaining domain |
| Nature Domain | Cleric | Druid cantrip, heavy armour, domain spells, Charm Animals and Plants, Dampen Elements, Divine Strike, Master of Nature | Cantrip grant exists | Yes, with a cantrip-from-another-list pick |
| Tempest Domain | Cleric | Martial/heavy armour, Wrath of the Storm, Destructive Wrath (max thunder/lightning), Thunderbolt Strike, Divine Strike, Stormborn | Channel option is combat | Partial — tracking yes; max-damage no |
| Trickery Domain | Cleric | Blessing of the Trickster, Invoke Duplicity, Cloak of Shadows, Divine Strike, Improved Duplicity | Heavily combat/illusion | Prefer later |
| War Domain | Cleric | War Priest extra attack, Guided Strike, War God’s Blessing, Divine Strike, Avatar of Battle | Combat | Prefer later |
| Champion | Fighter | Improved Critical, Remarkable Athlete, Additional Fighting Style at 10, Superior Critical, Survivor | Fighting Style choice exists; crit math is not applied | Yes as **descriptive + second style**, if crit automation is explicitly declined |
| Eldritch Knight | Fighter | Third-caster, wizard list (mostly abj/evoc), Weapon Bond, War Magic, Eldritch Strike, Arcane Charge, Improved War Magic | `third-caster-2014` is still `architecture-fixture`; known-spell path exists (Ranger/Bard) | **No** until third-caster is production and known-from-restricted-list is specified |
| Totem Warrior | Barbarian | Spirit choice at 3, 6, 14 (many options), Spirit Walker | Large exclusive choice trees | Yes as choices + text; do not auto-resolve bear resistance |
| Shadow | Monk | Shadow Arts (ki spells), Shadow Step, Cloak of Shadows, Opportunist | Ki exists; “cast darkness with ki” is not a spell-spend path | Later — needs ki-to-spell spend |
| Four Elements | Monk | Disciplines with ki costs, elemental spells | Same ki-to-spell gap; large optional list | Later; high choice complexity |
| Ancients | Paladin | Oath spells, Nature’s Wrath, Turn the Faithless, Aura of Warding, Undying Sentinel, Elder Champion | Same pattern as Devotion | **Yes** — standalone after Devotion regression |
| Vengeance | Paladin | Oath spells, Abjure Enemy, Vow of Enmity, Relentless Avenger, Soul of Vengeance, Avenging Angel | Same pattern as Devotion | **Yes** — standalone |
| Moon | Druid | Combat Wild Shape, elemental forms, extra attack while shaped | Wild Shape uses exist; forms/combat do not | **No** until a beast-form model exists; do not fake CR combat |
| Beast Master | Ranger | Companion, coordinated attack, exceptional training, bestial fury, share spells | No companion entity | **No** — companion is a new data object |
| Assassin | Rogue | Bonus proficiencies, Assassinate, Infiltration Expertise, Impostor, Death Strike | Proficiencies + text | Yes as descriptive; do not auto-resolve surprise crits |
| Arcane Trickster | Rogue | Third-caster, mage hand, mage-hand legerdemain, Magical Ambush, Versatile Trickster, Spell Thief | Same third-caster gap as EK; wizard list with enchantment/illusion bias | **No** until third-caster production |
| College of Lore | Bard | 3 extra skills, Cutting Words, additional Magical Secrets at 6, Peerless Skill | `grantsSkillProficiency` and Magical Secrets exist | **Yes** — natural follow-on to Valor |

### 4.3 Catalogue-only (status 4) — parent class not in the production registry

These names appear in `classCatalog.ts` via `stubSubclass`. They cannot receive engine features until the parent class is production.

**Sorcerer (subclass at 1)**

| Subclass | PHB highlights | Engine fit after Sorcerer exists | First-wave candidate? |
| --- | --- | --- | --- |
| Draconic Bloodline | Language, Draconic Resilience (HP + unarmoured AC), Elemental Affinity, Dragon Wings, Draconic Presence | Unarmoured Defence pattern exists; HP bonus is new sheet math | **Yes** (brief) |
| Wild Magic | Surge table, Tides of Chaos, Bend Luck, Controlled Chaos, Spell Bombardment | Surge table is a new random/GM-facing system | **No** for first Sorcerer drop |

**Warlock (subclass at 1)**

| Subclass | PHB highlights | Engine fit after Warlock exists | First-wave candidate? |
| --- | --- | --- | --- |
| The Fiend | Dark One’s Blessing, Dark One’s Own Luck, Fiendish Resilience, Hurl Through Hell | Temp HP and luck uses are trackable | **Yes** (brief) |
| The Archfey | Fey Presence, Misty Escape, Beguiling Defenses, Dark Delirium | Mostly combat/social | After Fiend |
| The Great Old One | Awakened Mind, Entropic Ward, Thought Shield, Create Thrall | Telepathy is descriptive | After Fiend |

**Wizard (subclass at 2)**

| Subclass | PHB highlights | First-wave candidate? |
| --- | --- | --- |
| School of Evocation | Sculpt Spells, Potent Cantrip, Empowered Evocation, Overchannel | **Yes** (brief) |
| Abjuration | Arcane Ward HP pool | After Evocation — ward is a new pool |
| Conjuration | Minor Conjuration, Benign Transposition, Focused Conjuration, Durable Summons | Later |
| Divination | Portent (two d20s), Expert Divination, The Third Eye, Greater Portent | Portent is a new tracked roll store |
| Enchantment | Hypnotic Gaze, Instinctive Charm, Split Enchantment, Alter Memories | Later |
| Illusion | Improved Minor Illusion, Malleable Illusions, Illusory Self, Illusory Reality | Later |
| Necromancy | Grim Harvest, Undead Thralls, Inured to Undeath, Command Undead | Later |
| Transmutation | Transmuter’s Stone (choice), Master Transmuter | Stone is a choice + duration |

### 4.4 Do not treat catalogue presence as implementation

Creation still offers Wizard schools, Sorcerer origins, and Warlock patrons as names (`src/logic/characterCreation.ts` + `classCatalog.ts`). `applySubclassSelection` refuses non-engine classes. A 2014 Wizard sheet today has **no** automated spellbook, recovery, or school features.

---

## 5. Missing and incomplete mechanics

### 5.1 Wizard (priority investigation)

2014 PHB: Intelligence, d6, Int+Wis saves, subclass at 2. Spellbook starts with 6 spells; each Wizard level adds 2 of 1st-or-higher from the Wizard list. Prepared spells: Intelligence modifier + Wizard level (minimum 1), chosen from **the book**, not the whole class list. Rituals from the book without preparing. Cantrips 3 / 4 / 5 at 1 / 4 / 10. Arcane Recovery: once per day, when finishing a short rest, recover slot levels totaling up to half Wizard level (rounded up), **no 6th-level or higher**.

**Architecture today**

- Types already have `collection: { kind: 'spellbook' }` and `ritual: 'book'` (`src/logic/classEngine/types.ts`, `FIXTURE_WIZARD` in `fixtures.ts`).
- There is **no** `spellbookIds` (or equivalent) on `CharacterState`.
- `selectPrepared` keys off the class `listId`, not a book (`src/logic/classEngine/prepare.ts`).
- Spells UI treats anything that is not `collection.kind === 'known'` as a **prepared** caster (`src/screens/SpellsScreen.tsx`). A Wizard wired like the fixture would look like a Cleric who can prepare any Wizard-list spell.
- `arcane-recovery` is a registered mechanic id and a fixture resource (1/long rest). Slot restore is implemented only as Druid Natural Recovery (`src/logic/classEngine/slotRecovery.ts`), which already uses “sum of slot levels ≤ ⌈level/2⌉, no 6th+”.
- `full-caster-2014` is production (Cleric/Bard/Druid). Wizard can reuse it.

**Must not do:** prepare from the full Wizard list and call it a spellbook.

**School of Evocation (initial subclass):** Sculpt Spells, Potent Cantrip, Empowered Evocation, Overchannel. Tracking Overchannel uses is honest; auto-maxing damage is not.

### 5.2 Sorcerer (priority investigation)

2014 PHB: Charisma, d6, Con+Cha saves, origin at 1. Known caster, full slot table, cantrips 4 / 5 / 6 at 1 / 4 / 10. Spells known 2 at 1st through 15 at 17th (PHB table). Font of Magic at 2nd: sorcery points equal to Sorcerer level (none at 1st). Flexible Casting converts points ↔ slots using the PHB cost table (create a slot costs more than it returns). Metamagic: 2 options at 3rd, one more at 10th and 17th. Replace one known spell when gaining a Sorcerer level.

**Architecture today**

- Known-spell path is production (Ranger, Bard): `knownSpellIds`, `knownChange`, creation deficits, Spells tab Learn/Known.
- `FIXTURE_SORCERER_2014` is a thin known-caster fixture: **no** Font of Magic, **no** `knownChange`, incomplete `spellsKnown` rows.
- No sorcery-point resource in the engine. Catalogue mentions `sorcery-points` with `maxFormula: 'level'` (`classCatalog.ts`) — catalogue only.
- No Flexible Casting mutation (would write both `classResourceUsage` and `spellSlots`).
- No Metamagic choice definition. `pickByMinLevel` can grow the pick count (Expertise / maneuvers already do this).

**Must not do:** treat Sorcerer as a prepared class-list caster (that is the 2024 fixture shape in `FIXTURE_SORCERER_2024`, which is out of scope).

**Draconic Bloodline (initial subclass):** Draconic Resilience is unarmoured AC 13+Dex while not wearing armour — related to, but **not the same as**, Monk/Barbarian Unarmoured Defence (10+two abilities). Elemental Affinity needs a chosen damage type. Do not reuse Monk UD numbers.

### 5.3 Warlock (priority investigation)

2014 PHB: Charisma, d8, Wis+Cha saves, patron at 1. **Pact Magic:** slot **level** and **count** from the Warlock table, all slots of that one level, recover on **short** rest. Known spells, replace one on level-up. Cantrips 2 / 3 / 4 at 1 / 4 / 10. Eldritch Invocations from 2nd (2, then 3/4/5/6/7/8 at 5/7/9/12/15/18) with per-invocation prerequisites. Pact Boon at 3rd (Chain, Tome, Blade). Mystic Arcanum at 11/13/15/17: one 6th/7th/8th/9th spell each, **once per long rest**, not Pact Magic slots. Eldritch Master at 20.

**Architecture today**

- Types: `slotProgression: 'pact'`, `pactTableId`, view field `pact: { slotLevel, count }`.
- Table `pact-2014` matches PHB slot level/count and is still `origin: 'architecture-fixture'` (`src/logic/classEngine/slotTables.ts`).
- Fixture `FIXTURE_WARLOCK` sets `slotMaxes` unused; tests expect `view.slotMaxes` null and pact `{ slotLevel: 3, count: 2 }` at 5th.
- **Sheet:** no pact usage field. Spells tab always renders `state.spellSlots[1–9]` pips. Projecting a pact caster through current slot projection would **zero ordinary maxes** and show an empty 1–9 grid.
- `highestPermittedSpellLevel(slotMaxes)` returns **0** when `slotMaxes` is null (`prepare.ts`). Known-spell learn would reject every leveled spell until this reads pact slot level.
- Invocations exist only as a three-option fixture choice (`pick: 2`, no `pickByMinLevel`).
- No Pact Boon or Mystic Arcanum types. Mystic Arcanum is **not** a 6th–9th row on `spellSlots`.

**Must not do:** merge Pact Magic into ordinary 1st–9th slots, or show a full-caster grid for a Warlock.

**The Fiend (initial subclass):** Dark One’s Blessing (temp HP), Dark One’s Own Luck (resource), Fiendish Resilience (chosen damage type), Hurl Through Hell (described). Patron expanded spells are extra **known** spells, not prepared domain lists.

### 5.4 Third-casters (Eldritch Knight, Arcane Trickster)

`third-caster-2014` exists as an architecture-fixture table. No production class uses it. Both subclasses also restrict the Wizard list (EK: abjuration/evocation with limited exceptions; AT: enchantment/illusion with limited exceptions) and use a **known** list with their own known-count table, not Ranger’s. Shared work: promote the table, add a list-filter on school, and reuse known-spell UI. Do not ship either subclass before that.

### 5.5 Features that are descriptive by product design (implemented classes)

These should stay unsupported as **combat resolution** until a later combat-automation programme — not until the remaining classes exist:

- Divine Smite and Improved Divine Smite dice
- Battle Master maneuver effects
- Sneak Attack rolls (dice are displayed)
- Rage resistances / advantage / Reckless Attack
- Stunning Strike, Deflect Missiles, Open Hand Technique effects
- Hunter Prey / Multiattack combat
- Wild Shape beast statistics
- Bardic Inspiration added to rolls
- Channel Divinity combat options (Turn Undead, Sacred Weapon, and so on)

Tracking uses and showing the PHB text is the current honest behaviour.

---

## 6. Shared architecture gaps

Genuine gaps only. The engine already has known vs prepared, Magical Secrets, `pickByMinLevel`, skill/tool prerequisites, `grantsSkillProficiency`, and `skillProficiencySources`. Do not add a generic rules scripting language.

| Gap | Who needs it | What exists | What is missing |
| --- | --- | --- | --- |
| Spellbook collection storage | Wizard | Type tag `spellbook`; prepared cap Int+level in fixtures | `spellbookIds` (or equivalent); prepare-from-book; copy-into-book; creation of 6 starting spells; rituals from book |
| Pact Magic sheet + UI | Warlock | View `pact`; table `pact-2014` (fixture origin) | Production table; usage distinct from `spellSlots[1–9]`; Spells/Combat pips; short-rest recharge of **pact** uses; `highestPermittedSpellLevel` from pact |
| Third-caster table | EK, Arcane Trickster | `third-caster-2014` fixture | Promote to production; known-count table; school-restricted list |
| Slot recovery besides Land | Wizard Arcane Recovery | `applyNaturalRecovery` for one resource id | Generalise or clone with Wizard budget and **short-rest, once per long rest** timing (PHB Arcane Recovery is a short rest, once per day) |
| Point ↔ slot conversion | Sorcerer Flexible Casting | Independent spend/restore on one resource | Dual write: sorcery points and `spellSlots`; PHB cost table; cannot create slots above 5th |
| Scaling invocation/metamagic picks | Warlock, Sorcerer | `pickByMinLevel` | Invocation catalogue with `requires`; Metamagic options; Warlock pick curve |
| Mystic Arcanum | Warlock 11+ | Magical Secrets is a different feature | Once-per-long-rest high-level spells that are **not** pact slots and **not** ordinary 6–9 slot rows |
| Restricted spell lists | EK, AT, some invocations | `listId` is one class list | Filter by school or by “this option’s spell” |
| Companion / form combat | Beast Master, Moon | Wild Shape uses + CR text | New entities; out of first remaining-class waves |
| Pact Boon | Warlock 3 | Ordinary exclusive choice | Tome extra cantrips; Chain companion; Blade is mostly descriptive |

**UI split today** (`SpellsScreen.tsx`, `CombatScreen.tsx`, `choiceCompletion.ts`): `known` vs everything else. Wizard spellbook and Warlock pact both fall on the wrong side of that split until the UI grows a third and fourth mode.

**Choice engine** is in good shape for remaining work: mandatory vs optional, prerequisite ordering, creation gate for required-pending (including not-yet-completable), and independent skill sources (`src/logic/choiceCompletion.ts`, `src/logic/classEngine/resolve.ts`, `src/logic/skillProficiencySources.ts`).

---

## 7. Character data and backup implications

`DATA_VERSION` remains **3**. Optional fields (`knownSpellIds`, `magicalSecretsIds`, `skillProficiencySources`, `classResourceUsage`, selection-open flags) parse as absent on old backups (`src/logic/validate.ts`). That pattern should be reused.

| Proposed field | Needed by | Migration |
| --- | --- | --- |
| `spellbookIds?: string[]` | Wizard | Optional. Absent = empty book. Do not fill from `preparedSpellIds`. |
| Pact usage (new object or dedicated resource) | Warlock | Optional. Do **not** reuse `spellSlots[1–9]` as if they were pact slots. Old Warlock catalogue sheets have ordinary empty slots; leave them. |
| Sorcery points | Sorcerer | Prefer `classResourceUsage` + definition max = class level from 2nd. No version bump if optional. |
| Invocation / Metamagic / Pact Boon / Arcanum | Warlock, Sorcerer | Store in `classes[0].choices` like Expertise and maneuvers. |
| Companion / Wild Shape form | Beast Master, Moon | New structure; not required for Wizard/Sorcerer/Warlock first waves. |

**Risks to existing characters**

- Adrik is a 2014 Light Domain Cleric. Cleric regression is mandatory on every caster milestone.
- Do not silently rewrite `preparedSpellIds` into a spellbook.
- Do not project pact tables onto existing `spellSlots` maxes for non-Warlocks.
- `skillProficiencySources` is already optional; Wizard/Bard skill work must keep independent ticks.
- Unknown keys already round-trip through `unrecognized`.

**Duplicate mutable state to avoid**

- Spellbook vs prepared vs known vs Magical Secrets must stay separate arrays.
- Pact uses vs ordinary slot uses.
- Class-choice grants vs `skillProficiency` ticks (already separated by sources).

A `DATA_VERSION` bump is **not** required if new fields are optional and omitted when empty, matching 2.7C.

---

## 8. Recommended implementation sequence

Do not combine Wizard, Sorcerer, and Warlock in one milestone. They share little beyond “caster,” and each needs a different sheet/UI mode.

Remaining-class **implementation** should not start until Marc agrees the sequence; this file does not start it.

### Milestone 2.8A — Wizard spellbook foundations + Wizard 2014 + School of Evocation

| | |
| --- | --- |
| **Scope** | Optional `spellbookIds`. Prepare only from the book. Starting 6 spells + 2 per Wizard level. Copy-into-book as an explicit player action (cost/time can be notes if gold/time are not tracked). Cantrips. Arcane Recovery (short rest, once per long rest, budget ⌈level/2⌉, no 6th+). Production Wizard 1–20. School of Evocation stored with honest text; Overchannel as a resource if tracked. Other seven schools stored-only. |
| **Dependencies** | Existing full-caster table; Natural Recovery as a pattern; prepared UI extended with a book. |
| **Expected changes** | `types.ts` / `validate.ts` optional field; `prepare.ts` book gate; Spells tab book vs prepared; `slotRecovery.ts` Arcane Recovery or a shared helper; `wizard2014.ts`; catalogue `implemented: true`. |
| **Main risks** | Accidental class-list prepare. Rituals-from-book vs prepared. Copy rules (gold, time) need a product decision if not descriptive. |
| **Regression** | Cleric, Druid, Paladin prepared flow; Bard/Ranger known flow must stay distinct. |
| **Automated tests** | Book vs prepared isolation; recovery budget; Evocation does not grant other-school features; backup omit/round-trip; 2014-only dispatch. |
| **Device testing** | Spells tab book + prepare + rest recovery on a phone. |
| **Without a device** | Engine, validate, and unit tests can finish. |

### Milestone 2.8B — Sorcerer 2014 + Draconic Bloodline + Font of Magic

| | |
| --- | --- |
| **Scope** | Known caster using the Bard/Ranger path (own known table, not Ranger’s). `knownChange` replace-one. Cantrips 4/5/6. Sorcery points from 2nd = level. Flexible Casting conversions per PHB table (no slots above 5th). Metamagic pick 2 at 3, +1 at 10 and 17. Draconic Bloodline: resilience HP, 13+Dex unarmoured AC while unarmoured, chosen dragon type. Wild Magic stored-only. |
| **Dependencies** | 2.7C known-spell UI. New conversion helper. Do **not** depend on spellbook or pact. |
| **Expected changes** | `sorcerer2014.ts`; resource + conversion; Metamagic choice; Spells tab already knows `known`; Character/Combat AC for Draconic Resilience. |
| **Main risks** | Conversion desyncing slot used/max. Metamagic listed as if it altered casts. 2024 prepared-sorcerer fixture must not leak. |
| **Regression** | Bard and Ranger known lists, Magical Secrets budget, slot projection for full casters. |
| **Automated tests** | Known table; point/slot conversion tables; cannot create 6th from points; Metamagic pick growth; Draconic AC vs Monk/Barbarian UD; Wild Magic grants nothing. |
| **Device testing** | Conversion controls and known-spell creation on Android. |
| **Without a device** | Conversion tests and definition work. |

### Milestone 2.8C — Pact Magic foundations + Warlock 2014 + The Fiend

| | |
| --- | --- |
| **Scope** | Promote `pact-2014` to production. Distinct pact uses (count + level), short-rest recharge. Known spells using pact slot level as the learn cap. Invocation catalogue with `pickByMinLevel` and `requires`. Pact Boon at 3 (Chain/Tome/Blade; Tome extra cantrips if in scope). Mystic Arcanum 11–17 as long-rest picks, **not** 6–9 ordinary slots. Fiend patron features. Archfey and Great Old One stored-only. |
| **Dependencies** | Known-spell UI; choice prerequisites. Should follow 2.8B only if the team wants one known-caster habit; **technically independent** of Wizard and Sorcerer except shared regression. Highest UI risk of the three — do not merge with 2.8A/B. |
| **Expected changes** | Pact field or resource; Spells/Combat pact pips; `highestPermittedSpellLevel`; `warlock2014.ts`; invocation data. |
| **Main risks** | Showing 1–9 full-caster slots. Treating Arcanum as pact slots. Invocation prerequisite graph. |
| **Regression** | Every caster’s slot pips; Bard/Ranger known learn; rest handlers. |
| **Automated tests** | Pact table vs PHB; short rest restores pact not 1–9; known cap = pact level; Arcanum not in `spellSlots[6]`; Fiend vs other patrons. |
| **Device testing** | **Required** before calling Warlock done. Pact pips, short rest, invocation picks on a phone. |
| **Without a device** | Table, definition, and unit tests only. |

### Later subclass waves (do not fold into 2.8)

Order after the three remaining classes exist. Each is its own milestone unless noted.

| Wave | Scope | Why this grouping | Device needed? |
| --- | --- | --- | --- |
| **2.9** | Paladin Ancients + Vengeance | Same Devotion pattern; always-prepared oath spells | Regression on Devotion; light device |
| **2.10** | Cleric Life Domain (then other domains one at a time) | Life is the smallest honest domain; do not batch all six | Channel options are mostly text |
| **2.11** | College of Lore | Extra skills via `grantsSkillProficiency`; Magical Secrets at 6 | Creation/level-up choices |
| **2.12** | Promote `third-caster-2014` + Eldritch Knight **or** Arcane Trickster (not both in one drop) | Shared table; still two different lists/features | Spells tab |
| **2.13** | Assassin; Champion if crit automation is declined | Descriptive + small grants | Light |
| **Deferred** | Totem, Moon, Beast Master, Four Elements, Shadow ki-casting, Wild Magic surges, remaining Wizard schools, Warlock Archfey/GOO, remaining Cleric domains | Companion, form combat, surge tables, or large optional lists | High |

**Do not** implement Moon, Beast Master, or Four Elements to “finish the catalogue.” They need new entities or ki-spell casting.

### Shared engine work vs class work

| Shared (do before or with the first consumer) | Class-specific |
| --- | --- |
| Spellbook field + prepare-from-book | Evocation features |
| Generalised slot recovery (or Arcane Recovery clone) | Wizard progression |
| Pact sheet + UI + permitted-level | Invocations, Boon, Arcanum, Fiend |
| Promote `pact-2014` and later `third-caster-2014` | EK / AT features |
| Flexible Casting conversion helper | Metamagic list, Draconic |
| Restricted list filter | EK/AT school rules |

---

## 9. Regression and device-testing strategy

### 9.1 Always-on automated regression (every remaining-class PR)

- Production registry still returns exactly the intended classes for 2014 and none for 2024.
- Adrik fixture: Light Domain Cleric, no Ranger/Bard/Wizard leakage.
- Cleric / Paladin / Druid prepared isolation (list id, long-rest replace-all).
- Ranger / Bard known isolation and Magical Secrets budget.
- Rogue class skills + Expertise prerequisites + independent `skillProficiencySources`.
- Backup `DATA_VERSION` 3 round-trip; omitted optional fields stay omitted.
- `resolveClassAutomation` never returns a fixture.

### 9.2 Per-milestone automated tests

New production `*2014.test.ts` in the style of `ranger2014.test.ts` / `bard2014.test.ts`: 1–20 unlock, resources/rest, subclass stored-only siblings, creation gate, backup.

### 9.3 What ultimately needs a physical Android device

- Spells tab modes (prepared, known, **book**, **pact**).
- Slot / pact / sorcery conversion controls with fat-finger layout.
- Creation mandatory choices and Finish gate.
- Short/long rest restoring the correct pools.
- SAF backup after new optional fields.
- APK install of a debug build.

### 9.4 What can finish without a device

- Definitions, tables, `prepare.ts` / `slotRecovery.ts` helpers, validate/parse, Vitest, lint, production web build, `cap sync`, assembleDebug.
- 2.8 design and engine tests can proceed without waiting on a device.

---

## 10. Outstanding decisions and risks

These need a product decision before the relevant milestone. They are 2014 PHB ambiguities or honesty limits, not 2024 substitutions.

1. **Wizard spell copying:** track gold and 2 hours per spell level, or record “copied” as a player note? The engine should not invent a downtime economy.
2. **Wizard starting book vs higher-level creation:** 6 + 2×(level−1) in the book, then prepare Int+level. Confirm that higher-level creation must fill the book, not only prepared slots.
3. **Arcane Recovery timing:** PHB is a short rest, once per day (long rest resets the once-per-day). Natural Recovery is long-rest Land feature. Do not reuse the Land resource id.
4. **Bard rituals:** current `'none'` vs PHB known-ritual casting. Accuracy fix vs leaving it until a Bard pass.
5. **Draconic Resilience vs Unarmoured Defence:** 13+Dex, no shield clause in PHB, extra HP per level. Must not use 10+Dex+Con/Wis.
6. **Flexible Casting rounding and “cannot convert 6th+”:** follow PHB table exactly; creating a slot costs more points than converting one down.
7. **Warlock Pact of the Tome extra cantrips:** three cantrips from any class list, rituals if Book of Ancient Secrets is taken — invocation vs boon interaction.
8. **Mystic Arcanum representation:** choice of one spell per arcanum level, 1/long rest, never a 6th-level `spellSlots` row.
9. **Invocation list size:** PHB has many invocations; first wave should ship a bounded SRD/PHB set with prerequisites, not a fake “all unlocked.”
10. **Eldritch Knight / Arcane Trickster list exceptions:** both allow a small number of spells from any Wizard school. Specify the exception count before authoring.
11. **Champion Improved Critical:** display-only vs attack automation. Attack automation is out of current combat scope.
12. **Whether remaining class-skill engine choices** (Bard, others) are in scope. 2.7C did Rogue only. Do not silently expand.

**Risk:** shipping Wizard as “prepared from the Wizard list” would be a rules lie and would be hard to migrate into a real book. **Risk:** shipping Warlock on `spellSlots[1–9]` would poison backups. Both are worse than leaving the class `none`.

---

## 11. Features that should remain unsupported until properly implemented

Do not stub these as if they worked:

- Wizard preparation from the full class list (must be the spellbook).
- Pact Magic as ordinary 1st–9th slot rows, or long-rest-only Warlock slots.
- Mystic Arcanum as 6th–9th spell-slot pips.
- Flexible Casting without a tested conversion table.
- Metamagic or invocations that claim to modify rolls/ranges without a handler (listing the choice is fine; lying about the effect is not).
- Eldritch Knight / Arcane Trickster spellcasting before `third-caster-2014` is production and the list filter exists.
- Beast Master companion statistics and attacks.
- Circle of the Moon combat Wild Shape / elemental forms.
- Four Elements / Shadow Arts as free spells without ki spend.
- Wild Magic Surge automatic table in play.
- Multiclassing, 2024 class features, non-PHB subclasses.
- Combat resolution listed in §5.5.
- Background/race proficiency engines (out of 2.7C scope; still out of this catalogue scope).

Until those exist, the honest states are: **stored-only subclass**, **descriptive feature text**, or **class `implemented: false`**.

---

## Evidence index

| Claim | Where |
| --- | --- |
| Nine production classes | `src/logic/classEngine/production/index.ts` |
| Live dispatch | `src/logic/classAutomation.ts` `resolveClassAutomation` |
| Catalogue stubs for Wizard/Sorcerer/Warlock | `src/data/classCatalog.ts` |
| Spellbook type, no sheet field | `src/logic/classEngine/types.ts` `SpellCollection`; `src/types.ts` `CharacterState` |
| Known vs prepared UI split | `src/screens/SpellsScreen.tsx` `isKnownCaster` |
| Pact table fixture origin | `src/logic/classEngine/slotTables.ts` `pact-2014` |
| Known-learn cap ignores pact | `src/logic/classEngine/prepare.ts` `highestPermittedSpellLevel` |
| Natural Recovery pattern | `src/logic/classEngine/slotRecovery.ts` |
| Choice prerequisites + skill sources | `src/logic/classEngine/resolve.ts`, `src/logic/skillProficiencySources.ts` |
| Wizard/Warlock/Sorcerer fixtures | `src/logic/classEngine/fixtures.ts` |
| SRD lists present | `src/data/spellLibrary.ts` |
| DATA_VERSION 3 optional fields | `src/types.ts`, `src/logic/validate.ts` |

---

This audit does not authorise implementation of 2.8A–C until Marc agrees the sequence.
