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
| Previous correction | `e092a8a`: distinct Arcane vs Natural Recovery windows; mandatory class proficiency choices; all 40 subclasses as the completion target |
| This correction | Documentation pass on `e092a8a`: Spell Mastery and Signature Spells in **2.8A**; remaining base-class features given a destination |

This is the single plan from which implementation milestones can be issued. Do not reopen 2.8A–C grouping. Do not rewrite the class engine. Do not implement a subclass merely because it can appear in a picker. **2.8A slot recovery** is a PHB timing correction to the approved 2.8 design (decision 19): share the budget helper, not a single eligibility flag.

---

## 1. Executive summary

Nine of twelve 2014 PHB classes dispatch through the production class engine (`src/logic/classEngine/production/index.ts`). Each of those nine has **one** automated subclass. Wizard, Sorcerer, and Warlock are catalogue stubs (`engineDefinitionFor` → `null`). Forty PHB subclasses: **9 engine-true, 18 stored-only, 13 catalogue-only**.

“Engine-true” is not the same as “PHB-complete.” Several live classes have missing **mandatory** choices or inaccurate rules (Bard Magical Secrets at 20, Bard rituals, Monk Diamond Soul, Land Natural Recovery anytime, class skills on eight live classes, Bard instruments, Monk tools, Student of War grant, Ranger humanoid races). New classes must not ship more carefully than existing ones. That accuracy work is **2.8D** (required, not optional) and can run in parallel with 2.8A.

The engine does **not** need a rewrite. Reuse production dispatch, `alwaysPreparedSpells`, known vs class-list prepare, Magical Secrets, `pickByMinLevel`, choice prerequisites, `skillProficiencySources` (2.7C), fighting-style choices, resource pips/pools, Unarmoured Defence extras, and half/full caster tables. Extend the 2.7C source map to tools/instruments. Do **not** invent a background system.

**Additive work, in order:**

1. **2.8A–C** (approved, sequential): Wizard spellbook **including Spell Mastery (18) and Signature Spells (20)**; Sorcerer Font of Magic **including Sorcerous Restoration (20)**; Warlock Pact Magic **including Eldritch Master (20)**. First subclasses Evocation, Draconic, Fiend. Arcane Recovery and Natural Recovery share a **budget helper**, not one eligibility flag (§5.6).
2. **2.8D** (existing-nine accuracy, **required**): class skill/tool/instrument choices; Bard Expertise prerequisites; Student of War grant; Ranger humanoid two races + language; rituals; Diamond Soul; Magical Secrets 18. Cantrip-replace removal stays a separate approval.
3. **2.9–2.26**: remaining stored-only and catalogue subclasses, grouped only where a shared primitive or identical pattern justifies it.
4. **2.27 creature/form system** (required), then **2.28 Moon**, then **2.29 Beast Master**. Pact of the Chain combat may reuse 2.27 later. **Final** 2014 PHB completion requires all **40** subclasses implemented. Stored-only Moon/Beast Master is **interim** coverage only.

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

`grant-proficiency` / `grant-armor-training` on chassis proficiency features are **metadata** for armour/weapons. Skills and tools that the PHB makes the player **choose** must use the generic choice system and 2.7C source maps — not Character-tab ticks pretending to be the choice. Rogue class skills already do this. Eight live classes and all three unbuilt classes still need it (2.8D / 2.8A–C).

### 2.2 Live dispatch

`PRODUCTION_DEFINITIONS`: barbarian, bard, cleric, druid, fighter, monk, paladin, ranger, rogue. Wizard / Sorcerer / Warlock absent. 2024 catalogue empty.

Adrik is a 2014 Light Domain Cleric: prepared list, Channel, Warding Flare, `maxHp` 38, AC override 18. Every milestone regressions that sheet.

### 2.3 Honest status of the nine live classes

Legend: **Working** = engine enforces it. **Partial** = recorded or scaled but incomplete vs PHB. **Text** = descriptive only. **Missing** = required PHB piece not in the engine. **Inaccurate** = engine disagrees with 2014 PHB.

| Class | Subclass live | Working | Partial / text | Missing required choices | Inaccurate vs 2014 PHB |
| --- | --- | --- | --- | --- | --- |
| **Barbarian** | Berserker | Hit die d12; Str/Con saves; Rage uses (unlimited at 20); Unarmoured Defence AC; Extra Attack ref; subclass at 3 | Reckless, Danger Sense, Fast Movement, Feral Instinct, Brutal Critical, Relentless/Persistent Rage, Indomitable Might, Primal Champion, all Berserker features: **text**. Rage resistances not applied | **2 class skills** (PHB list) — sheet ticks only; **2.8D required choice** | Fast Movement speed not applied (accepted descriptive) |
| **Bard** | Valor | Full known caster; Bardic Inspiration (Cha, long then short from 5); Jack of All Trades math; Expertise 2→4 **without** proficiency prerequisites; Magical Secrets UI; Valor armour/weapons metadata; Extra Attack at 6 | Combat Inspiration, Battle Magic: **text**. Song of Rest die readout only | **3 instruments**; **3 class skills** (any). Expertise must require proficiency once skills exist | `ritual: 'none'` (PHB: known rituals as rituals). Magical Secrets third pair at **20** not **18**. `replaceCantripOnLevelUp: true` (Tasha, not PHB) |
| **Cleric** | Light | Full prepared; rituals when prepared; Channel 1/2/3; Destroy Undead CR readout; Light cantrip + domain spells + Warding Flare resource | Turn Undead, Radiance, Improved Flare, Corona, Divine Intervention: **text**. Potent Spellcasting registered, not combat | **2 class skills** (PHB list) — sheet ticks; **2.8D required**. Adrik will show pending until picked; independent ticks stay | `replaceCantripOnLevelUp: true`. Domain at 1 is correct |
| **Druid** | Land | Full prepared; rituals when prepared; Wild Shape uses (unlimited 20) + Land CR gates; Land bonus cantrip + 8 terrain lists; Natural Recovery **budget** | Wild Shape combat, Land’s Stride / Nature’s Ward / Sanctuary: **text**. Nonmetal: **text** | **2 class skills** — **2.8D required** | Natural Recovery usable **without** a short rest. Must become **during** a short rest (2.8A), not “after finishing.” Cantrip replace on. Swamp 3rd uses id `acid-arrow` |
| **Fighter** | Battle Master | Fighting Style required at 1; Second Wind; Action Surge; Extra Attack 2/3/4; Indomitable; BM maneuvers `pickByMinLevel` 3→9; superiority dice | Maneuver effects, Know Your Enemy, Relentless: **text**. Fighting Style math not applied | **2 class skills** — **2.8D required**. Student of War artisan tool is a **record** choice, not a sourced grant — **2.8D required grant** | None blocking besides those choices |
| **Monk** | Open Hand | Unarmoured Defence AC (no shield); Ki = level, short rest; Martial Arts / movement scaling; Extra Attack; Open Hand Wholeness 1/long rest | Almost all other features **text**, including Flurry/Patient/Step (ki spend is the class pool, effects descriptive) | **2 class skills**; **artisan’s tools or one instrument** (exclusive) — both **2.8D required** | Diamond Soul does **not** grant all saves and does **not** offer a 1 ki reroll |
| **Paladin** | Devotion | Half caster from 2; Divine Sense; Lay on Hands pool; Channel 1 from 3; Cleansing Touch; fighting style (Paladin list); Devotion always-prepared oath spells; Holy Nimbus optional L20 | Smite, auras, Channel options, Purity: **text** | **2 class skills** — **2.8D required** | None blocking. Channel remains 1 use (correct vs Cleric) |
| **Ranger** | Hunter | Half known from 2; Favoured Enemy / Natural Explorer growing picks; fighting style; Hunter four exclusive picks | All combat features **text**. Primeval Awareness, Land’s Stride, Hide, Vanish, Feral Senses, Foe Slayer: **text** | **3 class skills** — **2.8D required**. Humanoid Favoured Enemy is **one** id — **2.8D** must require two races + one language | Humanoid option incomplete. Cantrip replace N/A (no cantrips) |
| **Rogue** | Thief | 4 class skills **gated and synced**; Expertise 2→4 with skill/tool prerequisites; Sneak Attack dice readout; Stroke of Luck 1/short rest; thieves’ tools on proficiencies feature | All Thief features **text**. Cunning Action, Uncanny Dodge, Evasion, Reliable Talent, Blindsense, Elusive: **text**. Slippery Mind has `grant-proficiency` Wis saves but Character tab still manual | None at L1 beyond class skills + Expertise (pattern to copy) | None blocking |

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
| Barbarian | d12 | Str, Con | 3 | None | 1 / 2 | Subclass at 3 | Totem; **2 class skills** (2.8D) | 2.8D, 2.24 |
| Bard | d8 | Dex, Cha | 3 | Known full; rituals; Magical Secrets 10/14/**18** | 2 | Cantrips + known; Expertise at 3; Secrets at 10+ | Ritual flag; Secrets 18; **3 skills + 3 instruments**; Expertise prerequisites | 2.8D, 2.14 |
| Cleric | d8 | Wis, Cha | 1 | Prepared full; rituals | 1 / 2 | Domain + cantrips | Six domains; **2 class skills**; optional cantrip-replace | 2.10–2.13, 2.8D |
| Druid | d8 | Int, Wis | 2 | Prepared full; rituals | 1 / 2 | Cantrips; Land circle + bonus cantrip at 2 | Natural Recovery **during** short rest (2.8A); **2 class skills**; Moon after 2.27 | 2.8A, 2.8D, **2.28** |
| Fighter | d10 | Str, Con | 3 | None (EK later) | 1 / 2 | Fighting Style at 1; subclass at 3 | Champion; EK; **2 class skills**; Student of War grant | 2.8D, 2.15, 2.17 |
| Monk | d8 | Str, Dex | 3 | None (ki-to-spell later) | 2 | Subclass at 3 | Diamond Soul; **2 skills + tool/instrument**; Shadow; Four Elements | 2.8D, 2.25–2.26 |
| Paladin | d10 | Wis, Cha | 3 | Prepared half from 2 | 1 / 2 | Style at 2; subclass at 3 | Ancients; Vengeance; **2 class skills** | 2.8D, 2.9 |
| Ranger | d10 | Str, Dex | 3 | Known half from 2 | 1 / 2 | Favoured Enemy + Explorer at 1; style at 2 | **3 class skills**; humanoid two races + language; Beast Master after 2.27 | 2.8D, **2.29** |
| Rogue | d8 | Dex, Int | 3 | None (AT later) | 1 | 4 skills + Expertise at 1; subclass at 3 | Assassin; AT | 2.16, 2.18 |
| Sorcerer | d6 | Con, Cha | 1 | Known full; Font of Magic; Metamagic; Sorcerous Restoration 20 | 4 | — | Entire class including **2 class skills**; **Sorcerous Restoration** | **2.8B**, 2.23 |
| Warlock | d8 | Wis, Cha | 1 | Pact Magic; invocations; Arcanum; Eldritch Master 20 | 4 | — | Entire class including **2 class skills**; **Eldritch Master** | **2.8C**, 2.22 |
| Wizard | d6 | Int, Wis | 2 | Spellbook; prepare from book; Arcane Recovery; Spell Mastery 18; Signature Spells 20 | 4 | — | Entire class including **2 class skills**; Arcane Recovery **on finishing** a short rest; **Spell Mastery + Signature Spells** | **2.8A**, 2.19–2.21 |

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
| 12 | Circle of the Land | Druid | 2 | Engine-true | Live + 2.8A | Terrain lists; bonus cantrip; Natural Recovery **during** a short rest |
| 13 | Circle of the Moon | Druid | 2 | Stored | **2.28** (after **2.27**) | Creature/form model. Do not ship Land CR as Moon. Required for final completion |
| 14 | Champion | Fighter | 3 | Stored | 2.15 | Second Fighter style at 10. Crit range text |
| 15 | Battle Master | Fighter | 3 | Engine-true | Live | Maneuver picks + dice. Effects text |
| 16 | Eldritch Knight | Fighter | 3 | Stored | 2.17 | Third-caster; abj/evoc + exceptions 3/8/14/20 |
| 17 | Way of the Open Hand | Monk | 3 | Engine-true | Live + 2.8D | Wholeness resource. Technique text. Diamond Soul is **class** 2.8D |
| 18 | Way of Shadow | Monk | 3 | Stored | 2.25 | *minor illusion*; 2 ki Shadow Arts; no extra-ki upcast |
| 19 | Way of the Four Elements | Monk | 3 | Stored | 2.26 | Discipline picks; extra ki from 5th, caps 3/4/5/6 |
| 20 | Oath of the Ancients | Paladin | 3 | Stored | 2.9 | Always-prepared oath spells; Undying Sentinel 1/long rest |
| 21 | Oath of Devotion | Paladin | 3 | Engine-true | Live | Oath spells. Channel/aura text |
| 22 | Oath of Vengeance | Paladin | 3 | Stored | 2.9 | Always-prepared oath spells; Channel text |
| 23 | Beast Master | Ranger | 3 | Stored | **2.29** (after **2.27**) | Companion entity. Identity is a required pick. Required for final completion |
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
| 37 | School of Evocation | Wizard | 2 | Catalogue | **2.8A** | Spellbook chassis including Spell Mastery / Signature Spells; school text; Overchannel uses optional |
| 38 | School of Illusion | Wizard | 2 | Catalogue | 2.21 | *minor illusion* or **other Wizard cantrip if already known**; Illusory Self 1/short rest |
| 39 | School of Necromancy | Wizard | 2 | Catalogue | 2.21 | *animate dead* in book at 6; no undead roster |
| 40 | School of Transmutation | Wizard | 2 | Catalogue | 2.20 | Stone benefit changeable on 1st+ transmutation; Shapechanger 1/short rest, *polymorph* prepared, self CR ≤ 1 |

**Counts today:** 9 live · 18 stored · 13 catalogue · 0 extra-book.

**Interim vs final:** After 2.8A–2.26, **38** subclasses may be implemented while Moon and Beast Master remain stored-only **because 2.27 has not shipped**. That is **interim coverage**, not completion. **Final** 2014 PHB coverage is all **40** implemented: 2.27 then 2.28 Moon then 2.29 Beast Master. The project must not be declared complete while either remains stored-only.

---

## 5. Shared architecture and dependency map

Additive extensions only. No rules scripting language. Prefer existing types.

### 5.1 Already designed in 2.8 (do not redesign)

Authoritative: 2.8 design §§3–8.

| Capability | First consumer | Dependents |
| --- | --- | --- |
| `wizardFoundSpellIds` / `spellbookIds`; prepare from book; `ritual: 'book'` | 2.8A Wizard | 2.19–2.21 schools |
| Slot-recovery **budget helper** (⌈level/2⌉ slot levels, no 6th+) | 2.8A | Land Natural Recovery **and** Wizard Arcane Recovery. **Not** a shared eligibility flag — see §5.6 |
| Collection UI modes `known` \| `prepared-list` \| `spellbook` \| pact row | 2.8A | 2.8B/C, 2.17 third-caster |
| `createdSpellSlots` + Font of Magic | 2.8B | 2.23 Bend Luck |
| Draconic `unarmouredBase` 13 + derived HP bonus | 2.8B | — |
| `pactMagicUsage`; promote `pact-2014` | 2.8C | 2.22 patrons |
| Invocations + `known-cantrip` prerequisite + replace-one on level | 2.8C | — |
| Book of Ancient Secrets ≠ Wizard book | 2.8C | — |
| Fiendish Resilience rest window | 2.8C | Do **not** reuse for Transmuter’s Stone |
| `expandedSpellIds` (learnable, not auto-known) | 2.8C Fiend | 2.22 |

**2.8A PHB correction at implementation (do not rewrite the 2.8 document):** Spell Mastery and Signature Spells are **§5.8**, not text-only.

**2.8C PHB correction at implementation (do not rewrite the 2.8 document):** Dark One’s Own Luck is **1/short or long rest**, not long-rest-only. Eldritch Master is the **§6.12** 1/long-rest pact restore, not deferred text.

### 5.2 Must be built once for remaining work

| Capability | Consumers | Shape | Do not |
| --- | --- | --- | --- |
| Promote `third-caster-2014` | EK, AT | Existing table (slots from class 3). Known-count **per subclass** | Use Ranger known table; write 1–9 maxes before 3; use pact |
| School-restricted known list | EK abj/evoc; AT ench/ill | Library school + any-school exceptions at **3, 8, 14, 20** | Reuse Magical Secrets; use full Wizard list |
| Extra cantrip from another list | Nature, Illusion fork, AT *mage hand*, Tome | Existing `grantedCantrips` | Consume class cantrip slots |
| Domain / oath always-prepared | Remaining Cleric, Ancients, Vengeance | Existing `alwaysPreparedSpells` | Count against prepare cap |
| Second fighting style | Champion 10 | `pickByMinLevel` `{1:1, 10:2}` or extra L10 choice | Paladin/Ranger styles; AC math |
| Magical Secrets at 6 | Lore | Extra pair, `countsTowardKnownTable: false` | Steal Valor 10/14/18 budget |
| **Class proficiency choices** | All 12 classes; Bard instruments; Monk tool/instrument; Student of War; Ranger humanoid extras; Knowledge/Nature/Lore | §5.7 — extend 2.7C `skillProficiencySources` + `toolProficiencySources`; generic `ChoiceDefinition` | Character-tab ticks as the choice; a background system; wipe independent ticks |
| Expertise on subclass skills | Knowledge; Bard Expertise once class skills exist | Same as Rogue: `requires` skill proficiency | Wipe independent ticks; Bard tool Expertise (PHB is **skills only**) |
| Ki-to-spell | Shadow, Four Elements | Spend N ki to mark a listed spell (effect descriptive). Four Elements extra ki from **5th** | Create slots; upcast Shadow Arts |
| Portent store | Divination 2 / 14 | `portentRolls?: number[]` length 2 then 3; long rest; one replaced roll per turn | Spell slots; sorcery points |
| Arcane Ward pool | Abjuration | Create on 1st+ abjuration 1/long rest; max 2×level+Int; restore **2 × spell level** | Character HP; temp HP |
| Cast-triggered exclusive pick | Transmuter’s Stone | Change benefit when recording a 1st+ transmutation while stone on person | Fiendish Resilience rest window |
| Ritual-only grants (no caster class) | Totem Spirit Seeker / Walker | Show granted ritual text; no Barbarian slot table | Pact or Wizard slots |
| **Creature / form sheet** | Moon (**2.28**), Beast Master (**2.29**), later Chain combat | **Required milestone 2.27** (§5.3). Not 2.8 fields | Overload `customResources` as a beast; declare PHB complete while Moon/BM are stored-only |

### 5.3 Creature / form sheet (required milestone 2.27)

Moon, Beast Master, and Pact of the Chain **combat** all need a creature record. 2.8C Chain still grants ritual *find familiar* only; statistics wait for 2.27.

**2.27 is required.** It is a dependency, not an optional extra. Until it ships, Moon and Beast Master stay stored-only (**interim**). After it ships they must be implemented (2.28, 2.29). Shipping Land CR text on a Moon sheet is a rules lie.

**Shape (design in 2.27, not this correction):**

- New optional `companions?: CompanionRecord[]` and/or `formSheet` on `CharacterState`, omitted on Adrik and on 2.8A–2.26 sheets.
- Identity the player must pick: name, creature kind (PHB-legal list or CR-gated options), size, CR.
- Combat numbers (HP, AC, attacks) from a PHB-legal table **or** manual entry — decide in 2.27, do not invent stats here.
- Moon: current form, remaining form HP, CR cap from the **Moon** table (CR 1 at 2; level÷3 from 6), elemental at 10 (costs **two** Wild Shape uses).
- Beast Master: one companion, Medium or smaller, CR ≤ 1/4 (2014 PHB **allows flyers**). Required creature pick at 3.
- Chain combat later reuses the same record; do not build a one-off familiar block in 2.8C.

May need `DATA_VERSION` 4. Waves 2.8A–2.26 must not wait on it.

### 5.4 Collection and slot invariants

- Ordinary `spellSlots[1–9]`: full, half, **third** only.
- Pact: `pactMagicUsage` only. Arcanum: four long-rest resources.
- Wizard book ≠ known list ≠ Magical Secrets ≠ Book of Ancient Secrets ≠ EK/AT known wizard spells.
- Third-casters are **known** casters, not prepared Wizards.
- One `classes[0]` today. Subclass resources keyed by definition `subclassId`. Switching subclass drops that subclass’s grants immediately; already-known extra spells stay until the player changes them (decision 9).

### 5.5 Dependency graph

```
2.7C skillProficiencySources (live Rogue)
 └─ 2.8D class proficiency pack (live nine) ─┬─ Knowledge / Nature / Lore grants
                                            └─ Bard Expertise prerequisites

2.8A (book + distinct recovery windows + Wizard 2 skills + Spell Mastery/Signature)
 ├─ 2.8B (known + Font + Sorcerer 2 skills) ─┬─ 2.8C (pact + Warlock 2 skills) ─ 2.22 patrons
 │                                          └─ 2.23 Wild Magic
 ├─ 2.19–2.21 remaining Wizard schools
 └─ 2.9 oaths, 2.10–2.13 domains (Cleric prepare UI lock)

2.8B/C known UI
 └─ 2.17 third-caster + EK ─ 2.18 AT

Magical Secrets (live) ─ 2.14 Lore
Fighting styles (live) ─ 2.15 Champion
Ki (live) ─ 2.25 Shadow ─ 2.26 Four Elements
2.27 creature/form (required) ─ 2.28 Moon ─ 2.29 Beast Master
                              └─ later Chain combat
```

**Sequential:** 2.8A → 2.8B → 2.8C; 2.17 → 2.18; 2.25 → 2.26; **2.27 → 2.28 → 2.29**.

**Parallel with 2.8A:** **2.8D** (required; uses 2.7C, not the spellbook), 2.9, 2.10.

**Do not** merge 2.8A/B/C, EK+AT, or Moon+Beast Master.

### 5.6 Slot recovery — two timings, one budget helper (2.8A)

PHB:

- **Natural Recovery** (Land): **during a short rest**, recover expended slots totaling ≤ half Druid level (rounded up); no 6th+; once until a long rest.
- **Arcane Recovery** (Wizard): **when you finish a short rest**, same budget shape vs Wizard level; once until a long rest.

They may share `applySlotRecoveryBudget` (sum of chosen slot levels, reject 6th+, reject over budget). They must **not** share a boolean that is true for both at the same moment. Do **not** implement 2.8’s single `slotRecoveryEligible` as written.

Use a **discriminated window**, omitted when closed:

```ts
slotRecoveryWindow?: 'during-short-rest' | 'after-short-rest'
```

| | Natural Recovery | Arcane Recovery |
| --- | --- | --- |
| Daily resource | `druid-land-natural-recovery` max 1, long rest recharges | `wizard-arcane-recovery` max 1, long rest recharges |
| Window value | `'during-short-rest'` | `'after-short-rest'` |
| Opens | Player **starts** a short rest (rest modal opens) **and** the daily use remains | Player **completes** a short rest **and** the daily use remains |
| UI | Recover **inside** the in-progress short-rest modal. Never on Features anytime. Never after the rest is confirmed | Recover as a **post-rest** step after Finish. Never during the rest. Never on Features anytime |
| Success | Restore slots, spend daily use, **clear** window | Same |
| Complete rest without recovering | Clear window; daily use **still remaining**. Next qualifying rest that day may open it again | Same (they missed **that** finish window) |
| **Cancel** rest | Clear window; daily use remaining; **do not** treat as a finished rest (Arcane must not open) | Window never opened |
| Daily use already spent | Do not open the window | Do not open the window |
| Long rest | Recharge daily use; clear window. Do not recover slots via this feature | Same |
| Wrong class | Cleric/Paladin/etc. never open either window | Druid never opens `'after-short-rest'`; Wizard never opens `'during-short-rest'` |

A character cannot be both classes today (no multiclass). Distinct windows still prevent a future helper from offering Land recovery after a rest or Wizard recovery mid-rest.

**Tests:** Land Recover fails before a rest starts, after a cancelled rest, after a completed rest, and when the daily use is spent; succeeds only while a short rest is in progress with remaining use. Wizard Recover fails during a rest, after cancel, and when spent; succeeds only after a **completed** short rest with remaining use. Completing without recovering leaves the daily use; a later short rest the same day can open the correct window again. Adrik never sees a recovery window.

**2.8 design §4.2** remains the budget and “once per long rest” source. This section **replaces** its shared `slotRecoveryEligible` flag for implementation.

### 5.7 Class proficiency choice pack (2.8D + 2.8A–C)

Mandatory PHB picks are generic `ChoiceDefinition`s, stored on `classes[0].choices`, gated by `requiredPendingChoices` / `canCompleteCreation`. Copy Rogue 2.7C: `grantsSkillProficiency` + `skillProficiencySources`. Add `toolProficiencySources?: Record<string, string[]>` (optional, DATA_VERSION 3 checklist) for instruments and artisan’s tools. Independent Character-tab ticks stay `independent` and are **not** removed when a class pick changes.

**Do not** invent backgrounds. Background skills/tools stay whatever the player ticked independently.

| Class | L1 skills (PHB list, pick N) | Other mandatory proficiency choices |
| --- | --- | --- |
| Barbarian | 2: Animal Handling, Athletics, Intimidation, Nature, Perception, Survival | — |
| Bard | 3: **any** skill | **3 musical instruments**. Expertise at 3 and 10: two skills you are **already proficient in** (class skills, Lore extras, independent ticks). PHB Bard Expertise is **skills only**, not tools — reuse Rogue `requires: skill-proficiency`, do not add thieves’ tools |
| Cleric | 2: History, Insight, Medicine, Persuasion, Religion | Knowledge/Nature extras in 2.11 |
| Druid | 2: Arcana, Animal Handling, Insight, Medicine, Nature, Perception, Religion, Survival | — |
| Fighter | 2: Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Perception, Survival | Student of War: **one artisan’s tools** as a sourced grant (not “record on the sheet”) |
| Monk | 2: Acrobatics, Athletics, History, Insight, Religion, Stealth | **One** artisan’s tools **or** one musical instrument (exclusive pick) |
| Paladin | 2: Athletics, Insight, Intimidation, Medicine, Persuasion, Religion | — |
| Ranger | 3: Animal Handling, Athletics, Insight, Investigation, Nature, Perception, Stealth, Survival | If Favoured Enemy includes **humanoids**: **two** humanoid races (recorded names) **and one language** (recorded name). Other enemy types stay a single pick |
| Rogue | 4 (live) | Expertise 2 then 4 including thieves’ tools if proficient (live) |
| Sorcerer | 2: Arcana, Deception, Insight, Intimidation, Persuasion, Religion | 2.8B |
| Warlock | 2: Arcana, Deception, History, Intimidation, Investigation, Nature, Religion | 2.8C. Beguiling Influence still grants Deception/Persuasion with sources |
| Wizard | 2: Arcana, History, Insight, Investigation, Medicine, Religion | 2.8A |

**Subclass extras** (already in §7, still required picks not flavour): Lore 3 skills; Knowledge 2 languages + 2 Expertise skills; Nature 1 skill + druid cantrip; Assassin kits **automatic**; Champion second style; Totem animals; Four Elements disciplines.

**Adrik / backup:** Existing Light Cleric independent skill ticks are preserved. 2.8D adds a pending class-skill choice until two PHB-list skills are selected (overlap allowed; sources stack). Do **not** silently convert independent ticks into class-skill sources. New keys omitted on backups that lack them. Device-test Adrik after 2.8D.

**First consumers:** Rogue already shipped the skill pattern. **2.8D** backfills the live nine (and Bard Expertise prerequisites, Student of War, Ranger humanoids). **2.8A/B/C** include Wizard/Sorcerer/Warlock skill picks on those chassis so new classes are not weaker than 2.8D. If 2.8A lands first, Wizard copies the live Rogue helpers; 2.8D still backfills the other eight.

### 5.8 Spell Mastery and Signature Spells (2.8A)

These are **Wizard class chassis**, not schools. They stay in **2.8A**. They reuse the spellbook, generic choices, `alwaysPreparedSpells`, and rest-recharging resources. They do not wait on 2.19–2.21. Splitting them out would ship a Wizard that still lacks its 18th- and 20th-level required picks.

**2.8 design** §5.1 / §12 decision 5 / §14 said text-only. This section **replaces** that for implementation (decision 20). Do not rewrite the 2.8 document.

#### Spell Mastery (Wizard 18)

PHB: choose one 1st-level and one 2nd-level **Wizard** spell **in your spellbook**. You can cast those spells at their **lowest level without a spell slot** while they **remain prepared**. Casting at a higher level spends a slot as normal. After **eight hours of study**, you may change either selection.

| Piece | Rule |
| --- | --- |
| Selections | Two required picks at Wizard 18 (and on create-at-18+): one 1st-level and one 2nd-level. Each id must be in `spellbookIds`, on the Wizard list, and of that exact level. Cantrips, 3rd+, other lists, and found-only ids are illegal |
| Preparation | Mastery spells **count against** the Int + Wizard-level cap. They are **not** always-prepared. Free lowest-level casting is allowed **only while that spell is in `preparedSpellIds`**. Unpreparing it disables the free cast until it is prepared again; the selection stays |
| Free cast | No daily pip (at-will). Combat/Spells: casting a prepared mastery spell at its **lowest** level does **not** expend a slot. Higher-level casting expends a slot and does not consume a special resource |
| Change | Explicit **restudy** action (table confirms eight hours, same honesty as inscribe). Reopens one or both pickers. Not a rest. Does not open on short/long rest. New picks must still be in the book at 1st/2nd |
| Drop Wizard | Clear both picks. Independent known/prepared from other classes does not apply (single class today) |

#### Signature Spells (Wizard 20)

PHB: choose two **3rd-level Wizard** spells **in your spellbook** as signature spells. They are **always prepared** and **do not count** against the preparation limit. Each can be cast **once at 3rd level without a spell slot**. Both free uses return after a **short or long rest**. Slot casting remains available.

| Piece | Rule |
| --- | --- |
| Selections | Two required picks at Wizard 20 (and on create-at-20). Each id must be in `spellbookIds`, Wizard list, **exactly 3rd**. Cannot duplicate the same id. No restudy / no later change |
| Preparation | Engine always-prepared from the two ids. They **do not** consume the prepare cap. They remain on the prepared list if the player unprepares other spells |
| Free-cast tracking | One remaining free use **per signature id** (two independent pips). Spending the free use casts that spell at **3rd** and does not expend a slot. Casting the same spell **with a slot** (3rd or upcast) does **not** spend the free use |
| Rest | Both remaining free uses refill on **short rest and long rest**. Cancelled rest does not refill. Completing a rest with a use still remaining leaves it remaining (not a spend) |
| Drop Wizard | Clear ids and free-use state |

**Storage (DATA_VERSION 3 optional fields, omitted on Adrik and on pre-2.8A sheets):** mastery ids on `classes[0].choices` (or dedicated optional fields); signature ids the same; signature free uses as two 1-max resources that recharge `{ short: 'all', long: 'all' }` keyed to those ids. Do not store a “generic high-level Wizard complete” flag.

**UI:** pending rows at 18 and 20 until picked (`requiredPendingChoices` / `canCompleteCreation` / disabled level-up). Spells tab marks mastery (at-will at lowest **if prepared**) and signatures (always prepared; free 3rd remaining). Cast UI must offer free vs slot where both apply. No Features-tab “text only” stand-in.

**Tests:** reject not-in-book, wrong level, other lists, cantrips, found-only; L17 has no pending mastery; L18 pending until both picks; L19 pending signature only at 20; unprepared mastery cannot free-cast; prepared mastery lowest-level does not decrement slots; upcast mastery decrements a slot; signatures always prepared and excluded from cap; each signature free use is independent; short **or** long rest refills both; cancelled rest does not; slot-casting a signature leaves the free use; restudy changes mastery only after the study action; Evocation isolation; Adrik has none of these keys.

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

**Skills:** PHB 2 from the Barbarian list — **2.8D required** engine choice (`grantsSkillProficiency` + sources), not sheet ticks. **Subclass at 3.** Tests already require subclass before L4.

### 6.2 Bard (live; accuracy 2.8D)

| Level | Feature | Live | Remaining |
| ---: | --- | --- | --- |
| 1 | Spellcasting | Known full; **no** ritual flag | `ritual: 'known'` or view flag (2.8D) |
| 1 | Bardic Inspiration | Cha uses; long, then short from 5 | Die is scaling readout |
| 1 | Cantrips / known | Tables; **cantrip replace on** | New classes must not copy replace. Removal from Bard needs 2.8D approval |
| 1 | Instruments (3) | Text | **2.8D required** tool-source choice |
| 1 | Class skills (3, any) | Text | **2.8D required**; not a background |
| 2 | Jack of All Trades, Song of Rest | JoaT math; die readout | — |
| 3 | Expertise | 2 then 4 at 10; **no** proficiency gate today | **2.8D:** require already-proficient **skills** (Rogue-style `requires`). PHB is skills only |
| 5 | Font of Inspiration | Short-rest Inspiration | — |
| 6 | Countercharm | Text | — |
| 10/14/**18** | Magical Secrets | Live **10/14/20** | Move third pair to **18**, counts toward known table (2.8D) |
| 20 | Superior Inspiration | Feature present | — |

Spells known column (PHB): 4 → 22 at 18 (includes Secrets). Do not add a 20th extra pair after the move.

### 6.3 Cleric (live)

Prepared Wis+level; rituals when prepared; Channel 1/2/3 at 2/6/18 short+long; Destroy Undead CR readout; Divine Intervention text. Domain at **1**. **2 class skills** 2.8D (Adrik pending until picked). Cantrip replace on (separate 2.8D decision). Light is the lock. Remaining work is domains 2.10–2.13.

### 6.4 Druid (live)

Prepared Wis+level; rituals when prepared; Wild Shape 2 uses short rest, unlimited 20; Land CR table in `wildShapeLimitsAt` (**must not** be reused for Moon). Natural Recovery: 2.8A **during** a short rest (§5.6), not after finishing. **2 class skills** 2.8D. Nonmetal stays text. Moon is **2.28**, required after 2.27.

### 6.5 Fighter (live)

Fighting Style required at 1 (Fighter list). Second Wind 1/short. Action Surge 1 then 2 at 17. Extra Attack 5/11/20. Indomitable 9/13/17 long rest. **2 class skills** 2.8D. Student of War: sourced artisan-tool grant in 2.8D. Champion and EK remaining.

### 6.6 Monk (live; accuracy 2.8D)

Ki = class level, short rest. Unarmoured Defence Dex+Wis, no shield. Martial Arts die and speed scaling. Diamond Soul 14: **grant all six saves** and **1 ki to reroll a failed save** (2.8D). **2 class skills** and **artisan’s tools or one instrument** are **2.8D required**. Ki-to-spell is 2.25, not a class rewrite.

### 6.7 Paladin (live)

Half caster from 2; prepare Cha+⌊level/2⌋. Divine Sense 1+Cha. Lay on Hands level×5 pool. Channel **1** from 3, short rest. Fighting Style at 2 (Paladin subset). Cleansing Touch 14. **2 class skills** 2.8D. Ancients and Vengeance are 2.9.

### 6.8 Ranger (live)

Known half from 2; replace one known on Ranger level. Favoured Enemy / Natural Explorer growing picks. **3 class skills** 2.8D. Humanoid Favoured Enemy: **two races + one language** (2.8D required, not later). Beast Master is **2.29** after 2.27.

### 6.9 Rogue (live)

Four class skills gated and sourced. Expertise with skill/tool prerequisites. Sneak Attack dice readout. Stroke of Luck 20. Assassin 2.16; AT 2.18.

### 6.10 Wizard (not started — 2.8A)

Do not prepare from the full Wizard list. Chassis, copy/found/inscribe, Evocation, **2 class skills** (Wizard list). Arcane Recovery: **when finishing** a short rest (§5.6). **Spell Mastery (18)** and **Signature Spells (20)** are **required 2.8A** automation (§5.8), not descriptive text. **No** cantrip replacement. Subclass at 2.

| Level | Feature | 2.8A |
| ---: | --- | --- |
| 1 | Spellcasting | Book / found / prepare-from-book; rituals from book |
| 1 | Arcane Recovery | After **finishing** a short rest (§5.6) |
| 2 | Arcane Tradition | Required subclass |
| 18 | Spell Mastery | Required 1st + 2nd from book; free lowest-level while prepared; 8-hour restudy |
| 20 | Signature Spells | Required two 3rds from book; always prepared; 1 free 3rd each; short **or** long rest |

### 6.11 Sorcerer (not started — 2.8B)

Known full caster; Font of Magic at 2 (points = level); Flexible Casting; Metamagic 2 at 3, +1 at 10 and 17; **2 class skills** (Sorcerer list); **no** cantrip replacement. **Sorcerous Restoration (20):** when the Sorcerer **finishes a short rest**, regain **4 expended** sorcery points, not above max. Long rest already restores all points — do not add 4 on top. Cancelled rest grants nothing. Draconic first (2.8B); Wild Magic 2.23. See 2.8 §5.2 plus this restoration rule.

### 6.12 Warlock (not started — 2.8C)

Pact Magic only; invocations from 2 with replace-one per Warlock level; Pact Boon at 3; Mystic Arcanum 11/13/15/17; **2 class skills** (Warlock list); **no** cantrip replacement. Fiend first. Luck recharge: **short or long rest**. **Eldritch Master (20):** 1/long-rest **action** (1-minute rite at the table) that restores **all expended pact slots**. Not automatic on rest (pact slots already return on short rest). Resource max 1, long-rest recharge; spending it zeros `pactMagicUsage.used`. See 2.8 §5.3 (all 32 invocations). 2.8 design decision 14’s “text unless cheap” is this one-line restore — **required in 2.8C**, not a later wave.

### 6.13 Base-class feature destinations (this correction’s review)

Targeted review of **base-class** features the blueprint called unsupported, incomplete, deferred, or left implicit. Subclasses stay on their waves in §4 / §7. Combat resolution stays descriptive unless a use, list, choice, or number can be stored honestly. No extra automation for its own sake.

| Class | Feature | Destination |
| --- | --- | --- |
| All live | Combat riders (Rage resistances, smites, maneuvers-on-hit, Sneak Attack rolls, Channel damage, Hunter Prey, Fighting Style attack/AC math, Fast Movement speed) | **Intentional descriptive.** Existing uses/lists already tracked. No further wave |
| All live | ASI | **Existing mechanic:** Character-tab scores |
| Barbarian | Rage uses, Unarmoured Defence, Extra Attack, subclass at 3 | **Live.** Skills **2.8D**. Totem **2.24** |
| Barbarian | Reckless through Primal Champion (including Brutal Critical, Relentless/Persistent Rage, Indomitable Might) | **Intentional descriptive.** Primal Champion +4 Str/Con is entered as scores (same as ASI). No further wave |
| Bard | Inspiration, JoaT, Song of Rest die, Expertise slots, Secrets UI, Superior Inspiration | **Live.** Rituals, Secrets **18**, skills, instruments, Expertise `requires` → **2.8D**. Cantrip replace removal → separate 2.8D approval. Lore **2.14**. Countercharm stays text |
| Cleric | Prepare, Channel uses, Destroy Undead CR, domain at 1 | **Live.** Skills **2.8D**. Domains **2.10–2.13**. Divine Intervention **intentional descriptive** (no weekly automation). Cantrip replace → separate approval |
| Druid | Prepare, Wild Shape **uses** (unlimited 20 = Archdruid), Land CR gates | **Live.** Natural Recovery window **2.8A**. Skills **2.8D**. Moon forms **2.28** after **2.27**. Land form combat, Druidic, nonmetal, Timeless Body, Beast Spells: **intentional descriptive** (uses already tracked). Archdruid unlimited uses is the live cap at 20 |
| Fighter | Fighting Style, Second Wind, Action Surge, Extra Attack, Indomitable | **Live.** Skills **2.8D**. Student of War grant **2.8D**. Champion **2.15**. EK **2.17** |
| Monk | Ki pool, Unarmoured Defence, Martial Arts die/speed, Extra Attack, Wholeness | **Live.** Skills + tool/instrument **2.8D**. Diamond Soul both halves **2.8D**. Shadow/Four Elements **2.25–2.26**. Flurry/Patient/Step **existing Ki** + text. Stunning Strike, Evasion, Stillness, Purity, Tongue, Timeless Body, Perfect Self (regain 4 ki at 0): **intentional descriptive** / player spends or restores Ki manually. **Empty Body** (4 ki invisibility / 8 ki *astral projection*): existing Ki; **2.25** may list it as a class-level ki-to-spell consumer when that helper exists, not a new wave |
| Paladin | Half caster, Divine Sense, Lay on Hands, Channel 1, Fighting Style, Cleansing Touch | **Live.** Skills **2.8D**. Oaths **2.9**. Smite, Divine Health, auras, Improved Divine Smite: **intentional descriptive** |
| Ranger | Known half, Favoured Enemy / Explorer picks, Fighting Style | **Live.** Skills + humanoid two races + language **2.8D**. Beast Master **2.29** after **2.27**. Primeval Awareness, Land’s Stride, Hide, Vanish, Feral Senses, Foe Slayer: **intentional descriptive** |
| Rogue | Skills, Expertise `requires`, Sneak Attack dice, Stroke of Luck | **Live.** Assassin **2.16**. AT **2.18**. Thieves’ Cant, Cunning Action, Uncanny Dodge, Evasion, Reliable Talent, Blindsense, Elusive: **intentional descriptive**. **Slippery Mind** already `grant-proficiency` Wis saves — **2.8D** must show engine-granted saves on the Character tab (same grant display Diamond Soul needs), not a new wave |
| Sorcerer | Chassis, Font, Flexible Casting, Metamagic picks, skills | **2.8B**. Wild Magic **2.23**. **Sorcerous Restoration (20)** **2.8B** (§6.11). Metamagic-on-cast **intentional descriptive** (picks recorded) |
| Warlock | Chassis, Pact Magic, invocations, Pact Boon, Arcanum, skills | **2.8C**. Patrons **2.22**. Chain *find familiar* grant **2.8C**; companion statistics **2.27** later. **Eldritch Master (20)** **2.8C** (§6.12). Invocation combat riders **intentional descriptive** |
| Wizard | Spellbook, Arcane Recovery, skills, Evocation | **2.8A**. Remaining schools **2.19–2.21**. **Spell Mastery + Signature Spells** **2.8A** (§5.8). Copy gold/time **table-side** (found → inscribe already 2.8A) |

Nothing in this table is “acknowledged missing with no wave.” Out of scope remains 2024, Tasha optional, extra-book subclasses, multiclass slot addition, and a background system.

---

## 7. Subclass-by-subclass implementation specifications

Where this section would repeat the remaining-plan PHB tables, the rules are stated in full so a milestone can be issued from this file. Live subclasses are specified as **keep / fix**, not rebuilt.

### 7.1 Live subclasses (keep; fix only via 2.8D / 2.8A)

**Light Domain.** Always-prepared: *burning hands, faerie fire; flaming sphere, scorching ray; daylight, fireball; guardian of faith, wall of fire; flame strike, scrying*. Granted *light*. Warding Flare Wis-mod/long rest. Radiance / Improved Flare / Potent Spellcasting / Corona: text. **Do not** change Adrik without 2.8D approval.

**Battle Master.** Maneuvers `pickByMinLevel`; superiority dice 4/5/6; die size scaling. Student of War: **2.8D required** sourced artisan-tool grant (replace “record on the sheet”). Effects text.

**Thief / Berserker / Open Hand / Devotion / Land / Hunter / Valor.** Keep chassis. Land Recovery **during** rest is 2.8A. Class skills / instruments / Ranger humanoids / Bard Expertise gates / Secrets 18 / Diamond Soul are 2.8D. Open Hand does not include Diamond Soul (class 14).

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

### 7.12 Moon (2.28) and Beast Master (2.29) — required after 2.27

These stay stored-only **until 2.27 ships**. That is a dependency, not a decision to leave them unimplemented. They are part of the **40-subclass completion target**.

**Moon (2.28).** Combat Wild Shape: bonus-action Wild Shape; while shaped, bonus action spend a slot to regain **1d8 HP per slot level**. CR **1** at 2; from 6, CR = level÷3. Primal Strike 6 text. Elemental Wild Shape 10: **two** Wild Shape uses. Thousand Forms 14: *alter self* at will, text. Uses the 2.27 form sheet. Must not reuse Land CR.

**Beast Master (2.29).** Required beast pick: Medium or smaller, CR ≤ 1/4, flyers allowed. Exceptional Training 7, Bestial Fury 11, Share Spells 15. Uses the 2.27 companion record.

---

## 8. Player-choice and character-creation requirements

Use the existing generic choice system (`ChoiceDefinition`, `ChoiceList`, `creationSpellSections`, `requiredPendingChoices`). Do **not** add per-class hardcoded choice screens unless a collection (spellbook, pact, Magical Secrets) already has a dedicated spell UI — those extend `choiceCompletion.ts` / Spells tab, they are not new screens.

Descriptive feature text is **not** an implemented choice. A pick is implemented only when the player can select it, it is stored, creation or level-up can gate on it, and dropping the class/subclass removes it.

A character must not appear complete (`canCompleteCreation`) while mandatory choices remain `required-pending` or spell deficits remain.

### 8.1 Creation (mandatory unless noted)

| When | Choice | System |
| --- | --- | --- |
| All engine classes at subclass level | Subclass | Existing `subclass` choice |
| **Every class at L1** | Class skills (counts and lists in §5.7) | Generic choice + `skillProficiencySources`. Rogue live; others 2.8D or 2.8A–C |
| Bard L1 | 2 cantrips, 4 known | Spell sections |
| Bard L1 | 3 instruments | **2.8D required** `toolProficiencySources` |
| Bard L3 / L10 | Expertise (proficient skills only) | Existing choice + **2.8D** `requires: skill-proficiency` |
| Cleric L1 | Domain, 3 cantrips | Existing |
| Cleric Knowledge | 2 languages + 2 Expertise skills | New domain choices (2.11) |
| Cleric Nature | Skill + druid cantrip | New (2.11) |
| Druid L1 | Cantrips; at 2 Land: circle + bonus cantrip | Existing |
| Fighter L1 | Fighting Style | Existing |
| Fighter BM L3 | Maneuvers + **Student of War artisan grant** | Existing maneuvers; **2.8D** tool source |
| Monk L1 | Artisan’s tools **or** one instrument | **2.8D required** exclusive tool choice |
| Paladin L2 | Fighting Style | Existing |
| Ranger L1 | Favoured Enemy, Natural Explorer | Existing; **humanoids** also requires two races + one language (2.8D) |
| Ranger L2 | Fighting Style, known spells | Existing |
| Ranger Hunter L3 | Hunter’s Prey | Existing |
| Rogue L1 | 4 class skills, Expertise | Existing |
| Wizard (2.8A) | **2 class skills**; cantrips; book count 6 or 6+2×(L−1); subclass at 2+; **Spell Mastery at 18+**; **Signature Spells at 20** | Skills + `spellbook` section + §5.8 picks |
| Sorcerer (2.8B) | **2 class skills**; origin (+ Draconic ancestor); cantrips; known; Metamagic at 3+ | Known sections + choices |
| Warlock (2.8C) | **2 class skills**; patron; cantrips; known; invocations from 2; Pact Boon at 3; Tome cantrips; Book of Ancient Secrets two rituals if taken | 2.8 design §6.2 |

Prepared lists (Cleric/Druid/Paladin/Wizard prepared subset) do **not** block Finish today; keep that policy unless a later product decision changes it.

### 8.2 Level-up

| Trigger | Choice |
| --- | --- |
| ASI levels | Manual ability scores (existing events) |
| Known casters | Learn additional; optional replace one known |
| Wizard | Add 2 book spells; **no** cantrip replace; gain cantrip only at 4 and 10 |
| Wizard 18 | Spell Mastery: 1st + 2nd from the book |
| Wizard 20 | Signature Spells: two 3rds from the book |
| Bard/Cleric/Druid live | Cantrip replace **on** until 2.8D removes it |
| Warlock | Invocation pick increase when the table says so; **optional** replace one invocation every Warlock level from 2 |
| Four Elements 6/11/17 | New discipline; optional replace one |
| Totem 3/6/14 | Animal pick |
| Champion 10 | Second fighting style |
| Ranger 6 / 14 | Additional Favoured Enemy; if humanoids, two races + language |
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
| Natural Recovery | **During** a short rest | Daily use remaining |
| Arcane Recovery | **After finishing** a short rest | Daily use remaining |
| Spell Mastery restudy | Eight-hour study action (not a rest) | Optional change |
| Signature Spell free uses | After short **or** long rest | Auto refill both |
| Sorcerous Restoration | **Finishing** a short rest at 20 | Auto +4 expended points, cap at max |
| Eldritch Master | Player action, 1/long rest | Restores expended pact slots |
| Spell preparation replace-all | Long rest window | Existing |

### 8.4 Optional vs mandatory

Deferrable choices (`deferrable: true`) must not block creation. Invocation **replacement** is optional. Hunter later picks at 7/11/15 are required when those features appear (`required-pending` at that level). Blessing of the Trickster ally name is optional flavour.

### 8.5 Incomplete-character UX

Keep `PendingChoicesBanner`, creation modal, and disabled level-up when `requiredPending` or spell deficits exist. Upcoming subclass at next level must **not** block reaching that level (already true). After 2.8A, Wizard book deficit must appear in `spellDeficitItems` the same way known-spell deficits do, and Wizard 18/20 sheets stay incomplete until Spell Mastery / Signature Spells are picked. After 2.8D, live sheets (including Adrik) show pending class-skill (and instrument/tool) rows until picked; they must not look complete.

---

## 9. Full implementation sequence

Each wave is one reviewable drop. Files listed are the **main** areas, not an exhaustive git list.

### Milestone template (every wave)

- Definitions + tests for new subclass/class.
- Isolation: sibling subclasses grant nothing; Adrik unchanged; `DATA_VERSION` 3 unless the wave’s design says otherwise.
- Creation gate for new required picks.
- Backup: new keys omitted on old sheets.
- Android: table in §10.

### 2.8A — Wizard + Evocation + distinct slot-recovery windows

**Covers:** Wizard 1–20 chassis including **2 class skills**, **Spell Mastery**, and **Signature Spells**; School of Evocation; Land Natural Recovery **during**-rest window.  
**Features:** Spellbook found/book/prepare; Arcane Recovery **on finishing** a short rest; Evocation text + optional Overchannel uses; Spell Mastery and Signature Spells as **§5.8** (not text). **No** cantrip replace.  
**Shared:** `spellbookIds`, `wizardFoundSpellIds`, `applySlotRecoveryBudget`, discriminated `slotRecoveryWindow` (§5.6). **Not** a shared `slotRecoveryEligible` flag. Collection UI third mode. Wizard skills reuse 2.7C helpers (or 2.8D if it lands first). Always-prepared for signatures; mastery uses the ordinary prepare list.  
**Depends on:** 2.7C.  
**Files:** `types.ts`, `validate.ts`, `prepare.ts`, `spellcasting.ts`, `slotRecovery.ts`, `choiceCompletion.ts`, `SpellsScreen.tsx`, `CombatScreen.tsx`, rest modal, new `wizard2014.ts`, `production/index.ts`, `unarmouredDefence.ts` untouched.  
**Risks:** Wizard looking like a Cleric if UI still forks on `!== 'known'`; Land Recover remaining anytime; **one flag making both recoveries available at the same moment**; Arcane opening after a cancelled rest; treating mastery as always-prepared; treating signature free uses as at-will.  
**Tests / Android / accept:** 2.8 design §§10–11, 13 plus §5.6 and **§5.8** of this document. Adrik HP 38, Light spells. Land Recovery **fails** before a rest starts, after cancel, after complete, and when spent; **succeeds only during** an in-progress short rest with remaining use. Wizard Recovery **fails** during rest / after cancel / when spent; **succeeds only after a completed** short rest with remaining use. L18/L20 pending until mastery/signature picks; free-cast and rest tests in §5.8.

### 2.8B — Sorcerer + Draconic + Font of Magic

**Covers:** Sorcerer chassis including **2 class skills** and **Sorcerous Restoration (20)**; Draconic Bloodline.  
**Shared:** `createdSpellSlots`, sorcery points, Metamagic choices, Draconic AC 13+Dex, derived HP. Skills reuse 2.7C / 2.8D helpers.  
**Depends on:** 2.8A UI habits.  
**Files:** new `sorcerer2014.ts`, `unarmouredDefence.ts` (base 13), HP breakdown UI, Spells/Combat, rest complete.  
**Risks:** silently rewriting `maxHp`; copying Bard cantrip replace; adding 4 points on a long rest that already restored all.  
**Accept:** 2.8 §5.2, §10.2, §11 plus §6.11. L20 short rest restores 4 expended points only; cancel does not; L19 does not. Wild Magic stored-only.

### 2.8C — Warlock + Fiend + Pact + invocations

**Covers:** Warlock chassis including **2 class skills** and **Eldritch Master (20)**; Fiend; all 32 PHB invocations; Pact Boon; Book of Ancient Secrets.  
**PHB correction vs 2.8 text:** Dark One’s Own Luck **short or long rest**. Eldritch Master is the 1/long-rest pact restore (§6.12), not deferred text.  
**Depends on:** 2.8B known UI.  
**Files:** new `warlock2014.ts`, promote `pact-2014`, `pactMagicUsage`, Combat pact row, invocation catalogue.  
**Risks:** stuffing pact into `spellSlots[1–9]`; Book of Ancient Secrets as Wizard book; auto-firing Eldritch Master on rest (it is a player action).  
**Accept:** 2.8 §5.3, §10.3, §11 plus §6.12. Ordinary slots stay 0. L20 Eldritch Master spends its daily use and zeros pact used; short rest still restores pact without spending Eldritch Master. Archfey/GOO stored-only.

### 2.8D — Existing-nine PHB accuracy + class proficiency pack (**required**)

**Covers:** no new class. Shared capability: generic skill/tool/instrument choices with 2.7C sources, so later classes and subclasses reuse it.  
**Required (this wave):**  
- Class skill picks for the eight live classes that still use Character-tab ticks (Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger). Rogue already ships.  
- Bard **3 musical instruments**.  
- Bard Expertise at 3 and 10: already-proficient **skills** only (`requires: skill-proficiency`).  
- Monk **artisan’s tools or one instrument** (exclusive).  
- Battle Master Student of War **artisan’s tools grant** (sourced; not “record on the sheet”).  
- Ranger Favoured Enemy **humanoids:** two races + one language.  
- Preserve independent ticks when class/subclass picks change.  
- Bard `ritual` known-as-ritual view; Diamond Soul all-save proficiency **and** 1 ki reroll; Magical Secrets third pair **18** with table-included known.  
- Character tab shows engine-granted saves (**Diamond Soul**, **Slippery Mind**).  
**Separate approval, not this pack:** remove cantrip replace from Cleric/Druid/Bard.  
**Depends on:** 2.7C. Land Recovery windows are 2.8A. Can run **in parallel with 2.8A**, and with 2.9 once 2.8A is in flight. If 2.8A ships first, Wizard already has class skills; 2.8D still backfills the eight live classes.  
**Files:** `bard2014.ts`, `monk2014.ts`, `ranger2014.ts`, `fighter2014.ts`, remaining live `*2014.ts` for skill lists, `choiceCompletion.ts`, source maps, tests. Possibly `cleric2014.ts` / `druid2014.ts` if replace is removed later.  
**Risks:** silently converting Adrik’s independent skill ticks; treating Bard Expertise as tool-eligible; a generic “class proficiency done” flag that skips lists.  
**Accept:** pending class-skill / instrument / tool / humanoid-race rows gate creation and level-up; Adrik independent ticks remain and sources stack if overlap; Valor Secrets at 18 not 20; Monk L14 ticks all six saves via engine **and** the Character tab shows them; Rogue 15 Slippery Mind Wis save shows the same way; Bard ritual badge on known rituals; dropping a class/subclass keeps independently acquired proficiencies. Device-test Adrik after this wave.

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

### 2.27 — Creature / form system (**required**)

Design and ship the companion/form record (§5.3). Not a class drop. **Depends on:** none of 2.8A–2.26, but **final PHB completion depends on this**. May need `DATA_VERSION` 4.  
**Accept:** a Moon or Beast Master sheet can hold a PHB-legal form or companion without faking it on `customResources`. Chain combat is **not** in this wave.

### 2.28 — Circle of the Moon

**Depends on 2.27.** Combat Wild Shape, Moon CR table, slot-heal while shaped, Elemental Wild Shape two uses. Must not reuse Land CR.  
**Accept:** Moon is `implemented: true` with a real form sheet. Land isolation. Adrik untouched.

### 2.29 — Beast Master

**Depends on 2.27 and 2.28** (sequence only; do not merge). Required beast pick + Exceptional Training / Bestial Fury / Share Spells.  
**Accept:** Beast Master is `implemented: true` with a real companion. Hunter isolation.

Pact of the Chain **combat** may reuse 2.27 after 2.29; it is not a substitute for Moon or Beast Master and is not required to declare 2014 PHB class coverage complete.

**Interim checkpoint (not completion):** after 2.8A–2.26, 38 subclasses may be implemented while Moon and Beast Master remain stored-only **because 2.27 has not shipped**. Document that limit in-app. **Do not** declare the project fully 2014 PHB complete at that checkpoint.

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

Feature ids/levels 1–20; resources/rest; spell lists isolated; creation gate for required picks; extra cases in §5.8 (Spell Mastery / Signature rejections and rest) and §7 (Expert Divination rejections; Shapechanger short rest + prepared; Four Elements ki caps; Lore 6 not reducing known cap; EK no slots at Fighter 2; etc.).

### 10.3 Android

| Wave | Device |
| --- | --- |
| 2.8A–C | As 2.8 design §11 (book, pact row, Font of Magic, Fiendish Resilience after rest, invocation replace) **plus:** Land Recover **only during** an in-progress short rest; Wizard Recover **only after finishing** a short rest; cancel does not open Arcane; spent daily use hides both; **Wizard 18/20** mastery and signature picks, free-cast vs slot, restudy, signature rest refill; **Sorcerer 20** short rest +4 points; **Warlock 20** Eldritch Master action restores pact without firing on rest |
| 2.8D | Create each live class and confirm class-skill (and Bard instrument / Monk tool / Student of War / Ranger humanoid) gates; Expertise refuses non-proficient skills; Adrik independent ticks remain; pending rows until class skills picked; Valor Secrets 18 if that fix is in the same drop |
| 2.9–2.16, 2.20–2.24 | Create/switch subclass; Features choices; rest pips |
| 2.10–2.13 | Domain at creation; always-prepared on Spells tab; Light isolation; Knowledge/Nature required picks |
| 2.14 | Lore 3 skills + Secrets at 6 |
| 2.17–2.18 | Third-caster pips from 3; school-restricted learn; no pact row |
| 2.19 | Ward remaining; Portent after long rest; Expert Divination refusals |
| 2.23 | Tides pip; **no** auto surge |
| 2.25–2.26 | Ki remaining after Shadow Arts / a discipline / extra-ki upcast |
| 2.27 | Creature record create / rest / backup without a Moon or Beast Master sheet |
| 2.28–2.29 | Entire Moon form and Beast Master companion UX |

A single screenshot is not verification. Exercise create → choices → rest → switch subclass → backup.

---

## 11. Known limitations and decisions requiring approval

### 11.1 Stays unsupported until a later honest design

These are **product limits** or **named later waves**, not unassigned class features. Base-class destinations are §6.13.

- Combat resolution of smites, maneuvers, Sneak Attack rolls, Rage resistances, Hunter Prey, Channel damage, invocation riders, Metamagic-on-cast
- Moon forms and Beast Master companion statistics **until 2.27 then 2.28 / 2.29**. Chain combat statistics until a later reuse of 2.27. Do not treat this as permission to skip those subclasses.
- Wild Magic surge **outcomes** as applied combat
- Gold/time economies (Wizard copy, Savant, Book of Ancient Secrets extras stay table-confirmed)
- 2024 classes, Tasha optional features, extra-book subclasses
- Multiclass slot addition
- Fighting Style attack/AC math
- Background skill/tool system (class skills are the 2.8D / 2.8A–C pack; backgrounds stay independent ticks — do not invent a background engine)

### 11.2 Decisions

| # | Decision | Recommendation |
| ---: | --- | --- |
| 1 | Remove cantrip replacement from **existing** Cleric, Druid, Bard? | **Separate 2.8D approval.** 2.7C accepted Light **with** replace. 2.8 classes ship without it |
| 2 | Bard ritual view flag | **Approve 2.8D.** Do not use Wizard `ritual: 'book'` |
| 3 | Diamond Soul all saves **and** 1 ki reroll | **Approve 2.8D** (both halves) |
| 4 | Ranger two-race humanoid + language | **Required 2.8D.** Hunter remains live; the humanoid option is incomplete until this lands |
| 5 | Champion Improved Critical | **Descriptive** |
| 6 | Knowledge languages | Recorded names; no language engine |
| 7 | Preserve Life calculator | Optional numbers; no targeting |
| 8 | Wild Magic surge in-app | **DM-called tracker**, not auto every spell. Tides restores only on a DM-called **table** surge while expended |
| 9 | Patron / domain switch: keep already-known extras? | **Keep** until the player changes them; stop granting new always-prepared from the old subclass immediately |
| 10 | Totem Elk/Tiger | **Out of scope** |
| 11 | Four Elements: all PHB disciplines at once? | **Yes**, with ki, level gates, extra-ki upcast from 5th |
| 12 | Moon / Beast Master | **Required 2.28 / 2.29** after **required 2.27**. Stored-only is **interim** only. Final completion cannot be declared while either remains stored-only |
| 13 | 2.8A–C sequence | **Unchanged** |
| 14 | Grouping 2.9, 2.11, 2.12, 2.21, 2.22 | **Approve** same-pattern sets; do not merge EK+AT or Moon+Beast Master |
| 15 | Magical Secrets third pair 20 → **18** | **2.8D required.** Changes live Valor |
| 16 | Creature-sheet design (§5.3) | **Required milestone 2.27** before Moon / Beast Master. Chain combat may reuse it later. May bump DATA_VERSION |
| 17 | Student of War artisan tool | **Required 2.8D** sourced grant, with Monk/Bard tool choices in the same pack |
| 18 | 2.8C luck recharge | Apply PHB **short or long rest** at implementation |
| 19 | Arcane vs Natural Recovery windows | **Required 2.8A.** Share the budget helper only. Discriminated `slotRecoveryWindow`. Do **not** ship 2.8’s single `slotRecoveryEligible` |
| 20 | Spell Mastery / Signature Spells | **Required 2.8A** as §5.8. Not descriptive text. Supersedes 2.8 design decision 5 |
| 21 | Sorcerous Restoration | **Required 2.8B.** Finish a short rest at 20: regain 4 expended sorcery points, cap at max |
| 22 | Eldritch Master | **Required 2.8C.** 1/long-rest action restores expended pact slots. Supersedes 2.8 design decision 14’s “text unless” |

2.8 §12 answers already approved for Wizard copy, Pact, Font of Magic, and Fiend remain in force, except: decision 18 (luck recharge) at 2.8C; decision 19 (recovery windows) at 2.8A; decision 20 (Spell Mastery / Signature Spells) at 2.8A, replacing 2.8’s text-only deferral; decisions 21–22 (Sorcerous Restoration, Eldritch Master). This pass does not reopen the rest of 2.8A–C field design.

### 11.3 Consequences of this correction (no extra scope)

| Surface | Effect |
| --- | --- |
| 2.7C choice system | Unchanged. Class skills/tools/instruments **reuse** `ChoiceDefinition`, `requiredPendingChoices`, `grantsSkillProficiency`, and `skillProficiencySources`. Tools add the same source pattern. Independent ticks stay. No background engine. |
| 2.8 caster architecture | Field design for book / Font / Pact **unchanged**. Slot-recovery **budget** unchanged. Eligibility flag → §5.6 windows. Wizard/Sorcerer/Warlock L1 skills stay on those chassis. **Spell Mastery / Signature Spells** join 2.8A (book-dependent; not a new wave). **Sorcerous Restoration** joins 2.8B. **Eldritch Master** joins 2.8C. |
| Creation / level-up gating | Mandatory class proficiency picks become `required-pending` like Rogue skills. Live sheets (including Adrik) can look incomplete until 2.8D picks are made. Upcoming subclass at next level still must not block reaching that level. |
| Backup / Adrik | New keys omitted on old sheets. Independent skill ticks are **not** rewritten into class sources. Overlap allowed. Device-test Adrik after 2.8D. Creature fields wait on 2.27 / possible DATA_VERSION 4. |
| Sequence | 2.8A–C order **unchanged**. 2.8D is **required** and parallel with 2.8A (uses 2.7C, not the spellbook). 2.27–2.29 are **required** after 2.26, not an optional later design. |
| Acceptance | Interim = 38 implemented + Moon/BM stored because 2.27 has not shipped. **Final** = all 40 implemented. No other rulebooks. |

---

## 12. Final acceptance criteria for complete 2014 PHB coverage

Distinguish **interim coverage** from **final completion**.

**Interim checkpoint** (after 2.8A–2.26, before 2.27): all 12 classes dispatch; **38** subclasses are `implemented: true` with honest automation as in §4; Moon and Beast Master remain stored-only **and that limit is documented in-app**. This is **not** 2014 PHB completion.

The 2014 PHB class system is **finally complete** only when all of the following are true.

1. All **12** classes have `origin: 'production'` definitions and live dispatch for `dnd-5e-2014`.
2. All **40** subclasses are selectable **and** `implemented: true` with honest automation as in §4. Moon (2.28) and Beast Master (2.29) sit on the 2.27 creature/form system. The project **must not** be declared complete while either remains stored-only.
3. Every implemented class/subclass meets the quality bar in the introduction: progression, mandatory choices, resources/recharge, spellcasting where applicable, PHB-accurate features, backup/restore, tests, Android check.
4. Wizard prepares **from the book**. Spell Mastery and Signature Spells work as §5.8. Warlock uses **Pact Magic**, not `spellSlots[1–9]`, and Eldritch Master restores pact uses as §6.12. Sorcerous Restoration restores 4 sorcery points as §6.11. Third-casters use **`third-caster-2014`**. Collections are not collapsed to a known/prepared boolean.
5. Required picks in §8 and §5.7 gate creation or the level they appear (class skills for all 12; Bard instruments; Bard Expertise prerequisites; Monk tools; Student of War grant; Ranger humanoid races + language; subclass extras). Descriptive text is never treated as a completed choice.
6. Live-nine inaccuracies in §2.3 that 2.8D requires are fixed (class proficiency pack, rituals, Diamond Soul both halves, Magical Secrets 18). Remaining accepted descriptive limits (Fighting Style math, smite combat) are documented, not pretended complete. Non-Rogue class skills are **not** an accepted sheet-tick gap.
7. Adrik Light Cleric still matches 2.7C behaviour except for changes Marc explicitly approved (2.8D pending class-skill row is an approved expected change once that wave lands).
8. No 2024, Tasha optional, SCAG Elk/Tiger, or multiclass slot rules have leaked in.
9. Moon is not shipped with Land’s CR table. Beast Master is not shipped with a fake companion block. Arcane Recovery is never offered during a rest; Natural Recovery is never offered after finishing a rest.
10. Waves **2.8A–2.29** have each passed their own acceptance list. 2.27 is not optional.

Until those exist: stored-only subclass, descriptive feature text, or class `implemented: false`. Interim stored-only Moon/Beast Master is allowed **only** as the 2.27 dependency, never as the end state.

---

This document does not start 2.8A. Issue the next implementation milestone from §9. Field-level Wizard / Sorcerer / Warlock chassis remains the approved 2.8 design, with the slot-recovery window correction in §5.6 and Spell Mastery / Signature Spells in §5.8.
