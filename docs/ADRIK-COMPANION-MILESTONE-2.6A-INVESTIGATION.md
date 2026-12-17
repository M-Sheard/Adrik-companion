# Adrik Companion — Milestone 2.6A investigation

Remaining 2014 Player’s Handbook class and subclass options. **Investigation only. No application code, schema, UI, tests, or Adrik-table changes.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `a444c5b` (structured class/race/subclass selection on new-character creation) |
| Investigation commit | `81ed17d` |
| Related | [2.5 Fighter and Rogue](ADRIK-COMPANION-MILESTONE-2.5-REPORT.md), [2.4E dispatcher](ADRIK-COMPANION-MILESTONE-2.4E-REPORT.md), [2.4D-D Cleric integration](ADRIK-COMPANION-MILESTONE-2.4D-D-REPORT.md), [2.4C-B spellcasting foundations](ADRIK-COMPANION-MILESTONE-2.4C-B-REPORT.md), [CLASS-SYSTEM.md](CLASS-SYSTEM.md) |
| Scope | 2014 PHB only. No 2024 classes. No multiclassing. No generic scripting. |

Device-tested production engines today: **Cleric / Light Domain**, **Fighter / Battle Master**, **Rogue / Thief**.

---

## Recommendation in one page

The existing class engine is **ready to take the next 2014 classes**. It does not need a rewrite. Cleric, Fighter, and Rogue already exercise the paths a later class should reuse: declarative 1–20 rows, choices (including growing `pickByMinLevel`), resources on `classResourceUsage`, Features/Combat pips, level-up, rest, and — for Cleric — class-list preparation, always-prepared subclass spells, and slot projection.

What is **not** ready is a handful of **additive** foundations, not a second engine:

| Gap | Blocks | Needed when |
| --- | --- | --- |
| Unarmoured Defence is registered but AC is still `10 + Dex` from gear | Barbarian, Monk, Draconic Sorcerer | First of those classes |
| No `knownSpellIds` | Bard, Ranger, Sorcerer, Warlock | First known caster |
| No `spellbookIds` | Wizard | Wizard |
| Pact Magic has a table, not a sheet field | Warlock | Warlock |
| Spell library is SRD Cleric only | Every new caster | First non-Cleric caster |
| Half / third / pact slot tables are still architecture-fixture origin | Paladin, Ranger, EK/AT, Warlock | First of those classes |
| Wild Shape forms, Font of Magic slot conversion, Magical Secrets any-list, Beast companion | Specific subclasses | Those subclasses, not the class body |

**Recommended Milestone 2.6B:** 2014 **Barbarian 1–20 + Path of the Berserker** and 2014 **Monk 1–20 + Way of the Open Hand**, plus one shared Unarmoured Defence AC hook. Same size and shape as 2.5 (two martials, one implemented subclass each). No spell-list work, no schema bump, no change to Cleric / Fighter / Rogue behaviour.

**Next caster after that (2.6C, not this batch):** 2014 Paladin + one oath. Paladin is the first remaining class that can reuse Cleric’s live spellcasting path (class-list, ability-plus-level, replace-all on long rest, always-prepared oath spells, Channel Divinity). It should not be mixed into 2.6B.

Do not implement every subclass. Store-only stubs remain valid, as Champion and Assassin already are.

---

## 1. Current engine capability assessment

### 1.1 What production actually runs

`resolveClassAutomation` is `engine` | `none` ([2.4E](ADRIK-COMPANION-MILESTONE-2.4E-REPORT.md)). A sheet is `engine` when `CharacterRecord.ruleset` matches a ready **production** definition (`engineDefinitionFor` + `engineIsReady` + `matchEngineSubject`). Fixtures never dispatch. 2024 sheets are `none`.

| Capability | Live today | Honest limit |
| --- | --- | --- |
| 1–20 progression rows, ASI events | Yes | Single primary class. `identity.level` stays in sync with `classes[0].levels`. |
| Feature text on Features | Yes | Descriptions are not calculated combat effects. |
| Subclass at class `subclassLevel` | Yes | Cleric 1; Fighter/Rogue 3. Creation UI defers below that level. |
| Choices, growing pick tables, skill-proficiency requirements | Yes | Expertise, Fighting Style, Battle Master maneuvers. |
| Resources: fixed / ability-mod / proficiency / class-level / table | Yes | Usage in `classResourceUsage`. Short/long `all` \| `one` \| `none`. |
| Extra Attack, Sneak Attack, superiority die | Displayed | Not rolled or applied to attack math. |
| Class-list prepared spells | Cleric | `selectPrepared`, long-rest replace-all window, always-prepared grants, granted cantrips. |
| Ordinary 1–9 slots | Cleric | `full-caster-2014` is production. Apply projects maxes; usage stays on `spellSlots`. |
| Cantrips | Cleric | Table 3/4/5; optional level-up replace flag (2014 Cleric does **not** replace on level-up). |
| Hit die / HP on level-up | Yes | One `{ die, max, used }` per character. |
| Creation class/race/subclass lists | Yes (`a444c5b`) | 2014 catalog + engine implemented flags. 2024 class catalog still empty. |

Dispatcher, rest, spend/restore, backup/restore, and character switching are generic. Adding a production definition does not require a new screen.

### 1.2 What the engine already models, but production has not used

These exist as types, registries, or architecture fixtures. They are not a rewrite. They are unused production paths.

| Model | Where | Production status |
| --- | --- | --- |
| `slotProgression: 'half' \| 'third'` | `half-caster-2014`, `third-caster-2014` | Fixture origin. Paladin/Ranger/EK need the 2014 half/third tables marked production. |
| `slotProgression: 'pact'` | `pact-2014` | Snapshot `{ slotLevel, count }` only. No sheet field. Combat/Spells render `spellSlots` rows with `max > 0`. |
| `collection: 'known'` | `ClassLevelRow.spellsKnown` | No `knownSpellIds`. Cannot persist a Bard/Ranger/Sorcerer/Warlock list. |
| `collection: 'spellbook'` | fixtures | No `spellbookIds`. Wizard cannot persist a book distinct from prepared ids. |
| `preparation: ability-plus-level` halved | Paladin 2014 fixture | Dispatcher exists. Unused live. |
| `preparationChange` replace-one / class-level | 2024-shaped fixtures | 2014 Paladin is replace-all on long rest (same as Cleric). 2014 known casters need a **known-list** replacement field later, which A3 already separated from `PreparationChange`. |
| Mechanic ids | `mechanics.ts` | Registration and param checks only. `rage-while-active`, `unarmoured-defence`, `pact-magic`, `arcane-recovery` are named, not executed. |
| `alwaysPreparedSpells` / `grantedCantrips` | Cleric Light | Reusable for oath/circle/domain lists. |

### 1.3 UI the next class already gets

- Features: resource pips, generic choice buttons, feature list, rest panel. A few **display** panels are still id-specific (Radiance of the Dawn, Destroy Undead CR, Sneak Attack dice, Battle Master die). 2.6B should add a small generic scaling-die/table readout rather than a Barbarian-only panel copied from Rogue.
- Combat: engine resource spend/restore. Spell shortcuts follow engine prepared / domain / granted cantrips when the class is a caster.
- Character: level-up preview/apply, expertise label, AC from gear or override.
- Spells: engine view when `spellcasting` is non-null. Non-casters stay quiet.
- Creation: 2014 class dropdown already lists all twelve PHB classes; unimplemented rows are labelled not automated.

### 1.4 What would force a special case (avoid)

| Temptation | Why not |
| --- | --- |
| Dedicated `rage` / `ki` fields on `CharacterState` | `classResourceUsage` already stores used counts. Cleric left dedicated Channel/Flare only for old backups, zeroed after migration. |
| A second class engine for casters vs martials | Cleric already runs on the same dispatcher as Fighter. |
| Scripting Wild Shape, invocations, or Metamagic | Out of scope. Typed handlers, then only if display-plus-pips is dishonest. |
| Infer Paladin prep from `slotProgression: 'half'` | 2014 Ranger is a half-caster and does **not** prepare. Keep collection and preparation independent. |
| Writing Pact Magic into ordinary 1–9 rows | A level-5 Warlock has two 3rd-level slots, not a full-caster table. That lie would break Spells pips. |
| Applying Unarmoured Defence as a class-name branch | Use the registered mechanic’s `abilities` param (Dex+Con, Dex+Wis, or 13+Dex). |

The engine is not Cleric/Fighter/Rogue-shaped in its types. The remaining special cases are **Features display helpers** and **Cleric-only spell JSON**.

---

## 2. Remaining class and subclass comparison

Complexity is **low / medium / high** for a production engine definition plus the minimum UI to be honestly playable on Android. Relative effort is a 1–5 scale where **Fighter + Battle Master ≈ 3** and **Rogue + Thief ≈ 2.5**.

“Playable” here means: 1–20 features listed, resources tracked, required choices presented, spell caps/slots if any, distinctive numbers displayed. It does **not** mean the app rolls attacks, applies Rage resistance, or runs Wild Shape combat.

### 2.1 Barbarian

| | |
| --- | --- |
| Hit die / saves | d12; Strength, Constitution |
| Subclass | 3rd (Primal Path) |
| Core 1–20 | Rage (uses by table; +2/+3/+4 damage; resistance; Strength advantage), Unarmoured Defence (10+Dex+Con), Reckless Attack, Danger Sense, Extra Attack, Fast Movement, Feral Instinct, Brutal Critical, Relentless Rage, Persistent Rage, Indomitable Might, Primal Champion |
| Resources | Rage: 2 / 3 / 4 / 5 / 6 / unlimited at 20; long rest. Catalog already has this table. |
| Spellcasting | None |
| Distinctive handlers | `rage-while-active` (registered, not executed). Unarmoured Defence (registered, **AC not applied** — live unarmoured is `10 + Dex`). |
| Already supported | Resource table, Extra Attack display, ASI 4/8/12/16/19, subclass at 3, Features pips |
| Missing | AC hook; Rage damage/resistance as display (or an optional “Rage on” tick that does not invent combat); Reckless as text; Brutal Critical extra weapon dice as a scaling display; Relentless Rage as a Con-save note, not an auto-roll |

**Path of the Berserker** — Frenzy (bonus attack while raging; exhaustion — track exhaustion that already exists on the sheet, do not auto-apply), Mindless Rage, Intimidating Presence, Retaliation. **Medium.** Straightforward once Rage uses exist.

**Path of the Totem Warrior** — Spirit choice at 3, 6, and 14 (Bear/Eagle/Wolf in the PHB), Totemic Attunement. Multiple exclusive choice groups. Some features are senses/speed. **Medium**, but more choice UI than Berserker. Not required in 2.6B.

### 2.2 Bard

| | |
| --- | --- |
| Hit die / saves | d8; Dexterity, Charisma |
| Subclass | 3rd (Bard College) |
| Core 1–20 | Full caster, **known** spells, rituals if known, Bardic Inspiration (Cha mod uses; die d6→d12; long rest, then short rest from 5th Font of Inspiration), Jack of All Trades, Song of Rest, Expertise at 3 and 10, Magical Secrets at 6/14/20, Countercharm |
| Resources | Bardic Inspiration (ability-mod; recharge changes at 5). Die size is display, like Sneak Attack. |
| Spellcasting | `full-caster-2014`, `collection: known`, `preparation: none`, cantrip table 2/3/4, `spellsKnown` column. 2014 replaces a known spell when gaining a class level (not `PreparationChange`). |
| Distinctive handlers | Jack of All Trades (half proficiency on non-proficient checks — a calculations hook like Expertise). Magical Secrets (pick from **any** class list). |
| Already supported | Full-caster table, expertise choices, inspiration as a resource, cantrip table |
| Missing | `knownSpellIds`; known-list replacement; Magical Secrets source lists; Bard spell JSON; Font of Inspiration recharge flip at 5 (resource definition can use two resources or a level-gated recharge — needs a careful design, not a rewrite) |

**College of Lore** — extra skills, Cutting Words, additional Magical Secrets at 6, Peerless Skill. **High** because Magical Secrets is the hard part.

**College of Valor** — armour/weapons, Combat Inspiration, Extra Attack, Battle Magic. **High** as a known caster; the martial extras are medium once spells exist.

Do not start Bard until known-spell storage exists. Magical Secrets should be a later subclass slice, not a silent “pick any Cleric spell”.

### 2.3 Druid

| | |
| --- | --- |
| Hit die / saves | d8; Intelligence, Wisdom |
| Subclass | 2nd (Druid Circle) |
| Core 1–20 | Full caster, **class-list** prepared (Wis + level), rituals, Wild Shape (2/short rest; CR/limitations by level), Timeless Body, Beast Spells, Archdruid |
| Resources | Wild Shape uses (fixed 2, short rest). Archdruid unlimited is a level-20 special. |
| Spellcasting | Same shape as 2014 Cleric: `full-caster-2014`, class-list, ability-plus-level, replace-all on long rest, cantrips 2/3/4. **No new spellcasting architecture.** Needs a Druid list. |
| Distinctive handlers | Wild Shape (forms, beast HP, Moon combat). Natural Recovery (restore slot levels — same family as Arcane Recovery). |

**Circle of the Land** — land type choice, always-prepared circle spells, Natural Recovery, Land’s Stride, Nature’s Ward, Nature’s Sanctuary. **Medium** *if* Wild Shape is uses + text (no form library) and circle spells reuse `alwaysPreparedSpells`.

**Circle of the Moon** — Combat Wild Shape, Circle Forms, Primal Strike, Elemental Wild Shape, Thousand Forms. **High.** Form combat is a new subsystem. Do not pretend Moon is a resource pip.

Druid class body without Moon forms is a Cleric-shaped caster plus a Wild Shape counter. That is attractive **after** Paladin proves half/full non-Cleric lists, not as 2.6B.

### 2.4 Monk

| | |
| --- | --- |
| Hit die / saves | d8; Strength, Dexterity |
| Subclass | 3rd (Monastic Tradition) |
| Core 1–20 | Unarmoured Defence (10+Dex+Wis), Martial Arts die d4–d10, Ki (class level, short rest), Flurry / Patient Defense / Step of the Wind (ki spends), Unarmoured Movement, Extra Attack, Stunning Strike, Ki-Empowered Strikes, Evasion, Stillness of Mind, Purity of Body, Tongue of the Sun and Moon, Diamond Soul, Timeless Body, Empty Body, Perfect Self |
| Resources | Ki: `max: class-level`, short **all**. Empty Body / Perfect Self are features that spend ki, not new pools. |
| Spellcasting | None for Open Hand. Shadow Arts is ki-cost spells. Four Elements is a discipline list. |
| Distinctive handlers | Unarmoured Defence; Martial Arts die (display table); movement bonus (display; do not silently change `calculatedSpeed` without a review). Ki spends are ordinary resource decrements. |
| Already supported | Ki as class-level resource, Extra Attack, subclass at 3, Evasion as text (Rogue already lists it) |
| Missing | AC hook; Martial Arts / movement scaling display; optional “which ki option” is flavour on the spend, not twelve resources |

**Way of the Open Hand** — Open Hand Technique (three rider choices on Flurry), Wholeness of Body (1/long rest heal), Tranquility, Quivering Palm. **Medium.** Fits the 2.5 pattern.

**Way of Shadow** — Shadow Arts (mini spell list for ki), Shadow Step, Cloak of Shadows, Opportunist. **Medium-high.** Needs spell display or honest “cast darkness for 2 ki” text without a Warlock-style invocation engine.

**Way of the Four Elements** — many disciplines, ki costs, elemental spells. **High.** Do not implement in the first Monk drop. Store-only.

### 2.5 Paladin

| | |
| --- | --- |
| Hit die / saves | d10; Wisdom, Charisma |
| Subclass | 3rd (Sacred Oath) |
| Core 1–20 | Divine Sense, Lay on Hands (5 × level HP pool), Fighting Style (shared with Fighter), Spellcasting from 2nd, Divine Smite (spend slots; display), Divine Health, Extra Attack, Aura of Protection, Aura of Courage, Improved Divine Smite, Cleansing Touch |
| Resources | Lay on Hands pool (`class-level` × 5 — **not** a current `ResourceMaxSpec`; needs a `class-level-times` param or a table column, a small typed extension). Cleansing Touch (Cha mod). Channel Divinity from the oath. |
| Spellcasting | `half-caster-2014`, class-list, Cha, `ability-plus-level` with **halved** class level, minimum 1, **replace all on long rest** (2014 PHB: change the list after a long rest — same policy as Cleric, not 2024’s replace-one). No cantrips. Oath spells as `alwaysPreparedSpells`. |
| Distinctive handlers | Divine Smite (uses ordinary slots; do not auto-spend). Auras (save bonus — display, or a later calculations hook). |
| Already supported | Half-caster **math** in the registry; Fighting Style choices; Extra Attack; Channel Divinity pattern; always-prepared grants; long-rest prepare window |
| Missing | Promote `half-caster-2014` to production; Paladin spell JSON; Lay on Hands max formula; Divine Sense as a rare resource or text |

**Oath of Devotion / Ancients / Vengeance** — each is Channel Divinity options + always-prepared oath list + 7th aura + 15th/20th features. **Medium** each, once the class body exists. Implement **one** oath with the class (Devotion is the straightforward PHB default). Store the other two.

Paladin is the best **next caster**, not the best **2.6B** class: it needs a spell list and a half-caster production tag, which is a different batch from Unarmoured Defence.

### 2.6 Ranger

| | |
| --- | --- |
| Hit die / saves | d10; Strength, Dexterity |
| Subclass | 3rd (Ranger Archetype) |
| Core 1–20 | Favored Enemy, Natural Explorer, Fighting Style, **known** half-caster from 2nd, Primeval Awareness, Extra Attack, Land’s Stride, Hide in Plain Sight, Vanish, Feral Senses, Foe Slayer |
| Spellcasting | `half-caster-2014`, `collection: known`, `preparation: none`, no cantrips, `spellsKnown` table. 2014 Ranger does not prepare. |
| Distinctive handlers | Favored Enemy / terrain as choices. Primeval Awareness spends a slot. |

**Hunter** — exclusive choices at 3, 7, 11, 15 (Horde Breaker / Colossus Slayer / Giant Killer, etc.). **Medium** once known spells exist. Good first Ranger subclass.

**Beast Master** — companion stat block, action economy, HP. **High.** Companion is a second creature. Do not implement with the class body.

Ranger is blocked on `knownSpellIds` the same way Bard is. Hunter is otherwise a Fighter-like choice class.

### 2.7 Sorcerer

| | |
| --- | --- |
| Hit die / saves | d6; Constitution, Charisma |
| Subclass | **1st** (Sorcerous Origin) — creation already requires subclass at level 1 for Cleric; this fits |
| Core 1–20 | Full caster, **known**, Font of Magic (sorcery points = level), Metamagic (pick 2, then 3, then 4), Sorcerous Restoration |
| Spellcasting | `full-caster-2014`, known, cantrips 4/5/6. Known-list replacement on class level. |
| Distinctive handlers | **Flexible Casting** (SP ↔ spell slots) mutates slot *and* a resource. That is new. Metamagic is a growing choice list with SP costs. |

**Draconic Bloodline** — ancestor choice, extra HP, 13+Dex unarmoured, Elemental Affinity, wings, presence. **Medium** after Unarmoured Defence exists, still needs known spells.

**Wild Magic** — d100 surge table, Tides of Chaos, Bend Luck. **High.** A surge table is content plus a roll workflow.

Do not start Sorcerer until known spells exist. Do not treat Font of Magic as “another Ki pip”: slot conversion is the real gap.

### 2.8 Warlock

| | |
| --- | --- |
| Hit die / saves | d8; Wisdom, Charisma |
| Subclass | **1st** (Otherworldly Patron) |
| Core 1–20 | Pact Magic, Eldritch Invocations (growing list, many prerequisites, some at-will spells), Pact Boon at 3 (Chain / Blade / Tome), Mystic Arcanum 11/13/15/17, Eldritch Master |
| Spellcasting | `pact-2014` snapshot is correct. Sheet cannot store it yet. Known warlock spells. Invocations are `pickByMinLevel` **plus** a large option catalog with `requires`. |
| Distinctive handlers | `pact-magic` (registered). Pact slots recharge on **short** rest (ordinary slots do not). Invocations that add at-will spells. Tome / Chain companions. |

**Archfey / Fiend / Great Old One** — expanded spell lists (added to the warlock list, not always-prepared in 2014), plus patron features (Fey Presence, Dark One’s Blessing temp HP, Awakened Mind, etc.). **Medium** once Pact Magic and invocations exist.

Warlock is the largest remaining **architecture** class: pact storage + invocation catalog. It should not be an early expansion. When it is done, promote `pact-2014` to production and add an optional `pactSlots: { slotLevel, count, used }` (or equivalent) behind a schema discussion. Do not overload `spellSlots[3]`.

### 2.9 Wizard

| | |
| --- | --- |
| Hit die / saves | d6; Intelligence, Wisdom |
| Subclass | 2nd (Arcane Tradition) |
| Core 1–20 | Spellbook, prepare Int + Wizard level from the book, rituals from the book, Arcane Recovery, cantrips 3/4/5, Spell Mastery, Signature Spells |
| Spellcasting | `full-caster-2014`, `collection: spellbook`, `preparation: ability-plus-level` (full class level), replace-all on long rest, `ritual: book`. Needs `spellbookIds` plus `preparedSpellIds` subset. Copying spells (time/gold) can stay notes. |
| Distinctive handlers | `arcane-recovery` (restore slot levels once per long rest — a spend that writes `spellSlots[].used`, not only a pip). |

**School of Evocation** — Sculpt Spells, Potent Cantrip, Empowered Evocation, Overchannel. **Medium** once the book exists. Best first school.

**School of Divination** — Portent (two d20s, long rest; a typed resource unlike Channel). **Medium-high.**

**Abjuration** — Arcane Ward (second HP pool). **Medium-high.**

**Conjuration, Enchantment, Illusion, Necromancy, Transmutation** — each has at least one distinctive toy (Benign Transposition, Hypnotic Gaze, etc.). Store-only until Evocation (and maybe Divination) prove the book.

Wizard is the right **full-caster** after Paladin/Druid lists, because the prepare UI already exists; the missing piece is the book collection.

### 2.10 Comparison table

| Class / subclass | Complexity | Engine gaps | UI | Dependencies | Effort | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| **Barbarian** (body) | Medium | Unarmoured Defence AC; Rage display | Pips, scaling rage damage, Reckless text | Shared AC hook | 2 | **2.6B** |
| Berserker | Medium | Exhaustion is already on the sheet | Feature text | Barbarian body | 1 | **2.6B** |
| Totem Warrior | Medium | Multi-level exclusive spirit choices | Extra choice groups | Barbarian body | 2 | Later |
| **Monk** (body) | Medium | Unarmoured Defence; Martial Arts die display | Ki pips, die/speed readout | Shared AC hook | 2.5 | **2.6B** |
| Open Hand | Medium | None beyond ki | Feature text; Wholeness as 1/long | Monk body | 1 | **2.6B** |
| Shadow | Medium-high | Ki-cost “spells” | Honest text or mini list | Monk body | 2 | Later |
| Four Elements | High | Discipline catalog + ki costs | Large choice UI | Monk body | 4 | Defer |
| **Paladin** (body) | Medium | Half-caster production tag; Paladin list; Lay on Hands formula | Prepare window (exists); Lay on Hands pips | Cleric spellcasting path | 3 | **2.6C** |
| Devotion | Medium | Oath spell ids | Always-prepared (exists); Channel options | Paladin body | 1.5 | **2.6C** (one oath) |
| Ancients / Vengeance | Medium | Same | Same | Paladin body | 1.5 each | After Devotion |
| **Druid** (body, Wild Shape as uses) | Medium | Druid list | Same as Cleric + Wild Shape pips | Paladin-or-Cleric list pattern | 3 | After Paladin |
| Circle of the Land | Medium | Land choice + circle spells | Choice + always-prepared | Druid body | 2 | With or after Druid body |
| Circle of the Moon | High | Form combat | New creature/HP UI | Druid body | 5 | Defer |
| **Wizard** (body) | High | `spellbookIds`; Arcane Recovery slot restore; Wizard list | Book vs prepared | Additive sheet field | 4 | After first non-Cleric list |
| Evocation | Medium | Potent Cantrip display | Feature text | Wizard body | 1.5 | With Wizard |
| Other schools | Medium–high | Ward, Portent, etc. | Varies | Wizard body | 2–3 | Later |
| **Ranger** (body) | Medium-high | `knownSpellIds`; Ranger list; Favored Enemy/terrain | Known-spell UI | Known-spell field | 3.5 | After known-spell foundation |
| Hunter | Medium | Choice groups | Same as Fighting Style | Ranger body | 1.5 | With Ranger |
| Beast Master | High | Companion | Second sheet | Ranger body | 5 | Defer |
| **Bard** (body) | High | Known spells; Inspiration die; Jack of All Trades; Magical Secrets | Known-spell UI | Known-spell field | 4.5 | After Ranger or with it |
| Lore | High | Extra Magical Secrets | Any-list picks | Bard body + lists | 3 | Later |
| Valor | Medium-high | Extra Attack + known spells | Existing Extra Attack display | Bard body | 2 | After Bard body |
| **Sorcerer** (body) | High | Known spells; SP ↔ slots | Metamagic choices; slot conversion UI | Known-spell field; slot mutation | 5 | After Bard/Ranger |
| Draconic | Medium | Unarmoured 13+Dex; extra HP | AC hook | Sorcerer body | 1.5 | With or after Sorcerer |
| Wild Magic | High | Surge table | Roll workflow | Sorcerer body | 3 | Defer |
| **Warlock** (body) | High | Pact sheet field; invocation catalog; known spells | Pact pips; invocation picker | Schema discussion; known spells | 5 | Last of the nine |
| Archfey / Fiend / GOO | Medium | Expanded lists | Patron features | Warlock body | 2 each | After Warlock body |
| Eldritch Knight / Arcane Trickster | High | Third-caster table + known/prepared mix | Spells on a martial | `third-caster-2014`; known or book | 4 | After Wizard/Warlock pattern |
| Champion / Assassin | Low | Almost none | Feature text only | Parent class (done) | 1–2 | Anytime as a small follow-up |

---

## 3. Identified technical gaps

Grouped by whether they should be opened **before** expansion, **with** a class, or **deferred**.

### 3.1 Improve before or with the first new martial (2.6B)

1. **Unarmoured Defence in AC.** `effectiveAc` uses `calculatedEquipmentAc`, which treats no armour as `10 + Dex`. The mechanic is already registered with `abilities`. Apply it only when no armour is equipped; shields still add. Do this generically so Monk and later Draconic can share it. Do not class-name-switch.
2. **Generic scaling readout on Features.** Sneak Attack and superiority die are hardcoded feature ids. Rage damage, Martial Arts die, and Bardic Inspiration die will copy that mess unless Features grows a small “table from mechanic params / helper” path. Keep it display-only.
3. **Rage / ki honesty.** Track uses. Describe resistance, Reckless, Flurry in feature text. Do not auto-apply damage resistance or unarmoured movement to combat math in 2.6B unless Unarmoured Defence AC is the one calculated exception.

No `DATA_VERSION` bump. No new identity fields.

### 3.2 Open with the first non-Cleric caster (2.6C Paladin)

1. Mark `half-caster-2014` **production** (same numbers already in `slotTables.ts`).
2. Paladin (then Druid, Ranger, …) **spell lists** as data, parallel to `srdClericSpells.json`. Do not feed Paladins the Cleric list.
3. A Lay on Hands maximum (`class level × 5`). Prefer a tiny `ResourceMaxSpec` extension over a Paladin-only function in `classAutomation.ts`.
4. Keep `preparationChange: replace all on long rest` for 2014 Paladin. Do not import 2024 replace-one.

### 3.3 Additive sheet fields (later classes, not 2.6B)

These are the gaps 2.4A / 2.4C already named. They are **additive** and should wait until the class that needs them:

| Field | Class | Notes |
| --- | --- | --- |
| `knownSpellIds` | Bard, Ranger, Sorcerer, Warlock | Separate from `preparedSpellIds`. Known-list replacement is **not** `PreparationChange`. |
| `spellbookIds` | Wizard | Prepared ids must be a subset of the book. |
| Pact usage | Warlock | Optional field; do not smash into 1–9 ordinary slots. |
| `hitDicePools` | Multiclass only | Out of scope. |

Any of these is a schema discussion and likely a `DATA_VERSION` bump. 2.6B must not take that dependency.

### 3.4 Do not build yet

- Wild Shape form library / Moon combat
- Beast Master companion
- Font of Magic slot creation
- Magical Secrets from every class list
- Four Elements discipline engine
- Invocation catalog (Warlock)
- Third-caster Eldritch Knight / Arcane Trickster (explicitly deferred in 2.5)
- 2024 classes
- Multiclass slot math
- A scripting language

### 3.5 Existing design that should stay

- `CharacterRecord.ruleset` as sole ruleset authority
- Production vs architecture-fixture origin
- Display names are not gameplay ids (`classes[].classId`)
- Cleric dedicated Channel/Flare remain parse-compatible and stay zeroed for engine Clerics
- Fighter/Rogue “displayed not executed” combat extras (Second Wind heal, maneuvers, Sneak Attack rolls)
- Creation catalog lists; unimplemented classes stay selectable as sheet-only

Nothing here requires improving Cleric, Fighter, or Rogue in order to expand.

---

## 4. Recommended implementation order

| Order | Batch | Why this next |
| --- | --- | --- |
| **2.6B** | Barbarian + Berserker; Monk + Open Hand; shared Unarmoured Defence | Same engine as 2.5. No spells, no schema. Two more table-ready 2014 martials. |
| **2.6C** | Paladin + one oath (Devotion); half-caster production table; Paladin list; Lay on Hands | First remaining class that reuses live Cleric spellcasting without new collection kinds. |
| **2.6D** | Druid body + Land (Wild Shape as uses + text only) **or** Wizard body + Evocation (if spellbook is approved) | Second full prepared caster, or the spellbook foundation. Pick one; do not do Moon or all eight schools. |
| Later | Ranger + Hunter (opens known spells); Bard body; Sorcerer body; Warlock body | Known-spell field is the gate. Ranger/Hunter is the smallest known caster. |
| Opportunistic small drops | Champion; Assassin; second Paladin oath; Totem; Shadow | Low-risk feature text on classes that already dispatch. |
| Defer | Moon, Beast Master, Four Elements, Wild Magic surge table, EK, Arcane Trickster, Magical Secrets | New subsystems. |

This is not twelve milestones and not one “all remaining classes” dump.

---

## 5. Recommended scope for Milestone 2.6B

**In:**

- Production `BARBARIAN_2014` levels 1–20: Rage uses, Unarmoured Defence (calculated AC when unarmoured), Reckless / Danger Sense / Extra Attack / Fast Movement / Brutal Critical / Relentless Rage / Persistent Rage / Indomitable Might / Primal Champion as features. Rage damage bonus displayed from a table (2/3/4). Unlimited Rage at 20 as a documented large/unlimited max, not a fake pip count if that would mislead.
- **Path of the Berserker** implemented. Totem named, `implemented: false`.
- Production `MONK_2014` levels 1–20: Unarmoured Defence, Martial Arts die display, Ki pool, Flurry / Patient Defense / Step of the Wind as ki-spend descriptions (one Ki resource, not three), Unarmoured Movement display, Extra Attack, Stunning Strike, later 1–20 features as text + Ki where they spend Ki.
- **Way of the Open Hand** implemented. Shadow and Four Elements stored only.
- Shared **Unarmoured Defence** in AC calculation from the mechanic, no class-id branch.
- Catalog `implemented: true` for those two classes / subclasses. Creation lists already show them.
- Tests 1–20, rest, resources, AC, choices, Cleric/Fighter/Rogue regression, Adrik backup unchanged.
- Android-first: Features pips and text must be readable; no new tabs.

**Out:**

- Totem spirits, Four Elements, Shadow Arts spells
- Any spell list, half-caster, pact, known spells, spellbook
- Auto Rage resistance, auto Reckless, auto Stunning Strike saves
- Multiclass, 2024, schema bump
- Changes to Cleric, Fighter, or Rogue definitions or their live behaviour
- Adrik-table

**Architecture allowed in 2.6B (small, shared):** Unarmoured Defence AC; a generic Features scaling readout. Not a new engine. Not Paladin “while we’re here”.

**Success:** A player can create a 2014 Berserker or Open Hand Monk on the device, level 1–20 with the engine, track Rage/Ki, see the right AC when unarmoured, and still open Adrik, Bram-style Fighters, and Thieves unchanged.

---

## 6. Risks and dependencies

| Risk | Mitigation |
| --- | --- |
| FeaturesScreen grows another id-specific panel per class | Generic scaling display in 2.6B before Rage/Martial Arts copy Sneak Attack. |
| Unarmoured Defence fights AC override (Adrik’s 18) | Only calculated path; `overrides.ac` stays authoritative. Adrik unchanged. |
| Rage at 20 “unlimited” displayed as 99 | Prefer copy “unlimited” / hide pips at 20 rather than 99 tap targets. |
| Ki techniques become many resources | One Ki pool; techniques are feature text that tell the player to spend Ki. |
| Paladin sneaking into 2.6B | Spell JSON and half-caster origin are a different review. Keep 2.6C. |
| Using Cleric spells for Paladin/Druid | Forbidden. Isolation tests already exist for 2024; add list-id tests when lists land. |
| Font of Magic or Pact Magic rushed to “look done” | They need slot mutation / a new field. Displaying wrong pips is worse than `none`. |
| CLASS-SYSTEM.md is stale (still says only Light Domain, no choice UI) | Update that doc when 2.6B ships, not in this investigation. |
| Pressure to implement every PHB subclass | Store-only remains the contract. 2.5 already did this for Champion and Assassin. |

Dependencies for 2.6B: current production dispatcher, resource APIs, creation catalog, `calculatedEquipmentAc`. No new persistence format.

Dependencies **not** required for 2.6B: spell library expansion, `knownSpellIds`, pact field, half-caster production tag.

---

## 7. Confirmation: no application code was changed

This milestone is documentation only.

- No files under `src/` were edited.
- No tests were added or run as part of implementing classes.
- `DATA_VERSION`, production engines, catalogs, and Adrik-table were not modified.
- The only deliverable is this report (and the project-status pointer to it).

Cleric / Light Domain, Fighter / Battle Master, and Rogue / Thief are unchanged. Existing backups and class-engine resolution are unchanged.
