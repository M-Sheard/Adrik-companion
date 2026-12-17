# Adrik Companion — Milestone 2.4C-A3 spell selection policy

Investigation only. **No application code, tests, character data, or Adrik-table changes.** Closes one gap in [2.4C-A2](ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md): when, and how many, ordinary prepared spells may be changed. Do not start 2.4C-B until this note is reviewed.

Rules reference for 2024 rows: **SRD 5.2.1**, “Gaining Spells / Spell Preparation by Class” and the class Spellcasting features.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Parent | [2.4C-A2](ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md) |
| Investigation commit | (this commit) |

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

Keep three ideas distinct:

1. **Acquisition** — the cap grew, or the book gained spells; the player **adds** until they match the cap (or copies into a spellbook).
2. **Preparation count** — `preparation` from A2.
3. **Preparation-change timing** — this note. Swapping spells already on the list.

Known-spell 2014 classes have no prepare step. Their “replace one when you gain a level” is **known-list replacement**, not a preparation-change policy.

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
| `none` | No prepare workflow. Ordinary `preparedSpellIds` are not used. 2014 known casters. |
| `replace` | After `trigger`, the player may replace up to `quantity` ordinary prepared spells (still from the collection, still at/under cap). |

`quantity: 'all'` means any number of existing picks, including a full rewrite. `quantity: 1` means at most one swap per trigger.

Always-prepared grants are never in this budget. Cantrip replacement stays on the existing `replaceCantripOnLevelUp` flag, not this field.

### 2.1 Acquisition is not this policy

When `preparation` is `table` or `ability-plus-level` and the cap **increases**, the player may **add** spells until `ordinaryPreparedCount === cap`. That is fill-to-cap on level-up. It is not a replace. 2024 Paladin going 6→7 prepared on the table adds one spell at level-up; the “replace one after Long Rest” rule is separate and does not fire just because the cap grew.

Fill-to-cap is implied by `preparation.kind !== 'none'` plus a rising cap. Do not encode it again on `PreparationChange`.

Spellbook **learning** (2014 Wizard: two spells into the book on a class level) is collection acquisition, not preparation-change. Leave it to a later Wizard slice.

### 2.2 Known-list replacement is not this policy

2014 Bard / Ranger: `collection: known`, `preparation: none`, `PreparationChange: none`.

They still typically replace **one known spell when gaining a class level**. That mutates `knownSpellIds` (future field), not `preparedSpellIds`. Record it later as a small known-list rule if needed, for example `{ replaceOnClassLevel: 1 }`. Do not reuse `PreparationChange` for it — there is no prepared list.

### 2.3 What later workflows consume

**Long rest (when wired, not 2.4C-B live `applyLongRest`):** if `trigger === 'long-rest'`, open a change **budget** of `quantity` (`all` or `1`) until the next rest or until spent. `selectPrepared` that swaps an existing id consumes 1, or is free under `'all'`. Adding to fill a cap that did not just increase is not allowed. Live 2014 Cleric `togglePrepared` stays unrestricted until a later wiring milestone.

**Class-level apply (engine, when wired):** (1) if the prepared cap rose, allow add-only fill-to-cap; (2) if `trigger === 'class-level'`, open a replace budget of `quantity` for that level-up. 2024 Bard: fill-to-cap **and** replace-one on the same level-up. 2024 Cleric: fill-to-cap only; replace-any waits for Long Rest.

**Engine `selectPrepared` (later):** refuse changes that have no budget, except fill-to-cap after a cap increase. `PreparationChange.kind === 'none'` refuses all prepared-list writes.

No class-name branches: read `PreparationChange` off the definition.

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
| Bard | 2014 | known | none | `{ kind: 'none' }` — known-spell progression; optional later known-list replace-one on class level |
| Ranger | 2014 | known | none | `{ kind: 'none' }` — known-spell progression; same |

2024 Paladin vs 2024 Cleric: same collection kind, same table-style cap, **different** `quantity` and the same trigger. That is why policy is not implied by `class-list`.

2024 Bard vs 2014 Bard: 2024 is a prepared class-list caster with replace-one on level; 2014 is known with no prepare workflow.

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
- Expose it on `spellcastingView`. Fail readiness if `preparation.kind === 'none'` XOR `preparationChange.kind === 'none'` is inconsistent (known ⇒ both none; prepared models ⇒ `replace`).
- Tests: 2024 Cleric `all` + long-rest vs 2024 Paladin `1` + long-rest vs 2024 Bard `1` + class-level vs 2014 Ranger `none`. No class-id switches.

**Do not**

- Enforce rest/level budgets in live `togglePrepared` or `applyLongRest`.
- Encode fill-to-cap or spellbook learning inside `PreparationChange`.
- Treat 2014 Bard/Ranger as prepared casters.
- Start 2024 class fill or SpellsScreen redesign.

---

## 6. Unresolved (out of this note)

- Transient vs persisted “replace budget” when UI is wired.
- Known-list `{ replaceOnClassLevel: 1 }` shape (2014 Bard/Ranger), deferred until a known caster is implemented.
- Cantrip replace remains `replaceCantripOnLevelUp`; a richer cantrip policy is not required for 2.4C-B.
- When live 2014 Cleric starts honouring Long Rest for repreparation.

*End of Milestone 2.4C-A3. Stop for review. Do not begin 2.4C-B.*
