# Adrik Companion — Final 2014 PHB class system audit

Read-only inspection of the live production class engine on the isolated implementation branch. **No application, test, configuration, or existing-report files were modified.** This document is the only deliverable.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `feature/complete-2014-class-system` |
| HEAD inspected | `ec2a5c1e54a87ad91d3868419a223992889fa919` |
| Date | 19 December 2026 (Europe/London) |
| Ruleset | 2014 Player’s Handbook only. No 2024, Tasha optional features, Xanathar/SCAG extras, or multiclassing. |
| Adrik-table | Not inspected and not changed. |
| `DATA_VERSION` | Still **3**. New class-engine fields are optional. |
| Existing docs | Master blueprint, remaining plan, 9-class architecture audit, and implementation report were **references only**. Live source is the proof. |

**Method.** Every production definition in `src/logic/classEngine/production/` was read, together with `spellcasting.ts`, `slotTables.ts`, `prepare.ts`, `resolve.ts`, `resources.ts`, `slotRecovery.ts`, `pactMagic.ts`, `sorcererFont.ts`, `wizardCasting.ts`, `fiendishResilience.ts`, `unarmouredDefence.ts`, `calculations.ts`, `validate.ts`, `backup.ts`, `choiceCompletion.ts`, `classAutomation.ts`, `classCatalog.ts`, and the Features / Spells / Combat / Character screens. Combat is tracked/descriptive by product policy; a feature can be PHB-complete as a tracked use, required choice, or honest description without being auto-resolved at the table.

**Read-only checks actually run**

| Check | Result |
| --- | --- |
| `git rev-parse HEAD` | `ec2a5c1e54a87ad91d3868419a223992889fa919` on `feature/complete-2014-class-system` |
| `git status -sb` | Clean working tree; tracking `github/feature/complete-2014-class-system` |
| Full `vitest run` | **41 files, 605 tests, all passed** (20.46s) |
| Class-engine subset (`src/logic/classEngine` + `choiceCompletion` + `classAutomation`) | **23 files, 416 tests, all passed** |

Passing tests prove the engine matches **its own fixtures and policy tests**. They do not prove 2014 PHB completeness. Several tests encode product choices (for example `replaceCantripOnLevelUp === false` on every 2014 caster).

---

## A. Complete inventory (12 classes / 40 subclasses)

Live dispatch is `resolveClassAutomation` → `engineDefinitionFor` in `src/logic/classEngine/production/index.ts`. Only definitions with `origin: 'production'` and `implemented: true` dispatch. Architecture fixtures never appear in that registry.

All **12** PHB classes and all **40** PHB subclasses are present as production engine definitions with `implemented: true`. Catalog `src/data/classCatalog.ts` marks the same 12/40 `implemented: true`. “Implemented” here means **wired into the production engine**, not “every PHB sentence is automated.”

| Class | Engine id | Hit die | Saves | Subclass level | Spellcasting | Subclasses (engine ids) |
| --- | --- | --- | --- | --- | --- | --- |
| Barbarian | `barbarian` | d12 | Str, Con | 3 | none | Berserker `barbarian-berserker`; Totem Warrior `barbarian-totem` |
| Bard | `bard` | d8 | Dex, Cha | 3 | full, Cha, known, bard list, rituals known | Lore `bard-lore`; Valor `bard-valor` |
| Cleric | `cleric` | d8 | Wis, Cha | 1 | full, Wis, prepared, cleric list, rituals prepared | Knowledge, Life, Light, Nature, Tempest, Trickery, War (`cleric-*`) |
| Druid | `druid` | d8 | Int, Wis | 2 | full, Wis, prepared, druid list, rituals prepared | Land `druid-land`; Moon `druid-moon` |
| Fighter | `fighter` | d10 | Str, Con | 3 | none except Eldritch Knight overlay | Champion, Battle Master, Eldritch Knight |
| Monk | `monk` | d8 | Str, Dex | 3 | none | Open Hand, Shadow, Four Elements |
| Paladin | `paladin` | d10 | Wis, Cha | 3 | half, **Cha**, prepared, paladin list, no rituals, no cantrips | Devotion, Ancients, Vengeance |
| Ranger | `ranger` | d10 | Str, Dex | 3 | half, Wis, known, ranger list, replace 1 known on Ranger level | Hunter, Beast Master |
| Rogue | `rogue` | d8 | Dex, Int | 3 | none except Arcane Trickster overlay | Thief, Assassin, Arcane Trickster |
| Sorcerer | `sorcerer` | d6 | Con, Cha | 1 | full, Cha, known, sorcerer list, no rituals | Draconic `sorcerer-draconic`; Wild Magic `sorcerer-wild` |
| Warlock | `warlock` | d8 | Wis, Cha | 1 | Pact Magic (`pact-2014`), Cha, known, warlock list | Archfey, Fiend, Great Old One |
| Wizard | `wizard` | d6 | Int, Wis | 2 | full, Int, spellbook prepare, rituals from book | All eight PHB schools |

**Confirmed present (not stubs):** every subclass listed above has a `SubclassEngineDefinition` with a feature list, and is attached to its class `subclasses` array. There is no remaining PHB subclass that is catalogue-only or `implemented: false` on this branch.

**Genuinely implemented as engine rows, with PHB gaps called in §D:** Totem Warrior (missing Spirit Seeker), Life / Nature / Tempest / War (missing Bonus Proficiency features), Assassin (tools text-only), Shadow (granted *minor illusion* not surfaced on Spells/Combat), Four Elements (wrong level gate on River of Hungry Flame), Enchantment (Hypnotic Gaze use model), Warlock Book of Ancient Secrets (field, no UI).

---

## B. Class-by-class and subclass-by-subclass rules audit

Legend for automation: **Tracked** = uses, lists, choices, caps, or scaling readouts. **Descriptive** = Features/Combat copy; the table resolves the effect. **Automated math** = sheet numbers change (AC extras, skill bonus, slot/pact/resource recharge, preparation caps).

### B1. Barbarian (`barbarian2014.ts`)

**Progression 1–20 (matches PHB feature names and levels).** Rage and Unarmoured Defence 1; Reckless Attack and Danger Sense 2; Primal Path 3; ASI 4/8/12/16/19; Extra Attack and Fast Movement 5; Feral Instinct 7; Brutal Critical 9/13/17; Relentless Rage 11; Persistent Rage 15; Indomitable Might 18; Primal Champion 20. Rage uses 2/3/4/5/6 then **unlimited at 20** (`max: { kind: 'unlimited' }`, not a large numbered pool). Rage damage +2/+3/+4 at 1/9/16.

**Choices.** Two class skills (`BARBARIAN_CLASS_SKILL_IDS`). Subclass required from 3.

**Resources.** `rage` long rest; short rest does not restore. Combat spend on Features/Combat.

**Automation.** Rage pool and damage readout tracked. Unarmoured Defence (Dex+Con, no shield required by PHB; code uses `abilities: ['dex','con']` and still allows a shield because `withShield` is not `false` — see §E). Reckless, Danger Sense, Extra Attack, Brutal Critical, Relentless Rage DC, Persistent Rage duration, Indomitable Might, Primal Champion +4 Str/Con (max 24): descriptive. Fast Movement does not change calculated speed.

#### Path of the Berserker

Frenzy 3, Mindless Rage 6, Intimidating Presence 10, Retaliation 14. All descriptive. Levels match PHB.

#### Path of the Totem Warrior

Required Totem Spirit (3), Aspect of the Beast (6), Totemic Attunement (14): Bear / Eagle / Wolf only (correct 2014 PHB; Elk/Tiger are later books). Spirit Walker at 10 is present as ritual *commune with nature* text.

**Missing:** Spirit Seeker at 3 (*beast sense* and *speak with animals* as rituals). See **D1**.

---

### B2. Bard (`bard2014.ts`)

**Progression.** Spellcasting 1; Bardic Inspiration 1 (Cha mod uses, min 1; die d6/d8/d10/d12 at 1/5/10/15); Jack of All Trades 2 (half proficiency on untrained skills — **automated math** via `characterSkillBonus`); Song of Rest 2 (die tracked); Expertise 3 and 10 (`pickByMinLevel` 2 then 4, requires skill proficiency); College 3; Font of Inspiration 5 (BI recharges on short rest from 5 — resource recharge table); Countercharm 6 descriptive; Magical Secrets **10 / 14 / 18** (2 each, `countsTowardKnownTable: true`); Superior Inspiration 20 descriptive; ASI 4/8/12/16/19.

**Spellcasting.** Cha, `full-caster-2014`, known collection, `knownChange` replace 1 on class level, rituals `known`, `replaceCantripOnLevelUp: false` (correct 2014). Cantrips 2/3/4 at 1/4/10. Spells known table `BARD_SPELLS_KNOWN_BY_LEVEL` matches the PHB Bard table, including the Magical Secrets bumps to 14/18/22.

**Copy vs live Magical Secrets helper.** `bardMagicalSecretsAt()` and the three Magical Secrets features stop at 18. Exported `BARD_MAGICAL_SECRETS_BY_MIN_LEVEL` still contains `20: 6`. Runtime does not use that key. See **D16**.

**Choices.** Any three skills; three musical instruments (`withToolGrant`); Expertise; College; Magical Secrets on Spells.

**Rituals.** Known-ritual policy is on the spec; Spells tab explains it. No separate ritual-cast button.

#### College of Lore

Three extra skills (`grantsSkillProficiency`); Cutting Words descriptive; Additional Magical Secrets at 6 with `countsTowardKnownTable: false` (correct: does not shrink the ordinary known table); Peerless Skill 14 descriptive.

#### College of Valor

Bonus Proficiencies feature **exists** (medium armour, shields, martial weapons) with `grant-armor-training` / `grant-proficiency` metadata. Combat Inspiration and Battle Magic descriptive. Extra Attack at 6 (`mechanicId: 'extra-attack'`, no `attacks: 2` param — inspect-only).

---

### B3. Cleric (`cleric2014.ts` + `remainingSubclasses2014.ts`)

**Progression.** Domain at 1; Spellcasting 1; Channel Divinity 2 (uses 1/2/3 at 2/6/18, short+long); Turn Undead 2; Destroy Undead CR ½/1/2/3/4 at 5/8/11/14/17 (scaling readout); Divine Intervention 10 (percent = Cleric level) and automatic at 20; ASI 4/8/12/16/19. Cantrips 3/4/5 at 1/4/10.

**Spellcasting.** Wis, prepared `ability-plus-level` (Wis + Cleric level, min 1), full replace after long rest (`spellPreparationOpen`), rituals prepared, `replaceCantripOnLevelUp: false`. **Engine matches 2014.** Feature **copy** on `cleric-spellcasting` still says you may replace a cantrip on gaining a Cleric level (Tasha Cantrip Versatility, not 2014 PHB). See **D14**.

**Channel Divinity options** are separate Features entries plus a shared CD resource. Spending CD and opening the option description are separate, which is honest.

#### Knowledge Domain

Domain spells: command, identify, augury, suggestion, nondetection, speak with dead, arcane eye, confusion, legend lore, scrying — PHB list. Blessings of Knowledge: two of Arcana/History/Nature/Religion with `grantsSkillProficiency` **and** `grantsExpertise` (sheet expertise). Two languages (`PHB_LANGUAGES`). Knowledge of the Ages, Read Thoughts, Potent Spellcasting (text; no `cantrip-damage-ability-mod` unlike Light), Visions of the Past (resource, short+long).

#### Life Domain

Domain spells match PHB (bless, cure wounds, lesser restoration, spiritual weapon, beacon of hope, revivify, death ward, guardian of faith, mass cure wounds, raise dead). Disciple of Life, Preserve Life, Blessed Healer, Divine Strike, Supreme Healing present.

**Missing Bonus Proficiency (heavy armour) at 1.** See **D2**.

#### Light Domain

Bonus Cantrip *light* granted (does not count against table). Domain spells match PHB. Warding Flare Wis-mod/long; Improved Flare 6; Potent Spellcasting 8 with `cantrip-damage-ability-mod`; Corona of Light 17. PHB name is “Improved Warding Flare”; engine name is “Improved Flare” (cosmetic).

#### Nature Domain

Acolyte of Nature skill (Animal Handling / Nature / Survival) and one druid cantrip including *thorn whip* — both required. Domain spells match PHB. Charm Animals and Plants, Dampen Elements, Divine Strike, Master of Nature present.

**Missing Bonus Proficiency (heavy armour) at 1.** See **D3**.

#### Tempest Domain

Wrath of the Storm (Wis mod/long) tracked. Destructive Wrath, Thunderbolt Strike, Divine Strike, Stormborn present. Domain spells match PHB.

**Missing Bonus Proficiencies (martial weapons and heavy armour) at 1.** See **D4**.

#### Trickery Domain

Blessing of the Trickster, Invoke Duplicity, Cloak of Shadows, Divine Strike, Improved Duplicity. Domain spells match PHB. No heavy armour (correct).

#### War Domain

War Priest (Wis mod/long) tracked. Guided Strike, War God’s Blessing, Divine Strike, Avatar of Battle. Domain spells match PHB.

**Missing Bonus Proficiencies (martial weapons and heavy armour) at 1.** See **D5**.

---

### B4. Druid (`druid2014.ts`)

**Progression.** Druidic 1; Spellcasting 1; Wild Shape 2 (2 uses, short+long; CR ¼ then swim at 4 / fly at 8 for Land; unlimited at 20 Archdruid); Circle 2; Timeless Body 18; Beast Spells 18; Archdruid 20; ASI 4/8/12/16/19. Cantrips 2/3/4 at 1/4/10.

**Spellcasting.** Same prepared model as Cleric. `replaceCantripOnLevelUp: false` (correct 2014). Feature copy still claims cantrip replacement. See **D14**.

**Natural Recovery** is Circle of the Land only: budget `ceil(level/2)`, no 6th+, window **during** short rest. Distinct from Wizard Arcane Recovery (**after** short rest). Confirmed in `slotRecovery.ts` / `druid2014.ts`.

#### Circle of the Land

Bonus cantrip choice, Natural Recovery, circle spells for all eight PHB terrains. Sampled all eight terrain lists against the 2014 PHB Circle Spells table: **arctic, coast, desert, forest, grassland, mountain, swamp, underdark match.** Land’s Stride 6, Nature’s Ward 10, Nature’s Sanctuary 14 descriptive.

**Bonus cantrip options omit *thorn whip*.** PHB grants “one additional druid cantrip of your choice.” 2014 PHB druid cantrips are eight, including Thorn Whip. Nature Domain includes it; Land does not. See **D15**.

#### Circle of the Moon

Combat Wild Shape (bonus-action copy; slot-heal on creature tracker, dice not rolled). Circle Forms CR 1 at 2 then 1/3 Druid level (2/3/4/5/6 at 6/9/12/15/18) — Moon scaling, not Land. Primal Strike 6 descriptive. Elemental Wild Shape 10 spends **two** Wild Shape uses (Archdruid skip). Thousand Forms 14 at-will *alter self* descriptive. Individual beast stat blocks are not validated.

---

### B5. Fighter (`fighter2014.ts`)

**Progression.** Fighting Style 1; Second Wind 1 (1/short); Action Surge 2 (1, then 2 at 17, short); Martial Archetype 3; Extra Attack 5 / 11 / 20 (2/3/4 attacks in mechanic params); ASI **4, 6, 8, 12, 14, 16, 19**; Indomitable 9/13/17 (1/2/3 per long rest).

**Fighting styles.** Full 2014 fighter list from `fightingStyles2014.ts`. Champion’s second style excludes the first via `excludeSelectedFromFeatureIds`.

#### Champion

Improved Critical 3, Remarkable Athlete 7, Additional Fighting Style 10, Superior Critical 15, Survivor 18. Crit range is **descriptive** (no attack roller). Remarkable Athlete is not added into `characterSkillBonus` (copy says apply on the check).

#### Battle Master

Maneuvers known 3/5/7/9 at 3/7/10/15 (`FIGHTER_BM_MANEUVER_PICK_BY_MIN_LEVEL`). Sixteen PHB maneuvers are listed (`commanders-strike` through `trip-attack`). Superiority dice 4/5/6 at 3/7/15; die d8/d10/d12 at 3/10/18. Student of War artisan tool uses `withToolGrant` (sheet tool sources). Know Your Enemy 7 and Relentless 15 descriptive. ChoiceList allows deselect/reselect of maneuvers at any time (more permissive than “replace one when you learn a new one”).

#### Eldritch Knight

Subclass `spellcasting` overlay: Int, wizard list, `third-caster-2014`, known, `ritual: 'none'`, school restriction Abjuration/Evocation except unrestricted picks at **8/14/20**, `unrestrictedQuota: 1`. Cantrips 2 at 3, 3 at 10. Spells known 3→13 follows the PHB EK table (including carry-forward on levels that do not reprint the column). Weapon Bond, War Magic 7, Eldritch Strike 10, Arcane Charge 15, Improved War Magic 18 descriptive. Spell replacement on Fighter level is `knownChange`.

---

### B6. Monk (`monk2014.ts`)

**Progression.** Martial Arts 1 (die d4–d10 table); Unarmoured Defence 10+Dex+Wis, **`withShield: false`**; tools or instrument at 1 (`withToolGrant`); Ki 2 (max = Monk level, short rest); Flurry / Patient Defense / Step of the Wind 2; Unarmoured Movement 2 (+10…+30 readout, speed not auto-added); Deflect Missiles 3; Slow Fall 4; Extra Attack 5; Stunning Strike 5; Ki-Empowered Strikes 6; Evasion 7; Stillness of Mind 7; Unarmoured Movement improvement 9; Purity of Body 10; Tongue of the Sun and Moon 13; Diamond Soul 14 (**all six saves** via `grant-proficiency` saving-throw ids — Combat/Character proficiency **is** applied at view time; 1 ki reroll is a Features spend, not auto-watched); Timeless Body 15; Empty Body 18 descriptive; Perfect Self 20 descriptive (restore 4 ki on Features if initiative is rolled with 0 ki); ASI 4/8/12/16/19.

#### Way of the Open Hand

Open Hand Technique 3, Wholeness of Body 6 (1/long resource), Tranquility 11, Quivering Palm 17 (resource; effect manual).

#### Way of Shadow

Shadow Arts 3 grants *minor illusion* on the feature (`grantedCantrips`). Ki spell-likes are descriptive. Shadow Step 6, Cloak of Shadows 11, Opportunist 17.

Monk `spellcasting` is `null`, so `spellcastingViewUnchecked` returns `{ kind: 'none' }` **before** granted cantrips are collected. Spells and Combat only merge `caster?.grantedCantripIds`. *Minor illusion* therefore does not appear on those tabs. See **D6**.

#### Way of the Four Elements

Elemental Attunement is free in copy; the choice `pickByMinLevel` `{3:1, 6:2, 11:3, 17:4}` is the additional disciplines (correct count). Options cover the PHB discipline list, including 6th/11th/17th prerequisites.

**Wrong gate:** `river-of-hungry-flame` requires class level **17**. 2014 PHB lists River of Hungry Flame (*wall of fire*) among the **11th-level** disciplines, with Flames of the Phoenix, Mist Stance, and Ride the Wind. Eternal Mountain Defense, Breath of Winter, and Wave of Rolling Earth remain 17th. See **D7**.

---

### B7. Paladin (`paladin2014.ts`)

**Progression.** Divine Sense 1 (1+Cha, long); Lay on Hands 1 (5 × Paladin level pool); Fighting Style 2 (Defense, Dueling, Great Weapon Fighting, Protection only — correct); Spellcasting 2; Divine Smite 2 descriptive; Divine Health 3; Sacred Oath 3; Channel Divinity 3 (1, short+long); Extra Attack 5; Aura of Protection 6 (10 ft, 30 ft at 18 via `paladin-aura-improvements`); Aura of Courage 10 (same 18 improvement); Improved Divine Smite 11 descriptive; Cleansing Touch 14 (Cha mod, min 1, long); ASI 4/8/12/16/19.

**Spellcasting.** **Charisma** (2014 PHB, not Wisdom), `half-caster-2014` (first slots at 2), prepare Cha + floor(level/2) min 1, full replace on long rest, `ritual: 'none'`, no cantrips.

Oath spells are `alwaysPreparedSpells` and do not count against the prepared limit.

#### Oath of Devotion

Oath spells match PHB. Sacred Weapon and Turn the Unholy; Aura of Devotion 7 plus a dedicated 18th-level 30 ft improvement; Purity of Spirit 15; Holy Nimbus 20 (1/long resource).

#### Oath of the Ancients

Oath spells match PHB. Nature’s Wrath, Turn the Faithless; Aura of Warding 7 copy already says “10 feet (30 at 18th)” — no separate L18 row (PHB is the same feature). Undying Sentinel 15 and Elder Champion 20 are resources.

#### Oath of Vengeance

Oath spells match PHB. Abjure Enemy, Vow of Enmity; Relentless Avenger 7; Soul of Vengeance 15; Avenging Angel 20 resource. No 18th aura (correct — Vengeance has no subclass aura).

Class-level `paladin-channel-divinity` description names Devotion’s CD options. Ancients/Vengeance have their own feature rows, so this is copy drift, not a missing feature. See **D17**.

---

### B8. Ranger (`ranger2014.ts`)

**Progression.** Favored Enemy 1 with extra picks at 6 and 14 (`pickByMinLevel`); associated languages with the same pick curve; two humanoid races **only after** Favored Enemy `humanoids` (`grantsFeatureIds` + tests in `classSystemCorrections.test.ts`); Natural Explorer 1/6/10; Fighting Style 2 (Archery, Defense, Dueling, Two-Weapon Fighting); Spellcasting 2; Primeval Awareness 3; Extra Attack 5; Land’s Stride 8; Hide in Plain Sight 10; Vanish 14; Feral Senses 18; Foe Slayer 20; ASI 4/8/12/16/19.

**Spellcasting.** Wis, half-caster, known, `RANGER_SPELLS_KNOWN_BY_LEVEL` (0 at 1, 2 at 2, … 11 at 20), `knownChange` replace 1 on Ranger level. No cantrips. `ritual: 'none'` (2014 Ranger has no class ritual casting).

#### Hunter

Exclusive picks at 3/7/11/15: Hunter’s Prey, Defensive Tactics, Multiattack, Superior Hunter’s Defense. Option sets match PHB names (Colossus Slayer, Giant Killer, Horde Breaker; Escape the Horde, Multiattack Defense, Steel Will; Volley, Whirlwind Attack; Evasion, Stand Against the Tide, Uncanny Dodge).

#### Beast Master

Required companion choice including **hawk** (2014 does not ban fly speed). Exceptional Training 7, Bestial Fury 11, Share Spells 15 descriptive. Creature tracker holds HP/AC; 4× Ranger level HP floor is copy, not enforced math.

---

### B9. Rogue (`rogue2014.ts`)

**Progression.** Four class skills; Expertise 1 and 6 (2 then 4); Sneak Attack dice scaling readout; Thieves’ Cant 1; Cunning Action 2; Uncanny Dodge 5; Evasion 7; Reliable Talent 11; Blindsense 14; Slippery Mind 15 (`wisdom-saving-throws` grant — view-time like Diamond Soul); Elusive 18; Stroke of Luck 20 (1, short+long); ASI **4, 8, 10, 12, 16, 19**.

Expertise on skills uses `hasSkillExpertise`. Thieves’ tools as an Expertise option is stored; tool checks are not a sheet formula. See §E.

#### Thief

Fast Hands, Second-Story Work, Supreme Sneak 9, Use Magic Device 13, Thief’s Reflexes 17. All descriptive. Levels match PHB.

#### Assassin

Assassinate, Infiltration Expertise, Impostor, Death Strike descriptive at 3/9/13/17.

**Bonus Proficiencies (disguise kit and poisoner’s kit) are text-only.** Battle Master Student of War and Monk tools use `withToolGrant`. See **D8**.

#### Arcane Trickster

Int, wizard list, third-caster, Enchantment/Illusion restriction except 8/14/20, `ritual: 'none'`. Granted *mage hand*. Ordinary cantrip table 2 at 3 / 3 at 10 so PHB totals including mage hand are 3/4. Mage Hand Legerdemain 3, Magical Ambush 9, Versatile Trickster 13, Spell Thief 17 (1/long resource). School restriction is enforced in `prepare.ts`.

---

### B10. Sorcerer (`sorcerer2014.ts`)

**Progression.** Origin 1; Spellcasting 1; Font of Magic 2 (sorcery points = level, long rest all; Flexible Casting in `sorcererFont.ts` with `createdSpellSlots` sidecar, **cleared on long rest**, ordinary table never mutated); Metamagic 2 at 3, 3 at 10, 4 at 17 (all eight 2014 options); Sorcerous Restoration 20; ASI 4/8/12/16/19. Cantrips 4 at 1, 6 at 10 (PHB table). Spells known 2→15.

**Spellcasting.** Cha, known, full table, replace 1 known spell on Sorcerer level, `ritual: 'none'`, `replaceCantripOnLevelUp: false`. Feature copy still offers cantrip replacement. See **D14**.

**Sorcerous Restoration** is copy only: “Restore them on the sorcery-point control after the rest.” `applyCharacterRest` does not add 4 points on a short rest. Ki, Bardic Inspiration (from 5), and Pact Magic **do** restore on short rest automatically. See **D9**.

#### Draconic Bloodline

Dragon Ancestor choice (ten PHB colours). Draconic language is “record on the sheet.” Elemental Affinity, Dragon Wings, Draconic Presence descriptive (Presence spend is ordinary sorcery points).

**Draconic Resilience:** copy tells the player to apply +1 HP/level and AC 13+Dex on the Character tab. The feature **also** registers `unarmoured-defence` with `params: { base: 13, ability: 'dex' }`. `unarmouredDefenceContributions` only reads `params.abilities` and **ignores `base`**. `calculatedEquipmentAc` always starts unarmoured at **10+Dex**. Calculated AC is therefore 10+Dex, not 13+Dex, unless the player sets an AC override. `effectiveMaxHp` does not add +1 per Sorcerer level (`maxHp` is the stored Character-tab number). See **D10**.

#### Wild Magic

Wild Magic Surge (turn flag resource), Tides of Chaos (resource), Bend Luck 6, Controlled Chaos 14, Spell Bombardment 18. Surge table is not rolled. Tides/Surge are tracked uses.

---

### B11. Warlock (`warlock2014.ts`)

**Progression.** Patron 1; Pact Magic 1; Eldritch Invocations 2 (`pickByMinLevel` 2/3/4/5/6/7/8 at 2/5/7/9/12/15/18 — PHB table); Pact Boon 3 (Chain / Blade / Tome; Tome grants three any-list cantrips); Mystic Arcanum 6th/7th/8th/9th at 11/13/15/17 (one each, long-rest resources); Eldritch Master 20; ASI 4/8/12/16/19.

**Pact Magic.** `pact-2014`: slot level 1–5 and count 1/2/2/2/2/3/4 at 1/2/3/5/7/11/17. Independent of `spellSlots[1–9]`. Recharges on short or long rest. Known warlock list, replace 1 spell on Warlock level, `replaceCantripOnLevelUp: false`. Expanded patron lists are feature `extraListSpells`.

**32 PHB invocations** are present with prerequisites (eldritch blast known, pact boon, class level). ChoiceList allows deselect and pick another at any time (more permissive than “when you gain a Warlock level”).

**Book of Ancient Secrets** documents `bookOfAncientSecretsIds`. The field is in `types.ts` and `validate.ts`. **No Spells or Features UI reads or writes it.** Taking the invocation does not require the PHB’s two 1st-level rituals from any list. See **D11**.

**Eldritch Master** is copy plus the generic Combat pact pip restore (`restorePactSlot`). There is no 1/long resource and no 1-minute action. See **D12**.

#### The Fiend

Dark One’s Blessing descriptive; Dark One’s Own Luck resource; Fiendish Resilience at 10 (`fiendishResilience.ts`: after rest, choose a type **other than** bludgeoning/piercing/slashing — verified at this HEAD); Hurl Through Hell resource.

#### The Archfey

Fey Presence, Misty Escape, Dark Delirium resources (short+long). Beguiling Defenses descriptive.

#### The Great Old One

Awakened Mind descriptive; Entropic Ward resource; Thought Shield descriptive; Create Thrall descriptive.

Beguiling Influence invocation: “Tick those skills on the sheet” — unlike Knowledge Domain, it does not set `grantsSkillProficiency`. See §E.

---

### B12. Wizard (`wizard2014.ts`)

**Progression.** Spellcasting 1 (spellbook: 6 first-level at 1, +2 per Wizard level); Arcane Recovery 1 (**after** short rest, budget half level rounded up, no 6th+); Arcane Tradition 2; Spell Mastery 18 (1st and 2nd from the book, `replaceableWhen: 'always'`); Signature Spells 20 (two 3rd-level, always prepared, one free use of each per short rest); ASI 4/8/12/16/19. Cantrips 3 at 1, 4 at 4, 5 at 10. `replaceCantripOnLevelUp: false`; Wizard copy correctly says cantrips are not replaced.

**Preparation.** Int + Wizard level from the **book**, not the class list. Rituals from the book without preparing. Full prepared-list replace after long rest.

**Spell Mastery free cast** requires the spell to be **prepared** (`wizardCasting.ts` `isPreparedForMastery`). 2014 PHB Spell Mastery does not require preparation to cast those spells at their lowest level. Product rule, documented in the implementation report. Listed in §F, not as a silent bug.

#### Schools (all eight present)

| School | Features (levels) | Tracked vs descriptive |
| --- | --- | --- |
| Abjuration | Savant 2; Arcane Ward HP pool (2×level+Int, charges on abjuration casts); Projected Ward 6; Improved Abjuration 10; Spell Resistance 14 | Ward HP tracked |
| Conjuration | Savant; Minor Conjuration 2; Benign Transposition 6 (1/long); Focused Conjuration 10; Durable Summons 14 | Transposition tracked |
| Divination | Savant; Portent 2 (2 d20s); Expert Divination 6 (slot refund queue); Third Eye 10 (1/short); Greater Portent 14 (3 d20s) | Portent / Third Eye / Expert Divination tracked |
| Enchantment | Savant; Hypnotic Gaze 2; Instinctive Charm 6 (1/long); Split Enchantment 10; Alter Memories 14 | Gaze resource **max 1** — see **D13** |
| Evocation | Savant; Sculpt Spells 2; Potent Cantrip 6; Empowered Evocation 10; Overchannel 14 | Overchannel: first use free, later `2d12 × spell level` necrotic; requires an available damaging wizard spell of 1st–5th (`applyOverchannel`) — verified at this HEAD |
| Illusion | Savant; Improved Minor Illusion (*minor illusion* granted, and Illusionist **has** spellcasting so it **does** appear on Spells); Malleable Illusions 6; Illusory Self 10; Illusory Reality 14 | Granted cantrip works because Wizard is a caster |
| Necromancy | Savant; Grim Harvest 2; Undead Thralls 6; Inured to Undeath 10; Command Undead 14 | Descriptive except listed resources if any |
| Transmutation | Savant; Minor Alchemy 2; Transmuter’s Stone 6 (`replaceableWhen: 'transmuter-stone'`); Shapechanger 10; Master Transmuter 14 | Stone replacement gated to the rest window |

---

## C. Shared systems

### C1. Spellcasting

- **Tables.** `full-caster-2014`, `half-caster-2014` (slots from class 2), `third-caster-2014` (slots from class 3), `pact-2014` in `slotTables.ts` match the 2014 PHB columns inspected (full 1–20; half Paladin/Ranger; third EK/AT; Pact slot level and count).
- **Ability / list / collection.** Class spec, with subclass overlay via `effectiveSpellcasting` (EK, AT).
- **Prepared caps.** `ability-plus-level` for Cleric, Druid, Paladin, Wizard (Wizard from the book). Domain/oath/circle/always-prepared ids are excluded from the ordinary cap.
- **Known caps.** Progression `spellsKnown` minus Magical Secrets that `countsTowardKnownTable`.
- **Cantrips.** Table vs none. Granted cantrips excluded from the ordinary cap **when a caster view exists**.
- **Replacement.** Known-list classes replace one 1st+ spell on class level. Prepared casters replace the whole list after a long rest. 2014 cantrip replacement is **off** in the engine for every production caster (`replaceCantripOnLevelUp: false`). That is correct for 2014 PHB (Tasha added Cantrip Versatility). Cleric/Druid/Sorcerer **copy** still claims it.
- **Rituals.** Policy string only (`prepared` / `book` / `known` / `none`). No ritual-cast control that bypasses slot spend.
- **Pact vs 1–9.** Pact usage is `pactMagicUsage`, not `spellSlots`.
- **Font of Magic.** Created slots are additional unused slots beside the table, vanish on long rest (`clearRecoveryWindowOnLongRest`). This is the corrected model, not leftover extra table slots.
- **School restrictions.** `knownSchoolRestrictionError` in `prepare.ts` for EK/AT.

### C2. Choices, creation, level-up

- Required vs deferrable via `choiceStatusFor`. Subclass at `subclassLevel` is required.
- `pickByMinLevel` grows Expertise, invocations, Metamagic, maneuvers, disciplines, Favored Enemy, Natural Explorer.
- Prerequisites (`requires`) and `excludeSelectedFromFeatureIds` work.
- `ChoiceList` allows **deselecting a completed pick** and choosing another at any time (except subclass, which hides options once complete). That is more permissive than PHB “replace one when you gain a level.”
- Creation: `canCompleteCreation` blocks on `required-pending` / `invalid` choices **and** spell deficits (cantrips, known, spellbook, Magical Secrets).
- Level-up: `applyEngineProgression` blocks on current-level pending/invalid choices; destination-level new choices are completed after the level is applied.
- ASI features are reminders (`events: ['asi']`). Ability scores are edited on the Character tab. No feat picker (2014 feats are optional; not in scope).
- HP gained on level-up is a number the player enters. No automatic Draconic +1.

### C3. Resources

- Max recomputed from spec on every list (not persisted except usage).
- Recharge via `applyResourceRest` on Features short/long rest.
- Spend UI: `ClassResourceControl` on Features; Combat compact pips; Channel option panels; Font of Magic / wizard school / Fiendish Resilience / Diamond Soul ki reroll as special controls.
- Unlimited Rage (20) and Wild Shape (20) use `max.kind === 'unlimited'`, not a fake large number.

### C4. Proficiency mechanics vs Character tab

- `grant-armor-training` is **registered metadata only**. Nothing equips, ticks, or validates armour from it. Character-tab armour proficiency ticks stay manual for every class, including Fighter and Paladin.
- `grant-proficiency` **saving-throw** ids are applied at view time (`characterSavingThrowProficient`) without rewriting ticks (Diamond Soul, Slippery Mind). Weapon/armour/tool strings in that mechanic are not Character-tab ticks.
- Skill/tool **choice options** with `grantsSkillProficiency` / `grantsToolProficiency` **do** sync sources (`skillProficiencySources` / tool sources).
- Blank characters start with all saving-throw ticks false (`defaults.ts`). Combat can still show class saves as proficient via grants.

This architecture means **missing Bonus Proficiency features** (Life/Nature/Tempest/War) are still PHB defects: the Features list never tells the player they have heavy armour / martial weapons. Valor Bard **does** list those grants. The unused mechanic is not itself a per-class rules bug for classes whose Proficiencies feature already names the armour.

### C5. Storage, migration, backup

- `DATA_VERSION = 3`. `KNOWN_CHARACTER_KEYS` includes optional engine fields (`knownSpellIds`, `magicalSecretsIds`, `pactMagicUsage`, `createdSpellSlots`, preparation windows, companions, wizard/warlock school fields, `bookOfAncientSecretsIds`, `fiendishResilienceType`, …).
- `migrateCharacter` → `applyEngineSheetMigration`: legacy Channel/Flare usage, projected slot maxes, seed selection windows, grandfather missing class-skill picks.
- `toBackup` / library backup stamp version 3; import runs `migrateCharacter`.
- Combinatorial tests round-trip a 20th-level sheet per class×subclass through `toBackup` / `parseCharacter`. That proves **field survival**, not PHB rules.

### C6. UI map

| Surface | What it actually does |
| --- | --- |
| Features | Choices, resource pips, scaling readouts, rest, school/Font/Fiendish/Overchannel/Portent/Ward controls, feature text |
| Spells | Prepare / known / spellbook / Magical Secrets / cantrips **if** `spellcastingView.kind === 'caster'` |
| Combat | HP, slots, pact pips, resource compact, spell shortcuts from the caster view |
| Character | Ability scores, HP max, AC override, skill/save ticks, level-up HP/ASI notes |

### C7. Catalog vs engine

Catalog resource ids and feature stubs are **not** live math (`sorcery-points` vs engine `sorcerer-sorcery-points`). Live UI uses `listClassResources`. `CLASS-SYSTEM.md` still describes Milestone 2 (Light Domain only) and is **stale**.

---

## D. Confirmed defects

Each item was verified in current source against 2014 PHB. Tests that pass despite the gap are noted.

### D1. Totem Warrior — Spirit Seeker missing

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `src/logic/classEngine/production/remainingSubclasses2014.ts` — `TOTEM_2014` |
| **Current** | Level 3 grants only `barbarian-totem-spirit` (Bear/Eagle/Wolf). No Spirit Seeker feature. |
| **2014 PHB** | At 3rd level, Totem Warrior also gains Spirit Seeker: cast *beast sense* and *speak with animals* as rituals. |
| **Reproduce** | Create a 2014 Barbarian, Totem Warrior 3. Features lists Totem Spirit only. |
| **Correction** | Add `barbarian-totem-spirit-seeker` at 3 with honest ritual copy (and optional granted ritual ids if a ritual surface exists). |
| **Regression test** | `resolveFeatures` for Totem 3 includes Spirit Seeker; not granted to Berserker. |

### D2. Life Domain — Bonus Proficiency (heavy armour) missing

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `remainingSubclasses2014.ts` — `LIFE_DOMAIN_2014` |
| **Current** | Level 1 subclass features start at Disciple of Life. No heavy-armour feature or `grant-armor-training` heavy. |
| **2014 PHB** | Life Domain Bonus Proficiency: proficiency with heavy armour at 1st level. |
| **Reproduce** | Life Cleric 1 Features list has no Bonus Proficiency. Compare Valor Bard, which does list medium armour. |
| **Correction** | Add a Bonus Proficiency feature at 1 with heavy armour in the description and `grant-armor-training: ['heavy']` (ticks remain manual unless a later task wires armour training). |
| **Regression test** | Life 1 features include the new id; Knowledge/Trickery/Light do not. |

### D3. Nature Domain — Bonus Proficiency (heavy armour) missing

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `remainingSubclasses2014.ts` — `NATURE_DOMAIN_2014` |
| **Current** | Acolyte of Nature (skill + cantrip) only at 1 for proficiencies. |
| **2014 PHB** | Also at 1st level, proficiency with heavy armour. |
| **Reproduce** | Nature Cleric 1. |
| **Correction** | Same pattern as D2. Keep Acolyte of Nature as the skill + cantrip. |
| **Regression test** | Nature 1 has both Acolyte picks **and** Bonus Proficiency. |

### D4. Tempest Domain — Bonus Proficiencies missing

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `remainingSubclasses2014.ts` — `TEMPEST_DOMAIN_2014` |
| **Current** | Level 1 subclass feature is Wrath of the Storm only. |
| **2014 PHB** | Bonus Proficiency: martial weapons and heavy armour at 1st level. |
| **Reproduce** | Tempest Cleric 1. |
| **Correction** | Add Bonus Proficiencies with martial weapons + heavy armour (and `grant-proficiency` / `grant-armor-training` metadata). |
| **Regression test** | Tempest 1 includes that feature; Life has heavy only, not martial. |

### D5. War Domain — Bonus Proficiencies missing

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `remainingSubclasses2014.ts` — `WAR_DOMAIN_2014` |
| **Current** | Level 1 subclass feature is War Priest only. |
| **2014 PHB** | Bonus Proficiency: martial weapons and heavy armour at 1st level. |
| **Reproduce** | War Cleric 1. |
| **Correction** | Same as D4. |
| **Regression test** | War 1 includes Bonus Proficiencies. |

### D6. Way of Shadow — *minor illusion* not on Spells or Combat

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `remainingSubclasses2014.ts` `monk-shadow-arts` `grantedCantrips`; `spellcasting.ts` `spellcastingViewUnchecked` (returns `{ kind: 'none' }` when `spec` is null, **before** `grantedCantripIdsFor`); consumers `SpellsScreen.tsx`, `CombatScreen.tsx` (`caster?.grantedCantripIds`) |
| **Current** | Feature text grants *minor illusion*. Granted-cantrip helper would collect it from resolved features, but non-casters never get a caster view. Spells/Combat lists stay empty of that cantrip. |
| **2014 PHB** | Shadow Arts: you know the *minor illusion* cantrip if you don’t already. |
| **Reproduce** | Shadow Monk 3. Features mentions the cantrip. Spells tab has no caster UI; Combat spell shortcuts omit it. Contrast Illusion Wizard, where the same grant appears because Wizard has spellcasting. |
| **Correction** | Either expose granted cantrips from `resolveFeatures` even when `kind === 'none'`, or give Shadow (and similar) a cantrip-only view. Do not add fake Pact/slot tables to Monk. |
| **Regression test** | Shadow 3: granted cantrip ids include `minor-illusion` on the UI-facing view; Open Hand does not. |

### D7. Four Elements — River of Hungry Flame gated at 17 instead of 11

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `remainingSubclasses2014.ts` — `FOUR_ELEMENTS_2014` option `river-of-hungry-flame` `requires: [{ kind: 'class-level', min: 17 }]` |
| **Current** | *Wall of fire* discipline is ineligible until 17. Flames of the Phoenix, Mist Stance, Ride the Wind correctly require 11. |
| **2014 PHB** | 11th-level disciplines: Flames of the Phoenix, Mist Stance, Ride the Wind, **River of Hungry Flame**. 17th: Breath of Winter, Eternal Mountain Defense, Wave of Rolling Earth. |
| **Reproduce** | Four Elements Monk 11. River of Hungry Flame is disabled (“not eligible”). |
| **Correction** | Change the requirement to `min: 11`. |
| **Regression test** | Eligible at 11; Eternal Mountain Defense still requires 17. |

### D8. Assassin — disguise kit and poisoner’s kit not granted

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `remainingSubclasses2014.ts` — `rogue-assassin-tools` |
| **Current** | Copy: “Record those tools on the sheet.” No `withToolGrant` / `grantsToolProficiency`. |
| **2014 PHB** | Bonus Proficiencies: proficiency with the disguise kit and the poisoner’s kit. |
| **Reproduce** | Assassin 3. Compare Battle Master Student of War, which writes tool sources. |
| **Correction** | Grant both kits the same way as Student of War / Monk tools (fixed options, not a pick-one). |
| **Regression test** | Assassin 3 tool sources include both kits; Thief does not. |

### D9. Sorcerous Restoration is not applied on a short rest

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `sorcerer2014.ts` `sorcerer-sorcerous-restoration`; `classAutomation.ts` `applyCharacterRest` / `applyResourceRest` |
| **Current** | Level 20 feature is text: restore 4 points on the control yourself. Short rest restores 0 sorcery points (long rest restores all, which is Font of Magic, not Restoration). |
| **2014 PHB** | At 20th level, regain 4 expended sorcery points whenever you finish a short rest. |
| **Reproduce** | Sorcerer 20, spend all sorcery points, short rest. Remaining is still 0. |
| **Correction** | On short rest at 20, restore min(4, used) on `sorcerer-sorcery-points`. Keep long rest restoring all. |
| **Regression test** | Used 6 → short rest used 2; used 3 → short rest used 0; level 19 short rest does not restore 4. |

### D10. Draconic Resilience — calculated AC ignores `base: 13`; HP +1 not applied

| | |
| --- | --- |
| **Severity** | Important (AC path); Important (HP path is stored max HP, so it is a missing reminder/formula rather than a overwritten number) |
| **Where** | `sorcerer2014.ts` `sorcerer-draconic-resilience`; `unarmouredDefence.ts` `unarmouredDefenceContributions`; `calculations.ts` `calculatedEquipmentAc` / `effectiveMaxHp` |
| **Current** | Mechanic params `{ base: 13, ability: 'dex' }` are unused. Unarmoured AC is 10+Dex. Max HP is whatever the Character tab stored. Copy tells the player to apply both manually. |
| **2014 PHB** | Hit point maximum increases by 1 per sorcerer level. While not wearing armour, AC equals 13 + Dexterity modifier. |
| **Reproduce** | Draconic Sorcerer 1, no armour, no AC override. Calculated AC is 10+Dex. Level-up HP field is a blank number with no +1. |
| **Correction** | Honour `params.base` in unarmoured AC when no armour is worn. Add +1 HP per sorcerer level into `effectiveMaxHp` **or** a level-up reminder on the Character tab (HP gained is currently a free number). Do not override a confirmed AC override. |
| **Regression test** | Draconic unarmoured AC 13+Dex; other sorcerers 10+Dex; armour still wins; AC override still wins. |

### D11. Book of Ancient Secrets — no ritual book UI or required first two rituals

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `warlock2014.ts` invocation `book-of-ancient-secrets`; `types.ts` `bookOfAncientSecretsIds`; `validate.ts` parse/persist; **no** `SpellsScreen` / Features consumer |
| **Current** | Invocation can be selected (Pact of the Tome prerequisite works). The array can exist in JSON. There is no picker, no creation gate for two 1st-level rituals, and no ritual-from-book surface. |
| **2014 PHB** | When you gain this invocation, choose two 1st-level ritual spells from any class. They appear in the Book of Shadows and do not count against spells known. You may add further rituals. |
| **Reproduce** | Tome Warlock, take Book of Ancient Secrets. No UI to pick the two rituals. Spells tab does not list `bookOfAncientSecretsIds`. |
| **Correction** | Required 2-pick of 1st-level rituals (any list, ritual tag) when the invocation is selected; Spells list those ids separately from `knownSpellIds`; allow later inscriptions. |
| **Regression test** | Taking the invocation without two rituals is pending/invalid; ids round-trip backup; dropping the invocation does not leave them as known spells. |

### D12. Eldritch Master — no once-per-long-rest resource

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `warlock2014.ts` `warlock-eldritch-master`; Combat `restorePactSlot` in `pactMagic.ts` / `CombatScreen.tsx` |
| **Current** | Copy: spend 1 minute, then restore pact pips on Combat. Any Warlock can click restore/spend pact pips as tracking. There is no 1/long Eldritch Master use. |
| **2014 PHB** | Spend 1 minute to regain all expended Pact Magic slots. Once you do, you must finish a long rest before you can do so again. |
| **Reproduce** | Warlock 20. Features has text only. Combat pact restore is the same as at level 1. |
| **Correction** | Add a 1/long resource. Restoring all pact slots without a rest should spend it. Ordinary short rest should still restore pact without spending Eldritch Master. |
| **Regression test** | Level 20 only; after spend, restorePact-without-rest fails until long rest; short rest still refills pact and does not spend Eldritch Master. |

### D13. Hypnotic Gaze modelled as 1 use per long rest

| | |
| --- | --- |
| **Severity** | Important |
| **Where** | `wizard2014.ts` resource `WIZARD_HYPNOTIC_GAZE_ID` (`max: { kind: 'fixed', value: 1 }`, long rest); feature `wizard-enchantment-gaze` |
| **Current** | Resource name says “per creature this rest” but max is 1 total. Spending the pip blocks any further Gaze until a long rest. |
| **2014 PHB** | You can use Hypnotic Gaze on a creature; if it succeeds or the effect ends, **you cannot use this feature on that creature** again until you finish a long rest. Other creatures are still valid. |
| **Reproduce** | Enchantment Wizard 2. Spend Hypnotic Gaze. Control shows 0 remaining. A second creature cannot be tracked. |
| **Correction** | Do not use a single global use. Options: creature-tagged notes, an unlimited tracker plus copy, or no spend pip (descriptive per creature, like Assassinate). Instinctive Charm remaining 1/long is correct. |
| **Regression test** | After “using” Gaze once, a second distinct target is still allowed; Instinctive Charm still 1/long. |

### D14. Cleric, Druid, and Sorcerer Spellcasting copy claims 2014 cantrip replacement

| | |
| --- | --- |
| **Severity** | Minor |
| **Where** | `cleric2014.ts` `cleric-spellcasting`; `druid2014.ts` `druid-spellcasting`; `sorcerer2014.ts` `sorcerer-spellcasting`. Engine: each spec `replaceCantripOnLevelUp: false`; `prepare.ts` refuses cantrip replace. |
| **Current** | Features text says you may replace one ordinary cantrip when you gain a level. Spells/Character UI do **not** offer that replace (`replaceCantripOnLevelUp` false). Bard, Wizard, Warlock, EK, AT copy already say 2014 has no general cantrip replacement. |
| **2014 PHB** | Cleric, Druid, and Sorcerer gain additional cantrips from the class table only. Replacing a cantrip on level-up is Tasha’s Cantrip Versatility, not the 2014 class feature. Ordinary **spell** replacement for known casters is separate and is implemented. |
| **Reproduce** | Read Cleric Spellcasting on Features, then level up: no cantrip-replace control. |
| **Correction** | Align those three descriptions with Bard/Wizard (no cantrip replace). Do **not** turn `replaceCantripOnLevelUp` on. |
| **Regression test** | Copy assertion or snapshot; `replaceCantripOnLevelUp` remains false. |

### D15. Circle of the Land bonus cantrip omits Thorn Whip

| | |
| --- | --- |
| **Severity** | Minor |
| **Where** | `druid2014.ts` `DRUID_CANTRIPS` used by `druid-land-bonus-cantrip` |
| **Current** | Seven options. No `thorn-whip`. Nature Domain’s list includes it. |
| **2014 PHB** | One additional druid cantrip of your choice. PHB druid cantrips: druidcraft, guidance, mending, poison spray, produce flame, resistance, shillelagh, thorn whip. |
| **Reproduce** | Land Druid 2 bonus-cantrip picker. |
| **Correction** | Add `thorn-whip` with the same `grantedCantrips` shape. |
| **Regression test** | Option exists; Nature Domain still independent. |

### D16. Dead Magical Secrets table key at 20

| | |
| --- | --- |
| **Severity** | Minor |
| **Where** | `bard2014.ts` `BARD_MAGICAL_SECRETS_BY_MIN_LEVEL` includes `20: 6`. Live path: `bardMagicalSecretsAt` and features `bard-magical-secrets-10/14/18`. |
| **Current** | Export disagrees with the engine. Tests use the function/features, not the stale key. |
| **2014 PHB** | Magical Secrets at 10, 14, and 18 only. |
| **Reproduce** | Read the constant vs `bardMagicalSecretsAt(20)` (returns 6 via the 18 branch, coincidentally the right total, but the key `20` is still the wrong level). |
| **Correction** | Change the constant to `18: 6` or delete it if unused. |
| **Regression test** | Constant keys are 10/14/18; Lore extra at 6 still excluded from the table. |

### D17. Paladin Channel Divinity class feature names only Devotion options

| | |
| --- | --- |
| **Severity** | Minor |
| **Where** | `paladin2014.ts` `paladin-channel-divinity` description |
| **Current** | Class-level text lists Sacred Weapon / Turn the Unholy. Ancients and Vengeance still have their own CD features. |
| **2014 PHB** | Channel Divinity options come from the oath. |
| **Reproduce** | Ancients Paladin 3: class feature text is Devotion-specific; oath features are listed separately. |
| **Correction** | Generic class copy (“your oath grants Channel Divinity options”). |
| **Regression test** | Copy does not mention Sacred Weapon by name. |

**No Critical defects** were confirmed in slot tables, Pact isolation, Font of Magic created-slot sidecar, EK/AT school gates, Magical Secrets 10/14/18, or production dispatch. Those systems match 2014 PHB structure in source.

---

## E. Uncertain findings

Do not treat these as authorised defects.

1. **Barbarian Unarmoured Defence and shields.** PHB: AC = 10 + Dex + Con while not wearing armour. A shield’s +2 still applies. Code does not set `withShield: false` (Monk does). This is probably correct; not flagged as D.
2. **Invocation / maneuver / Metamagic / discipline replace-on-level.** ChoiceList can deselect a completed option at any time, which is **more permissive** than PHB. Whether that must be locked to level-up is a product decision.
3. **Thieves’ tools Expertise.** Rogue Expertise options include tools; `hasSkillExpertise` is skill-only. Tool checks are not a calculated sheet field. May be intentional.
4. **Beguiling Influence and similar invocations** that grant skills/languages tell the player to tick the sheet. Knowledge Domain auto-grants. Consistency choice, not proven wrong.
5. **Ranger companion HP floor** (higher of beast HP or 4 × Ranger level) is copy on the tracker, not validated.
6. **Moon Wild Shape** swim/fly limits still use the Land movement table in UI copy. PHB Circle Forms changes CR, not the swim/fly schedule. Appears correct; not re-checked against every UI string.
7. **Spell library coverage.** Domain, oath, circle, and expanded-list **ids** match PHB names sampled in this audit. Whether every id resolves in `src/data/srd*.json` / `spellLibrary.ts` was not exhaustively executed in the app.
8. **`grantedExtraListSpells` in `resolve.ts`** merges `option.alwaysPreparedSpells` into extra-list grants. Patron expanded lists today live on **features**, so Warlock is fine. The helper would be wrong for a choice-option `extraListSpells` if one were added.
9. **Catalog vs engine resource ids** (e.g. catalog `sorcery-points`). Live path ignores catalog formulas. Harmless unless something still reads the catalog for maxes.
10. **Remarkable Athlete / Jack of All Trades overlap.** Jack of All Trades is applied to untrained skills. Champion Remarkable Athlete is not. PHB they stack in different ways; not fully traced through `characterSkillBonus`.
11. **Divine Strike at 14** is a single feature whose text includes 2d8 at 14, not a separate improvement row. Acceptable if players read the text.
12. **Potent Spellcasting** is a mechanic only on Light Domain. Knowledge and Nature are text. Damage is table-side either way.

---

## F. Intentionally descriptive (not automated)

Product policy: combat is not resolved. The following are **honest** as tracked uses plus table copy, unless noted in §D.

- Rage resistances, Reckless Attack, Brutal Critical dice on a crit, Relentless Rage DC, Persistent Rage duration, Indomitable Might, Primal Champion ability-score increase, Fast Movement speed, Totem combat benefits, Berserker Frenzy exhaustion.
- Bardic Inspiration **dice on rolls**, Countercharm, Combat Inspiration, Battle Magic, Cutting Words, Peerless Skill, Superior Inspiration (initiative watch).
- Channel Divinity **effects** (Turn Undead, Preserve Life healing applied, Destructive Wrath maximise, etc.). Destroy Undead CR is a readout only.
- Wild Shape beast stat blocks; Moon slot-heal dice; Thousand Forms duration.
- Extra Attack, Action Surge extra action, Indomitable reroll, Second Wind HP (pool is tracked, heal is entered on Combat), maneuvers’ dice on attacks, Champion crit range, Survivor regen.
- Monk techniques, Stunning Strike save, Empty Body, Perfect Self initiative watch, Four Elements spell resolution, Shadow Step.
- Divine Smite HP, Improved Divine Smite, aura bonuses to saves/fear, Lay on Hands as a pool (spend is tracked), oath transformations’ combat math.
- Ranger Primeval Awareness sensing, Favored Enemy advantage, Hunter features, companion attacks.
- Sneak Attack roll, Cunning Action, Assassinate auto-crit, Death Strike, Magical Ambush.
- Metamagic effects (points are spent; the spell change is table-side), Wild Magic Surge table, Draconic Presence saves, Dragon Wings.
- Invocation at-wills and blast riders, patron charms, Hurl Through Hell, Fiendish Resilience **effect** (the type pick is automated).
- Wizard school combat (Sculpt, Potent Cantrip, Empowered Evocation damage, Hypnotic Gaze save, Portent substitution on a roll).
- **Spell Mastery free cast requires the spell prepared** — stricter than 2014 PHB; documented product rule in `wizardCasting.ts` and the implementation report. Not listed as a defect.
- **ASI / feat:** reminder only; scores edited on Character.
- **Armour/weapon proficiency ticks** on Character are independent of `grant-armor-training`.
- **Ritual casting** has no slot-bypass button.
- **Subclass cannot be changed** after it is completed in ChoiceList (PHB has no rebuild either).

---

## G. Areas this audit could not verify

1. **On-device / in-browser UI.** No Android run and no live click-through of the five tabs. UI conclusions are from source (screens + ChoiceList + store hooks).
2. **Every spell id in the SRD JSON** for domain, oath, circle, Magical Secrets, expanded patron lists, Tome cantrips, and Mystic Arcanum options.
3. **PHB_LANGUAGES / PHB_HUMANOID_RACES / artisan tools / instruments** completeness versus the 2014 PHB lists, line by line.
4. **Battle Master maneuver text** versus every PHB rider (names and counts were checked; full rider wording was not).
5. **Four Elements ki costs** (copy says spend Ki and resolve as the spell; costs are not structured data).
6. **Adrik Light Cleric regression lock** beyond what `phb2014Combinations.test.ts` asserts (does not rewrite Adrik ticks). Adrik was not opened in the app.
7. **Backup files produced on another device** (older than this branch’s optional fields). Migration functions were read; historical player JSON was not imported.
8. **2024 characters** (out of scope). Dispatcher returns `none` for `RULESET_2024_5E` production classes because production definitions are 2014-only.
9. **Multiclass, feats, backgrounds, equipment validation, encounter math.**
10. **Stale documents** (`CLASS-SYSTEM.md`, `ADRIK-COMPANION-COMPLETE-2014-CLASS-SUBCLASS-AUDIT.md` 9-class era, master blueprint written when Wizard/Sorcerer/Warlock were stubs). They were not used as proof.
11. **Whether `grant-armor-training` was ever intended to tick Character armour.** Architecture currently says combat/proficiency display is often manual. Missing **features** (D2–D5) are still gaps even if ticks stay manual.
12. **Hill Dwarf +1 HP vs Draconic +1 HP UX** on the level-up form beyond confirming `hpGained` is a free number.

---

## Prioritised correction list (implementation batches)

Do not implement until this report is independently reviewed. Suggested batches keep related files together.

### Batch 1 — Missing 2014 subclass features (Important)

1. Totem Spirit Seeker (D1).
2. Life / Nature heavy-armour Bonus Proficiency (D2, D3).
3. Tempest / War martial + heavy Bonus Proficiencies (D4, D5).
4. Assassin disguise kit + poisoner’s kit grants (D8).

### Batch 2 — Wrong gates and unusable grants (Important)

5. Four Elements River of Hungry Flame level 11 (D7).
6. Shadow *minor illusion* on a non-caster granted-cantrip view (D6).
7. Land bonus cantrip + Thorn Whip (D15) (can ship with 6).

### Batch 3 — Resource and rest math (Important)

8. Sorcerous Restoration +4 on short rest (D9).
9. Eldritch Master 1/long (D12).
10. Hypnotic Gaze per-creature model (D13).
11. Draconic Resilience AC `base: 13` (and HP +1 policy) (D10).

### Batch 4 — Book of Ancient Secrets (Important, larger UI)

12. Required two 1st-level rituals, persist `bookOfAncientSecretsIds`, Spells surface, backup round-trip (D11).

### Batch 5 — Copy-only (Minor)

13. Cleric / Druid / Sorcerer cantrip-replace sentences (D14).
14. `BARD_MAGICAL_SECRETS_BY_MIN_LEVEL` key 20 → 18 (D16).
15. Paladin Channel Divinity class blurb (D17).

### Explicitly out of these batches unless product asks

- Turning on 2014 cantrip replacement (Tasha). Engine off is correct.
- Combat resolution (smites, maneuvers on attacks, crit range, auras).
- Wiring `grant-armor-training` into Character ticks (architecture change).
- Locking ChoiceList so completed picks can only change on level-up.
- Spell Mastery without preparation (current product rule).
- Merging this branch to `main`.

---

**End of audit.** Independent review should treat §D as the defect register and §E–G as non-authorising. No code on this branch was changed to produce this file.

---

## Addendum — Post-audit implementation status (19 December 2026)

All confirmed audit corrections were implemented in five logical batches on `feature/complete-2014-class-system` (`DATA_VERSION` remains **3**, `main` untouched, `Adrik-table` untouched).

### 1. Correctly rejected findings

- **D7 (REJECTED — audit error):** The original audit claimed Four Elements Monk’s *River of Hungry Flame* was an 11th-level discipline. In the 2014 Player’s Handbook, *River of Hungry Flame* is a **17th-level** discipline (the 11th-level disciplines are *Flames of the Phoenix*, *Mist Stance*, and *Ride the Wind*). The existing `minLevel: 17` requirement in `src/logic/classEngine/production/remainingSubclasses2014.ts` is correct and was left unchanged, with a regression test guarding `minLevel: 17`.

### 2. Corrected and tested findings

| Finding | Batch | Summary of fix |
| --- | --- | --- |
| **D1** | A | Added `barbarian-totem-spirit-seeker` at Barbarian level 3 with *beast sense* and *speak with animals* as rituals. |
| **D2** | A | Added `cleric-life-bonus-proficiency` (`heavy-armor`) at Cleric level 1 via `grant-armor-training`. |
| **D3** | A | Added `cleric-nature-bonus-proficiency` (`heavy-armor`) at Cleric level 1 via `grant-armor-training`. |
| **D4** | A | Added `cleric-tempest-bonus-proficiencies` (`martial-weapons`, `heavy-armor`) at Cleric level 1 via `grant-proficiency` and `grant-armor-training`. |
| **D5** | A | Added `cleric-war-bonus-proficiencies` (`martial-weapons`, `heavy-armor`) at Cleric level 1 via `grant-proficiency` and `grant-armor-training`. |
| **D8** | A | Added `grant-proficiency` (`disguise-kit`, `poisoners-kit`) on `rogue-assassin-tools` at Rogue level 3. |
| **D6** | B | Extended `SpellcastingViewNone` with optional `grantedCantripIds` so non-caster subclasses (Way of Shadow Monk *minor illusion*) surface granted cantrips in Spells/Combat without creating a fake spellcasting system. |
| **D15** | B | Added `thorn-whip` to `DRUID_CANTRIPS` (available to Circle of the Land’s bonus Druid cantrip pick without counting against ordinary cantrips). |
| **D9** | C | Added numeric `RechargeAmount` support and set Sorcerer level 20 `sorcerer-sorcery-points` to `recharge: { short: 4, long: 'all' }` (levels 2–19 remain `short: 'none'`). |
| **D10** | C | Wired `unarmouredBaseAc` (`base: 13`) into `calculatedEquipmentAc` so Draconic Resilience computes `13 + Dex` while preserving equipped armour and explicit AC override precedence. For the `+1 HP per Sorcerer level` bonus, `maxHp` is manually entered on existing sheets; to avoid double-counting or altering saved characters, `previewCharacterProgression` now includes `+ 1 (Draconic Resilience)` in the level-up HP formula and average (matching Hill Dwarf). |
| **D12** | C | Added `warlock-eldritch-master` (1/long at Warlock level 20) with `restoreAllPactSlots` / `applyCharacterEldritchMaster` and a Combat button; ordinary short-rest Pact Magic recovery does not consume it. |
| **D13** | C | Removed the incorrect global 1/long `wizard-hypnotic-gaze` resource; updated Hypnotic Gaze copy to honestly describe the per-creature table-tracked restriction. Instinctive Charm remains 1/long. |
| **D11** | D | Implemented Book of Ancient Secrets (`src/logic/classEngine/bookOfAncientSecrets.ts`, `warlock-ancient-secrets-rituals`, `resolve.ts`, `SpellsScreen.tsx`): requires 2× 1st-level rituals from any class list, persists separately on `bookOfAncientSecretsIds`, allows inscribing additional eligible rituals (ritual tag, level ≤ ⌈Warlock level / 2⌉), preserves data across save/load and backup/restore, and removing the invocation hides the book without copying rituals into `knownSpellIds`. |
| **D14** | E | Updated Cleric, Druid, and Sorcerer Spellcasting descriptions to remove the 2024 cantrip-replacement claim (`replaceCantripOnLevelUp` remains `false`). |
| **D16** | E | Corrected `BARD_MAGICAL_SECRETS_BY_MIN_LEVEL` from `20: 6` to `18: 6`. |
| **D17** | E | Made Paladin class-level `paladin-channel-divinity` description generic so oath options belong to each Sacred Oath. |

### 3. Remaining manual / table-side mechanics

- Combat resolution (smites, maneuvers on attacks, critical range, auras, Hypnotic Gaze saving throws, Overchannel necrotic damage, Fiendish Resilience resistance) remains player-applied at the table by product policy.
- `grant-armor-training` and `grant-proficiency` remain descriptive/engine-tracked without rewriting manual Character-tab proficiency ticks.
- Draconic Resilience HP (+1/level) is surfaced in the level-up HP preview rather than auto-mutating manually entered `maxHp`.
- Spell Mastery free casts continue to require preparation per the existing product rule.

### 4. Still uncertain or not verified

- Physical Android device install and runtime check (not run in this pass).
- Interactive browser walkthrough of the new Book of Ancient Secrets panel and Eldritch Master button (covered by unit/logic tests and production build, not manual browser click-through).
