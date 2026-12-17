# Adrik Companion — Milestone 2.7B report

Production 2014 PHB Paladin (Oath of Devotion) and Druid (Circle of the Land) through the existing class engine, plus class-specific spell lists. No 2024 classes. No multiclassing. No generic scripting. No storage rewrite.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `e56e9de` (Milestone 2.7A SHA pointer) |
| Implementation commit | see git `main` after push |

---

## 1. What shipped

### Shared spell-list infrastructure

`allLibrarySpells(state, listId)` now returns that class list plus custom spells. Omitting `listId` returns custom spells only — never the Cleric SRD dump.

- Paladin, Druid, and Cleric lists live in separate JSON (`srdPaladinSpells.json`, `srdDruidSpells.json`, `srdClericSpells.json`).
- Oath/circle spells that are not on the class list are in `srdGrantSpells.json` and still display via `resolveSpell`.
- Ordinary prepare/cantrip picks must be on the selected class list or custom. Always-prepared grants are excluded from the ordinary cap.
- Half-caster slot table `half-caster-2014` is production.

### Paladin 2014 (levels 1–20)

Production definition `PALADIN_2014` (`src/logic/classEngine/production/paladin2014.ts`).

- Hit die d10. Saving throws Wisdom and Charisma. Subclass at 3rd.
- Half-caster slots from 2nd. Charisma spellcasting. Prepared cap: Charisma modifier + half Paladin level, rounded down, minimum 1.
- 2014 preparation is replace-all after a long rest, not 2024 replace-one.
- Paladins have no cantrips.
- Lay on Hands: Paladin level × 5, long rest, pool UI (not one pip per hit point).
- Divine Sense: 1 + Charisma modifier, long rest.
- Channel Divinity: 1 use from 3rd, short or long rest, canonical `classResourceUsage`.
- Fighting Style at 2nd: Defense, Dueling, Great Weapon Fighting, Protection only (shared 2014 style catalog with Fighter).
- Cleansing Touch at 14th: Charisma modifier uses, minimum 1, long rest.
- Divine Smite, Improved Divine Smite, auras, Divine Health, Extra Attack: described in Features/Combat. The app does not roll smite damage or apply aura bonuses.

**Oath of Devotion** is implemented: oath spells always prepared, Sacred Weapon, Turn the Unholy, Aura of Devotion (30 ft at 18th), Purity of Spirit, Holy Nimbus 1/long rest. Oath of the Ancients and Oath of Vengeance can be stored; they grant no automated features.

### Druid 2014 (levels 1–20)

Production definition `DRUID_2014` (`src/logic/classEngine/production/druid2014.ts`).

- Hit die d8. Saving throws Intelligence and Wisdom. Subclass at 2nd.
- Full-caster slots. Wisdom spellcasting. Prepared cap: Wisdom modifier + Druid level, minimum 1.
- 2014 preparation is replace-all after a long rest. Rituals if prepared.
- Cantrips 2 / 3 / 4 at 1 / 4 / 10. One ordinary cantrip may be replaced when gaining a Druid level (same lock workflow as Cleric).
- Wild Shape: 2 uses from 2nd, short or long rest. **Unlimited at 20** (not a numbered pool). CR and swim/fly limits are shown as text. The app does not validate or manage beast forms.
- Druidic, Timeless Body, Beast Spells, Archdruid: described.

**Circle of the Land** is implemented: bonus cantrip, land choice, circle spells always prepared from 3rd/5th/7th/9th, Natural Recovery (short rest, combined slot level ≤ ceil(Druid level / 2), no 6th+, 1/long rest), Land’s Stride, Nature’s Ward, Nature’s Sanctuary. Circle of the Moon can be stored; it grants no automated features.

### Creation, rest, and UI

- Paladin and Druid appear as automated 2014 classes. Subclass is required at 3 (Paladin) and 2 (Druid). Unsupported oaths/circles stay labelled not automated.
- New Paladin/Druid characters get engine slot projection and an initial preparation window through `createCharacter` → `migrateCharacter`.
- Features and Combat use `ClassResourceControl`: pips, Lay on Hands pool spend/restore amounts, Wild Shape unlimited, Natural Recovery slot picker.
- Spells tab filters by `listId`. Combat prepared counts use the engine cap (Paladin halved math).
- Level-up preview no longer shows Destroy Undead on non-Clerics.

Adrik-table was not modified. Existing Cleric, Fighter, Rogue, Barbarian, and Monk production definitions keep their class mechanics. Fighter Fighting Style options now share the 2014 style catalog (same six options as before).

---

## 2. Architecture and data-model changes

`DATA_VERSION` remains **3**. No new sheet fields.

| Change | Where |
| --- | --- |
| `ResourceMaxSpec` `class-level-times` and ability-mod `bonus` | `types.ts`, `resources.ts` |
| `ResourceDefinition.presentation` `'pips' \| 'pool'` | types / resource views |
| `spendClassResource` / `restoreClassResource` optional `amount` | resources, dispatcher, `useCharacter` |
| `ChoiceOption.alwaysPreparedSpells` / `grantedCantrips` | resolve into always-prepared / bonus cantrips |
| `half-caster-2014` origin `production` | `slotTables.ts` |
| `applyNaturalRecovery` | `slotRecovery.ts` — dedicated, not a generic script |
| `wild-shape` mechanic (display only) | `mechanics.ts`, `scaling.ts` |
| Class lists in spell library | `spellLibrary.ts` + SRD JSON |
| Shared Fighting Style catalog | `fightingStyles2014.ts` |

Usage still lives only in `classResourceUsage`. Maximums and recharge come from the class definition.

---

## 3. Limitations and deferred mechanics

- Divine Smite, auras, Sacred Weapon, Turn the Unholy, Holy Nimbus, Cleansing Touch, Wild Shape forms, Land’s Stride, Nature’s Ward, and Nature’s Sanctuary are described, not auto-resolved.
- No beast-form database. Wild Shape tracks uses, recharge, and CR/movement text only.
- Ancients, Vengeance, and Circle of the Moon remain stored-only.
- Remaining 2014 classes (Bard, Ranger, Sorcerer, Warlock, Wizard) are still `none`.
- 2024 Paladin replace-one preparation is not implemented.
- Paladin Fighting Style AC/damage bonuses are not applied automatically.
- Natural Recovery is Circle of the Land only; it is not a generic slot-restore script.
- Live `applyShortRest` / `applyLongRest` without the dispatcher still do not restore engine `classResourceUsage`. The app path uses `applyCharacterRest`.
- Druid cantrip replacement on level-up uses the existing Cleric lock workflow (`replaceCantripOnLevelUp: true`). Strict PHB Druid text does not require that lock; the engine reuses the one replacement-on-level path.

---

## 4. Checks

| Check | Result |
| --- | --- |
| `npm test` | **383/383** passed |
| `npm run lint` | pass |
| `npm run build` (`tsc -b && vite build`) | pass |
| `npx cap sync android` | pass (3 plugins: app, filesystem, keyboard) |
| `./gradlew assembleDebug` | **BUILD SUCCESSFUL** |

No physical Android device in this environment. `DATA_VERSION` remains 3. `APP_VERSION` remains `1.2.0`.

---

## 5. Tests added or updated

Independent Paladin and Druid production tests cover 1–20 unlock, slot tables, preparation caps and replace-all, oath/circle spells, Lay on Hands / Divine Sense / Channel Divinity, Fighting Style subset, Wild Shape unlimited at 20, Natural Recovery budget and 6th-slot refusal, creation, level-up, rest, and backup round-trip.

Regression: Cleric / Fighter / Rogue / Barbarian / Monk registry, Adrik, class-list isolation, custom spells, both-ruleset creation, unsupported classes/subclasses, rest persistence. Existing tests were not weakened.
