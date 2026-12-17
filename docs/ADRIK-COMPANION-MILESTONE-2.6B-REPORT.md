# Adrik Companion — Milestone 2.6B report

Production 2014 PHB Barbarian (Path of the Berserker) and Monk (Way of the Open Hand) through the existing class engine. Shared Unarmoured Defence AC. No 2024 classes. No multiclassing. No spellcasting expansion.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `d619439` (Milestone 2.6A SHA pointer) |
| Implementation commit | `COMMIT_HASH` |

---

## 1. What shipped

### Barbarian 2014 (levels 1–20)

Production definition `BARBARIAN_2014` (`src/logic/classEngine/production/barbarian2014.ts`).

- Hit die d12. Saving throws Strength and Constitution.
- Light and medium armour, shields, simple and martial weapons. Skills remain ticks on the Character tab.
- Rage uses: 2 / 3 / 4 / 5 / 6 at 1 / 3 / 6 / 12 / 17. Long rest. **Unlimited at 20** (`ResourceMaxSpec` `{ kind: 'unlimited' }`). Not a 99-use pool; Features and Combat show “Unlimited” and do not draw pips.
- Rage damage +2 / +3 / +4 at 1 / 9 / 16, shown by the shared scaling readout.
- Unarmoured Defence: 10 + Dexterity + Constitution while not wearing armour. Shields still add.
- Reckless Attack, Danger Sense, Extra Attack, Fast Movement, Feral Instinct, Brutal Critical (1/2/3 extra dice at 9/13/17), Relentless Rage, Persistent Rage, Indomitable Might, Primal Champion.
- ASI at 4, 8, 12, 16, 19. Subclass at 3rd: Primal Path.

**Path of the Berserker** is implemented: Frenzy, Mindless Rage, Intimidating Presence, Retaliation. Path of the Totem Warrior remains visible as unsupported.

Combat effects (resistance, Reckless advantage, Brutal Critical dice, Relentless Rage save, Frenzy exhaustion, Intimidating Presence, Retaliation) are described, not executed.

### Monk 2014 (levels 1–20)

Production definition `MONK_2014` (`src/logic/classEngine/production/monk2014.ts`).

- Hit die d8. Saving throws Strength and Dexterity.
- Simple weapons and shortswords. Skills remain ticks on the Character tab.
- Martial Arts die d4 / d6 / d8 / d10 at 1 / 5 / 11 / 17.
- Ki pool equal to Monk level from 2nd level. Short or long rest. One pool; Flurry, Patient Defense, Step of the Wind, Stunning Strike, Empty Body, and Quivering Palm spend from it.
- Unarmoured Defence: 10 + Dexterity + Wisdom while not wearing armour **and not wielding a shield**.
- Unarmoured Movement +10 / +15 / +20 / +25 / +30 at 2 / 6 / 10 / 14 / 18 (displayed; Speed is not changed automatically). Vertical surfaces and liquids at 9th.
- Extra Attack, Stunning Strike, Ki-Empowered Strikes, Evasion, Stillness of Mind, Purity of Body, Diamond Soul, Empty Body, Perfect Self.
- Also granted as complete 1–20: Deflect Missiles, Slow Fall, Tongue of the Sun and Moon, Timeless Body.
- ASI at 4, 8, 12, 16, 19. Subclass at 3rd: Monastic Tradition.

**Way of the Open Hand** is implemented: Open Hand Technique (prone / push / no reactions described; not auto-resolved), Wholeness of Body (1/long rest), Tranquility, Quivering Palm. Way of Shadow and Way of the Four Elements remain visible as unsupported.

### Shared Unarmoured Defence

`unarmoured-defence` mechanic `abilities` drive extra modifiers. Dexterity stays in the unarmoured 10 + Dex base. Constitution or Wisdom is added only when no armour is equipped. Optional `withShield: false` drops those extras while a shield is equipped (Monk). Barbarian keeps the shield bonus. Manual `overrides.ac` remains authoritative. No class-name AC branches. Existing leather / plate / shield math is unchanged.

Call path: `unarmouredDefenceContributions` → `calculatedEquipmentAc(..., extras)` via `characterEquipmentAc` / `characterEffectiveAc`. Combat AC and Character-tab gear AC use that path.

### Scaling display

`scalingReadoutsFromFeatures` reads declared mechanic tables. Used for Rage damage, Martial Arts die, Unarmoured Movement, Sneak Attack dice, and Destroy Undead CR. Battle Master superiority die size stays on its existing panel (Fighter definition not edited).

### Integration

Dispatcher `engine` | `none`. Resources live in `classResourceUsage`. Rests go through `applyCharacterRest`. Creation lists mark Barbarian / Berserker and Monk / Open Hand as automated. Backup / restore round-trips Rage and Ki used counts. `DATA_VERSION` remains 3.

---

## 2. Files

| Area | Files |
| --- | --- |
| Engine types / resources | `types.ts` (`unlimited` max, `maxLevel`, `ClassResourceView.unlimited`), `resources.ts` |
| Mechanics | `mechanics.ts` (`martial-arts-die`, `unarmoured-movement`) |
| Shared helpers | `tables.ts`, `scaling.ts`, `unarmouredDefence.ts` |
| Production definitions | `barbarian2014.ts`, `monk2014.ts`, `production/index.ts` |
| Catalog | `src/data/classCatalog.ts` |
| AC | `calculations.ts`, `classAutomation.ts`, `useCharacter.ts` |
| UI | `FeaturesScreen.tsx`, `CombatScreen.tsx` |
| Tests | `barbarian2014.test.ts`, `monk2014.test.ts`, catalog/creation/dispatcher/Cleric registry, `calculations.test.ts` |
| Docs | this report, `PROJECT_STATUS.md` |

Adrik-table was not modified. Cleric, Fighter, and Rogue production definitions were not edited.

---

## 3. Tests

Covered:

- Barbarian 1–20 unlock, Berserker features, Totem stored-only
- Rage maximums, long-rest recovery, unlimited Rage at 20 (not 99)
- Monk 1–20 unlock, Open Hand features and described combat options, Shadow stored-only
- Ki = level from 2nd, short-rest recovery, Wholeness of Body long rest
- Martial Arts die progression
- Barbarian UD with/without armour and shield; Monk UD with/without armour and shield
- Manual AC overrides; Adrik confirmed AC 18 and breastplate 16
- Character creation and subclass selection at 3
- Save / reopen / backup restore
- Registry: five production 2014 classes. Wizard and 2024 remain `none`. Cleric / Fighter / Rogue regression suite still green.

---

## 4. Checks

| Check | Result |
| --- | --- |
| `npm test` | **355/355** passed |
| `npm run lint` | pass |
| `npm run build` (`tsc -b && vite build`) | pass |
| `npx cap sync android` | pass (3 plugins: app, filesystem, keyboard) |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |

No physical Android device in this environment. `DATA_VERSION` remains 3. `APP_VERSION` remains `1.2.0`.

---

## 5. Known limitations

- Fast Movement, Unarmoured Movement, and Primal Champion ability-score increases are displayed. Speed and ability scores are not written automatically.
- Diamond Soul does not tick saving throws on the Character tab.
- Rage resistance, Reckless Attack, Brutal Critical extra dice, Relentless Rage, Frenzy exhaustion, Intimidating Presence, Retaliation, Stunning Strike, Open Hand Technique, Quivering Palm, Empty Body, and Perfect Self ki restore are not auto-resolved.
- Open Hand Technique is a description of three options, not a per-hit picker.
- Live `applyShortRest` / `applyLongRest` without the dispatcher still do not restore engine `classResourceUsage`. The app path uses `applyCharacterRest`.
- Totem Warrior, Way of Shadow, and Way of the Four Elements remain stored-only.
- Remaining 2014 classes (Bard, Druid, Paladin, Ranger, Sorcerer, Warlock, Wizard) are still `none`.
