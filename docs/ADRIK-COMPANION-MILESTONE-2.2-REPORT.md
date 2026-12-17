# Adrik Companion — Milestone 2.2 report

Ruleset foundation. **Implementation complete.** No IndexedDB, cloud, class-content, or Adrik-table changes.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting commit | `1819050b1025d6cfc0d4ce66b9657914e2c31de3` (Milestone 2.1 report) |
| Implementation commit | `90586e0c5d9c229db5d5ba8998ce7fef96f9bedd` |

---

## 1. Summary

Each character now has exactly one authoritative ruleset on `CharacterRecord.ruleset`.

- **New characters default to D&D 5e 2024.**
- **2014 remains selectable** at creation.
- **Existing records keep their stored ruleset.** Missing values on legacy files are 2014.
- **Unknown ruleset strings are rejected**, not coerced to 2014.
- **Adrik remains 2014.** His sheet, math, Light Domain automation, and dual-write path are unchanged in content.
- Catalog lookups, spellcasting math, level-up, Light Domain helpers, and backups all receive the **record’s** ruleset. They no longer default to 2014 when an active character exists.
- The 2024 class catalog is still empty. The UI states that limitation instead of silently using 2014 class definitions.

`APP_VERSION` is `1.2.0`. `DATA_VERSION` remains 3 (no `CharacterState` schema change).

---

## 2. Architectural changes and ruleset data flow

Authoritative value: **`CharacterRecord.ruleset` only.** `CharacterState` does not carry a second copy.

```
CharacterRecord.ruleset
  → useCharacter exposes { state, ruleset, rulesetLabel, rulesetLimitation }
  → screens pass store.ruleset into logic
  → classCatalog / identity / calculations / progression / spellbook / resources
```

Parse:

- Missing / empty → `dnd-5e-2014` (`legacy-default`).
- `dnd-5e-2014` / `dnd-5e-2024` → stored as-is.
- Any other present value → fail-closed with an error naming the value. Library parse stashes corrupt raw as before.

Creation:

- `createCharacter` uses `draft.ruleset ?? dnd-5e-2024` and writes it on the record.
- `wrapCharacter` without an explicit ruleset remains 2014 (Adrik, legacy wrap). Callers that create new characters pass 2024.

`replaceActiveState` does not change `ruleset` unless import supplies one, so ordinary HP edits cannot convert a character.

---

## 3. Files changed

New:

- `src/logic/ruleset.ts` — parse, labels, catalog-ready note
- `src/logic/ruleset.test.ts`
- `docs/ADRIK-COMPANION-MILESTONE-2.2-REPORT.md`

Updated (application): `types.ts`, `defaults.ts`, `classCatalog.ts`, `classRules.ts`, `identity.ts`, `calculations.ts`, `progression.ts`, `spellbook.ts`, `resources.ts`, `validate.ts`, `characterLibrary.ts`, `backup.ts`, `storage.ts`, `useCharacter.ts`, Characters / Combat / Features / Spells / Character screens, `SpellDetail.tsx`, `DiceRoller.tsx`, `CLASS-SYSTEM.md`, `package.json`, tests listed below.

Not modified: Adrik-table repository.

---

## 4. Character creation

On the character list:

- Rules control: **D&D 5e 2024** (default) and **D&D 5e 2014**.
- Copy states that existing characters are not changed, and that 2024 class features are not automated yet.
- Cards show the ruleset in the summary line.
- Duplicate copies `source.ruleset`.
- Identity on the Character tab shows the ruleset and does not offer a converter.

---

## 5. Backup / import / restore / merge

| Path | Ruleset behaviour |
| --- | --- |
| Single-character export | `BackupFile.ruleset` written from the record |
| Single-character import as new | `addImportedCharacter(..., inspected.ruleset)` |
| Import onto the open sheet | Replaces state **and** record.ruleset from the file |
| Legacy file with no `ruleset` | 2014 |
| Unknown `ruleset` | Rejected; nothing written |
| Full-library export / restore | Each `CharacterRecord.ruleset` round-trips |
| Merge | Each incoming record keeps its ruleset; new ids on collision |
| Legacy `adrik-companion-v1` migrate | 2014 unless the file already names a valid ruleset |
| Dual-write of Adrik | Writes `adrik.ruleset` on the legacy key |

---

## 6. Adrik preservation

- `emptyAdrikLibrary` / `createDefaultAdrik` wrap as `dnd-5e-2014`.
- HP 38, AC override 18, Wis 18, Light Domain spells, Warding Flare, Channel Divinity, 2014 cleric slots and DC 15 still hold in tests.
- `isLightDomain(state, 2024)` is false even if the name is Cleric / Light Domain, so a 2024 sheet cannot pick up Adrik’s automation.
- Opening, editing, duplicating, and exporting Adrik do not rewrite him to 2024.
- No destructive migration of stored libraries.

---

## 7. Tests added and exact results

New file `src/logic/ruleset.test.ts` (15 tests):

- Missing ruleset → 2014; explicit 2014/2024 accepted; unknown rejected
- New character defaults to 2024; explicit 2014 create; duplicate preserves ruleset
- 2014 cleric gets 2014 DC/prepared/level-up; 2024 “Cleric” does not
- Mixed library: Adrik 2014 and Nyx 2024 do not leak
- Single-character and library backup round-trip; merge; invalid library ruleset
- Adrik stays 2014 through wrap/duplicate/export

Existing tests updated to pass `RULESET_2014_5E` where they assert 2014 class facts.

**`npm test`: 106 passed / 106** (was 91).

---

## 8. Build and lint

| Check | Result |
| --- | --- |
| `npm test` | 106/106 passed |
| `npm run lint` (oxlint) | pass |
| `npm run build` (`tsc -b` + Vite) | pass |

---

## 9. Known limitations and outstanding issues

- **2024 class catalog is empty.** A 2024 Cleric has no catalog id, no 2014 Light Domain features, spell DC 0, prepared cap 0, manual level-up. The UI says so. Filling 12×48 is Milestone 3.
- Spell **text** is still the 2014 SRD. 2024 sheets are told that lists are not loaded.
- 2024 exhaustion is tracked 0–6 but not automated (no −1 per level on d20 tests). 2014 exhaustion 4 still halves max HP.
- Persistence hardening from Milestone 2.1 (IndexedDB, `navigator.storage.persist()`, dismiss-corrupt empty overwrite) is **not** in this milestone.
- Import onto the open sheet can change that record’s ruleset to the file’s ruleset. That is required so imported data is not reinterpreted.
- `wrapCharacter` without `options.ruleset` still defaults to 2014 for Adrik/legacy wrap. New characters go through `createCharacter`, which defaults to 2024.

---

## 10. Adrik-table

**Not modified.** No commits, pushes, or file edits in `M-Sheard/Adrik-table`.
