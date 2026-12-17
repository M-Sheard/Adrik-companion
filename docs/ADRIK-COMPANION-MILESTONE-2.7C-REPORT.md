# Adrik Companion — Milestone 2.7C report

Production 2014 PHB Ranger (Hunter) and Bard (College of Valor) through the existing class engine, plus known-spell infrastructure and a generic choice-completion / pending-choice system. No 2024 classes. No multiclassing. No generic scripting. No storage rewrite. Adrik-table was not modified.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `a48fa3e` (Wild Shape / weapon correction after 2.7B) |
| Implementation commit | `8a1ce91` |
| Creation-gate correction | (this push) |

---

## 1. What shipped

### Known-spell infrastructure

Known 1st-level-and-higher spells are stored on `knownSpellIds`, independent of `preparedSpellIds`. Magical Secrets (and similar any-list grants) use `magicalSecretsIds`. `DATA_VERSION` remains **3**; the fields are optional, same pattern as `knownCantripIds`.

- Collection `{ kind: 'known' }` is not a preparation workflow. Ranger and Bard `preparedLimit` is null.
- Ranger and Bard have **different** known tables. They do not share one known-spell curve.
- `KnownListChange` is `{ kind: 'replace', trigger: 'class-level', quantity: 1 }` for both. It is not `PreparationChange`.
- One ordinary known spell may be replaced when gaining a class level. Filling unused slots up to the current cap is always allowed. Dropping a known spell when the window is closed is not.
- Cleric / Paladin / Druid remain prepared casters. Their lists stay filtered. Prepared ids are not reused for Ranger or Bard.

### Magical Secrets

Bard Magical Secrets at 10 / 14 / 20 pick from **any class list** in the catalogue (or a custom spell), at cantrip level or a level the Bard has slots for. Wizard, Sorcerer, and Warlock SRD lists were added so this is not silently restricted to Cleric/Paladin/Druid/Ranger/Bard.

Ordinary known cap = class table − Magical Secrets that `countsTowardKnownTable`. The 20th pair is additional (`countsTowardKnownTable: false`) so the ordinary cap does not drop 18 → 16. PHB table vs feature-text conflict: the table stays 22 at 18–20; the feature grants two extra known spells at 20, for a possible 24 (18 ordinary + 6 secrets). Documented here; not silently dropped.

### Ranger 2014 (levels 1–20)

Production definition `RANGER_2014` (`src/logic/classEngine/production/ranger2014.ts`).

- Hit die d10. Saving throws Strength and Dexterity. Subclass at 3rd.
- Half-caster slots and known spells from 2nd. Wisdom spellcasting. Ranger list. No cantrips. 0 known at 1st, then 2, 3, 3, 4 … 11 at 19–20.
- Favoured Enemy at 1 / 6 / 14 (pick 1 / 2 / 3). Natural Explorer at 1 / 6 / 10 (pick 1 / 2 / 3). Recorded; advantage and travel benefits are not applied.
- Fighting Style at 2nd: Archery, Defense, Dueling, Two-Weapon Fighting only.
- Primeval Awareness, Extra Attack, Land’s Stride, Hide in Plain Sight, Vanish, Feral Senses, Foe Slayer: described. The app does not resolve sensing, attacks, or combat effects.

**Hunter** is implemented: exclusive pick-1 at 3 / 7 / 11 / 15 (Hunter’s Prey, Defensive Tactics, Multiattack, Superior Hunter’s Defense). Beast Master can be stored; it grants no automated features.

### Bard 2014 (levels 1–20)

Production definition `BARD_2014` (`src/logic/classEngine/production/bard2014.ts`).

- Hit die d8. Saving throws Dexterity and Charisma. Subclass at 3rd.
- Full-caster slots. Charisma known caster. Bard list. Rituals if known (described; `ritual` is `none` so the UI does not imply a prepare step).
- Known 4 at 1st … 14 at 10th, 18 at 14th, 22 at 18–20. Cantrips 2 / 3 / 4 at 1 / 4 / 10. One ordinary cantrip may be replaced when gaining a Bard level.
- Bardic Inspiration: Charisma modifier uses (minimum 1), d6 → d8 / d10 / d12. Long rest through 4th; Font of Inspiration flips the same resource id to short-or-long rest from 5th. The app tracks uses and die size; it does not add the die to rolls.
- Jack of All Trades: Character tab adds half proficiency (rounded down) to untrained skills from the `skill-check-bonus` mechanic — not a class-id branch.
- Song of Rest, Expertise (3rd / 10th), Countercharm, Superior Inspiration: described. Expertise options require the matching skill to be ticked first.
- Magical Secrets at 10 / 14 / 20 as above.

**College of Valor** is implemented: medium armour / shields / martial weapons (recorded), Combat Inspiration, Extra Attack at 6th, Battle Magic at 14th. Combat Inspiration and Battle Magic are not auto-resolved. College of Lore can be stored; it grants no automated features.

### Generic choice-completion and pending notifications

`src/logic/choiceCompletion.ts` reads engine `ChoiceStatus` plus known-spell / Magical Secrets / cantrip deficits. There is **no Ranger- or Bard-specific notification code**.

- **Creation:** `canCompleteCreation()` blocks on required feature choices **and** mandatory spell deficits at the starting level: ordinary cantrips, ordinary known spells, and Magical Secrets when that feature is already unlocked. Prepared-spell lists are not a creation requirement. Later-level-only choices are not asked. Required choices with no eligible options (Rogue Expertise with no skills ticked) do **not** block Finish; the modal still presents them and offers skill-proficiency ticks so the prerequisite can be met. Custom / homebrew and 2024 sheets stay unflagged.
- **Level-up:** newly unlocked required choices appear after the level is applied. The player can finish them in the modal or leave and return; selections persist. Mandatory choices cannot be silently skipped: pending remains until complete, and current-level required pending still blocks the *next* level-up (existing engine rule).
- **Character tab:** a text banner with a count, each outstanding item named, and buttons to Features or Spells. The Level Up area also states when progression requires attention. Colour is not the only signal. The banner disappears when mandatory items are done.
- Optional choices are listed but do not block. Invalid selections are listed. A choice is not flagged if that ruleset / progression never required it.

### Creation, rest, and UI

- Ranger and Bard appear as automated 2014 classes. Hunter and College of Valor are labelled automated; Beast Master and College of Lore are stored-only.
- New Ranger/Bard sheets get engine slot projection and an initial known-spell window through `createCharacter` → `migrateCharacter`.
- Spells and Combat show known lists, not prepared lists, for known casters. Magical Secrets have a separate any-list picker.
- Features reuses `ChoiceList` for every engine class.
- Creation-gate “still required” text sits next to Finish (with `role="alert"`), not only at the top of a long option list.
- Known-caster library rows use Learn / Known, not the prepared-caster Locked label.

Existing Cleric, Fighter, Rogue, Barbarian, Monk, Paladin, and Druid production definitions keep their class mechanics.

---

## 2. Architecture and data-model changes

`DATA_VERSION` remains **3**. New optional sheet fields; older backups without them parse as empty / omitted.

| Change | Where |
| --- | --- |
| `knownSpellIds`, `magicalSecretsIds`, `knownSpellSelectionOpen` | `types.ts`, validate, defaults |
| `KnownListChange` / `knownChange` | class-engine types, spellcasting view |
| Ordinary known vs Magical Secrets budget | `spellcasting.ts`, `prepare.ts` |
| `magical-secrets`, `bardic-inspiration-die`, `song-of-rest-die`, `skill-check-bonus` params | `mechanics.ts`, `scaling.ts` |
| Ranger / Bard / Wizard / Sorcerer / Warlock SRD lists | `spellLibrary.ts` + JSON |
| `choiceCompletion.ts` | creation gate + pending summary |
| `ChoiceList` / `PendingChoicesBanner` / `CreationSpellChoices` | Features, creation, Character, level-up |
| `LevelUpApply.knownLearn` / `knownReplace` | progression dispatcher |

Usage still lives only in `classResourceUsage`. Maximums and recharge come from the class definition.

---

## 3. Limitations and deferred mechanics

- Primeval Awareness, Foe Slayer, Hide in Plain Sight, Vanish, Feral Senses, Land’s Stride, Combat Inspiration, Battle Magic, Countercharm, and Song of Rest extra hit points are described, not auto-resolved.
- Fighting Style and Favoured Enemy / terrain bonuses are recorded; attack and AC math are not applied automatically.
- Beast Master and College of Lore remain stored-only.
- Remaining 2014 classes (Sorcerer, Warlock, Wizard) are still `none`. Their SRD lists exist only so Magical Secrets can pick from any class list.
- 2024 classes are not implemented.
- Known-spell and cantrip fill at creation uses the same `applyPreparedCantrip` / `applyKnownSpell` / `applyMagicalSecret` path as the Spells tab. A Bard cannot be saved until those counts are filled. The pending banner after creation only lists what is still outstanding.
- PHB Bard table vs Magical Secrets at 20: ordinary cap stays 18 from 19→20; the extra pair is additional secrets.
- Live `applyShortRest` / `applyLongRest` without the dispatcher still do not restore engine `classResourceUsage`. The app path uses `applyCharacterRest`.

---

## 3a. Creation-gate correction

The first 2.7C commit gated creation on engine feature choices only. Bard cantrips and known spells could remain outstanding after save. The correction extends `canCompleteCreation()` to the same spell deficits the pending banner already used, presents those picks in the existing creation modal via `applyPreparedCantrip` / `applyKnownSpell` / `applyMagicalSecret`, and keeps prepared-caster daily lists out of the gate.

## 4. Checks

| Check | Result |
| --- | --- |
| `npm test` | **419/419** passed |
| `npm run lint` | pass |
| `npm run build` (`tsc -b && vite build`) | pass |
| `npx cap sync android` | pass |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |

No physical Android device in this environment. `DATA_VERSION` remains 3. `APP_VERSION` remains `1.2.0`.

---

## 5. Tests added or updated

Independent Ranger and Bard production tests cover 1–20 unlock, distinct known tables, Hunter / Valor, Magical Secrets any-list, Bardic Inspiration recharge flip, Jack of All Trades, creation, level-up known-learn, rest, backup round-trip, and Adrik isolation.

Generic `choiceCompletion.test.ts`: level-1 Bard blocked on cantrips and known spells; level-1 Cleric blocked on cantrips; Ranger still gated on Favoured Enemy / Natural Explorer with no known-spell requirement at 1; Bard 10 blocked on Magical Secrets; Paladin not blocked by empty prepared lists; completed creation spells survive parse/restore; Rogue Expertise is not an impossible gate; existing classes and custom/2024 unflagged.

Regression: Cleric / Fighter / Rogue / Barbarian / Monk / Paladin / Druid registry, Adrik, class-list isolation, both-ruleset creation, unsupported classes/subclasses. Existing tests were not weakened. Production registry expectation now includes `bard` and `ranger`.
