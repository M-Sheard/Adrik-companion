# Adrik Companion — Master 2014 PHB implementation blueprint

Planning and investigation only. **No application, data-model, registry, or test changes in this commit.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Ruleset | 2014 Player’s Handbook only |
| Out of scope | 2024, Tasha optional features, Xanathar/SCAG extras, multiclassing, homebrew, Adrik-table |
| 2.7C | Accepted (Adrik Light Cleric is the regression lock) |
| This document supersedes | [Remaining 2014 PHB implementation plan](ADRIK-COMPANION-REMAINING-2014-PHB-IMPLEMENTATION-PLAN.md) as the **implementation roadmap** |
| Still authoritative | [2.8 caster architecture](ADRIK-COMPANION-2.8-CASTER-ARCHITECTURE-DESIGN.md) (`512ba84`, **approved**) for Wizard / Sorcerer / Warlock **first-wave field design**; [Complete class/subclass audit](ADRIK-COMPANION-COMPLETE-2014-CLASS-SUBCLASS-AUDIT.md) (`62ba38e`) as the baseline proof of live dispatch |
| PHB accuracy source for remaining specs | Remaining-plan revisions `071533e` and `774b266` (Expert Divination **2nd+**) are incorporated here |
| Production HEAD when written | `774b266` |

This is the single plan from which implementation milestones can be issued. Do not reopen 2.8A–C grouping. Do not rewrite the class engine. Do not implement a subclass merely because it can appear in a picker.

---

## 1. Executive summary

Nine of twelve 2014 PHB classes dispatch through the production class engine (`src/logic/classEngine/production/index.ts`). Each of those nine has **one** automated subclass. Wizard, Sorcerer, and Warlock are catalogue stubs (`engineDefinitionFor` → `null`). Forty PHB subclasses: **9 engine-true, 18 stored-only, 13 catalogue-only**.

“Engine-true” is not the same as “PHB-complete.” Several live classes have missing required choices or inaccurate rules (Bard Magical Secrets at 20, Bard rituals, Monk Diamond Soul, Land Natural Recovery anytime, Bard instruments, Monk tools). New classes must not ship more carefully than existing ones. Accuracy work on the live nine is **2.8D**, in parallel with 2.8A–C where it does not touch caster architecture.

The engine does **not** need a rewrite. Reuse production dispatch, `alwaysPreparedSpells`, known vs class-list prepare, Magical Secrets, `pickByMinLevel`, choice prerequisites, `skillProficiencySources`, fighting-style choices, resource pips/pools, Unarmoured Defence extras, and half/full caster tables.

**Additive work, in order:**

1. **2.8A–C** (approved, sequential): Wizard spellbook; Sorcerer Font of Magic; Warlock Pact Magic. First subclasses Evocation, Draconic, Fiend.
2. **2.8D** (existing-nine accuracy): rituals, Diamond Soul, Magical Secrets 18, optional cantrip-replace removal, optional instruments/tools.
3. **2.9–2.26**: remaining stored-only and catalogue subclasses, grouped only where a shared primitive or identical pattern justifies it.
4. **Creature-sheet design**, then Moon, then Beast Master (and later Chain combat). Do not fake forms or companions.

Combat resolution (smites, maneuver dice on attacks, Sneak Attack rolls, Rage resistances, Channel effects) stays **descriptive** unless a use, list, choice, or number can be stored honestly. That is a product limit, not a missing class.

A class or subclass is **labelled implemented** only when: required progression is present; mandatory choices work and gate creation/level-up; resources and recharge work; spellcasting rules work where applicable; features are PHB-accurate (including honest descriptive text); data survives save/reload/backup/restore; tests pass; user-facing behaviour has been checked on Android.

---

## 2. Current implementation audit

### 2.1 How “implemented” is decided

A selectable name is **not** implementation. Catalogue `implemented: true` is a pointer to a production engine row. Architecture fixtures never dispatch.

Inspected in this pass: `production/index.ts` (nine classes); each `*2014.ts`; `classCatalog.ts`; `choiceCompletion.ts`; `prepare.ts`; `spellcasting.ts`; `resources.ts`; `slotTables.ts`; `resolve.ts`; `types.ts`; `validate.ts`; Spells / Features / Character / Combat / creation screens.

| Layer | What “working” means here |
| --- | --- |
| Progression | 1–20 rows, resolved features, ASI events, level-up blocked by `requiredPendingChoices` |
| Choices | Stored on `classes[0].choices`; creation gated by `canCompleteCreation` |
| Resources | `classResourceUsage` + definition max/recharge; spend/restore/rest |
| Spellcasting | Slot table, collection, prepare/known/secrets, always-prepared |
| Sheet math | Unarmoured Defence AC; Jack of All Trades; Expertise doubling; Rogue class-skill sync |
| Descriptive | PHB text on Features; player tracks the table effect |

`grant-proficiency` / `grant-armor-training` on chassis proficiency features are **metadata**; the Character tab does not auto-tick armour/weapons except where `grantsSkillProficiency` + `skillProficiencySources` sync skills (Rogue class skills; planned Lore / Knowledge).

### 2.2 Live dispatch

`PRODUCTION_DEFINITIONS`: barbarian, bard, cleric, druid, fighter, monk, paladin, ranger, rogue. Wizard / Sorcerer / Warlock absent. 2024 catalogue empty.

Adrik is a 2014 Light Domain Cleric: prepared list, Channel, Warding Flare, `maxHp` 38, AC override 18. Every milestone regressions that sheet.

### 2.3 Honest status of the nine live classes

Legend: **Working** = engine enforces it. **Partial** = recorded or scaled but incomplete vs PHB. **Text** = descriptive only. **Missing** = required PHB piece not in the engine. **Inaccurate** = engine disagrees with 2014 PHB.

| Class | Subclass live | Working | Partial / text | Missing required choices | Inaccurate vs 2014 PHB |
| --- | --- | --- | --- | --- | --- |
| **Barbarian** | Berserker | Hit die d12; Str/Con saves; Rage uses (unlimited at 20); Unarmoured Defence AC; Extra Attack ref; subclass at 3 | Reckless, Danger Sense, Fast Movement, Feral Instinct, Brutal Critical, Relentless/Persistent Rage, Indomitable Might, Primal Champion, all Berserker features: **text**. Rage resistances not applied | 2 class skills (sheet ticks, consistent with non-Rogue pattern) | Fast Movement speed not applied (accepted descriptive) |
| **Bard** | Valor | Full known caster; Bardic Inspiration (Cha, long then short from 5); Jack of All Trades math; Expertise 2→4; Magical Secrets UI; Valor armour/weapons metadata; Extra Attack at 6 | Combat Inspiration, Battle Magic: **text**. Song of Rest die readout only | **3 instruments**; **3 class skills** (text only) | `ritual: 'none'` (PHB: known rituals as rituals). Magical Secrets third pair at **20** not **18**. `replaceCantripOnLevelUp: true` (Tasha, not PHB) |
| **Cleric** | Light | Full prepared; rituals when prepared; Channel 1/2/3; Destroy Undead CR readout; Light cantrip + domain spells + Warding Flare resource | Turn Undead, Radiance, Improved Flare, Corona, Divine Intervention: **text**. Potent Spellcasting registered, not combat | 2 class skills (sheet) | `replaceCantripOnLevelUp: true`. Domain at 1 is correct |
| **Druid** | Land | Full prepared; rituals when prepared; Wild Shape uses (unlimited 20) + Land CR gates; Land bonus cantrip + 8 terrain lists; Natural Recovery **budget** | Wild Shape combat, Land’s Stride / Nature’s Ward / Sanctuary: **text**. Nonmetal: **text** | 2 class skills (sheet) | Natural Recovery usable **without** a short rest (`slotRecovery.ts`). Cantrip replace on. Swamp 3rd uses id `acid-arrow` |
| **Fighter** | Battle Master | Fighting Style required at 1; Second Wind; Action Surge; Extra Attack 2/3/4; Indomitable; BM maneuvers `pickByMinLevel` 3→9; superiority dice | Maneuver effects, Know Your Enemy, Relentless: **text**. Fighting Style math not applied | 2 class skills (sheet). Student of War artisan tool is a **record** choice, not `grant-proficiency` | None blocking |
| **Monk** | Open Hand | Unarmoured Defence AC (no shield); Ki = level, short rest; Martial Arts / movement scaling; Extra Attack; Open Hand Wholeness 1/long rest | Almost all other features **text**, including Flurry/Patient/Step (ki spend is the class pool, effects descriptive) | **Artisan’s tools or one instrument** | Diamond Soul does **not** grant all saves and does **not** offer a 1 ki reroll (text tells the player to tick and spend by hand) |
| **Paladin** | Devotion | Half caster from 2; Divine Sense; Lay on Hands pool; Channel 1 from 3; Cleansing Touch; fighting style (Paladin list); Devotion always-prepared oath spells; Holy Nimbus optional L20 | Smite, auras, Channel options, Purity: **text** | 2 class skills (sheet) | None blocking. Channel remains 1 use (correct vs Cleric) |
| **Ranger** | Hunter | Half known from 2; Favoured Enemy / Natural Explorer growing picks; fighting style; Hunter four exclusive picks | All combat features **text**. Primeval Awareness, Land’s Stride, Hide, Vanish, Feral Senses, Foe Slayer: **text** | 3 class skills (sheet). Humanoid Favoured Enemy is **one** id, not two races + language | Humanoid option incomplete. Cantrip replace N/A (no cantrips) |
| **Rogue** | Thief | 4 class skills **gated and synced**; Expertise 2→4 with prerequisites; Sneak Attack dice readout; Stroke of Luck 1/short rest; thieves’ tools on proficiencies feature | All Thief features **text**. Cunning Action, Uncanny Dodge, Evasion, Reliable Talent, Blindsense, Elusive: **text**. Slippery Mind has `grant-proficiency` Wis saves but Character tab still manual | None at L1 beyond class skills + Expertise | None blocking |

### 2.4 Stored-only and catalogue-only

Eighteen subclasses on live classes: `implemented: false`, empty `features`/`resources`. Selectable; UI copy “Stored only.” Switching to them drops the live subclass’s grants (tested for Light vs other domains, Open Hand vs Shadow).

Thirteen subclasses sit on Wizard / Sorcerer / Warlock catalogue stubs. Creation can name them; `applySubclassSelection` refuses non-engine classes. No spellbook, Font of Magic, or Pact Magic.

### 2.5 Shared production assets already reusable

| Asset | Location | Used by |
| --- | --- | --- |
| Production dispatch | `production/index.ts`, `classAutomation.ts` | Nine classes |
| Choice + `pickByMinLevel` + prerequisites | `types.ts`, `resolve.ts` | Expertise, maneuvers, Ranger picks, fighting styles |
| `grantsSkillProficiency` + `skillProficiencySources` | `resolve.ts`, `skillProficiencySources.ts` | Rogue class skills |
| Always-prepared + granted cantrips | `spellcasting.ts`, features | Light, Devotion, Land |
| Magical Secrets | `prepare.ts`, `spellcasting.ts` | Bard 10/14/20 (live) |
| Full / half caster tables | `slotTables.ts` | Cleric, Druid, Bard / Paladin, Ranger |
| `third-caster-2014`, `pact-2014` | `slotTables.ts` **architecture-fixture** | Tests only |
| Resources pips/pool + rest | `resources.ts`, `ClassResourceControl.tsx` | Rage, Ki, Channel, LoH, BM dice, … |
| Unarmoured Defence extras on 10 | `unarmouredDefence.ts` | Monk, Barbarian |
| `heal-bonus-on-spell` | `mechanics.ts` | Registered, unused in production |
| Creation gate | `choiceCompletion.ts` | Required choices + cantrip/known/secrets deficits |
| Backup optional fields | `types.ts` `DATA_VERSION` 3, `validate.ts` | Known, secrets, sources, resource usage |

---

## 3. Complete 12-class coverage matrix

Status: **1** engine-usable (with listed gaps). **2** incomplete vs PHB while live. **4** not started.

| Class | Hit die | Saves | Subclass at | Spellcasting (PHB) | Live status | Mandatory engine choices today | Remaining class-level work | Wave |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Barbarian | d12 | Str, Con | 3 | None | 1 | Subclass at 3 | Totem; optional skill picks stay sheet-only | 2.24 |
| Bard | d8 | Dex, Cha | 3 | Known full; rituals; Magical Secrets 10/14/**18** | 2 | Cantrips + known; Expertise at 3; Secrets at 10+ | Ritual flag; Secrets 18; instruments; Lore | 2.8D, 2.14 |
| Cleric | d8 | Wis, Cha | 1 | Prepared full; rituals | 1 / 2 | Domain + cantrips | Six domains; optional cantrip-replace | 2.10–2.13, 2.8D |
| Druid | d8 | Int, Wis | 2 | Prepared full; rituals | 1 / 2 | Cantrips; Land circle + bonus cantrip at 2 | Natural Recovery eligibility (2.8A); Moon deferred | 2.8A, later Moon |
| Fighter | d10 | Str, Con | 3 | None (EK later) | 1 | Fighting Style at 1; subclass at 3 | Champion; third-caster + EK | 2.15, 2.17 |
| Monk | d8 | Str, Dex | 3 | None (ki-to-spell later) | 2 | Subclass at 3 | Diamond Soul; tools; Shadow; Four Elements | 2.8D, 2.25–2.26 |
| Paladin | d10 | Wis, Cha | 3 | Prepared half from 2 | 1 | Style at 2; subclass at 3 | Ancients; Vengeance | 2.9 |
| Ranger | d10 | Str, Dex | 3 | Known half from 2 | 1 | Favoured Enemy + Explorer at 1; style at 2 | Beast Master deferred; humanoid races later | later |
| Rogue | d8 | Dex, Int | 3 | None (AT later) | 1 | 4 skills + Expertise at 1; subclass at 3 | Assassin; AT | 2.16, 2.18 |
| Sorcerer | d6 | Con, Cha | 1 | Known full; Font of Magic; Metamagic | 4 | — | Entire class | **2.8B**, 2.23 |
| Warlock | d8 | Wis, Cha | 1 | Pact Magic; invocations; Arcanum | 4 | — | Entire class | **2.8C**, 2.22 |
| Wizard | d6 | Int, Wis | 2 | Spellbook; prepare from book; Arcane Recovery | 4 | — | Entire class | **2.8A**, 2.19–2.21 |

Wizard / Sorcerer / Warlock field-level chassis, slot tables, and first-subclass specs live in the **approved 2.8 design**. This blueprint does not redesign them.

---

## 4. Complete 40-subclass coverage matrix

Honesty column is what the app should do when that subclass is labelled implemented. Combat resolution stays descriptive unless noted.

| # | Subclass | Parent | At | Today | Wave | Honest automation when implemented |
| ---: | --- | --- | ---: | --- | --- | --- |
| 1 | Path of the Berserker | Barbarian | 3 | Engine-true; features text | Live | Rage uses already class-level. Frenzy etc. stay text |
| 2 | Path of the Totem Warrior | Barbarian | 3 | Stored | 2.24 | Spirit Seeker rituals; Bear/Eagle/Wolf at 3/6/14; combat text |
| 3 | College of Lore | Bard | 3 | Stored | 2.14 | 3 skill picks; Magical Secrets at **6** extra; Cutting Words text |
| 4 | College of Valor | Bard | 3 | Engine-true | Live + 2.8D | Armour/weapons; Extra Attack 6. Secrets 10/14/**18** after 2.8D |
| 5 | Knowledge Domain | Cleric | 1 | Stored | 2.11 | Domain spells; 2 languages + 2 Expertise skills; Channel text; Visions 1/short rest |
| 6 | Life Domain | Cleric | 1 | Stored | 2.10 | Domain spells; heavy armour; Disciple readout; Preserve Life optional pool |
| 7 | Light Domain | Cleric | 1 | Engine-true | Live | Domain spells; *light*; Warding Flare. Radiance/Corona text |
| 8 | Nature Domain | Cleric | 1 | Stored | 2.11 | Domain spells; heavy armour; skill pick; **druid** cantrip pick |
| 9 | Tempest Domain | Cleric | 1 | Stored | 2.12 | Domain spells; martial/heavy; Wrath uses = Wis; Destructive Wrath text |
| 10 | Trickery Domain | Cleric | 1 | Stored | 2.13 | Domain spells; Blessing 1 hour/replace; **no** duplicate token |
| 11 | War Domain | Cleric | 1 | Stored | 2.12 | Domain spells; martial/heavy; War Priest uses = Wis |
| 12 | Circle of the Land | Druid | 2 | Engine-true | Live + 2.8A | Terrain lists; bonus cantrip; Natural Recovery **short-rest gated** |
| 13 | Circle of the Moon | Druid | 2 | Stored | **Defer** | Creature/form model. Do not ship Land CR as Moon |
| 14 | Champion | Fighter | 3 | Stored | 2.15 | Second Fighter style at 10. Crit range text |
| 15 | Battle Master | Fighter | 3 | Engine-true | Live | Maneuver picks + dice. Effects text |
| 16 | Eldritch Knight | Fighter | 3 | Stored | 2.17 | Third-caster; abj/evoc + exceptions 3/8/14/20 |
| 17 | Way of the Open Hand | Monk | 3 | Engine-true | Live + 2.8D | Wholeness resource. Technique text. Diamond Soul is **class** 2.8D |
| 18 | Way of Shadow | Monk | 3 | Stored | 2.25 | *minor illusion*; 2 ki Shadow Arts; no extra-ki upcast |
| 19 | Way of the Four Elements | Monk | 3 | Stored | 2.26 | Discipline picks; extra ki from 5th, caps 3/4/5/6 |
| 20 | Oath of the Ancients | Paladin | 3 | Stored | 2.9 | Always-prepared oath spells; Undying Sentinel 1/long rest |
| 21 | Oath of Devotion | Paladin | 3 | Engine-true | Live | Oath spells. Channel/aura text |
| 22 | Oath of Vengeance | Paladin | 3 | Stored | 2.9 | Always-prepared oath spells; Channel text |
| 23 | Beast Master | Ranger | 3 | Stored | **Defer** | Companion entity. Identity is a required pick |
| 24 | Hunter | Ranger | 3 | Engine-true | Live | Four exclusive picks. Combat text |
| 25 | Arcane Trickster | Rogue | 3 | Stored | 2.18 | Third-caster; ench/ill + exceptions; granted *mage hand* |
| 26 | Assassin | Rogue | 3 | Stored | 2.16 | Automatic disguise + poisoner’s kits. Combat text |
| 27 | Thief | Rogue | 3 | Engine-true; features text | Live | Class skills/Expertise are class features |
| 28 | Draconic Bloodline | Sorcerer | 1 | Catalogue | **2.8B** | Ancestor; AC 13+Dex; HP bonus. Rest text |
| 29 | Wild Magic | Sorcerer | 1 | Catalogue | 2.23 | Tides 1/long rest; **DM-called** surge, not auto every spell |
| 30 | The Archfey | Warlock | 1 | Catalogue | 2.22 | Expanded list; Fey Presence / Misty Escape / Dark Delirium 1/short rest |
| 31 | The Fiend | Warlock | 1 | Catalogue | **2.8C** | Expanded list; luck **1/short or long rest**; rest-changeable resilience |
| 32 | The Great Old One | Warlock | 1 | Catalogue | 2.22 | Expanded list; Entropic Ward 1/short rest; Create Thrall replace-limit |
| 33 | School of Abjuration | Wizard | 2 | Catalogue | 2.19 | Arcane Ward pool (create 1st+ abjuration 1/long rest; restore 2×spell level) |
| 34 | School of Conjuration | Wizard | 2 | Catalogue | 2.21 | Benign Transposition recharges by 1st+ conjuration, not a long-rest pip |
| 35 | School of Divination | Wizard | 2 | Catalogue | 2.19 | Portent; Expert Divination **2nd+** slot cast; Third Eye pick |
| 36 | School of Enchantment | Wizard | 2 | Catalogue | 2.21 | Instinctive Charm per-attacker long-rest lock, not a daily pip |
| 37 | School of Evocation | Wizard | 2 | Catalogue | **2.8A** | Spellbook chassis; school text; Overchannel uses optional |
| 38 | School of Illusion | Wizard | 2 | Catalogue | 2.21 | *minor illusion* or **other Wizard cantrip if already known**; Illusory Self 1/short rest |
| 39 | School of Necromancy | Wizard | 2 | Catalogue | 2.21 | *animate dead* in book at 6; no undead roster |
| 40 | School of Transmutation | Wizard | 2 | Catalogue | 2.20 | Stone benefit changeable on 1st+ transmutation; Shapechanger 1/short rest, *polymorph* prepared, self CR ≤ 1 |

**Counts:** 9 live · 18 stored · 13 catalogue · 2 deferred after that (Moon, Beast Master) · 0 extra-book.

---

## 5. Shared architecture and dependency map

Additive extensions only. No rules scripting language. Prefer existing types.

### 5.1 Already designed in 2.8 (do not redesign)

Authoritative: 2.8 design §§3–8.

| Capability | First consumer | Dependents |
| --- | --- | --- |
| `wizardFoundSpellIds` / `spellbookIds`; prepare from book; `ritual: 'book'` | 2.8A Wizard | 2.19–2.21 schools |
| `slotRecoveryEligible` (short-rest gate) | 2.8A Arcane Recovery **and** Land | — |
| Collection UI modes `known` \| `prepared-list` \| `spellbook` \| pact row | 2.8A | 2.8B/C, 2.17 third-caster |
| `createdSpellSlots` + Font of Magic | 2.8B | 2.23 Bend Luck |
| Draconic `unarmouredBase` 13 + derived HP bonus | 2.8B | — |
| `pactMagicUsage`; promote `pact-2014` | 2.8C | 2.22 patrons |
| Invocations + `known-cantrip` prerequisite + replace-one on level | 2.8C | — |
| Book of Ancient Secrets ≠ Wizard book | 2.8C | — |
| Fiendish Resilience rest window | 2.8C | Do **not** reuse for Transmuter’s Stone |
| `expandedSpellIds` (learnable, not auto-known) | 2.8C Fiend | 2.22 |

**2.8C PHB correction at implementation (do not rewrite the 2.8 document):** Dark One’s Own Luck is **1/short or long rest**, not long-rest-only.

### 5.2 Must be built once for remaining work

| Capability | Consumers | Shape | Do not |
| --- | --- | --- | --- |
| Promote `third-caster-2014` | EK, AT | Existing table (slots from class 3). Known-count **per subclass** | Use Ranger known table; write 1–9 maxes before 3; use pact |
| School-restricted known list | EK abj/evoc; AT ench/ill | Library school + any-school exceptions at **3, 8, 14, 20** | Reuse Magical Secrets; use full Wizard list |
| Extra cantrip from another list | Nature, Illusion fork, AT *mage hand*, Tome | Existing `grantedCantrips` | Consume class cantrip slots |
| Domain / oath always-prepared | Remaining Cleric, Ancients, Vengeance | Existing `alwaysPreparedSpells` | Count against prepare cap |
| Second fighting style | Champion 10 | `pickByMinLevel` `{1:1, 10:2}` or extra L10 choice | Paladin/Ranger styles; AC math |
| Magical Secrets at 6 | Lore | Extra pair, `countsTowardKnownTable: false` | Steal Valor 10/14/18 budget |
| Expertise on subclass skills | Knowledge | Same as Rogue/Bard | Wipe independent ticks |
| Ki-to-spell | Shadow, Four Elements | Spend N ki to mark a listed spell (effect descriptive). Four Elements extra ki from **5th** | Create slots; upcast Shadow Arts |
| Portent store | Divination 2 / 14 | `portentRolls?: number[]` length 2 then 3; long rest; one replaced roll per turn | Spell slots; sorcery points |
| Arcane Ward pool | Abjuration | Create on 1st+ abjuration 1/long rest; max 2×level+Int; restore **2 × spell level** | Character HP; temp HP |
| Cast-triggered exclusive pick | Transmuter’s Stone | Change benefit when recording a 1st+ transmutation while stone on person | Fiendish Resilience rest window |
| Ritual-only grants (no caster class) | Totem Spirit Seeker / Walker | Show granted ritual text; no Barbarian slot table | Pact or Wizard slots |
| **Creature / form sheet** | Moon, Beast Master, later Chain combat | **New design** (§5.3). Not 2.8 fields | Overload `customResources` as a beast |

### 5.3 Creature / form sheet (proposed, not started)

Moon, Beast Master, and Pact of the Chain **combat** all need a creature record. 2.8C Chain grants ritual *find familiar* only; statistics stay unsupported until this design is approved.

**Proposal (for a later design milestone, not this implementation drop):**

- New optional `companions?: CompanionRecord[]` (or a single `formSheet`) on `CharacterState`, omitted on Adrik.
- Identity fields the player must pick: name, creature kind (PHB list or CR-gated options), size, CR.
- Combat numbers (HP, AC, attacks) are either looked up from a small PHB-legal table **or** entered manually — decide in that design, do not invent stats here.
- Moon: current form, remaining form HP, CR cap from **Moon** table (CR 1 at 2; level÷3 from 6), elemental at 10 (costs **two** Wild Shape uses).
- Beast Master: one companion, Medium or smaller, CR ≤ 1/4 (2014 PHB **allows flyers**).
- Until that design is approved: Moon and Beast Master stay stored-only. Shipping Land CR text on a Moon sheet is a rules lie.

This may need `DATA_VERSION` 4. Ordinary subclass resources must not wait on it.

### 5.4 Collection and slot invariants

- Ordinary `spellSlots[1–9]`: full, half, **third** only.
- Pact: `pactMagicUsage` only. Arcanum: four long-rest resources.
- Wizard book ≠ known list ≠ Magical Secrets ≠ Book of Ancient Secrets ≠ EK/AT known wizard spells.
- Third-casters are **known** casters, not prepared Wizards.
- One `classes[0]` today. Subclass resources keyed by definition `subclassId`. Switching subclass drops that subclass’s grants immediately; already-known extra spells stay until the player changes them (decision 9).

### 5.5 Dependency graph

```
2.8A (book + Land eligibility)
 ├─ 2.8B (known + Font) ─┬─ 2.8C (pact) ─ 2.22 patrons
 │                       └─ 2.23 Wild Magic
 ├─ 2.19–2.21 remaining Wizard schools
 ├─ 2.9 oaths, 2.10–2.13 domains (Cleric prepare UI lock)
 └─ 2.8D accuracy (Land tests already moving in 2.8A)

2.8B/C known UI
 └─ 2.17 third-caster + EK ─ 2.18 AT

Magical Secrets (live) ─ 2.14 Lore
Fighting styles (live) ─ 2.15 Champion
Ki (live) ─ 2.25 Shadow ─ 2.26 Four Elements
Creature sheet (not started) ─ Moon, Beast Master, later Chain combat
```

**Sequential:** 2.8A → 2.8B → 2.8C; 2.17 → 2.18; 2.25 → 2.26; creature design → Moon → Beast Master.

**Parallel after 2.8A:** 2.8D (if approved), 2.9, 2.10. They do not need Pact or Font of Magic.

**Do not** merge 2.8A/B/C, EK+AT, or Moon+Beast Master.

---

## 6. Class-by-class implementation specifications

Combat stays descriptive. Feature lists are 2014 PHB. “Live” means production today.

### 6.1 Barbarian (live)

| Level | Feature | Live | Remaining |
| ---: | --- | --- | --- |
| 1 | Rage | Uses table; unlimited 20 | Resistances/advantage text |
| 1 | Unarmoured Defence | AC wired (Dex+Con) | — |
| 2 | Reckless Attack, Danger Sense | Text | Stay text |
| 5 | Extra Attack, Fast Movement | Extra Attack ref; speed text | Stay text |
| 7–20 | Feral Instinct through Primal Champion | Text | Stay text |
| 4/8/12/16/19 | ASI | Events | Manual scores |

**Skills:** PHB 2 from a list — sheet ticks, not an engine choice (2.7C Rogue-only skill-choice pattern). **Subclass at 3.** Tests already require subclass before L4.

### 6.2 Bard (live; accuracy 2.8D)

| Level | Feature | Live | Remaining |
| ---: | --- | --- | --- |
| 1 | Spellcasting | Known full; **no** ritual flag | `ritual: 'known'` or view flag (2.8D) |
| 1 | Bardic Inspiration | Cha uses; long, then short from 5 | Die is scaling readout |
| 1 | Cantrips / known | Tables; **cantrip replace on** | New classes must not copy replace. Removal from Bard needs 2.8D approval |
| 1 | Instruments (3) | Text | Optional 2.8D engine choice |
| 1 | Class skills (3) | Text | Optional; do not invent backgrounds |
| 2 | Jack of All Trades, Song of Rest | JoaT math; die readout | — |
| 3 | Expertise | 2 then 4 at 10 | — |
| 5 | Font of Inspiration | Short-rest Inspiration | — |
| 6 | Countercharm | Text | — |
| 10/14/**18** | Magical Secrets | Live **10/14/20** | Move third pair to **18**, counts toward known table (2.8D) |
| 20 | Superior Inspiration | Feature present | — |

Spells known column (PHB): 4 → 22 at 18 (includes Secrets). Do not add a 20th extra pair after the move.

### 6.3 Cleric (live)

Prepared Wis+level; rituals when prepared; Channel 1/2/3 at 2/6/18 short+long; Destroy Undead CR readout; Divine Intervention text. Domain at **1**. Cantrip replace on (2.8D decision). Light is the lock. Remaining work is domains 2.10–2.13.

### 6.4 Druid (live)

Prepared Wis+level; rituals when prepared; Wild Shape 2 uses short rest, unlimited 20; Land CR table in `wildShapeLimitsAt` (**must not** be reused for Moon). Natural Recovery: generalise helper in 2.8A and **require short rest**. Nonmetal stays text.

### 6.5 Fighter (live)

Fighting Style required at 1 (Fighter list). Second Wind 1/short. Action Surge 1 then 2 at 17. Extra Attack 5/11/20. Indomitable 9/13/17 long rest. Champion and EK are remaining.

### 6.6 Monk (live; accuracy 2.8D)

Ki = class level, short rest. Unarmoured Defence Dex+Wis, no shield. Martial Arts die and speed scaling. Diamond Soul 14: **grant all six saves** and **1 ki to reroll a failed save** (2.8D). Tool/instrument: optional 2.8D choice. Ki-to-spell is 2.25, not a class rewrite.

### 6.7 Paladin (live)

Half caster from 2; prepare Cha+⌊level/2⌋. Divine Sense 1+Cha. Lay on Hands level×5 pool. Channel **1** from 3, short rest. Fighting Style at 2 (Paladin subset). Cleansing Touch 14. Ancients and Vengeance are 2.9 (same oath-spell pattern as Devotion).

### 6.8 Ranger (live)

Known half from 2; replace one known on Ranger level. Favoured Enemy / Natural Explorer growing picks (record only). Humanoid two-races + language later (decision 4). Beast Master deferred.

### 6.9 Rogue (live)

Four class skills gated and sourced. Expertise with skill/tool prerequisites. Sneak Attack dice readout. Stroke of Luck 20. Assassin 2.16; AT 2.18.

### 6.10 Wizard (not started — 2.8A)

Do not prepare from the full Wizard list. Chassis, copy/found/inscribe, Arcane Recovery, Evocation, Spell Mastery/Signature Spells **unsupported** in 2.8: see 2.8 design §5.1 and §14. **No** cantrip replacement. Subclass at 2.

### 6.11 Sorcerer (not started — 2.8B)

Known full caster; Font of Magic at 2 (points = level); Flexible Casting; Metamagic 2 at 3, +1 at 10 and 17; **no** cantrip replacement. Draconic first (2.8B); Wild Magic 2.23. See 2.8 §5.2.

### 6.12 Warlock (not started — 2.8C)

Pact Magic only; invocations from 2 with replace-one per Warlock level; Pact Boon at 3; Mystic Arcanum 11/13/15/17; **no** cantrip replacement. Fiend first. Luck recharge: **short or long rest**. See 2.8 §5.3 (all 32 invocations).

---

## 7. Subclass-by-subclass implementation specifications

Where this section would repeat the remaining-plan PHB tables, the rules are stated in full so a milestone can be issued from this file. Live subclasses are specified as **keep / fix**, not rebuilt.

### 7.1 Live subclasses (keep; fix only via 2.8D / 2.8A)

**Light Domain.** Always-prepared: *burning hands, faerie fire; flaming sphere, scorching ray; daylight, fireball; guardian of faith, wall of fire; flame strike, scrying*. Granted *light*. Warding Flare Wis-mod/long rest. Radiance / Improved Flare / Potent Spellcasting / Corona: text. **Do not** change Adrik without 2.8D approval.

**Battle Master.** Maneuvers `pickByMinLevel`; superiority dice 4/5/6; die size scaling. Student of War: keep as recorded tool unless a later tool-proficiency design lands. Effects text.

**Thief / Berserker / Open Hand / Devotion / Land / Hunter / Valor.** Keep chassis. Land Recovery eligibility is 2.8A. Valor Secrets 18 is 2.8D. Open Hand does not include Diamond Soul (class 14).

### 7.2 Paladin oaths (2.9)

Always-prepared at 3/5/9/13/17; Channel text; optional L20 1/long-rest tracker. Paladin Channel stays **1** use.

**Ancients:** *ensnaring strike, speak with animals; moonbeam, misty step; plant growth, protection from energy; ice storm, stoneskin; commune with nature, tree stride*. Undying Sentinel 15: drop to 1 HP, **1/long rest**.

**Vengeance:** *bane, hunter’s mark; hold person, misty step; haste, protection from energy; banishment, dimension door; hold monster, scrying*.

**Tests:** Devotion spells absent on Ancients; Adrik untouched.

### 7.3 Cleric domains (2.10–2.13)

Domain spells always prepared, not in the cap. Channel **uses** stay the class resource.

**Life:** *bless, cure wounds; lesser restoration, spiritual weapon; beacon of hope, revivify; death ward, guardian of faith; mass cure wounds, raise dead*. Heavy armour. Disciple of Life: `heal-bonus-on-spell` readout 2+spell level (no auto HP). Preserve Life: optional 5×level pool calculator.

**Knowledge:** *command, identify; augury, suggestion; nondetection, speak with dead; arcane eye, confusion; legend lore, scrying*. **Required:** two language names; two of Arcana/History/Nature/Religion with Expertise. Knowledge of the Ages and Read Thoughts are **Channel** options (not extra pools). Visions of the Past **1/short or long rest**.

**Nature:** *animal friendship, speak with animals; barkskin, spike growth; plant growth, wind wall; dominate beast, grasping vine; insect plague, tree stride*. Heavy armour. **Required:** one of Animal Handling/Nature/Survival; one **druid** cantrip (not Cleric cap).

**Tempest:** *fog cloud, thunderwave; gust of wind, shatter; call lightning, sleet storm; control water, ice storm; destructive wave, insect plague*. Martial + heavy. Wrath of the Storm: Wis-mod uses (min 1), long rest. Destructive Wrath: Channel, text.

**War:** *divine favor, shield of faith; magic weapon, spiritual weapon; crusader’s mantle, spirit guardians; freedom of movement, stoneskin; flame strike, hold monster*. Martial + heavy. War Priest: Wis-mod uses (min 1), long rest.

**Trickery:** *charm person, disguise self; mirror image, pass without trace; blink, dispel magic; dimension door, polymorph; dominate person, modify memory*. Blessing of the Trickster: 1 hour or until used again (not a rest pip). Invoke Duplicity: **no** second Combat token.

### 7.4 College of Lore (2.14)

| Level | Feature | Automate |
| ---: | --- | --- |
| 3 | Bonus Proficiencies | **Required** three skills, `grantsSkillProficiency` |
| 3 | Cutting Words | Text (spend Inspiration) |
| 6 | Additional Magical Secrets | Two any-list spells; **do not** count against known |
| 14 | Peerless Skill | Text |

Do not copy live Secrets-at-20. Do not bundle ritual/cantrip-replace fixes unless 2.8D is in the same PR (prefer not).

### 7.5 Champion (2.15) and Assassin (2.16)

**Champion:** Improved Critical 3 (19–20, text); Remarkable Athlete 7 (text); **required** second Fighter style at 10; Superior Critical 15 (text); Survivor 18 (text).

**Assassin:** automatic disguise kit + poisoner’s kit (**not** a pick). Assassinate 3 / Infiltration Expertise 9 / Impostor 13 / Death Strike 17: text.

### 7.6 Eldritch Knight (2.17) and Arcane Trickster (2.18)

Promote `third-caster-2014`. **No** cantrip replacement. Intelligence. Replace one known spell on class level-up. School filter + any-school at 3/8/14/20.

**EK known (PHB p.75, lock in tests):** 3 at 3rd, then 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13 at 4–20. Cantrips 2 at 3, 3 at 10. Abjuration and evocation except the exception slots. Weapon Bond / War Magic / Eldritch Strike / Arcane Charge / Improved War Magic: text.

**AT:** same slots and known column. *mage hand* **granted** + two Wizard cantrips at 3 (three total), fourth at 10. Enchantment and illusion except exceptions. Legerdemain / Magical Ambush / Versatile Trickster / Spell Thief: text.

Files: `slotTables.ts` origin production; `spellcasting.ts` / `prepare.ts` school filter; `SpellsScreen` third-caster pips (extend 2.8 UI, do not fork); `fighter2014.ts` / `rogue2014.ts`.

### 7.7 Wizard schools after Evocation

Savant at 2 is always gold/time text. Do not auto-learn a school spell list.

**Abjuration (2.19).** Create ward when casting a **1st+ abjuration**, 1/long rest. Max HP = 2×Wizard level + Int. Lasts until long rest. **Whenever** you cast a 1st+ abjuration, ward regains **twice that spell’s level**. Player records remaining. Projected Ward / Improved Abjuration / Spell Resistance: text. Tests: cantrip does not restore; 3rd-level restores 6; L2 Int 16 max = 7.

**Divination (2.19).** Portent: two d20s after **long** rest; spend **before** the roll; one replaced roll per turn; unused discarded next long rest; three dice at 14. **Expert Divination:** cast a **divination of 2nd level or higher using a spell slot**; regain one expended slot **lower** than the slot used and **not above 5th**. **Reject** 1st-level spells, cantrips, non-divination, slot-free casts, illegal refunds. Third Eye: required sense pick each use; 1/short or long rest.

**Transmutation (2.20).** Stone: 8 hours to create; one benefit; **change when casting a 1st+ transmutation** while the stone is on your person; Con-save grant only while that benefit is selected. **Shapechanger:** add *polymorph* to the book; **1/short rest** slot-free self-only beast CR ≤ 1; *polymorph* must be **prepared** (Sage Advice); slot casting still allowed if prepared. Master Transmuter: text.

**Conjuration, Enchantment, Illusion, Necromancy (2.21).**

- Conjuration 2 Minor Conjuration text; 6 Benign Transposition recharges by **1st+ conjuration**; 10/14 text.
- Enchantment 2 Hypnotic Gaze (24h lock on success); 6 Instinctive Charm **not** a daily pip (attacker who saves is locked until long rest); 10/14 text.
- Illusion 2 learn *minor illusion* or **another Wizard cantrip if already known**; 6 text; 10 Illusory Self **1/short or long rest**; 14 text.
- Necromancy 2 Grim Harvest text; 6 add *animate dead* to the book; 10 necrotic resistance + max HP cannot be reduced, text; 14 text. No undead roster.

### 7.8 Sorcerer Wild Magic (2.23)

Surge is **not** automatic on every spell. After a **1st+ sorcerer spell**, the **DM** may call a **d20**; surge on a **1**. Tides of Chaos: 1/long rest, spend for advantage. **While Tides is expended**, the DM may skip the d20 and call a **table** surge after a 1st+ sorcerer spell; Tides then returns. Bend Luck: spend 2 sorcery points + text. Controlled Chaos / Spell Bombardment: text. Must not grant Draconic AC/HP.

### 7.9 Warlock patrons after Fiend (2.22)

Expanded lists are learnable, not auto-known. Pact pips unchanged.

**Archfey:** *faerie fire, sleep; calm emotions, phantasmal force; blink, plant growth; dominate beast, greater invisibility; dominate person, seeming*. Fey Presence, Misty Escape, Dark Delirium: **1/short or long rest**. Beguiling Defenses: text, no pip.

**Great Old One:** *dissonant whispers, Tasha’s hideous laughter; detect thoughts, phantasmal force; clairvoyance, sending; dominate beast, Evard’s black tentacles; dominate person, telekinesis*. Entropic Ward **1/short or long rest**. Create Thrall: one creature until you use it again (**no** rest pip).

### 7.10 Totem Warrior (2.24)

PHB **Bear, Eagle, Wolf** only (no SCAG Elk/Tiger). Independent required picks at 3, 6, 14. Combat totems text.

| Level | Feature | Automate |
| ---: | --- | --- |
| 3 | Spirit Seeker | Ritual-only *beast sense* and *speak with animals*. No slots, no spellcasting ability |
| 3 | Totem Spirit | Required animal pick |
| 6 | Aspect of the Beast | Required independent pick |
| 10 | Spirit Walker | Ritual-only *commune with nature* |
| 14 | Totemic Attunement | Required independent pick |

### 7.11 Shadow (2.25) and Four Elements (2.26)

Shared ki-to-spell: spend existing Ki to record a listed spell; effects descriptive.

**Shadow:** granted *minor illusion*. Shadow Arts: **2 ki** for *darkness, darkvision, pass without trace, silence*. **No** extra-ki upcast. Shadow Step 6 / Cloak of Shadows 11 / Opportunist 17: text.

**Four Elements:** Elemental Attunement + **one** other at 3; +1 at 6, 11, 17; **replace one** when gaining a new one. Wisdom is the spellcasting ability; no materials.

From **5th**, extra ki may raise a discipline **spell that scales**. Max ki (base + extras): 5–8 → 3; 9–12 → 4; 13–16 → 5; 17–20 → 6. Example: Sweeping Cinder Strike 2 ki; at 5th spend 3 to cast *burning hands* at 2nd.

Complete PHB list: Elemental Attunement (free); Fangs of the Fire Snake 1; Fist of Four Thunders 2 (*thunderwave*); Fist of Unbroken Air 2; Rush of the Gale Spirits 2 (*gust of wind*); Shape the Flowing River 1; Sweeping Cinder Strike 2 (*burning hands*); Water Whip 2; Clench of the North Wind 3 (*hold person*, Monk 6); Gong of the Summit 3 (*shatter*, 6); Flames of the Phoenix 4 (*fireball*, 11); Mist Stance 4 (*gaseous form*, 11); Ride the Wind 4 (*fly*, 11); Breath of Winter 6 (*cone of cold*, 17); Eternal Mountain Defense 5 (*stoneskin* self, 17); River of Hungry Flame 5 (*wall of fire*, 17); Wave of Rolling Earth 6 (*wall of stone*, 17).

### 7.12 Deferred: Moon and Beast Master

**Moon.** Combat Wild Shape: bonus-action Wild Shape; while shaped, bonus action spend a slot to regain **1d8 HP per slot level**. CR **1** at 2; from 6, CR = level÷3. Primal Strike 6 text. Elemental Wild Shape 10: **two** Wild Shape uses. Thousand Forms 14: *alter self* at will, text. **Requires §5.3.**

**Beast Master.** Required beast pick: Medium or smaller, CR ≤ 1/4, flyers allowed. Exceptional Training 7, Bestial Fury 11, Share Spells 15. **Requires §5.3.**

---

## 8. Player-choice and character-creation requirements

Use the existing generic choice system (`ChoiceDefinition`, `ChoiceList`, `creationSpellSections`, `requiredPendingChoices`). Do **not** add per-class hardcoded choice screens unless a collection (spellbook, pact, Magical Secrets) already has a dedicated spell UI — those extend `choiceCompletion.ts` / Spells tab, they are not new screens.

Descriptive feature text is **not** an implemented choice. A pick is implemented only when the player can select it, it is stored, creation or level-up can gate on it, and dropping the class/subclass removes it.

A character must not appear complete (`canCompleteCreation`) while mandatory choices remain `required-pending` or spell deficits remain.

### 8.1 Creation (mandatory unless noted)

| When | Choice | System |
| --- | --- | --- |
| All engine classes at subclass level | Subclass | Existing `subclass` choice |
| Bard L1 | 2 cantrips, 4 known | Spell sections |
| Bard L1 | 3 instruments | **Missing** — optional 2.8D |
| Cleric L1 | Domain, 3 cantrips | Existing |
| Cleric Knowledge | 2 languages + 2 Expertise skills | New domain choices |
| Cleric Nature | Skill + druid cantrip | New |
| Druid L1 | Cantrips; at 2 Land: circle + bonus cantrip | Existing |
| Fighter L1 | Fighting Style | Existing |
| Fighter BM L3 | Maneuvers + artisan tool record | Existing |
| Monk L1 | Tools or instrument | **Missing** — optional 2.8D |
| Paladin L2 | Fighting Style | Existing |
| Ranger L1 | Favoured Enemy, Natural Explorer | Existing |
| Ranger L2 | Fighting Style, known spells | Existing |
| Ranger Hunter L3 | Hunter’s Prey | Existing |
| Rogue L1 | 4 class skills, Expertise | Existing |
| Wizard (2.8A) | Cantrips; book count 6 or 6+2×(L−1); subclass at 2+ | New `spellbook` creation section |
| Sorcerer (2.8B) | Origin (+ Draconic ancestor); cantrips; known; Metamagic at 3+ | Known sections + choices |
| Warlock (2.8C) | Patron; cantrips; known; invocations from 2; Pact Boon at 3; Tome cantrips; Book of Ancient Secrets two rituals if taken | 2.8 design §6.2 |

Prepared lists (Cleric/Druid/Paladin/Wizard prepared subset) do **not** block Finish today; keep that policy unless a later product decision changes it.

### 8.2 Level-up

| Trigger | Choice |
| --- | --- |
| ASI levels | Manual ability scores (existing events) |
| Known casters | Learn additional; optional replace one known |
| Wizard | Add 2 book spells; **no** cantrip replace; gain cantrip only at 4 and 10 |
| Bard/Cleric/Druid live | Cantrip replace **on** until 2.8D removes it |
| Warlock | Invocation pick increase when the table says so; **optional** replace one invocation every Warlock level from 2 |
| Four Elements 6/11/17 | New discipline; optional replace one |
| Totem 3/6/14 | Animal pick |
| Champion 10 | Second fighting style |
| Lore 6 / Bard 10/14/18 | Magical Secrets |
| EK/AT 3/8/14/20 | Any-school exception |
| Illusion 2 | Extra Wizard cantrip if *minor illusion* already known |

### 8.3 Rest-time and use-time (not creation)

| Feature | When | Mandatory? |
| --- | --- | --- |
| Fiendish Resilience type | After short or long rest at 10+ | Yes to close the window |
| Transmuter’s Stone benefit | On create; change on 1st+ transmutation | Initial pick yes |
| Third Eye sense | Each use | Yes each use |
| Portent rolls | After long rest (player enters or rolls) | Yes to use Portent |
| Wild Magic surge / Tides restore | DM call | Optional tracker |
| Spell preparation replace-all | Long rest window | Existing |

### 8.4 Optional vs mandatory

Deferrable choices (`deferrable: true`) must not block creation. Invocation **replacement** is optional. Hunter later picks at 7/11/15 are required when those features appear (`required-pending` at that level). Blessing of the Trickster ally name is optional flavour.

### 8.5 Incomplete-character UX

Keep `PendingChoicesBanner`, creation modal, and disabled level-up when `requiredPending` or spell deficits exist. Upcoming subclass at next level must **not** block reaching that level (already true). After 2.8A, Wizard book deficit must appear in `spellDeficitItems` the same way known-spell deficits do.

---

## 9. Full implementation sequence

Each wave is one reviewable drop. Files listed are the **main** areas, not an exhaustive git list.

### Milestone template (every wave)

- Definitions + tests for new subclass/class.
- Isolation: sibling subclasses grant nothing; Adrik unchanged; `DATA_VERSION` 3 unless the wave’s design says otherwise.
- Creation gate for new required picks.
- Backup: new keys omitted on old sheets.
- Android: table in §10.

### 2.8A — Wizard + Evocation + slot-recovery eligibility

**Covers:** Wizard 1–20 chassis; School of Evocation; Land Natural Recovery short-rest gate.  
**Features:** Spellbook found/book/prepare; Arcane Recovery; Evocation text + optional Overchannel uses. **No** cantrip replace. Spell Mastery / Signature Spells stay unsupported.  
**Shared:** `spellbookIds`, `wizardFoundSpellIds`, `slotRecoveryEligible`, collection UI third mode.  
**Depends on:** 2.7C.  
**Files:** `types.ts`, `validate.ts`, `prepare.ts`, `spellcasting.ts`, `slotRecovery.ts`, `choiceCompletion.ts`, `SpellsScreen.tsx`, `CombatScreen.tsx`, new `wizard2014.ts`, `production/index.ts`, `unarmouredDefence.ts` untouched.  
**Risks:** Wizard looking like a Cleric if UI still forks on `!== 'known'`; Land Recover button remaining anytime.  
**Tests / Android / accept:** 2.8 design §§10–11, 13. Adrik HP 38, Light spells, Land Recovery **fails** unless a short rest just finished.

### 2.8B — Sorcerer + Draconic + Font of Magic

**Covers:** Sorcerer chassis; Draconic Bloodline.  
**Shared:** `createdSpellSlots`, sorcery points, Metamagic choices, Draconic AC 13+Dex, derived HP.  
**Depends on:** 2.8A UI habits.  
**Files:** new `sorcerer2014.ts`, `unarmouredDefence.ts` (base 13), HP breakdown UI, Spells/Combat.  
**Risks:** silently rewriting `maxHp`; copying Bard cantrip replace.  
**Accept:** 2.8 §5.2, §10.2, §11. Wild Magic stored-only.

### 2.8C — Warlock + Fiend + Pact + invocations

**Covers:** Warlock chassis; Fiend; all 32 PHB invocations; Pact Boon; Book of Ancient Secrets.  
**PHB correction vs 2.8 text:** Dark One’s Own Luck **short or long rest**.  
**Depends on:** 2.8B known UI.  
**Files:** new `warlock2014.ts`, promote `pact-2014`, `pactMagicUsage`, Combat pact row, invocation catalogue.  
**Risks:** stuffing pact into `spellSlots[1–9]`; Book of Ancient Secrets as Wizard book.  
**Accept:** 2.8 §5.3, §10.3, §11. Ordinary slots stay 0. Archfey/GOO stored-only.

### 2.8D — Existing-nine PHB accuracy

**Covers:** no new class.  
**Included (recommended approve):** Bard `ritual` known-as-ritual view; Diamond Soul all-save proficiency **and** 1 ki reroll; Magical Secrets third pair **18** with table-included known.  
**Optional, separate approvals:** remove cantrip replace from Cleric/Druid/Bard; Bard instruments; Monk tools; Ranger humanoid two-races.  
**Depends on:** none (Land Recovery is 2.8A). Can run after 2.8A in parallel with 2.9.  
**Files:** `bard2014.ts`, `monk2014.ts`, tests; possibly `cleric2014.ts` / `druid2014.ts` if replace is removed.  
**Risks:** changing accepted 2.7C Adrik cantrip replace; Valor Secrets budget.  
**Accept:** Valor Secrets at 18 not 20; Monk L14 ticks all six saves via engine; Bard ritual badge on known rituals. Device if Adrik or Valor behaviour changes.

### 2.9 — Ancients and Vengeance

Devotion pattern, two lists. Files: `paladin2014.ts`. Regression: Devotion + Adrik.

### 2.10 — Life Domain

Always-prepared + heavy armour + heal-bonus readout. Files: `cleric2014.ts`, possibly `scaling.ts`. Regression: Light.

### 2.11 — Knowledge and Nature

Expertise + extra-list cantrip. Creation gates on required picks. Regression: Light, Rogue Expertise sources.

### 2.12 — Tempest and War

Martial/heavy + Wis-mod resources. Regression: Light Channel uses unchanged.

### 2.13 — Trickery

Always-prepared + Blessing note. **No** duplicate token. Do not bundle with War.

### 2.14 — College of Lore

Three skills + Secrets at 6 extra. Prefer **after** 2.8D Secrets-18, or implement Lore 6 independently and still place class Secrets at 10/14/18. Regression: Valor Extra Attack / armour.

### 2.15 — Champion

Second Fighter style at 10. Regression: Battle Master has no second style at 3.

### 2.16 — Assassin

Automatic kits. Regression: Thief has no kits, no slots.

### 2.17 — Third-caster foundations + Eldritch Knight

Promote table; school filter; EK known table locked to PHB p.75. **Depends on 2.8 known UI.** Regression: Battle Master no slots; Adrik full caster unchanged.

### 2.18 — Arcane Trickster

Reuse 2.17; *mage hand* grant; other school pair. Regression: Thief; EK filter not applied.

### 2.19 — Abjuration and Divination

Ward pool + Portent array + Expert Divination **2nd+**. Optional fields under DATA_VERSION 3 checklist. Tests: reject 1st-level, cantrips, non-divination, slot-free, illegal refunds.

### 2.20 — Transmutation

Stone change-on-cast; Shapechanger 1/short rest, prepared *polymorph*, self CR ≤ 1.

### 2.21 — Conjuration, Enchantment, Illusion, Necromancy

Descriptive schools + listed grants (Illusion cantrip fork; Benign Transposition recharge; Illusory Self rest; Necromancy book add).

### 2.22 — Archfey and Great Old One

Fiend expanded-list pattern. Rest timings as §7.9.

### 2.23 — Wild Magic

Tides resource; optional DM surge / Tides-restore marks. **No** auto-roller on every 1st+ cast.

### 2.24 — Totem Warrior

Three animal choices + Spirit Seeker rituals. No Barbarian slots.

### 2.25 — Ki-to-spell + Shadow

First ki-spell consumer. Flat 2 ki Shadow Arts.

### 2.26 — Four Elements

Reuse 2.25; full discipline list; extra ki from 5th with caps.

### Later — Creature-sheet design, Moon, Beast Master

Separate design approval. Then Moon (CR table, combat Wild Shape HP), then Beast Master (companion pick + features). Chain familiar combat may follow the same entity.

---

## 10. Automated and Android testing strategy

### 10.1 Every wave

| Check | Pass condition |
| --- | --- |
| Adrik Light Cleric | Prepared list, Channel, Warding Flare, HP 38, AC override 18; no pact/book/third-caster leakage |
| Owner class of the new subclass | Live subclass still works (Devotion, Battle Master, Thief, Valor, Land, Hunter, Open Hand, Berserker) |
| Stored-only siblings | Grant nothing |
| Switch subclass | Old grants drop; new grants appear |
| Backup | New keys omitted on Adrik; round-trip of a new sheet |
| `DATA_VERSION` | Stays 3 until the 2.8 checklist fails or creature sheets need 4 |
| Vitest + production lint/build | Green |

### 10.2 Per implemented subclass (minimum)

Feature ids/levels 1–20; resources/rest; spell lists isolated; creation gate for required picks; extra cases in §7 (Expert Divination rejections; Shapechanger short rest + prepared; Four Elements ki caps; Lore 6 not reducing known cap; EK no slots at Fighter 2; etc.).

### 10.3 Android

| Wave | Device |
| --- | --- |
| 2.8A–C | As 2.8 design §11 (book, pact row, Font of Magic, Land Recover only after short rest, Fiendish Resilience after rest, invocation replace) |
| 2.8D | If Adrik cantrip replace or Valor Secrets level changes |
| 2.9–2.16, 2.20–2.24 | Create/switch subclass; Features choices; rest pips |
| 2.10–2.13 | Domain at creation; always-prepared on Spells tab; Light isolation |
| 2.14 | Lore 3 skills + Secrets at 6 |
| 2.17–2.18 | Third-caster pips from 3; school-restricted learn; no pact row |
| 2.19 | Ward remaining; Portent after long rest; Expert Divination refusals |
| 2.23 | Tides pip; **no** auto surge |
| 2.25–2.26 | Ki remaining after Shadow Arts / a discipline / extra-ki upcast |
| Moon / Beast Master | Entire creature UX after design |

A single screenshot is not verification. Exercise create → choices → rest → switch subclass → backup.

---

## 11. Known limitations and decisions requiring approval

### 11.1 Stays unsupported until a later honest design

- Combat resolution of smites, maneuvers, Sneak Attack rolls, Rage resistances, Hunter Prey, Channel damage, invocation riders, Metamagic-on-cast
- Moon forms and Beast Master / Chain companion statistics
- Wild Magic surge **outcomes** as applied combat
- Gold/time economies (Wizard copy, Savant, Book of Ancient Secrets extras stay table-confirmed)
- Spell Mastery / Signature Spells automation (required PHB picks; 2.8A text is not those picks)
- 2024 classes, Tasha optional features, extra-book subclasses
- Multiclass slot addition
- Fighting Style attack/AC math
- Background skill/tool system (class skills stay Rogue-gated + sheet ticks elsewhere unless a later design)

### 11.2 Decisions

| # | Decision | Recommendation |
| ---: | --- | --- |
| 1 | Remove cantrip replacement from **existing** Cleric, Druid, Bard? | **Separate 2.8D approval.** 2.7C accepted Light **with** replace. 2.8 classes ship without it |
| 2 | Bard ritual view flag | **Approve 2.8D.** Do not use Wizard `ritual: 'book'` |
| 3 | Diamond Soul all saves **and** 1 ki reroll | **Approve 2.8D** (both halves) |
| 4 | Ranger two-race humanoid + language | **Later**; Hunter stays shippable |
| 5 | Champion Improved Critical | **Descriptive** |
| 6 | Knowledge languages | Recorded names; no language engine |
| 7 | Preserve Life calculator | Optional numbers; no targeting |
| 8 | Wild Magic surge in-app | **DM-called tracker**, not auto every spell. Tides restores only on a DM-called **table** surge while expended |
| 9 | Patron / domain switch: keep already-known extras? | **Keep** until the player changes them; stop granting new always-prepared from the old subclass immediately |
| 10 | Totem Elk/Tiger | **Out of scope** |
| 11 | Four Elements: all PHB disciplines at once? | **Yes**, with ki, level gates, extra-ki upcast from 5th |
| 12 | Moon / Beast Master | **Stored-only** until creature-sheet design is approved |
| 13 | 2.8A–C sequence | **Unchanged** |
| 14 | Grouping 2.9, 2.11, 2.12, 2.21, 2.22 | **Approve** same-pattern sets; do not merge EK+AT or Moon+Beast Master |
| 15 | Magical Secrets third pair 20 → **18** | **2.8D approval.** Changes live Valor |
| 16 | Creature-sheet design (§5.3) | **Required before Moon / Beast Master / Chain combat.** May bump DATA_VERSION |
| 17 | Student of War tool as `grant-proficiency` | Optional later with Monk/Bard tool design; not blocking Champion/Assassin |
| 18 | 2.8C luck recharge | Apply PHB **short or long rest** at implementation |

2.8 §12 answers already approved for Wizard copy, Pact, Font of Magic, and Fiend remain in force, except decision 18 (luck recharge) which is a PHB correction at 2.8C build time.

---

## 12. Final acceptance criteria for complete 2014 PHB coverage

The 2014 PHB class system is **complete** when all of the following are true.

1. All **12** classes have `origin: 'production'` definitions and live dispatch for `dnd-5e-2014`.
2. All **40** subclasses are selectable. **38** are `implemented: true` with honest automation as in §4. Moon and Beast Master are either implemented on an approved creature sheet **or** still stored-only with that limitation documented in-app.
3. Every implemented class/subclass meets the quality bar in the introduction: progression, mandatory choices, resources/recharge, spellcasting where applicable, PHB-accurate features, backup/restore, tests, Android check.
4. Wizard prepares **from the book**. Warlock uses **Pact Magic**, not `spellSlots[1–9]`. Third-casters use **`third-caster-2014`**. Collections are not collapsed to a known/prepared boolean.
5. Required picks in §8 gate creation or the level they appear. Descriptive text is never treated as a completed choice.
6. Live-nine inaccuracies in §2.3 that were approved for 2.8D are fixed (rituals, Diamond Soul both halves, Magical Secrets 18). Remaining accepted descriptive limits (Fighting Style math, smite combat, sheet skill ticks for non-Rogue) are documented, not pretended complete.
7. Adrik Light Cleric still matches 2.7C behaviour except for changes Marc explicitly approved.
8. No 2024, Tasha optional, SCAG Elk/Tiger, or multiclass slot rules have leaked in.
9. Moon is not shipped with Land’s CR table. Beast Master is not shipped with a fake companion block.
10. This blueprint’s waves 2.8A–2.26 (and later creature work if chosen) have each passed their own acceptance list.

Until those exist: stored-only subclass, descriptive feature text, or class `implemented: false`.

---

This document does not start 2.8A. Issue the next implementation milestone from §9. Field-level Wizard / Sorcerer / Warlock chassis remains the approved 2.8 design.
