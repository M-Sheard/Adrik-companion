# Adrik Companion — Milestone 2.5 report

2014 PHB Fighter and Rogue as production class-engine definitions, wired through the existing dispatcher. 2014 Cleric behaviour is unchanged. No 2024 versions. No multiclassing.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `172f104` (Milestone 2.4E docs SHA) |
| Implementation commit | *(filled after push)* |

---

## 1. What shipped

### Fighter 2014 (levels 1–20)

Production definition `FIGHTER_2014` (`src/logic/classEngine/production/fighter2014.ts`).

- Hit die d10. Saving throws Strength and Constitution.
- Armour (all), shields, simple and martial weapons. Skills remain ticks on the Character tab.
- Fighting Style (pick 1): Archery, Defense, Dueling, Great Weapon Fighting, Protection, Two-Weapon Fighting.
- Second Wind (1/short or long rest).
- Action Surge (1 use at 2nd, 2 at 17th; short or long rest; once per turn is table text).
- Extra Attack at 5th, three attacks at 11th, four at 20th.
- Indomitable (1 at 9th, 2 at 13th, 3 at 17th; long rest).
- ASI at 4, 6, 8, 12, 14, 16, 19.
- Subclass at 3rd: Martial Archetype.

**Battle Master** is implemented: Combat Superiority, superiority dice 4/5/6 at 3/7/15, die size d8/d10/d12 at 3/10/18, maneuver known-count 3/5/7/9 at 3/7/10/15, Student of War artisan-tool choice, Know Your Enemy, Relentless. Champion and Eldritch Knight can be stored; they grant no engine features.

### Rogue 2014 (levels 1–20)

Production definition `ROGUE_2014` (`src/logic/classEngine/production/rogue2014.ts`).

- Hit die d8. Saving throws Dexterity and Intelligence.
- Light armour, simple weapons, hand crossbows, longswords, rapiers, shortswords, thieves’ tools. Skills remain ticks on the Character tab.
- Expertise at 1st (2) and 6th (4). Skill options require the matching Character-tab proficiency; thieves’ tools is always eligible.
- Sneak Attack 1d6–10d6 on odd levels. Displayed, not rolled.
- Thieves’ Cant, Cunning Action, Uncanny Dodge, Evasion, Reliable Talent, Blindsense, Slippery Mind, Elusive, Stroke of Luck (1/short or long rest at 20th).
- ASI at 4, 8, 10, 12, 16, 19.
- Subclass at 3rd: Roguish Archetype.

**Thief** is implemented: Fast Hands, Second-Story Work, Supreme Sneak, Use Magic Device, Thief’s Reflexes. Assassin can be stored. Arcane Trickster is stored only; spellcasting is out of scope.

### Integration

Both classes use `resolveClassAutomation` → `engine`. Creation, `classes[]`, level-up, Features (including required-choice buttons), resource pips, short/long rest, character sheet skill bonuses for Expertise, backup/restore, and the library store are the existing paths.

`CharacterRecord.ruleset` remains the sole ruleset authority. Resource usage stays in `classResourceUsage`. Maximums and recharge come from definitions plus class level.

---

## 2. Architecture decisions

Necessary engine extensions, not class-specific workarounds:

| Change | Why |
| --- | --- |
| `ChoiceDefinition.pickByMinLevel` | Expertise and Battle Master maneuvers grow a single known list. `pick` is still the floor. |
| `ChoiceRequirement` `skill-proficiency` | Expertise may only choose skills the sheet is proficient in. |
| `ChoiceOption.description` | Fighting Style, maneuvers, and Expertise need readable option text in Features. |
| `ChoiceStatus.options` | Features can render option buttons without looking up the definition ad hoc. |
| Level-up **blocking** choices are those already required at the **current** level. Choices that unlock at the destination level are `upcomingRequiredChoices` (informational). | Subclass at 3, growing pick tables, and Student of War cannot be completed before the character reaches the granting level (`selectSubclass` already refuses before `subclassLevel`). Checking the destination level deadlocked Fighter/Rogue created at 1. Cleric subclass at 1 is unchanged: domain is already required at 1, so 1→2 still blocks. |
| Legacy Channel/Flare migration copies dedicated `used` only when those resource ids exist on the definition | Fighters and Rogues must not receive `cleric-channel-divinity` keys in `classResourceUsage`. |

Mechanics that the app cannot honestly execute (maneuver rolls, Second Wind healing, Defense +1 AC, Relentless at initiative, Thief’s Reflexes, Sneak Attack attack rolls) are **displayed** with usage text. Resource pips track uses only.

Expertise doubles proficiency on the Character tab when a selected choice option id matches a skill id. Fighting Style and maneuver ids do not overlap the skill list.

---

## 3. What was not done (in scope, declared)

| Item | Status |
| --- | --- |
| Arcane Trickster | Stored only. Needs spellcasting support; deferred as agreed. |
| Champion, Eldritch Knight, Assassin | Named, `implemented: false`, empty feature lists. |
| 2024 Fighter / Rogue | Not added. |
| Multiclassing | Not added. `classes[]` remains a single live class for automation. |
| Automatic Second Wind HP, Defense AC, maneuver dice, Sneak Attack rolls | Displayed, not executed. |
| PHB “replace one maneuver when you learn new ones” as a hard cap | The sheet lets you update the known list up to the current cap (deselect then select). Feature text states the table rule. |
| Saving-throw ticks (including Slippery Mind Wisdom) | Still Character-tab ticks, same as Cleric. |
| Guided character creator | Skills and tools are not a separate creation wizard. |

---

## 4. Files and systems changed

| Area | Files |
| --- | --- |
| Engine types / resolve / progression | `src/logic/classEngine/types.ts`, `resolve.ts`, `progression.ts`, `index.ts` |
| Production definitions | `fighter2014.ts`, `rogue2014.ts`, `production/index.ts` |
| Catalog | `src/data/classCatalog.ts` |
| Dispatcher | `src/logic/classAutomation.ts` (registry, rest migration gate, upcoming choices) |
| Sheet math | `src/logic/calculations.ts` (`hasSkillExpertise` / `skillBonus`) |
| UI | `src/screens/FeaturesScreen.tsx` (generic choice buttons, Sneak Attack / superiority die panels), `src/screens/CharacterScreen.tsx` (upcoming-choice note, expertise label) |
| Tests | `fighter2014.test.ts`, `rogue2014.test.ts`, Cleric registry, dispatcher, fixtures, `classEngine.test.ts` |
| Docs | this report, `PROJECT_STATUS.md` |

Adrik-table was not modified.

---

## 5. Checks

| Check | Result |
| --- | --- |
| `npm test` | **316/316** passed |
| `npm run lint` | pass |
| `npm run build` (`tsc -b && vite build`) | pass |
| `npx cap sync android` | pass (3 plugins: app, filesystem, keyboard) |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** (`android/app/build/outputs/apk/debug/app-debug.apk`) |

No physical Android device in this environment. Existing Cleric 1–20, Light Domain, Adrik backup, and `none` (Barbarian, Wizard, 2024 Cleric) tests still pass. Old character records keep `DATA_VERSION` 3; no schema bump.

---

## 6. Remaining limitations

- Features still uses the existing five-tab layout. Choice lists (especially 16 maneuvers and 18 skills) are long button stacks, not a redesigned picker.
- `hasSkillExpertise` treats any primary-class choice option whose id is a skill id as Expertise. Safe for the current production options; a future choice that reused a skill id would need a dedicated mechanic.
- Live `applyShortRest` / `applyLongRest` without the dispatcher still do not restore engine `classResourceUsage`. The app path uses `applyCharacterRest`, which does.
- Dedicated `channelDivinity` / `wardingFlare` fields remain on the schema for older Cleric backups.
