# Adrik Companion — Milestone 2.4C-B report

Spellcasting engine foundations. **Implementation complete.** 2024 Cleric has not been implemented. The live 2014 Adrik path is unchanged except the documented cantrip fail-open (`99` → `0` for unsupported classes). Adrik-table was not modified. Do not start 2.4D until this note is reviewed.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Parent | [2.4C-A](ADRIK-COMPANION-MILESTONE-2.4C-A-SPELLCASTING-ARCHITECTURE-REPORT.md), [A2](ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md), [A3](ADRIK-COMPANION-MILESTONE-2.4C-A3-SPELL-SELECTION-POLICY.md) |
| Implementation commit | *(recorded after this commit)* |

---

## 1. What was implemented

The 2.4B engine now has a declarative, ruleset-aware spellcasting model. It is **not** wired into live level-up, rest, or the Spells screen.

| Module | Role |
| --- | --- |
| `types.ts` | `SpellCollection`, `PreparationLimit`, `PreparationChange` replace mixed `PreparedModel` |
| `slotTables.ts` | Authoritative ordinary-slot and Pact Magic registries. Tables carry a ruleset. |
| `definition.ts` | `engineReadiness` validates table ids, leftover row slot columns, cantrip/prepared coverage, and one-directional `preparationChange` |
| `spellcasting.ts` | Registry snapshots, prepared-cap dispatcher, `spellcastingView`, usage projection helper |
| `api.ts` | Public `spellcastingView(subject, definition, atLevel?)` behind `matchEngineSubject` + readiness |
| `fixtures.ts` | 2014/2024-shaped caster fixtures. Still `origin: 'architecture-fixture'`. Not catalog fill. |
| `spellbook.ts` | Live `cantripLimit` unsupported fallback is **0**, not 99 |

No new `CharacterState` fields. `DATA_VERSION` remains 3. Production `classCatalog.ts` is unchanged.

---

## 2. Architecture

Concerns stay independent. No class-name switches in generic calculation.

| Concern | Field |
| --- | --- |
| Where spells come from | `collection`: `class-list` \| `known` \| `spellbook` \| `none` |
| How many may be prepared | `preparation`: `none` \| `table` \| `ability-plus-level` (full or halved class level, `minimum`) |
| Prepared-spell replacement | `preparationChange`: `none` \| `replace` (`trigger`, `quantity`) |
| Ordinary slots | `slotProgression` + `slotTableId` → registry |
| Pact Magic | `slotProgression: 'pact'` + `pactTableId` → separate registry |
| Cantrips | `cantrips: 'table' \| 'none'` + row `cantripsKnown` |

`{ kind: 'none' }` on `preparationChange` means this policy governs **no replacement**. It does not mean the class cannot prepare. If `preparation.kind === 'none'`, a non-`none` replacement policy fails readiness. A prepared class may use `none` or `replace`. Known-list replacement is not this field.

Slot maximums are looked up from named tables (`full-caster-2014`, `full-caster-2024`, `half-caster-2014`, `half-caster-2024`, `third-caster-2014`, `pact-2014`, `pact-2024`). A leftover `ClassLevelRow.spellSlots` / pact column fails readiness. A 2024 definition cannot load a 2014 table id.

`spellcastingView` is a read model: ability, DC/attack (definition ability, sheet numeric overrides), cantrip limit, prepared limit, ordinary prepared count (always-prepared grants excluded), slot maxes (length 9) or pact `{ slotLevel, count }`, collection and replacement policy, issues (over-cap, leftover ids). Derived maxes are not written to the sheet. `applyEngineProgression` still does not write `spellSlots`.

Live `togglePrepared` and `applyLongRest` are unchanged. Replacement budgets are not enforced.

---

## 3. Live Adrik 2014

Preserved:

- Prepared cap **9** at level 5, Wis 18 (`preparedSpellLimit`)
- Slots 4 / 3 / 2; 5→6 third-level 3 (`CLERIC_SLOTS` / `applyLevelUp`)
- Cantrips **4** at level 5 (3 known, 4th allowed, 5th blocked)
- Empty `preparedSpellIds`; Light Domain unlocks; dedicated Channel / Flare
- `DATA_VERSION` 3

The only live helper change is `cantripLimit`: classes and rulesets with no 2014 cantrip table now return **0** instead of 99. Adrik is 2014 Cleric and still hits `CANTRIPS_AT_2014`.

---

## 4. Tests

Full suite: **228/228**. Lint pass. Build pass.

Focused (`src/logic/classEngine/spellcasting.test.ts` + cantrip cases in `spellbook.test.ts`): **35/35**, including:

- 2014 Cleric cap 9 vs 2024 Cleric table 4 at Wis 18
- 2014 Paladin halved-level cap 5 vs 2014 Ranger `preparation: none` vs 2024 Paladin table 2
- Replace-any (2024 Cleric) vs replace-one long rest (2024 Paladin) vs replace-one class level (2024 Bard) vs none (2014 Ranger)
- `preparation: none` + `replace` refused; prepared + `preparationChange: none` keeps the cap
- Spellbook collection vs Int + level cap; 2024 Wizard prepared column ≠ 2024 Cleric
- Pact snapshot `spellSlots: null`; third-caster first slots at 3; always-prepared excluded from count
- Adrik cantrip 4; Paladin/Fighter/2024 cantrip 0; missing table id fails safely
- Engine apply still leaves Wizard `spellSlots[1].max` at 0

---

## 5. Deferred (not 2.4C-B)

- 2024 Cleric production class and Life Domain
- Wiring `spellcastingView` into Spells / Combat / level-up / rest
- Live Long Rest or level-up replacement budgets; `selectPrepared`
- `knownSpellIds`, `spellbookIds`, pact usage persistence
- Known-list `{ replaceOnClassLevel: 1 }` (2014 Bard/Ranger)
- Multiclass slot combiner; subclass-attached third-caster overlay
- Spells screen redesign

*End of Milestone 2.4C-B. Stop for review. Do not begin 2.4D.*
