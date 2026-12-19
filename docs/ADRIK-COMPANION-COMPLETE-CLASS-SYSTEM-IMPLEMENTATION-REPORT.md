# Adrik Companion — Complete 2014 PHB class system implementation report

Isolated implementation of all 12 2014 PHB classes (levels 1–20) and all 40 PHB subclasses. **This branch must not be merged, cherry-picked into `main`, released, or activated as the live app until ChatGPT reviews the actual code and explicitly approves.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Isolated branch | `feature/complete-2014-class-system` |
| Original `main` commit | `6bc19f4f786bede0e9d5c1dd143b8b05e871c132` |
| First implementation commit | `b95d6a5f271d5cdbbbb1a077238968942264ae43` |
| Correction pass | See §13 (`e05982ddad34f66dac6a6dbeefbbd24154975f0d`). |
| Targeted sorcerer/wizard pass | See §14 (`3319834ce9ca0724616c77510d1b24e84411e589`). |
| Transmuter’s Stone pass | See §15 (`751c1a5926052afcb7216fadb435202b96011f74`). |
| Complete-system accuracy pass | See §16. Incremental checkpoints on this branch. |
| Adrik-table | Untouched |
| Ruleset | 2014 PHB only. `CharacterRecord.ruleset` remains the sole ruleset authority. New-character default is still 2024. |
| `DATA_VERSION` | Still **3**. New fields are optional. |

---

## 1. What this branch is

Working TypeScript on an isolated branch. Catalog `implemented: true` matches a production engine definition (`origin: 'production'`). Fixtures are never dispatched.

The five-tab UI is unchanged. Combat is still not resolved. Where a PHB feature needs a table result, the engine tracks uses/choices/slots and the copy says so.

---

## 2. Completed classes and subclasses (12 / 40)

Every row below is a production engine definition, not a stub.

### Barbarian
- Base 1–20: Rage uses (unlimited at 20), rage damage, Reckless Attack, Danger Sense, Extra Attack, Feral Instinct, Brutal Critical, Relentless Rage, Persistent Rage, Indomitable Might, Primal Champion. Combat effects are tracked/described, not rolled.
- **Berserker** — Frenzy, Mindless Rage, Intimidating Presence, Retaliation.
- **Totem Warrior** — required Totem Spirit / Aspect / Totemic Attunement picks. Combat benefits are descriptive.

### Bard
- Base 1–20: full caster, known list, Bardic Inspiration, Jack of All Trades, Song of Rest, Expertise, Magical Secrets at 10/14/18 (included in Spells Known), Countercharm, Superior Inspiration.
- **Valor** — armour/weapons recorded; Combat Inspiration and Battle Magic not auto-resolved.
- **Lore** — bonus proficiencies; extra Magical Secrets at 6 without shrinking the ordinary known table; Cutting Words descriptive.

### Cleric
- Base 1–20: prepared caster, Channel Divinity, Destroy Undead, Divine Intervention.
- **Knowledge, Life, Light, Nature, Tempest, Trickery, War** — domain spells always prepared; domain resources where PHB grants uses (Warding Flare, War Priest, etc.). Combat resolution remains manual.

### Druid
- Base 1–20: prepared caster, Wild Shape uses and CR/movement limits as text, Natural Recovery during a short rest.
- **Land** — circle spells, bonus cantrip, Natural Recovery.
- **Moon** — Combat Wild Shape (bonus-action copy + slot-heal on the active form), Circle Forms CR table (not Land CR), Elemental Wild Shape spends two Wild Shape uses, creature tracker for forms. The app does not validate an individual beast stat block.

### Fighter
- Base 1–20: Fighting Style, Second Wind, Action Surge, Extra Attack (including 20th), Indomitable.
- **Battle Master** — maneuvers, superiority dice, Student of War.
- **Champion** — Improved/Superior Critical, Remarkable Athlete, additional Fighting Style at 10, Survivor. Crit range is descriptive.
- **Eldritch Knight** — third-caster overlay, Int, wizard list, Abjuration/Evocation school restriction except 8/14/20, War Magic / Eldritch Strike / Arcane Charge / Improved War Magic as text.

### Monk
- Base 1–20: Martial Arts die, Ki, Unarmoured Movement, Deflect Missiles, Slow Fall, Extra Attack, Stunning Strike, Ki-Empowered Strikes, Evasion, Stillness of Mind, Purity of Body, Tongue of the Sun and Moon, Diamond Soul (all six saves granted; 1 ki to reroll a failed save), Timeless Body, Empty Body, Perfect Self. Techniques are tracked, not resolved.
- **Open Hand** — Open Hand Technique, Wholeness of Body, Tranquility, Quivering Palm (resource; effect manual).
- **Shadow** — Shadow Arts (grants *minor illusion*), Shadow Step, Cloak of Shadows, Opportunist. Spell effects from ki are descriptive.
- **Four Elements** — required discipline picks; elemental spell-likes are descriptive.

### Paladin
- Base 1–20: Divine Sense, Lay on Hands, Fighting Style, spellcasting (half), Divine Smite (described), Extra Attack, Aura of Protection/Courage, Cleansing Touch. Smite HP and aura math are not auto-applied.
- **Devotion, Ancients, Vengeance** — oath spells always prepared; Channel Divinity options and 20th-level transformations are resources plus table copy.

### Ranger
- Base 1–20: Favoured Enemy, Natural Explorer, Fighting Style, half-caster known list, Primeval Awareness, Extra Attack, Land’s Stride, Hide in Plain Sight, Vanish, Feral Senses, Foe Slayer.
- **Hunter** — exclusive picks at 3/7/11/15.
- **Beast Master** — required companion choice; 2014 allows a fly speed (hawk is a named option). Exceptional Training / Bestial Fury / Share Spells descriptive. Companion lives on the creature tracker with the 4× Ranger level HP floor reminder.

### Rogue
- Base 1–20: class skills, Expertise, Sneak Attack dice (displayed, not rolled), Cunning Action, Uncanny Dodge, Evasion, Reliable Talent, Blindsense, Slippery Mind, Elusive, Stroke of Luck.
- **Thief** — Fast Hands, Second-Story Work, Supreme Sneak, Use Magic Device, Thief’s Reflexes.
- **Assassin** — Bonus Proficiencies, Assassinate, Infiltration Expertise, Impostor, Death Strike. Auto-crit and disguise are descriptive.
- **Arcane Trickster** — third-caster overlay, Int, wizard list, Enchantment/Illusion restriction except 8/14/20, granted *mage hand*. Ordinary cantrip table is 2 at 3rd / 3 at 10th so PHB totals including mage hand are 3/4.

### Sorcerer
- Base 1–20: full caster, known list, Font of Magic, Metamagic (grows at 3/10/17), Sorcerous Restoration.
- **Draconic Bloodline** — ancestor pick, Draconic Resilience AC, Elemental Affinity / Dragon Wings / Draconic Presence descriptive.
- **Wild Magic** — Tides of Chaos resource; surge table is player-facing.

### Warlock
- Base 1–20: Pact Magic (off `spellSlots[1–9]`), invocations, Pact Boon, Mystic Arcanum 6–9, Eldritch Master.
- **Fiend, Archfey, Great Old One** — expanded lists (not auto-known); patron features as resources/text.

### Wizard
- Base 1–20: spellbook, found-then-inscribe, prepare from the book, Arcane Recovery *after* a short rest, Spell Mastery (two 1st/2nd picks), Signature Spells (always prepared from the choice).
- All eight schools: **Abjuration, Conjuration, Divination, Enchantment, Evocation, Illusion, Necromancy, Transmutation.** Savant copy is confirmation text (half time/gold). Portent rolls, Arcane Ward HP, Overchannel *uses* are tracked. Overchannel HP cost is not auto-applied. Expert Divination recovers a slot of 2nd level or higher, not 1st.

---

## 3. Genuinely implemented vs descriptive / manual

### Implemented (engine enforces)

- Class and subclass registration, 1–20 progression, hit dice, ASI events.
- Required and growing choices (skills, Fighting Style, domain, oath, maneuvers, Metamagic, invocations, Pact Boon, Mystic Arcanum, Spell Mastery, Signature Spells, Nature skill + druid cantrip, Beast Master companion, Totem picks, Four Elements disciplines).
- Resource max/used and rest recovery (including Land Natural Recovery *during* a short rest and Wizard Arcane Recovery *after* one, discriminated `slotRecoveryWindow`).
- Spell collections: prepared list, known list, spellbook, found-then-inscribe. `wizardFoundSpellIds` ≠ `spellbookIds` ≠ `preparedSpellIds`.
- Always-prepared domain/oath/signature spells; granted cantrips (Light, mage hand, Land bonus cantrip, Nature pick, Shadow *minor illusion*).
- Eldritch Knight / Arcane Trickster subclass `spellcasting` overlay and school restriction on both `selectKnownSpell` and `learnKnownSpell`.
- Pact Magic on `pactMagicUsage` (Combat pips). Font of Magic: create additional 1st–5th-level slots from points; `createdSpellSlots` sit beside the class table, vanish on a long rest, and can be converted back into points up to the Sorcery Point maximum.
- Companion/form records: create and edit name, type, size, CR, HP, AC, speed, and notes; set active form. Moon slot-heal and Elemental Wild Shape operations. No combat AI.
- Engine-granted saving throw proficiency (Diamond Soul, Slippery Mind) displayed without rewriting independent ticks.
- Backup/restore of the new optional fields. Class-skill grandfathering for existing sheets at level > 1.
- Catalog `implemented: true` only when the production engine is ready.

### Descriptive / player-facing (honest copy, not silent fakes)

- Attack rolls, damage, saving throws, concentration, aura HP, Divine Smite HP, Sneak Attack rolling, crit confirmation.
- Wild Shape / Moon forms: tracker + CR/speed text; no MM stat-block validation.
- Beast Master companion combat, share-spells targeting.
- Champion crit range, Survivor healing (player applies HP).
- Assassin surprise crit, Death Strike.
- Totem combat riders, Four Elements discipline effects, Shadow spell-likes beyond the granted cantrip.
- Wild Magic Surge table results.
- Overchannel necrotic HP (2d12 per spell level after the first use this rest; damage is applied on Combat).
- Arcane Ward leftover damage after the ward is reduced to 0 (ward HP is tracked).
- Savant gold/time (halved cost is shown; confirm at the table).
- Portent replacement of a seen roll (numbers are recorded and spent here).
- Fiendish Resilience (type is chosen from PHB damage types other than bludgeoning, piercing, or slashing; resistance is applied at the table).
- Transmuter’s Stone numerical benefit (the pick can change after a Transmutation Wizard 6+ casts a transmutation spell of 1st level or higher while the stone is on their person; a rest alone does not open that opportunity).

`implemented: true` on a subclass means the definition, choices, resources, and spell overlay exist. It does **not** mean the app plays the combat feature.

---

## 4. Shared architecture

- `engineDefinitionFor` / `resolveClassAutomation` — all 12 PHB classes, 2014 only.
- `effectiveSpellcasting` — subclass overlay for EK/AT.
- `applySlotRecoveryBudget` — shared Land / Arcane Recovery.
- `classSkillFeature` — PHB class skill lists as required level-1 choices.
- `projectPactMagicUsage` / `spendPactSlot` / `restorePactSlot`.
- `createSlotFromPoints` / `convertSlotToPoints` with `createdSpellSlots`.
- `seedMissingClassSkillChoices` — existing level > 1 sheets without a class-skill pick are filled from already-ticked class-list skills **only when those ticks already cover the pick**. Otherwise the choice stays available/pending. First-option auto-fill is gone.
- Five-tab UI: Pact pips on Combat; Font of Magic and creature tracker on Features; spellbook / found / known / prepared on Spells.

---

## 5. Data model and migration

`DATA_VERSION` remains 3. Optional fields on `CharacterState`:

| Field | Use |
| --- | --- |
| `wizardFoundSpellIds` | Found, not yet inscribed |
| `spellbookIds` | Wizard book |
| `slotRecoveryWindow` | `'during-short-rest'` \| `'after-short-rest'` |
| `createdSpellSlots` | Additional Font of Magic slots; expire on long rest; convertible back into points up to the Sorcery Point maximum |
| `pactMagicUsage` | Pact Magic remaining uses |
| `bookOfAncientSecretsIds` | Tome rituals |
| `fiendishResilienceType` / `fiendishResilienceOpen` | Fiend 10th |
| `portentRolls` | Divination Portent |
| `arcaneWardHp` | Abjuration ward |
| `companions` / `activeFormId` | Creature / form tracker |

Parse/backup in `validate.ts` round-trips these fields. Older records omit them.

**Adrik default sheet:** `cleric-class-skills` is now `insight` + `religion`, and those two skill ticks are set. That completes missing PHB Cleric skills on the default character. Old backups without the choice are grandfathered (choice recorded, ticks unchanged unless they already matched).

Android storage path is unchanged. No Capacitor Filesystem rewrite.

---

## 6. Architectural deviations from the approved design

Followed the master blueprint / 2.8 / 2.8A unless noted.

1. **Font of Magic created slots are additional** (`createdSpellSlots`). Ordinary table max/used are never mutated by creation. Created slots vanish on a long rest and can be converted back into points up to the Sorcery Point maximum. See §14.
2. **Beast Master 2014 allows flyers.** Hawk is a named option. The Tasha/revised no-fly restriction is not used.
3. **Nature Domain** is two choices (skill + druid cantrip), not a forced Druidcraft.
4. **Some PHB Warlock/expanded-list spells are not in the SRD JSON.** They remain selectable as ids (and as custom library spells). Missing SRD rows added this pass: `dissonant-whispers`, `phantasmal-force`. `arcane-gate` is on the 6th-level Arcanum list.
5. **`third-caster-2014` slot table origin** is `production` (EK/AT live).
6. **Class-skill grandfathering** records a completed pick from existing ticks when they already cover the pick. It does not invent first-option skills.

No 2024 rules, Tasha optional features, or multiclassing were added. The new-character default ruleset was not changed.

---

## 7. Test and build results

| Check | Result |
| --- | --- |
| `npm test` (vitest) | **40 files, 513 tests, all passed** (complete-system pass, §16) |
| `npm run lint` (oxlint) | Clean (one pre-existing Fast Refresh export warning in `WizardSchoolControls.tsx`) |
| `npm run build` (`tsc -b` + Vite production) | Succeeded |
| `npx cap sync android` | Succeeded |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |
| Physical Android device | **Not tested** |

Covered: class 1–20 loops, subclass features, mandatory choices, spellcasting (including third-caster and Pact), resource/rest recovery, companions, backup/restore, Adrik Light Cleric regression, catalog `implemented` flags.

---

## 8. Known limitations

- No combat resolution, no concentration automation, no gold/calendar for spellbook copy.
- Creature tracker records identity and numbers; it does not import Monster Manual math.
- Font of Magic UI is on Features; Pact pips are on Combat (not 1–9 slot rows).
- Existing sheets at level 1 still must pick class skills (and other required 1st-level choices) before engine level-up; only level > 1 (or history present) is grandfathered, and only from ticks that already cover the pick.
- This implementation is **not live**. `main` does not contain it.

---

## 9. Remaining decisions requiring approval

1. Confirm Adrik’s seeded Insight/Religion skills, or leave old backups with empty ticks and only a grandfathered choice.
2. When to merge this branch into `main` (only after ChatGPT approval).
3. Whether remaining SRD-missing PHB warlock spells (for example Arcane Gate) should be authored into the grant library before integration.
4. Whether converting a Flexible Casting created slot back into Sorcery Points is the intended table reading. Current code allows it, capped at the Sorcery Point maximum.

---

## 10. How to review and test this branch

```bash
git fetch origin
git checkout feature/complete-2014-class-system
git log --oneline 6bc19f4f786bede0e9d5c1dd143b8b05e871c132..HEAD
npm test
npm run lint
npm run build
```

Create 2014 characters for each of the 12 classes. Confirm subclass picks, class skills, spell collections, rest recovery, Pact pips, Font of Magic, and the creature tracker. Restore an Adrik backup and confirm Light Domain still levels.

Do **not** merge to `main`. Do **not** deploy as production.

---

## 11. Changed files

### New

- `src/logic/classEngine/production/wizard2014.ts` (+ test)
- `src/logic/classEngine/production/sorcerer2014.ts` (+ test)
- `src/logic/classEngine/production/warlock2014.ts` (+ test)
- `src/logic/classEngine/production/remainingSubclasses2014.ts` (+ test)
- `src/logic/classEngine/production/skillChoices.ts`
- `src/logic/classEngine/wizardCasting.ts`
- `src/logic/classEngine/sorcererFont.ts`
- `src/logic/classEngine/pactMagic.ts`
- `src/logic/classEngine/companions.ts` (+ test)
- `src/logic/classEngine/moonForms.ts` (+ test)
- `src/logic/classEngine/diamondSoul.ts`
- `src/logic/classEngine/savingThrows.ts`
- `src/components/FontOfMagicControl.tsx`
- `src/components/CompanionTracker.tsx`
- `docs/ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md`

### Modified (engine, catalog, UI, tests)

`src/types.ts`, `src/logic/validate.ts`, `src/data/defaults.ts`, `src/data/classCatalog.ts`, `src/logic/classAutomation.ts`, `src/logic/choiceCompletion.ts`, `src/hooks/useCharacter.ts`, `src/logic/classEngine/{api,index,prepare,resolve,resources,slotRecovery,slotTables,spellcasting,types}.ts`, all nine previously live production class files, `src/screens/{Combat,Features,Spells}Screen.tsx`, supporting components, and matching tests.

Adrik-table was not modified.

---

## 12. Isolation verification

Before this work, `main` was `6bc19f4f786bede0e9d5c1dd143b8b05e871c132` and clean. Implementation and this correction pass stay on `feature/complete-2014-class-system`. `main` must still be the original SHA after push. Nothing from this branch is the live production application until ChatGPT approves integration.

---

## 13. Code-review correction pass

ChatGPT blocking issues from the first implementation, corrected on the same isolated branch. Parent of this pass: `b6ef7ab666bf30c52eaa7969b7ad3140a5833cdb`.

### Corrections made

1. **2014 cantrip replacement.** Bard, Sorcerer, Warlock, Cleric, Druid, Eldritch Knight, and Arcane Trickster no longer replace cantrips on level-up. Additional cantrips from the class table still grant via `cantripLearn`. Ordinary 1st-level-or-higher known-spell replacement is unchanged. The cantrip selection window still exists for table casters so starting and additional cantrips can be chosen; it is not a replacement window.

2. **Wizard found-then-inscribe.** Spells catalogue **Mark found** writes `wizardFoundSpellIds`. The found list is always shown. Inscription is a confirm step with Savant halved hours/gp. **Learn** is class-learning only while the book is under `6 + 2×(level−1)`. Starting spells and the two spells gained with a Wizard level use `spellbookLearn` / Learn, not found copies. Removing a spell that is Spell Mastery or Signature is refused. Custom wizard spells can be found and inscribed.

3. **Spell Mastery and Signature Spells.** Spells screen exposes Cast with slot, Spell Mastery (free), and Signature (free). Mastery is Wizard 18+, 1st and 2nd from the book, must be prepared for the free cast, free cast at lowest level, higher uses a slot. Signature is Wizard 20, two distinct 3rd-level book spells, always prepared, per-spell free-use resources that return on short or long rest; an ordinary slot does not consume the free use. Custom book spells are eligible. Eight-hour replacement uses `replaceableWhen: 'always'` on the mastery choices.

4. **Font of Magic.** This pass restored expended table slots and forbade converting created slots back. **Superseded by §14:** created slots are additional, may exist before that level is on the table, vanish on a long rest, and can be converted back into points up to the Sorcery Point maximum.

5. **Eldritch Knight / Arcane Trickster.** `unrestrictedQuota: 1` plus exceptions at 8/14/20. At 3rd, two restricted-school spells plus one any-school spell is legal; a second any-school spell is not until an exception level.

6. **Warlock.** Fiendish Resilience type is chosen after rest. **Superseded by §18:** bludgeoning, piercing, and slashing are not selectable. Agonizing Blast, Eldritch Spear, and Repelling Blast require Eldritch Blast known. Pact of the Tome grants three any-list cantrips stored as granted cantrips, not counting against the Warlock cantrip table, only when Tome is selected. Mystic Arcanum lists are the 2014 PHB warlock spells at 6–9. Expanded patron spells are on `extraListSpellIds` and can be learned as ordinary known warlock spells (pact slot level is the permitted level).

7. **Wizard schools.** Portent, Arcane Ward, Overchannel, Expert Divination (Divination 6+, 2nd-level-or-higher divination slot, lower recovered slot), and Transmuter’s Stone have Features UI and engine operations. Overchannel necrotic-dice stacking in this pass is **superseded by §17** (2d12 per spell level on every use after the first). Overchannel now also **requires a damaging 1st–5th-level wizard spell that is in the book or prepared** (§18). Transmuter’s Stone rest-based change in this pass is **superseded by §15** (change after an eligible 1st-level-or-higher transmutation cast by a Transmutation Wizard 6+, including free casts; a rest alone does not open the window). Dedicated resources are hidden from the generic pip list where the dedicated panel replaces them.

8. **Mandatory choices.** Bard three instruments; Bard ritual casting for known ritual-tagged bard spells; Monk artisan tool or instrument; Battle Master Student of War tools; Ranger Favoured Enemy including two humanoid races (required only when that option is chosen) plus associated languages; Knowledge Domain two languages and two skills with double proficiency; Champion additional Fighting Style excludes the already-selected style. Class-skill grandfathering no longer invents first-option picks.

### Remaining limitations / still descriptive

- Combat rolls, damage, saves, concentration, smite HP, sneak attack rolling, crit confirmation.
- Creature tracker has no Monster Manual stat-block validation.
- Savant gold/calendar, Portent replacement of a seen d20, Fiendish Resilience, Overchannel necrotic HP, and leftover Arcane Ward damage are applied at the table.
- Transmuter’s Stone benefit is a recorded pick, not auto-added to checks.
- Some PHB warlock spells are ids without a full SRD card; custom spells cover the gap.
- Font of Magic in §13 restored expended table slots rather than creating additional slots; superseded by §14.

### Features that remain descriptive/manual

Unchanged from §3 for combat-facing riders (Totem, Four Elements, Assassin surprise, Champion crit range, Wild Magic surge table, Divine Smite HP, etc.). The correction pass did not turn those into combat resolution.

### Test results (this pass)

| Check | Result |
| --- | --- |
| `npm test` (vitest) | **39 files, 494 tests, all passed** |
| `npm run lint` (oxlint) | Clean (one Fast Refresh export warning in `WizardSchoolControls.tsx`) |
| `npm run build` | Succeeded |
| `npx cap sync android` | Succeeded |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |

### Unresolved PHB rules questions

1. Font of Magic: restore expended table slots vs a true extra slot above the table. This pass follows the review instruction not to exceed the table maximum.
2. Whether SRD-missing PHB warlock spells should be fully authored before merge.
3. When to merge (only after ChatGPT approval). Do not merge, release, or deploy from this pass.

Adrik-table was not modified. `main` was not merged.

---

## 14. Targeted sorcerer and wizard rules pass

ChatGPT blocking issues from the §13 Font of Magic / Portent / Expert Divination / free-cast reading, corrected on the same isolated branch. Parent of this pass: `e05982ddad34f66dac6a6dbeefbbd24154975f0d`.

### Corrections made

1. **Font of Magic.** Created slots are additional unused slots. They may be created while ordinary slots of that level remain unused, and at a level the Sorcerer table has not granted yet (up to 5th), using the published 2/3/5/6/7 point costs. Ordinary `spellSlots[n].max` and `used` are not mutated by creation. Created slots are tracked in `createdSpellSlots`, shown separately on Spells and Combat, spent first when casting, and vanish on a long rest without changing ordinary recovery. The PHB does not expressly exclude converting a Flexible Casting slot back into points; conversion spends one unused slot of that level (ordinary first, then created), restores that many points, and refuses if Sorcery Points are already at maximum so the slot is not spent for no gain.

2. **Portent recording window.** Recording requires `portentRollsOpen === true`, which is set only by a qualifying long rest. An empty roll list is not an open window. Spending the final roll deletes the held numbers and does not reopen recording. A new set requires another long rest. Three rolls are recorded at Wizard 14.

3. **Expert Divination.** `applyWizardCast` writes `expertDivinationPending` only after a School of Divination Wizard 6+ actually expends a slot on a Divination spell whose printed level is 2nd or higher. Recovery verifies that pending trigger, that the triggering slot is still expended, that the recovered slot is lower and no higher than 5th, and that the recovered slot is expended. The Features UI no longer accepts a manually entered triggering slot level. Invalid schools, cantrips, 1st-level spells, slot-free casts, restored triggering slots, and invalid recovered slots are refused.

4. **Free Wizard casts.** Spell Mastery and Signature Spell free casts run the shared post-cast school handling. Eligible Abjuration casts create or restore Arcane Ward. Eligible Transmutation casts open the Transmuter’s Stone change window for a School of Transmutation Wizard 6+ (see §15). Neither mode spends a spell slot. Ordinary slot casts still spend a slot and still trigger those features. The 2014 Transmuter’s Stone trigger is the transmutation cast itself, not a rest and not a required expended slot.

### Remaining limitations / still descriptive

Unchanged from §13 for combat resolution, Savant gold/calendar, Portent replacement of a seen d20, Overchannel necrotic HP, leftover Arcane Ward damage, and Transmuter’s Stone check bonuses. Flexible Casting has no invented daily cap on the number of extra slots.

### Test results (this pass)

| Check | Result |
| --- | --- |
| `npm test` (vitest) | **39 files, 500 tests, all passed** |
| `npm run lint` (oxlint) | Clean (one Fast Refresh export warning in `WizardSchoolControls.tsx`) |
| `npm run build` | Succeeded |
| `npx cap sync android` | Succeeded |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |

### Unresolved PHB rules questions

1. Transmuter’s Stone rest-based change and “using a spell slot” wording from this pass are **superseded by §15**. The 2014 feature changes after an eligible transmutation cast while the stone is on the Wizard’s person; it does not require a slot and does not open from rest alone.
2. Whether converting a Flexible Casting created slot back into Sorcery Points is the intended table reading. This pass follows the review instruction that the PHB does not expressly exclude it, while still capping points at the class maximum.
3. Whether SRD-missing PHB warlock spells should be fully authored before merge.
4. When to merge (only after ChatGPT approval). Do not merge, release, or deploy from this pass.

Adrik-table was not modified. `main` was not merged.

---

## 15. Transmuter’s Stone 2014 accuracy pass

Parent of this pass: `3319834ce9ca0724616c77510d1b24e84411e589`. Isolated branch only.

### Corrections made

1. **Rest does not open the stone.** `applySchoolFeatureRest` no longer sets `transmuterStoneChangeOpen` after a short or long rest.
2. **Cast trigger is school- and level-gated.** `applyPostCastSchoolFeatures` opens the change window only for a School of Transmutation Wizard of level 6 or higher who casts a transmutation spell of 1st level or higher. Other wizards, and Transmutation wizards below 6th, do not open it.
3. **No expended-slot requirement.** The 2014 trigger is the transmutation cast itself. Spell Mastery and Signature Spell free casts still open the window without spending a slot. Ordinary slot casts still spend a slot and still open it.
4. **Copy.** Features UI, the Transmuter’s Stone feature text, and the choice-replacement error no longer say the benefit can be changed after a rest. They say the opportunity follows an eligible transmutation cast while the stone is on the Wizard’s person.
5. **Report consistency.** Stale Font of Magic “cannot convert created slots back” statements are removed. Current behaviour is the §14 additional-slot model, including conversion back into points up to the Sorcery Point maximum.

### Remaining limitations / still descriptive

Transmuter’s Stone numerical benefits (darkvision, speed, Con-save proficiency, resistance) remain recorded picks; they are not auto-applied to checks or combat. Creating the stone is 8 hours of downtime, not tracked as a timer.

### Test results (this pass)

| Check | Result |
| --- | --- |
| `npm test` (vitest) | **39 files, 501 tests, all passed** |
| `npm run lint` (oxlint) | Clean (one Fast Refresh export warning in `WizardSchoolControls.tsx`) |
| `npm run build` | Succeeded |
| `npx cap sync android` | Succeeded |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |

### Unresolved PHB rules questions

1. Whether converting a Flexible Casting created slot back into Sorcery Points is the intended table reading. Current code follows §14: conversion is allowed, capped at the Sorcery Point maximum.
2. Whether SRD-missing PHB warlock spells should be fully authored before merge.
3. When to merge (only after ChatGPT approval). Do not merge, release, or deploy from this pass.

Adrik-table was not modified. `main` was not merged.

---

## 16. Complete-system incremental accuracy pass

Parent of this pass: `751c1a5926052afcb7216fadb435202b96011f74`. Isolated branch only. Worked in checkpoints; each stage ran targeted tests, the full vitest suite, oxlint, and `npm run build` before commit.

### Stage 1 — PHB table accuracy (`e84dbc8`)

- Magical Secrets third pair moved from 20th to **18th**, included in the Bard Spells Known column. Level 20 is Superior Inspiration only.
- Beast Master 2014 companions may have a fly speed. Hawk is a named option.
- Circle of the Moon Wild Shape readout uses `moonWildShapeCrAt`, not Circle of the Land `wildShapeLimitsAt`. Swimming/flying still follow the Wild Shape table.

### Stage 2 — Creature sheet, Moon, Beast Master (`94e8be5`)

- Tracker records name, type, size, CR, HP, AC, speed, and notes.
- Combat Wild Shape slot-heal spends a slot and applies a player-entered 1d8-per-slot-level roll to the active Wild Shape form.
- Elemental Wild Shape spends two Wild Shape uses (none at Archdruid 20) and records an elemental form.
- Beast Master HP floor helper: max(beast HP, 4 × Ranger level).
- `DATA_VERSION` remains 3. Companion fields stay optional.

### Stage 3 — Diamond Soul and granted saves (`54f74ff`)

- Diamond Soul grants all six saving throws through `grant-proficiency` without rewriting Character-tab ticks.
- Features can spend 1 ki to reroll a failed save.
- Slippery Mind Wisdom proficiency uses the same grant display.
- Adrik Light Cleric Wis/Cha ticks are unchanged and do not receive Monk grants.

### Stage 4 — Report and stale notes

- Removed superseded Font of Magic “restore expended table slot” and Beast Master “no fly speed” statements.
- Class notes no longer say Lore, Moon, Beast Master, Totem, Shadow, Four Elements, Ancients, or Vengeance are named only.
- Cleric notes no longer claim 2014 cantrip replacement on level-up.

### Still descriptive / out of scope

Combat resolution, Monster Manual stat-block import, aura/smite/sneak math, Savant calendar, and Portent replacement of a seen d20 remain player-facing. No 2024, Tasha optional, extra-book subclasses, or multiclassing.

### Final validation (this pass)

| Check | Result |
| --- | --- |
| Targeted tests per stage | Passed before each commit |
| `npx vitest run` | **41 files, 602 tests, all passed** (includes combinatorial 12×40 walk) |
| `npx oxlint` | Clean (one pre-existing Fast Refresh warning in `WizardSchoolControls.tsx`) |
| `npm run build` | Succeeded |
| `npx cap sync android` | Succeeded |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |
| Physical Android device | **Not tested** |

Adrik Light Cleric, backup/restore, and the nine previously live classes remain covered by the existing suite plus new grant-save and Magical Secrets 18 assertions.

### Combinatorial 2014 coverage

`src/logic/classEngine/production/phb2014Combinations.test.ts` walks all 12 classes × 40 subclasses on the live dispatcher:

- Creation gate, mandatory choices, and spell deficits at every level 1–20.
- Jump-to-level at 1, 2, 3, 5, 6, 10, 11, 14, 17, 18, 20.
- Independent PHB slot, pact, known-spell, and cantrip tables (not the engine registry).
- Long-rest recharge vs per-turn/manual resources, backup `DATA_VERSION` 3, 2024 isolation, Adrik Light Cleric ticks.

That pass found Eldritch Knight `cantripsKnown: 4` at Fighter 19. The 2014 Fighter table stays at **3** cantrips from 10th through 20th. The extra 4 was removed; progression inherits 3 from 10th.

### Isolation

Adrik-table was not modified. `main` was not merged, cherry-picked, released, or deployed.

---

## 17. Overchannel and Fiendish Resilience corrections

ChatGPT review of the complete-system branch found two 2014 PHB defects. Isolated branch only. Parent of this pass: `aa9ced3` (combinatorial coverage).

### Overchannel

The first use after a long rest is free. Every later use before a long rest is **2d12 necrotic per level of the spell**. The dice do not increase with additional uses (`2 × spellLevel`, never `usesIncludingThis × spellLevel`). The Features control records only a wizard spell of 1st–5th level that deals damage; non-damaging book spells cannot be recorded. Hit points are applied on Combat.

### Fiendish Resilience

**Superseded by §18.** This pass kept bludgeoning, piercing, and slashing selectable with weapon-exception copy. The 2014 PHB choice is one damage type *other than* those three.

### Validation (this pass)

| Check | Result |
| --- | --- |
| Targeted Overchannel / Fiendish tests | Passed |
| `npx vitest run` | **41 files, 604 tests, all passed** |
| `npx oxlint` | Clean (one pre-existing Fast Refresh warning in `WizardSchoolControls.tsx`) |
| `npm run build` | Succeeded |
| `npx cap sync android` | Succeeded |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |
| Physical Android device | **Not tested** |

Adrik-table was not modified. `main` was not merged, cherry-picked, released, or deployed.

---

## 18. Fiendish Resilience exclusion and Overchannel spell validation

ChatGPT review of `8c253ad` required two rules-accuracy fixes. Isolated branch only. Parent of this pass: `8c253ad1cc84f336c94499c9132aad6ac1191e42`.

### Fiendish Resilience

2014 PHB: choose one damage type **other than bludgeoning, piercing, or slashing**.

- The Features buttons no longer offer those three types.
- `chooseFiendishResilience` rejects them (and unknown types) even when called directly; the stored type and open window are unchanged on failure.
- Magical/silvered-weapon exception copy is gone. It is not needed once B/P/S cannot be chosen.
- Short-rest and long-rest still open the choice window; a valid pick still closes it.
- Saved records that already store bludgeoning, piercing, or slashing are left as stored. Backup parse does not rewrite them. The next rest choice cannot re-select those types.

### Overchannel

Necrotic dice are unchanged: first use after a long rest is free; every later use is **2d12 per spell level**.

`applyOverchannel` now requires a wizard spell ID that:

1. Resolves.
2. Is in the spellbook or prepared (the existing wizard availability model). Found-but-not-inscribed spells do not count.
3. Is 1st–5th level (cantrips and 6th+ are refused).
4. Deals damage.
5. Is recorded at a slot level no lower than the spell’s level, and no higher than 5th.

Invalid attempts do not increment `overchannelUsesSinceLongRest`. The Features control lists only eligible damaging 1st–5th-level book/prepared spells and still tells the player to apply necrotic hit-point loss on Combat. The app does not auto-resolve combat damage.

### Tests added or rewritten

- Fiendish: reject bludgeoning, piercing, slashing; accept every other PHB damage type; invalid picks leave the previous type; valid picks close the window; short and long rest still reopen it; stored bludgeoning round-trips through backup.
- Overchannel: missing ID, unknown ID, spell not in the book, cantrip, 6th-level spell, non-damaging spell, slot below the spell’s level, valid damaging spells, first–fourth uses, long-rest reset, invalid attempts do not consume a use.

### Remaining limitations

- Fiendish Resilience resistance is still applied at the table. The app records the type only.
- Existing saved B/P/S types are displayed, not rewritten. They cannot be chosen again after a rest.
- Overchannel necrotic hit-point loss is still applied on Combat by the player. The app records uses and dice only.

### Validation (this pass)

| Check | Result |
| --- | --- |
| Targeted Fiendish Resilience / Overchannel tests | **3 files, 50 tests, all passed** |
| `npx vitest run` | **41 files, 605 tests, all passed** |
| `npx oxlint` | Clean (one pre-existing Fast Refresh warning in `WizardSchoolControls.tsx`) |
| `npm run build` | Succeeded |
| `npx cap sync android` | Succeeded |
| `gradlew assembleDebug` | **BUILD SUCCESSFUL** |
| Physical Android device | **Not tested** |

Adrik-table was not modified. `main` was not merged, cherry-picked, released, or deployed.

---

## 19. Final audit remediation pass (Batches A–E)

Implemented all confirmed findings from `docs/ADRIK-COMPANION-FINAL-CLASS-SYSTEM-AUDIT.md` in five logical commits on `feature/complete-2014-class-system` (`DATA_VERSION` unchanged at **3**):

- **Audit correction (D7 rejected):** Four Elements Monk’s *River of Hungry Flame* remains gated at level 17 per the 2014 PHB (11th-level disciplines are *Flames of the Phoenix*, *Mist Stance*, and *Ride the Wind*). Documented in the audit addendum with a regression test.
- **Batch A (D1–D5, D8):** Totem Warrior Spirit Seeker (*beast sense* and *speak with animals* as rituals at Barbarian 3); Life & Nature heavy-armour Bonus Proficiency (Cleric 1); Tempest & War martial weapons + heavy-armour Bonus Proficiencies (Cleric 1); Assassin disguise kit & poisoner’s kit proficiency grants (Rogue 3).
- **Batch B (D6, D15):** Non-caster `SpellcastingViewNone.grantedCantripIds` so Way of Shadow Monk’s *minor illusion* appears in Spells/Combat without fake spellcasting; added *thorn whip* to `DRUID_CANTRIPS` for Circle of the Land.
- **Batch C (D9, D10, D12, D13):** Sorcerous Restoration (`short: 4, long: 'all'` at Sorcerer 20); Draconic Resilience `13 + Dex` unarmoured AC (armour and override precedence preserved) plus `+ 1 (Draconic Resilience)` in `previewCharacterProgression` HP preview without mutating manually entered `maxHp`; Eldritch Master (1/long at Warlock 20, Combat button, restores all Pact slots without affecting ordinary short-rest recovery); Hypnotic Gaze global 1/long resource removed in favour of honest per-creature table tracking.
- **Batch D (D11):** Complete Book of Ancient Secrets (`bookOfAncientSecrets.ts`, required 2× 1st-level rituals from any class list, separate `bookOfAncientSecretsIds` storage, inscription of additional eligible rituals up to ⌈Warlock level / 2⌉, Spells UI panel, backup/restore round-trip, removing invocation does not convert rituals to `knownSpellIds`).
- **Batch E (D14, D16, D17):** Fixed Cleric/Druid/Sorcerer Spellcasting copy (`replaceCantripOnLevelUp` remains `false`), fixed `BARD_MAGICAL_SECRETS_BY_MIN_LEVEL` (`20` → `18`), and made Paladin class-level Channel Divinity copy generic.

### Validation (Batches A–E)

- **Vitest:** 41 test files, 616 tests passed.
- **Oxlint:** Passed (0 errors; 3 warnings).
- **Production build (`npm run build`):** Succeeded (`tsc -b && vite build`).
- **Capacitor sync (`npm run cap:sync`):** Succeeded.
- **Android debug Gradle build:** See §20 for the final JDK 21 build.

---

## 20. Follow-up corrections and final validation

### Follow-up commits

| Commit | Change |
| --- | --- |
| `7c3845515bf2d7ae6d706446e1e075096686caac` | Resource recharge text describes numeric recharge generically (`src/logic/rechargeLabel.ts`). Sorcerous Restoration reads “Short rest: regain up to 4 expended Sorcery Points. Long rest: regain all expended Sorcery Points”. The Book of Shadows panel states the 2014 transcription requirement (2 hours and 50 gp of rare inks per spell level) before an additional ritual is recorded, and the action reads “Record after transcribing”. The two starting rituals are unaffected. The app does not track time or gold. |
| `db50ccc324e380586862fd343365fc376b513b35` | Memoized `grantedCantripIds` in `SpellsScreen.tsx`, clearing two `react-hooks(exhaustive-deps)` warnings introduced by Batch B (`2f29949`). No behaviour change. |

### Final validation at `db50ccc324e380586862fd343365fc376b513b35`

Validation was run at `db50ccc`, the branch head, which is one commit after `7c38455` and contains it.

| Check | Result |
| --- | --- |
| Targeted tests (`rechargeLabel.test.ts`, `warlock2014.test.ts`) | **2 files, 15 tests passed** |
| Full `vitest run` | **42 files, 621 tests passed**, 0 failed |
| `npm run lint` (Oxlint) | 0 errors, **1 warning** (below) |
| `npm run build` (`tsc -b && vite build`) | Succeeded |
| `npm run cap:sync` | Succeeded (3 Capacitor plugins: app, filesystem, keyboard) |
| `gradlew.bat clean assembleDebug` with JDK 21 | **BUILD SUCCESSFUL in 40s** (192 tasks: 167 executed, 25 up-to-date) |
| Physical Android device | **Not tested** |

**Oxlint warning**

- `src/components/WizardSchoolControls.tsx:343:17` — `react(only-export-components)` on `export function inscriptionHint`. **Pre-existing**: present at the audit head (`1620a76`) and last changed in `ec2a5c1`, before this remediation pass.

**APK provenance**

- Path: `android/app/build/outputs/apk/debug/app-debug.apk`
- Size: 4,838,309 bytes
- Timestamp: 2026-12-19 17:39:15 UTC (the clean build started at 17:38:34 UTC)
- SHA-256: `6D6CDB683970240CA1B3C5DCFE560A734487011C4C77FDA91495E11763F131A8`
- The APK’s bundled web code (`assets/public/assets/index-CeiW4j6i.js`) has the same content hash as the `dist/` build produced from `db50ccc`.
- The only uncommitted files were `android/app/capacitor.build.gradle` and `android/capacitor.settings.gradle`, which Capacitor sync regenerates. `git diff` shows no content change in either (line endings only).

**JDK note.** The machine’s default `java` is JDK 17, which fails because `:capacitor-filesystem` needs a JDK 21 toolchain. Build with:

```powershell
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot"
cd android
.\gradlew.bat assembleDebug
```

`npm run android:gradle` does not work from PowerShell because it calls `./gradlew`.

Adrik-table was not modified. `main` was not merged, cherry-picked, released, or deployed.

