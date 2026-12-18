# Adrik Companion — Remaining 2014 PHB class and subclass implementation plan

Investigation and planning only. **No application, registry, data-model, or test changes in this commit.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Starting points | [Complete class/subclass audit](ADRIK-COMPANION-COMPLETE-2014-CLASS-SUBCLASS-AUDIT.md) (`62ba38e`); [2.8 caster architecture](ADRIK-COMPANION-2.8-CASTER-ARCHITECTURE-DESIGN.md) (`512ba84`, **approved**) |
| Ruleset | 2014 Player’s Handbook only |
| Out of scope | 2024, Tasha optional features, Xanathar/SCAG extras, multiclassing, homebrew, Adrik-table |
| 2.7C | Accepted |

This plan treats remaining work as **one connected system**. It does not repeat the audit’s baseline proof or the approved 2.8 field-level design. Those documents remain authoritative for Wizard/Sorcerer/Warlock **first waves** (Evocation, Draconic, Fiend). This document covers:

- How 2.8A–C fit the rest of the PHB catalogue
- Every remaining unimplemented subclass
- Shared capabilities that must be built **once**
- A roadmap that groups work only where sharing or integration risk justifies it

2.8A–C still must not be merged into a single drop.

---

## 1. Current implementation baseline

Nine production classes, one automated subclass each. Three classes catalogue-only. Forty PHB subclasses: **9 implemented, 18 stored-only, 13 catalogue-only**.

| Live | Stored-only on that class | Not started (no class engine) |
| --- | --- | --- |
| Cleric Light | Knowledge, Life, Nature, Tempest, Trickery, War | — |
| Fighter Battle Master | Champion, Eldritch Knight | — |
| Rogue Thief | Assassin, Arcane Trickster | — |
| Barbarian Berserker | Totem Warrior | — |
| Monk Open Hand | Shadow, Four Elements | — |
| Paladin Devotion | Ancients, Vengeance | — |
| Druid Land | Moon | — |
| Ranger Hunter | Beast Master | — |
| Bard Valor | Lore | — |
| — | — | Wizard (8 schools), Sorcerer (Draconic, Wild Magic), Warlock (Fiend, Archfey, Great Old One) |

**Already in the engine (reuse, do not rewrite):** production dispatch; `alwaysPreparedSpells`; known vs class-list prepare; Magical Secrets; `pickByMinLevel`; choice prerequisites (level, feature, choice, skill, tool); `grantsSkillProficiency` + `skillProficiencySources`; fighting-style choices; Channel/Ki/Rage/Wild Shape **uses**; Unarmoured Defence extras on base 10; `heal-bonus-on-spell` (registered, unused in production); half and full caster tables; Land Natural Recovery **budget** (eligibility is wrong — 2.8A corrects it).

**Approved in 2.8, not yet built:** Wizard found/book/prepare; short-rest slot-recovery eligibility; Sorcerer Font of Magic / `createdSpellSlots`; Pact Magic off `spellSlots[1–9]`; invocation catalogue; Mystic Arcanum; Draconic AC 13+Dex and derived HP.

**Still missing after 2.8:** third-caster production table; school-restricted known lists; extra Magical Secrets at Bard 6; ki-to-spell spend; Portent rolls; Arcane Ward pool; Transmuter’s Stone; Wild Magic surge; creature/form entities (Moon, Beast Master, Chain companion combat); Totem and Four Elements large choice trees.

---

## 2. Full remaining coverage matrix

Status: **2.8A/B/C** = approved first wave. **Later** = this roadmap. **Defer** = needs a new entity or table that must not be faked.

| Subclass | Parent | Select | Shared dependency | Wave | Honest automation |
| --- | --- | --- | --- | --- | --- |
| School of Evocation | Wizard | 2 | Spellbook (2.8A) | **2.8A** | Book, prepare, Arcane Recovery; school text |
| School of Abjuration | Wizard | 2 | Spellbook; ward pool | 2.19 | Ward HP pool; rest of school descriptive |
| School of Conjuration | Wizard | 2 | Spellbook | 2.21 | Descriptive + Savant text |
| School of Divination | Wizard | 2 | Spellbook; Portent store | 2.19 | Portent d20s; rest descriptive |
| School of Enchantment | Wizard | 2 | Spellbook | 2.21 | Descriptive |
| School of Illusion | Wizard | 2 | Spellbook | 2.21 | Improved *minor illusion* as granted cantrip; rest descriptive |
| School of Necromancy | Wizard | 2 | Spellbook | 2.21 | Descriptive (no undead roster) |
| School of Transmutation | Wizard | 2 | Spellbook; stone choice | 2.20 | Stone option recorded; Master Transmuter descriptive |
| Draconic Bloodline | Sorcerer | 1 | Known + Font of Magic (2.8B) | **2.8B** | AC/HP; ancestor choice; rest descriptive |
| Wild Magic | Sorcerer | 1 | Sorcerer class; surge table | 2.23 | Tides of Chaos resource; surge **not** faked as combat |
| The Fiend | Warlock | 1 | Pact Magic (2.8C) | **2.8C** | Expanded list, luck, rest-changeable resilience |
| The Archfey | Warlock | 1 | 2.8C patron pattern | 2.22 | Expanded list + descriptive features |
| The Great Old One | Warlock | 1 | 2.8C patron pattern | 2.22 | Expanded list + descriptive features |
| Life Domain | Cleric | 1 | always-prepared + heal-bonus | 2.10 | Domain spells; Disciple of Life readout; Preserve Life pool |
| Knowledge Domain | Cleric | 1 | Expertise + languages | 2.11 | Domain spells; two Expertise skills; Channel text |
| Nature Domain | Cleric | 1 | Extra-list cantrip; heavy armour | 2.11 | Domain spells; druid cantrip pick; armour grant |
| Tempest Domain | Cleric | 1 | Martial/heavy grants | 2.12 | Domain spells; Wrath uses; Destructive Wrath descriptive |
| War Domain | Cleric | 1 | Martial/heavy grants | 2.12 | Domain spells; War Priest uses; Channel text |
| Trickery Domain | Cleric | 1 | Light Domain pattern | 2.13 | Domain spells; Blessing choice; duplicity descriptive |
| Champion | Fighter | 3 | Second fighting style | 2.15 | Extra style at 10; crit **descriptive** |
| Eldritch Knight | Fighter | 3 | Third-caster + school filter | 2.17 | Known wizard (abj/evoc + exceptions); Bond text |
| Assassin | Rogue | 3 | Tool/skill grants | 2.16 | Kits; combat descriptive |
| Arcane Trickster | Rogue | 3 | Third-caster + school filter | 2.18 | Known wizard (ench/ill + exceptions); *mage hand* grant |
| Totem Warrior | Barbarian | 3 | Exclusive spirit choices | 2.24 | PHB Bear/Eagle/Wolf only; resistances descriptive |
| Way of Shadow | Monk | 3 | Ki-to-spell | 2.25 | *minor illusion*; 2 ki spell list; rest descriptive |
| Four Elements | Monk | 3 | Ki-to-spell; large optional list | 2.26 | Discipline picks + ki costs; spell effects descriptive |
| Oath of the Ancients | Paladin | 3 | Devotion oath-spell pattern | 2.9 | Always-prepared oath spells; Channel/aura text |
| Oath of Vengeance | Paladin | 3 | Devotion oath-spell pattern | 2.9 | Always-prepared oath spells; Channel text |
| Circle of the Moon | Druid | 2 | Creature/form model | **Defer** | Do not ship CR combat as text pretending to be forms |
| Beast Master | Ranger | 3 | Companion entity | **Defer** | Do not ship a fake companion stat block |
| College of Lore | Bard | 3 | Magical Secrets + 3 skills | 2.14 | Extra skills; Secrets at **6**/10/14/20; Cutting Words text |

**31 remaining subclasses** after today’s nine. Deferral of Moon and Beast Master is deliberate: they need a creature model that 2.8 Chain also does not invent.

---

## 3. Shared architecture requirements

Additive extensions only. No rules scripting language.

### 3.1 Already designed in 2.8 (do not redesign)

Spellbook found/book/prepared; Pact Magic usage; Mystic Arcanum; Flexible Casting extras; `slotRecoveryEligible`; `expandedSpellIds`; `known-cantrip` prerequisite; invocation replace-on-level; Draconic `unarmouredBase` 13; derived HP bonus. See the 2.8 design.

### 3.2 Must be built once for remaining subclasses

| Capability | Consumers | Shape | Conflicts to avoid |
| --- | --- | --- | --- |
| **Promote `third-caster-2014`** to production | Eldritch Knight, Arcane Trickster | Existing table (slots from class 3). Known-count table is **per subclass**, not Ranger’s | Do not write 1–9 maxes before level 3; do not use pact |
| **School-restricted known list** | EK (abjuration, evocation), AT (enchantment, illusion) | Filter on library school + **exception levels 3, 8, 14, 20** (any Wizard school) | Do not reuse Magical Secrets. Do not use the full Wizard list |
| **Granted extra cantrip from another list** | Nature Domain (druid cantrip), Illusion (improved *minor illusion*), AT (*mage hand*), Tome (2.8C) | Existing `grantedCantrips` | Must not consume class cantrip slots |
| **Domain / oath always-prepared** | Remaining Cleric domains, Ancients, Vengeance | Existing `alwaysPreparedSpells` | Must not count against prepare cap (already true for Light/Devotion) |
| **Second fighting style** | Champion 10 | Existing fighting-style choice with `pickByMinLevel` `{1:1, 10:2}` **or** a 10th-level extra choice | Must not grant Paladin/Ranger styles. Must not apply AC/attack math (still descriptive) |
| **Magical Secrets at 6** | College of Lore | Existing `magical-secrets` mechanic with `countsTowardKnownTable` like 10/14; Lore’s 6th pair is **additional** to the Bard known table | Do not steal Valor’s 10/14/20 budget |
| **Expertise on subclass skills** | Knowledge Domain | Same Expertise machinery as Rogue/Bard; two domain skills | `skillProficiencySources`; do not wipe independent ticks |
| **Ki-to-spell** | Shadow, Four Elements | Spend N ki to mark a listed spell as cast (descriptive effect). Optional 1/rest per spell where PHB says so | Do not create Pact Magic or Wizard slots. Do not auto-resolve *fireball* |
| **Portent store** | Divination 2 / Greater Portent 14 | `portentRolls?: number[]` length 2 (then 3), filled on long rest, spent by removing a value | Not spell slots. Not sorcery points |
| **Arcane Ward pool** | Abjuration | Resource `presentation: 'pool'`, max 2×Wizard level + Int, reduced by damage (manual or later combat hook), restored when casting abjuration (player records) | Not HP. Not temp HP field unless product later unifies them |
| **Rest-changeable exclusive pick** | Fiendish Resilience (2.8C); similar later | Window flag + persisted type | Do not make it a one-time L10 choice |
| **Creature / form sheet** | Moon, Beast Master, later Chain combat | **Not in 2.8.** Separate design before those subclasses | Do not overload `customResources` as a beast |

### 3.3 Collection and slot conflicts (invariants)

- Ordinary `spellSlots[1–9]`: full, half, **third** casters only.
- Pact: `pactMagicUsage` only.
- Arcanum: four long-rest resources.
- Wizard book ≠ known list ≠ Magical Secrets ≠ Book of Ancient Secrets ≠ EK/AT known wizard spells.
- Third-casters are **known** casters with `third-caster-2014`, not prepared Wizards.
- A character has one `classes[0]` today. Subclass resources are keyed by id (`subclassId` on the definition). Switching stored-only → implemented must not leave Light Domain spells on a Life Cleric (already tested for Light vs others).

### 3.4 Proficiency stacking

Use `skillProficiencySources` and existing grant mechanics. Knowledge Expertise, Lore’s three skills, Assassin kits, Nature’s heavy armour, Valor’s martial weapons already show the pattern. Totem and Champion must not toggle Rage or fighting-style math as if they were unique stores.

---

## 4. Class and subclass specifications

Feature text is 2014 PHB. Combat resolution stays descriptive unless a **use**, **list**, **choice**, or **number** can be stored honestly.

### 4.1 Wizard — remaining schools (after 2.8A Evocation)

Class chassis is 2.8A. Each school is 2 / 6 / 10 / 14. **Savant** at 2 is always descriptive (gold/time to copy that school; no gold economy). Other seven schools stay stored-only until their wave.

#### School of Abjuration

| Level | Feature | Automate | Descriptive / unsupported |
| --- | --- | --- | --- |
| 2 | Savant | Text | Copy cost |
| 2 | Arcane Ward | Pool HP = 2×level + Int; player adjusts remaining | Absorbing damage in combat |
| 6 | Projected Ward | Text | |
| 10 | Improved Abjuration | Text (add proficiency to abjuration counterspell/dispel checks) | |
| 14 | Spell Resistance | Text | |

**Choices:** none. **Tests:** ward max at 2/5/20; other schools have no ward; Evocation still has no ward; Light Cleric unchanged.

#### School of Divination

| Level | Feature | Automate | Descriptive |
| --- | --- | --- | --- |
| 2 | Savant | Text | |
| 2 | Portent | Two d20s on long rest; spend by discarding a stored roll | Replacing another creature’s roll in play |
| 6 | Expert Divination | Text (slot refund) | |
| 10 | The Third Eye | Exclusive pick among darkvision / ethereal / etc., 1/rest | |
| 14 | Greater Portent | Third d20 | |

**Tests:** two rolls after long rest at 2, three at 14; cannot spend a fourth; Abjuration has no Portent.

#### School of Transmutation

| Level | Feature | Automate | Descriptive |
| --- | --- | --- | --- |
| 2 | Savant, Minor Alchemy | Text | |
| 6 | Transmuter’s Stone | Required exclusive benefit (darkvision, speed, proficiency Con saves, or resistance acid/cold/fire/lightning/thunder) | Handing the stone to another creature |
| 10 | Shapechanger | *polymorph* self 1/long rest (resource) | Form combat |
| 14 | Master Transmuter | Text; destroy stone | |

**Tests:** stone required at 6; one benefit; Con-save grant uses `grant-proficiency` + sources; dropping the school removes the grant.

#### Conjuration, Enchantment, Illusion, Necromancy

Author as **implemented** with PHB feature rows and **descriptive** combat. Specific grants:

- **Illusion 2:** *minor illusion* granted if not known (`grantedCantrips`).
- **Necromancy 6:** Undead Thralls — text only; no summoned list.
- **Conjuration 6:** Benign Transposition — text; 14 Durable Summons — text.
- **Enchantment 2:** Hypnotic Gaze — text.

**Tests:** each school’s feature ids at 2/6/10/14; switching school drops the previous school’s grants; spellbook still Evocation-agnostic.

**Do not** auto-learn school spell lists. Wizards prepare from the **book**.

### 4.2 Sorcerer — Wild Magic (after 2.8B Draconic)

| Level | Feature | Automate | Unsupported until designed |
| --- | --- | --- | --- |
| 1 | Wild Magic Surge | Optional: record “surge pending” after a sorcerer spell; **do not** roll a 50-row combat table as if it resolved play | Auto-applying the PHB surge table in combat |
| 1 | Tides of Chaos | Resource max 1; long rest recharge; spent for advantage (player marks it) | Forcing a surge on the next spell |
| 6 | Bend Luck | Spend 2 sorcery points (existing pool) — button that spends points + text | Applying ±1d4 to a roll |
| 14 | Controlled Chaos | Text (reroll surge) | |
| 18 | Spell Bombardment | Text | |

**Choices:** none at 1 besides origin. **Must not** grant Draconic AC/HP. **Tests:** Tides 1/long rest; Bend Luck cannot spend points if Font of Magic unused at L1; Draconic sheet has no Tides.

### 4.3 Warlock — Archfey and Great Old One (after 2.8C Fiend)

Same chassis: expanded list, not auto-known; pact slots; invocations.

**The Archfey** — expanded list (PHB): *faerie fire, sleep; calm emotions, phantasmal force; blink, plant growth; dominate beast, greater invisibility; dominate person, seeming*. Features: Fey Presence (1, charm/frighten, descriptive, 1/rest optional tracker); Misty Escape 6; Beguiling Defenses 10; Dark Delirium 14. All combat/social **descriptive**.

**The Great Old One** — expanded list: *dissonant whispers, Tasha’s hideous laughter; detect thoughts, phantasmal force; clairvoyance, sending; dominate beast, Evard’s black tentacles; dominate person, telekinesis*. Awakened Mind 1 (telepathy, text); Entropic Ward 6; Thought Shield 10; Create Thrall 14. Descriptive.

**Tests:** expanded ids learnable only for that patron; Fiend luck/resilience absent; pact pips unchanged; switching patron drops expanded learnability of the old list (spells already known remain unless product decides otherwise — **recommend: keep known spells**, lose only future learn-from-list).

### 4.4 Remaining Cleric domains

Light remains the regression lock (Adrik). Domain spells are always prepared and do not count against the cap. Channel Divinity **uses** stay the class resource; domain options are additional **text** (and Preserve Life may spend that use to heal a pool).

#### Life (2.10)

Spells: *bless, cure wounds; lesser restoration, spiritual weapon; beacon of hope, revivify; death ward, guardian of faith; mass cure wounds, raise dead*. Heavy armour grant. **Disciple of Life:** `heal-bonus-on-spell` readout (2 + spell level) — display, do not auto-edit HP. **Preserve Life:** spend Channel to heal 5×Cleric level, split among creatures ≤ half HP — **pool calculator optional**; combat targeting unsupported. Blessed Healer / Divine Strike / Supreme Healing: text.

**Tests:** Life spells at 1/3/5/7/9; Light spells absent; heavy armour granted; Channel uses still 1/2/3.

#### Knowledge (2.11)

Spells: *command, identify; augury, suggestion; nondetection, speak with dead; arcane eye, confusion; legend lore, scrying*. **Blessings of Knowledge:** two languages (descriptive text fields or choice of language names); two skills from Arcana, History, Nature, Religion, with **Expertise**. Channel: Knowledge of the Ages (text). Read Thoughts / Potent Spellcasting / Visions of the Past: text.

**Tests:** Expertise stacks with sources; deselecting domain skills does not clear independent ticks; only those four skills are offered.

#### Nature (2.11)

Spells: *animal friendship, speak with animals; barkskin, spike growth; plant growth, wind wall; dominate beast, grasping vine; insect plague, tree stride*. Heavy armour. One skill from Animal Handling, Nature, Survival **or** a noted skip if already proficient (PHB: proficiency in one of those). **Druid cantrip** granted, not from Cleric cantrip cap. Channel Charm Animals and Plants: text. Dampen Elements / Divine Strike / Master of Nature: text.

**Tests:** cantrip from druid list; does not consume Cleric cantrip slots; Light still has *light*.

#### Tempest (2.12)

Spells: *fog cloud, thunderwave; gust of wind, shatter; call lightning, sleet storm; control water, ice storm; destructive wave, insect plague*. Martial weapons + heavy armour. Wrath of the Storm: reaction uses = Wis mod (min 1), long rest — **resource**. Destructive Wrath: Channel, max lightning/thunder — **descriptive**. Thunderbolt Strike / Divine Strike / Stormborn: text.

#### War (2.12)

Spells: *divine favor, shield of faith; magic weapon, spiritual weapon; crusader’s mantle, spirit guardians; freedom of movement, stoneskin; flame strike, hold monster*. Martial + heavy. **War Priest:** bonus-action attack uses = Wis mod (min 1), long rest — **resource**. Guided Strike / War God’s Blessing: Channel text. Divine Strike / Avatar of Battle: text.

#### Trickery (2.13)

Spells: *charm person, disguise self; mirror image, pass without trace; blink, dispel magic; dimension door, polymorph; dominate person, modify memory*. Blessing of the Trickster: grant another creature advantage on Stealth (choice of ally is **descriptive** / optional named note). Invoke Duplicity / Cloak of Shadows / Improved Duplicity: **descriptive** (no duplicate token). Divine Strike: text.

**Must not** ship Invoke Duplicity as a second character on the Combat tab.

### 4.5 Paladin — Ancients and Vengeance (2.9)

Same as Devotion: oath spells always prepared at 3/5/9/13/17; Channel text; 20th-level capstone resource optional.

**Ancients spells:** *ensnaring strike, speak with animals; moonbeam, misty step; plant growth, protection from energy; ice storm, stoneskin; commune with nature, tree stride*. Nature’s Wrath / Turn the Faithless: text. Aura of Warding 7, Undying Sentinel 15, Elder Champion 20: text (+ optional 20th 1/long-rest tracker).

**Vengeance spells:** *bane, hunter’s mark; hold person, misty step; haste, protection from energy; banishment, dimension door; hold monster, scrying*. Abjure Enemy / Vow of Enmity: text. Relentless Avenger 7, Soul of Vengeance 15, Avenging Angel 20: text.

**Tests:** Devotion spells absent on Ancients; half-caster slots unchanged; Channel 1 from 3rd; Adrik Cleric untouched.

### 4.6 Bard — College of Lore (2.14)

| Level | Feature | Automate |
| --- | --- | --- |
| 3 | Bonus Proficiencies | **Grant three skills** (any), `grantsSkillProficiency` |
| 3 | Cutting Words | Text (spend Bardic Inspiration) |
| 6 | Additional Magical Secrets | Two spells from any list, Magical Secrets mechanic, **extra** to the known table (like 20th, not like 10th’s table bump) |
| 14 | Peerless Skill | Text |

**Tests:** Valor does not get Secrets at 6; Lore does not get Extra Attack at 6 or medium armour; three skills removable without clearing independent ticks; Secrets budget at 6/10/14/20.

**Do not** “fix” Bard cantrip replacement or rituals inside Lore unless 2.8D is explicitly in the same PR (prefer not).

### 4.7 Fighter — Champion (2.15) and Eldritch Knight (2.17)

**Champion:** Improved Critical 3, Remarkable Athlete 7, **Additional Fighting Style 10**, Superior Critical 15, Survivor 18. Automate: second style pick from the Fighter list. Crit range and Survivor HP: **descriptive** (attack automation is out of combat scope).

**Tests:** Battle Master still has maneuvers not a second style at 3; Champion at 10 has two styles; no superiority dice.

**Eldritch Knight** — first third-caster consumer.

- Slots: production `third-caster-2014` (2 first-level at 3, matching PHB).
- Cantrips: 2 at 3, 3 at 10, Wizard list. **No** cantrip replacement.
- Spells known (PHB Eldritch Knight table, not Ranger): 3 at 3rd, then 4 / 4 / 4 / 5 / 6 / 6 / 7 / 8 / 8 / 9 / 10 / 10 / 11 / 11 / 11 / 12 / 13 at levels 4–20. **Lock the numbers to PHB p.75 in tests** when implementing; do not copy Ranger’s known table.
- School: abjuration and evocation, except one Wizard spell of any school at 3, 8, 14, and 20.
- Weapon Bond, War Magic, Eldritch Strike, Arcane Charge, Improved War Magic: **descriptive**.
- Intelligence casting, known list, replace one known spell on Fighter level-up (PHB EK).

**Tests:** no slots at Fighter 2; 2 first-level at 3; cannot learn evocation-only bypass at 4; any-school pick only at 3/8/14/20; Battle Master has no slots; pact unused; Adrik slots unchanged.

### 4.8 Rogue — Assassin (2.16) and Arcane Trickster (2.18)

**Assassin:** disguise kit + poisoner’s kit grants; Assassinate / Infiltration Expertise / Impostor / Death Strike **descriptive**. **Tests:** Thief has no kits; no spell slots.

**Arcane Trickster** — second third-caster, after EK.

- Same slot table and **same spells-known column** as Eldritch Knight.
- Cantrips: *mage hand* **granted** + two Wizard cantrips at 3 (three total), fourth at 10. No replacement.
- School: enchantment and illusion, except any Wizard school at 3, 8, 14, 20.
- Mage Hand Legerdemain, Magical Ambush, Versatile Trickster, Spell Thief: **descriptive**.
- Intelligence, known, replace one spell on Rogue level-up.

**Tests:** *mage hand* not consuming the two free picks incorrectly; Thief has no slots; EK school filter is not applied to AT.

### 4.9 Barbarian — Totem Warrior (2.24)

PHB animals only: **Bear, Eagle, Wolf** at 3, 6, and 14 (independent picks). **Not** Elk/Tiger (SCAG). Spirit Walker 10: *commune with nature* as ritual — **descriptive** (or granted ritual text). Combat totems (resistance, advantage, extra opportunity attacks): **descriptive**.

**Tests:** three choices stored; Berserker has none; Rage uses unchanged; no SCAG options.

### 4.10 Monk — Shadow (2.25) and Four Elements (2.26)

Shared **ki-to-spell:** spend ki (existing pool) to record that a listed spell was used. Effects stay descriptive.

**Shadow:** *minor illusion* granted. Shadow Arts: spend **2 ki** to cast *darkness, darkvision, pass without trace,* or *silence* (no material components — text). Shadow Step / Cloak of Shadows / Opportunist: text.

**Four Elements:** know Elemental Attunement + **one** other discipline at 3; additional disciplines at 6, 11, 17; **replace one** when gaining a new one. PHB discipline list (complete):

| Discipline | Ki | Notes |
| --- | --- | --- |
| Elemental Attunement | — | Always known; descriptive |
| Fangs of the Fire Snake | 1 | Descriptive |
| Fist of Four Thunders | 2 | *thunderwave* |
| Fist of Unbroken Air | 2 | Descriptive |
| Rush of the Gale Spirits | 2 | *gust of wind* |
| Shape the Flowing River | 1 | Descriptive |
| Sweeping Cinder Strike | 2 | *burning hands* |
| Water Whip | 2 | Descriptive |
| Clench of the North Wind | 3 | *hold person*; 6th-level Monk |
| Gong of the Summit | 3 | *shatter*; 6th |
| Flames of the Phoenix | 4 | *fireball*; 11th |
| Mist Stance | 4 | *gaseous form*; 11th |
| Ride the Wind | 4 | *fly*; 11th |
| Breath of Winter | 6 | *cone of cold*; 17th |
| Eternal Mountain Defense | 5 | *stoneskin*; 17th |
| River of Hungry Flame | 5 | *wall of fire*; 17th |
| Wave of Rolling Earth | 6 | *wall of stone*; 17th |

**Tests:** ki spend does not create spell slots; Open Hand has no disciplines; prereq levels on high disciplines; replace-one on 6/11/17.

### 4.11 Deferred: Moon and Beast Master

**Circle of the Moon:** Combat Wild Shape (bonus action; spend spell slots for HP while shaped); CR table differs from Land (CR 1 at 2, CR = level÷3 from 6); elemental forms at 10; Thousand Forms at 14. **Requires a form/HP model.** Shipping Moon with only Land’s CR text would be a rules lie.

**Beast Master:** companion creature, command, Exceptional Training 7, Bestial Fury 11, Share Spells 15. **Requires a companion entity.** Chain familiar combat should wait for the same design rather than a one-off.

**Next step when un-deferred:** a dedicated creature-sheet design (not this document’s 2.8 fields). Until then they stay stored-only.

---

## 5. Identified inaccuracies and technical risks

### 5.1 Existing production inaccuracies (2014)

| Item | Today | 2014 PHB | Recommendation |
| --- | --- | --- | --- |
| Cleric / Druid / Bard `replaceCantripOnLevelUp: true` | Live, tested | No cantrip replace in PHB; Tasha optional | **Do not expand.** Removing it from Light Cleric changes accepted 2.7C behaviour — **needs explicit approval** as 2.8D. Wizard/Sorcerer/Warlock must ship **without** it |
| Bard `ritual: 'none'` | Live | Known rituals may be cast as rituals | 2.8D accuracy: set `ritual: 'prepared'` is **wrong**; need `ritual: 'known'` or equivalent **view flag**. Small isolated change |
| Bard instruments / Monk tools | Text only | Required choices | Optional 2.8D; do not invent a tool-proficiency sheet without a design |
| Monk Diamond Soul | Text | Proficiency in all saves | 2.8D: `grant-proficiency` all six saves at 14 |
| Ranger humanoid Favoured Enemy | One id | Two races + language | 2.8D or with Beast Master; do not block Hunter |
| Druid nonmetal | Text | Restriction | Keep descriptive; do not auto-unequip |
| Land Natural Recovery anytime | Live | During a short rest | **2.8A** shared fix (approved 2.8 design) |
| Fighting Style math | Recorded only | +2 damage / +1 AC etc. | Stay descriptive until a combat-math programme |
| Extra Attack `params.attacks` missing on some classes | Inconsistent | Extra Attack is 2 | Cosmetic; default 2 is fine |

### 5.2 Technical risks

- **Third-caster vs Pact vs full caster UI:** one more slot-table origin. If the Spells tab still assumes “known ⇒ Bard-like full grid,” EK will look like a full caster. 2.17 must extend the 2.8 collection/slot UI, not fork it.
- **School filter vs Magical Secrets:** Lore 6th Secrets must remain any-list; EK must not.
- **Knowledge Expertise vs Rogue Expertise:** two features both granting expertise; sources must not collapse.
- **Ki-to-spell vs Pact:** both “spend a resource to cast.” Different resources. Do not share Flexible Casting.
- **Abjuration Ward vs temp HP vs current HP:** three different numbers. Ward is its own pool.
- **Portent vs created sorcery slots:** both are extra stored numbers. Different keys.
- **Moon CR vs Land CR:** `wildShapeLimitsAt` is Land-shaped. Moon must not reuse it unchanged.
- **Patron switch / domain switch:** already tested for Light vs stored domains; repeat for every new always-prepared list.
- **DATA_VERSION:** stay at 3 while 2.8 optional-field checklist holds. Portent array and Ward usage are more optional fields under the same rule. Creature sheets later may need a version bump.

---

## 6. Recommended implementation order

Group only where a shared primitive has a single first consumer, or two subclasses are the **same pattern** (oaths, patrons).

| Wave | Scope | Why grouped / split | Device? |
| --- | --- | --- | --- |
| **2.8A** | Wizard + Evocation + book/found + slot-recovery eligibility (Land) | Approved | Yes |
| **2.8B** | Sorcerer + Draconic + Font of Magic | Approved | Yes |
| **2.8C** | Warlock + Fiend + Pact + invocations | Approved | Yes |
| **2.8D** | 2014 accuracy on **existing** nine: Bard rituals; Diamond Soul saves; **optional** cantrip-replace removal if approved | Independent fixes; not a class drop | Light, if cantrip replace changes Cleric |
| **2.9** | Paladin Ancients **and** Vengeance | Identical Devotion pattern; two lists | Light |
| **2.10** | Cleric Life | Smallest remaining domain; proves heal-bonus + domain spells | Light |
| **2.11** | Knowledge **and** Nature | Shared grant pattern (skills / extra cantrip) | Light |
| **2.12** | Tempest **and** War | Shared martial/heavy grants | Light |
| **2.13** | Trickery | Unique illusion/duplicity; do not bundle with War | Light |
| **2.14** | College of Lore | Magical Secrets already exists; extra 6th pair | Creation + Secrets |
| **2.15** | Champion | Second fighting style only | Light |
| **2.16** | Assassin | Kits + text; **not** bundled with Champion (different class, no shared primitive) | Light |
| **2.17** | Third-caster **foundations + Eldritch Knight** | Table + school filter need one consumer | Spells tab |
| **2.18** | Arcane Trickster | Reuses 2.17; *mage hand* + other schools | Spells tab |
| **2.19** | Abjuration **and** Divination | New stores (ward, Portent) on the Wizard chassis | Spells/Features |
| **2.20** | Transmutation | Stone choice | Light |
| **2.21** | Conjuration, Enchantment, Illusion, Necromancy | Same descriptive-school pattern after 2.8A | Light |
| **2.22** | Archfey **and** Great Old One | Same expanded-list pattern as Fiend | Light |
| **2.23** | Wild Magic | Surge is unique risk | Optional tracker only |
| **2.24** | Totem Warrior | PHB three animals; large choices, no new slot model | Features choices |
| **2.25** | Ki-to-spell **+ Shadow** | First ki-spell consumer | Ki + Features |
| **2.26** | Four Elements | Reuses 2.25; large list | Features |
| **Later** | Creature-sheet design, then Moon, then Beast Master | Do not fake | — |

**Do not** combine 2.8A/B/C. **Do not** combine EK and AT in one drop. **Do not** combine Moon with Beast Master to “finish Ranger/Druid.”

Work that can proceed **in parallel** after 2.8A: 2.8D (if approved), 2.9 (Paladin), 2.10 (Life) — they do not need Pact Magic or Font of Magic. 2.17 needs 2.8 known-list UI habits (2.8B/C) so EK does not invent a fourth spell mode.

---

## 7. Dependencies and regression test matrix

### 7.1 Hard dependencies

```
2.8A (book + Land eligibility)
 ├─ 2.8B (known + Font) ─┬─ 2.8C (pact) ─ 2.22 patrons
 │                       └─ 2.23 Wild Magic
 ├─ 2.19–2.21 remaining Wizard schools
 ├─ 2.9 oaths, 2.10–2.13 domains (Cleric prepare UI lock)
 └─ 2.8D accuracy (Land tests already moving in 2.8A)

2.8B/C known UI
 └─ 2.17 third-caster + EK ─ 2.18 AT

Magical Secrets (live)
 └─ 2.14 Lore

Fighting styles (live)
 └─ 2.15 Champion

Ki (live)
 └─ 2.25 Shadow ─ 2.26 Four Elements

Creature sheet (not started)
 └─ Moon, Beast Master, later Chain combat
```

### 7.2 Always-on regression (every wave)

Adrik Light Cleric: prepared list, Channel, Warding Flare, HP 38, AC override 18, no pact/book/third-caster leakage.

Plus the class that owns the new subclass (Devotion if 2.9, Battle Master if 2.15/2.17, Thief if 2.16/2.18, Valor if 2.14, Land if Moon ever, Hunter if Beast Master ever, Open Hand if 2.25/2.26, Berserker if 2.24).

Backup: `DATA_VERSION` 3; new keys omitted on Adrik.

### 7.3 Automated tests per remaining subclass

Minimum for each implemented subclass: feature ids/levels 1–20; stored-only siblings grant nothing; switching subclass drops grants; resources/rest; spell lists isolated; creation gate for required picks; backup omit on Adrik. Additional cases are listed in §4.

---

## 8. Device-testing plan

| Wave | Physical Android | Can finish without a device |
| --- | --- | --- |
| 2.8A–C | As approved 2.8 design §11 | Engine + Vitest + build |
| 2.8D | Only if Cleric cantrip replace is removed (Adrik) | Bard ritual flag; Diamond Soul unit tests |
| 2.9 | Create Ancients vs Vengeance vs Devotion; oath spells on Spells tab | Definitions |
| 2.10–2.13 | Domain pick at creation; always-prepared list; Channel pips; Life vs Light isolation | Domain tables |
| 2.14 | Lore creation: 3 skills + Secrets at 6 | Secrets budget tests |
| 2.15 | Second style at 10 | Choice tests |
| 2.16 | Assassin kits on Features | Grants tests |
| 2.17–2.18 | Third-caster slot pips from level 3; school-restricted learn; no pact row | Table + filter tests |
| 2.19 | Ward pool; Portent entry after long rest | Max formulae |
| 2.20–2.21 | School switch drops grants | Isolation tests |
| 2.22 | Patron expanded lists | List tests |
| 2.23 | Tides of Chaos pip only (no surge roller required) | Resource tests |
| 2.24 | Totem picks at 3/6/14 | Choice tests |
| 2.25–2.26 | Ki spend for Shadow Arts / a discipline | Ki remaining |
| Moon / Beast Master | Entire creature UX | Blocked until design |

---

## 9. Outstanding decisions requiring approval

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | Remove cantrip replacement from **existing** Cleric, Druid, Bard? | **Separate 2.8D approval.** 2014 PHB has no such rule. 2.7C accepted Light Cleric **with** replace. Do not silently change Adrik. New classes (2.8) ship without it |
| 2 | Bard ritual view flag | **Approve 2.8D:** known rituals cast as rituals. Do not use Wizard `ritual: 'book'` |
| 3 | Diamond Soul grants all saves | **Approve 2.8D** |
| 4 | Ranger two-race humanoid + language | **Later**; Hunter stays shippable |
| 5 | Champion Improved Critical | **Descriptive** (no attack automation) |
| 6 | Knowledge languages | Record names as choice text; no language engine |
| 7 | Preserve Life calculator | Optional numbers only; no targeting |
| 8 | Wild Magic surge table in-app | **Tracker + PHB text**, not an auto-resolver |
| 9 | Patron / domain switch: keep already-known extra spells? | **Keep known / prepared-from-old-list until the player changes them**; stop granting new always-prepared from the old subclass immediately |
| 10 | Totem Elk/Tiger | **Out of scope** (not PHB) |
| 11 | Four Elements: ship all PHB disciplines at once? | **Yes**, as choices with ki and level gates, effects descriptive |
| 12 | Moon / Beast Master | **Stay stored-only** until a creature-sheet design is approved |
| 13 | 2.8A–C sequence | **Unchanged** from the approved 2.8 document |
| 14 | Grouping 2.9, 2.11, 2.12, 2.21, 2.22 | **Approve** as same-pattern pairs/sets; do not merge EK+AT or Moon+Beast Master |

2.8 §12 answers already approved for Wizard copy, Pact, Font of Magic, and Fiend remain in force.

---

## 10. What stays unsupported until a later honest design

- Combat resolution of smites, maneuvers, Sneak Attack rolls, Rage resistances, Hunter Prey, Channel effects, invocation damage riders, Metamagic-on-cast
- Moon forms and Beast Master / Chain companion statistics
- Wild Magic surge outcomes as applied combat
- Gold/time economies (Wizard copy, Savant, Book of Ancient Secrets extras stay table-confirmed)
- Spell Mastery / Signature Spells automation
- 2024 classes, Tasha optional features, extra-book subclasses
- Multiclass slot addition

Until those exist: stored-only subclass, descriptive feature text, or class `implemented: false`.

---

This plan does not start 2.8A. Implementation of remaining subclasses follows the approved 2.8 caster design, then the waves in §6.
