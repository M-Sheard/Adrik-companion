# Adrik Companion — Milestone 2.4C-A3 spell selection policy

Investigation only. **No application code, tests, character data, or Adrik-table changes.** Closes one gap in [2.4C-A2](ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md): when, and how many, ordinary prepared spells may be changed. **A3a:** `PreparationChange` is replacement only; it does not decide whether a class prepares. Do not start 2.4C-B until this note is reviewed.

Rules reference for 2024 rows: **SRD 5.2.1**, “Gaining Spells / Spell Preparation by Class” and the class Spellcasting features.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Parent | [2.4C-A2](ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md) |
| Investigation commit | `ebea033` |
| A3a correction | `295ed8c` |

---

## 1. The gap

A2 already splits:

| Concern | Field |
| --- | --- |
| Where spells come from | `collection` |
| How many may be prepared | `preparation` |
| Slot maximums | `slotProgression` + registry |

It does not say **when** the prepared list may be rewritten, or **how many** existing picks may be swapped. 2024 SRD 5.2.1 does not use one rule for every class-list caster:

- Cleric / Wizard (and Druid): replace **any** after a Long Rest
- Paladin / Ranger: replace **one** after a Long Rest
- Bard / Sorcerer / Warlock: replace **one** when gaining a class level

A class-list collection must not imply free repreparation. Paladin and Cleric can share `collection: class-list` and still differ here.

Keep four ideas distinct:

1. **Acquisition** — the cap grew, or the book gained spells; the player **adds** until they match the cap (or copies into a spellbook).
2. **Preparation count** — `preparation` from A2. This is what decides whether a prepared list exists.
3. **Prepared-spell replacement** — this note (`PreparationChange`). Swapping spells **already** on the prepared list. It does not decide whether the class prepares.
4. **Known-spell replacement** — swapping ids on a known list. Separate field later. Never `PreparationChange`.

Whether a character has a preparation workflow is `preparation.kind !== 'none'`. `PreparationChange` only says whether, when, and how many **existing prepared** spells may be replaced.

---

## 2. Recommended policy

A fourth declarative field on engine `SpellcastingDefinition`. Not a script. Not folded into `preparation` or `collection`.

```ts
type PreparationChange =
  | { kind: 'none' }
  | {
      kind: 'replace'
      trigger: 'long-rest' | 'class-level'
      quantity: 'all' | 1
    }
```

| `kind` | Meaning |
| --- | --- |
| `none` | This policy does **not** govern a replacement operation. It does **not** mean the character cannot have prepared spells. Fill-to-cap and a prepared list still follow `preparation`. |
| `replace` | After `trigger`, the player may replace up to `quantity` ordinary prepared spells (still from the collection, still at/under cap). |

`quantity: 'all'` means any number of existing picks, including a full rewrite. `quantity: 1` means at most one swap per trigger.

Always-prepared grants are never in this budget. Cantrip replacement stays on the existing `replaceCantripOnLevelUp` flag, not this field.

### 2.0 Validation (one-directional)

`preparation` and `preparationChange` are not required to match.

| `preparation.kind` | Allowed `preparationChange` |
| --- | --- |
| `'none'` | `'none'` only. A `replace` policy is invalid: there is no prepared list to swap. |
| `'table'` or `'ability-plus-level'` | `'none'` **or** `'replace'`. Replacement is optional. Absence of replacement does not remove the prepare workflow. |

Do **not** fail readiness merely because one field is `'none'` and the other is not, except the first row: no-preparation plus a replacement policy is a contradiction.

A prepared class with `{ kind: 'none' }` replacement still prepares up to its cap and still fill-to-cap when the cap grows. It simply has no rest/level **swap** of existing picks.

### 2.1 Acquisition is not this policy

When `preparation` is `table` or `ability-plus-level` and the cap **increases**, the player may **add** spells until `ordinaryPreparedCount === cap`. That is fill-to-cap on level-up. It is not a replace. 2024 Paladin going 6→7 prepared on the table adds one spell at level-up; the “replace one after Long Rest” rule is separate and does not fire just because the cap grew.

Fill-to-cap is implied by `preparation.kind !== 'none'` plus a rising cap. Do not encode it again on `PreparationChange`.

Spellbook **learning** (2014 Wizard: two spells into the book on a class level) is collection acquisition, not preparation-change. Leave it to a later Wizard slice.

### 2.2 Known-list replacement is not this policy

2014 Bard / Ranger: `collection: known`, `preparation: none`. Then `preparationChange` **must** be `{ kind: 'none' }` (validation §2.0). That only means there is no **prepared-spell** replacement. It is not the known-list replace-one-on-level rule.

They still typically replace **one known spell when gaining a class level**. That mutates `knownSpellIds` (future field), not `preparedSpellIds`. Record it later as a small known-list rule if needed, for example `{ replaceOnClassLevel: 1 }`. Do not reuse `PreparationChange` for it.

### 2.3 What later workflows consume

**Long rest (when wired, not 2.4C-B live `applyLongRest`):** if `trigger === 'long-rest'`, open a change **budget** of `quantity` (`all` or `1`) until the next rest or until spent. `selectPrepared` that swaps an existing id consumes 1, or is free under `'all'`. Adding to fill a cap that did not just increase is not allowed. Live 2014 Cleric `togglePrepared` stays unrestricted until a later wiring milestone.

**Class-level apply (engine, when wired):** (1) if the prepared cap rose, allow add-only fill-to-cap; (2) if `trigger === 'class-level'`, open a replace budget of `quantity` for that level-up. 2024 Bard: fill-to-cap **and** replace-one on the same level-up. 2024 Cleric: fill-to-cap only; replace-any waits for Long Rest.

**Engine `selectPrepared` (later):** if `preparation.kind === 'none'`, there is no prepared list — do not write `preparedSpellIds`. If preparation exists and `preparationChange.kind === 'none'`, allow fill-to-cap (and initial fill) only; refuse swapping an existing prepared id through this policy. If `kind === 'replace'`, refuse swaps that have no budget; fill-to-cap after a cap increase does not spend the replace budget.

No class-name branches: read `preparation` and `preparationChange` off the definition.

---

## 3. Examples

SRD 5.2.1 Spell Preparation by Class for 2024 rows. Collection and preparation from A2, restated so the four columns sit together.

| Class | Ruleset | Collection | Preparation | **Selection policy** |
| --- | --- | --- | --- | --- |
| Cleric | 2024 | class-list | table | `{ kind: 'replace', trigger: 'long-rest', quantity: 'all' }` |
| Wizard | 2024 | spellbook | table | `{ kind: 'replace', trigger: 'long-rest', quantity: 'all' }` (replacements from the **book**) |
| Bard | 2024 | class-list | table | `{ kind: 'replace', trigger: 'class-level', quantity: 1 }` |
| Sorcerer | 2024 | class-list | table | `{ kind: 'replace', trigger: 'class-level', quantity: 1 }` |
| Warlock | 2024 | class-list | table | `{ kind: 'replace', trigger: 'class-level', quantity: 1 }` (pact slots unchanged) |
| Paladin | 2024 | class-list | table | `{ kind: 'replace', trigger: 'long-rest', quantity: 1 }` |
| Ranger | 2024 | class-list | table | `{ kind: 'replace', trigger: 'long-rest', quantity: 1 }` |
| Bard | 2014 | known | none | `{ kind: 'none' }` — no prepared-spell replacement (required, because `preparation` is none). Known-list replace-one-on-level is a **separate** later rule, not this column. |
| Ranger | 2014 | known | none | `{ kind: 'none' }` — same. Known-spell progression is collection + `preparation: none`, not this policy. |

2024 Paladin vs 2024 Cleric: same collection kind, same table-style cap, **different** `quantity` and the same trigger. That is why policy is not implied by `class-list`.

2024 Bard vs 2014 Bard: 2024 prepares from the class list (`preparation: table`) and replaces one prepared spell on class level. 2014 is `preparation: none` (known list); its `preparationChange: none` is required by §2.0 and is not the known-spell swap.

### 2014 Cleric (Adrik)

Same **change** rule as 2024 Cleric: `{ kind: 'replace', trigger: 'long-rest', quantity: 'all' }`.

Different **cap**: `ability-plus-level` (Wis + class level, min 1), not a table. Different **slot table** (`full-caster-2014`). Live app today: `togglePrepared` any time, capped at 9 for Adrik; domain spells excluded. **Do not tighten the live helper in 2.4C-B.** The policy is for the engine view and later wiring. Adrik’s empty `preparedSpellIds`, domain unlocks, and 9-cap tests stay.

### 2014 Wizard

Same **change** rule as 2024 Wizard: replace any after Long Rest.

Different **cap**: `ability-plus-level` (Int + class level, min 1), not the 2024 Wizard prepared column. Collection is still `spellbook`. Replacements must be in the book. Learning two spells into the book on a Wizard level is acquisition, not this policy.

---

## 4. Compatibility

| Item | Effect |
| --- | --- |
| Adrik 2014 Light Cleric | No live-path change. Cap 9, slots, cantrips, domain spells unchanged. |
| `DATA_VERSION` | Unchanged. Policy lives on the class definition, not the sheet. |
| Sheet fields | None. A later wiring milestone may keep a transient “change budget” in memory or in an optional field; not 2.4C-B. |
| `applyLongRest` / `togglePrepared` | Unchanged in 2.4C-B. |
| Always-prepared | Still not counted, still not swapped. |

---

## 5. 2.4C-B implications (after approval)

**Do**

- Add `preparationChange: PreparationChange` to engine `SpellcastingDefinition`.
- Put it on fixtures for the rows in §3 (plus 2014 Cleric / Wizard).
- Expose it on `spellcastingView`. Readiness: if `preparation.kind === 'none'`, `preparationChange.kind` must be `'none'`. If preparation exists, `'none'` and `'replace'` are both allowed. Do **not** require the two kinds to be equal.
- Tests: 2024 Cleric `all` + long-rest vs 2024 Paladin `1` + long-rest vs 2024 Bard `1` + class-level vs 2014 Ranger `preparation: none` + `preparationChange: none`. Also: `preparation: none` + `replace` is refused; a prepared fixture may use `preparationChange: none` without dropping its cap. No class-id switches.

**Do not**

- Enforce rest/level budgets in live `togglePrepared` or `applyLongRest`.
- Encode fill-to-cap or spellbook learning inside `PreparationChange`.
- Treat 2014 Bard/Ranger as prepared casters, or encode their known-list swap as `PreparationChange`.
- Treat `preparationChange: none` as “this class does not prepare.”
- Start 2024 class fill or SpellsScreen redesign.

---

## 6. Unresolved (out of this note)

- Transient vs persisted “replace budget” when UI is wired.
- Known-list `{ replaceOnClassLevel: 1 }` shape (2014 Bard/Ranger), deferred until a known caster is implemented. Still not `PreparationChange`.
- Cantrip replace remains `replaceCantripOnLevelUp`; a richer cantrip policy is not required for 2.4C-B.
- When live 2014 Cleric starts honouring Long Rest for repreparation.

*End of Milestone 2.4C-A3. Stop for review. Do not begin 2.4C-B.*
