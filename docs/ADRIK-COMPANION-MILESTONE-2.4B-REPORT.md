# Adrik Companion — Milestone 2.4B report

Generic class engine foundations. **Implementation complete.** 2024 Cleric has not been implemented. Adrik-table was not modified.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `0bb74b8` (Milestone 2.4A docs) |
| Implementation commit | `1893a57` |
| Corrective patch | `510caa1` |
| Final API boundary patch | `0bf7526` |
| Choice validation correction | (this commit) |
| Architecture | [Milestone 2.4A report](ADRIK-COMPANION-MILESTONE-2.4A-ARCHITECTURE-REPORT.md) |

---

## 1. What was implemented

A reusable, ruleset-aware class engine lives in `src/logic/classEngine/`. It is **not** a renamed Cleric helper.

| Module | Role |
| --- | --- |
| `types.ts` | `ClassEngineDefinition`, `EngineSubject`, level rows, features, choices, resources, spellcasting models, mechanic refs |
| `context.ts` | `matchEngineSubject` — class id and CharacterRecord.ruleset vs definition; `matchLegacyClericResources` for the null-definition resource route |
| `api.ts` | Public engine boundary; rejects mismatched characters; `selectChoice` / `selectSubclass`; legacy resource gate |
| `definition.ts` | Lookups, 1–20 row completion, `engineReadiness` (exactly one row per level 1–20) |
| `resolve.ts` | Feature grants, choice status, unchecked writes used only after the public API validates |
| `resources.ts` | Derived maxes (proficiency uses `atLevel`), usage persistence, short/long rest policies |
| `compatibility.ts` | Read/write adapter for dedicated `channelDivinity` / `wardingFlare` |
| `mechanics.ts` | Closed registered mechanic ids; inspect/reject unregistered or incompatible refs |
| `spellcasting.ts` | Snapshots/deltas of *tables* (full/half/third/pact/spellbook/prepared). No slot engine |
| `progression.ts` | Preview and apply from a class definition’s own rows |
| `fixtures.ts` | Six architecture fixtures + an unimplemented stub. **Not** production catalog |

Production `src/data/classCatalog.ts` is unchanged in content (still twelve 2014 stubs, empty 2024 list, Light Domain the only implemented subclass). The new engine does **not** dispatch from `previewLevelUp` / `applyLevelUp`. Existing 2014 Cleric automation is untouched.

Existing screens still use the old Cleric path. This milestone did not add a character creator or a UI redesign.

---

## 2. Resulting architecture

```
CharacterRecord.ruleset + CharacterState
  → EngineSubject { state, ruleset }   // ruleset is NOT stored on the sheet
  → matchEngineSubject vs ClassEngineDefinition
  → resolveFeatures / resolveChoices
  → listClassResources (max derived, used stored)
  → selectChoice / selectSubclass (typed success/error)
  → inspectMechanics
  → previewEngineProgression / applyEngineProgression
```

Definitions are declarative data. Behaviour that is a number on a table or a grant list stays in data. Behaviour that needs code is a **typed mechanic id**, registered in `mechanics.ts`. There is no expression language.

`implemented: true` is required before preview/apply. A half-filled definition is refused. Production catalog `implemented` flags are **not** engine-ready flags; only `ClassEngineDefinition.implemented` is.

---

## 3. How the pieces interact

**Progression.** `previewEngineProgression` compares resolved features at `from` vs `to`, lists new subclass features, choice statuses, resource max deltas, spellcasting table deltas, and ASI / feat / Epic Boon **from that class’s level row**. It never calls `hasAsiAtLevel`. `applyEngineProgression` writes player-entered HP, `identity.level`, `classes[0].levels`, hit-dice max, and history. It does not write spell slots. Required or invalid choices block apply; deferrable choices may stay pending.

**Features.** Automatic features listed on progression rows are granted at that class level. Subclass features require `subclassId` and `level >= subclassLevel`. Choice options may grant further features. Improvement features require the base feature, and a completed required choice when the base is a choice.

**Choices.** Stored only on `classes[].choices` (existing field). Subclass uses `classes[].subclassId`, not a second store. Status kinds: `available`, `required-pending`, `completed`, `invalid`. Prerequisites: class level, granted feature, or another option id. Public `selectChoice` / `selectSubclass` take `EngineSubject` + definition, validate class id and ruleset, and return `{ ok: true, state }` or `{ ok: false, errors }`. Unknown choice ids, invalid option ids, over-picks, ineligible options, and subclass ids not on the definition are refused; state is not silently left unchanged.

**Resources.** Max is derived from the definition (fixed, ability-mod, proficiency, class-level, or table column). Only `used` is persisted, in optional `classResourceUsage`. Recharge: `{ short, long }` each `all | one | none`. Legacy Channel Divinity / Warding Flare are **never** copied into `classResourceUsage`. The null-definition list/spend/restore route is only for **2014 Cleric** (`ruleset === dnd-5e-2014` and primary `classId === cleric`). A 2024 sheet or a non-Cleric cannot spend or restore those dedicated fields through this API. Adrik’s dedicated fields and live rest/level-up path are unchanged.

**Mechanics.** A feature or option may list `{ mechanicId, params }`. Unregistered ids and missing required params are reported as failed inspections. No Rage/Sneak Attack/heal math is implemented yet.

**Spellcasting boundary.** The definition can say `full | half | third | pact | none` and `table | mod-plus-level | known | spellbook | pact | none`. Snapshots expose either a 1–9 slot row **or** pact slot level/count, not both for Pact Magic. Existing 2014 `preparedSpellLimit` / `CLERIC_SLOTS` are unchanged.

---

## 4. Six architecture fixtures

All live in `fixtures.ts` with `origin: 'architecture-fixture'`. They are **not** registered in `classCatalog()`. Production classes remain `implemented: false` except 2014 Cleric (legacy path).

| Fixture | What it proves |
| --- | --- |
| Cleric (2024-shaped) | 1–20 rows, subclass at 3, Divine Order choice, prepared **table**, fixture-channel resource with `short: one`, Epic Boon at 19 (not ASI), Life Domain grants |
| Cleric (2014-shaped) | Same class id, different ruleset: subclass at 1, `prepared: mod-plus-level`, ASI at 19 |
| Barbarian | Rage table resource, `rage-while-active` + Unarmoured Defence mechanic refs, no spellcasting |
| Rogue | Sneak Attack as a mechanic (not a resource), Expertise pick-2, invalid over-pick |
| Wizard | `prepared: spellbook`, ritual from book, Arcane Recovery resource, apply does not fill `spellSlots` |
| Warlock | `slotProgression: pact`, `spellSlots` snapshot is null, invocation options with a level-12 prerequisite |

A seventh object, `FIXTURE_UNIMPLEMENTED`, proves a 20-row but `implemented: false` definition cannot be previewed.

The Cleric fixture resource is **`fixture-channel`**, not 2024 Channel Divinity. 2024 CD is not implemented.

---

## 5. Schema and migration

`DATA_VERSION` remains **3**. `APP_VERSION` remains `1.2.0`.

Optional additive field on `CharacterState`:

```ts
classResourceUsage?: Record<string, { used: number }>
```

- Absent on Adrik and on any character that does not use the engine.
- Parse ignores missing values (no field written).
- Parse **drops** `channel-divinity` and `warding-flare` keys if someone stuffed them into this map, so those resources cannot have two persisted copies.
- `migrateCharacter` does not need a dedicated branch; unknown fields still round-trip via `unrecognized`.
- Library backup formatVersion stays 1.

No dedicated Cleric fields were removed or renamed.

---

## 6. Adrik 2014 preservation

`createDefaultAdrik()` was not edited.

Verified by existing tests plus new engine tests:

- Ruleset 2014, Cleric / Light Domain, level 5, 38 HP
- Classes `[{ classId: 'cleric', subclassId: 'cleric-light', levels: 5, choices: {} }]`
- Dedicated Channel Divinity max 1, Warding Flare max 4
- Level 5→6 still uses `previewLevelUp` / `applyLevelUp` (automated cleric): 3rd-level slots 3, channel max 2, HP 38+entered
- Short rest still restores all Channel Divinity; long rest restores Flare
- `classResourceUsage` stays undefined
- Production 2024 catalog remains `[]`; `classIdFromName('Cleric', 2024)` remains null
- Engine fixtures are never consulted by the live level-up path

---

## 7. Tests actually executed

Commands (17 December 2026), all on this machine:

| Command | Result |
| --- | --- |
| `npm test` | **200/200 passed** (17 files). First 2.4B drop was 182; corrective patch 187; API boundary 194. |
| `npm run lint` | oxlint pass |
| `npm run build` | `tsc -b` + Vite production build pass |

Coverage includes the original 2.4B suite plus the corrective and final API boundary patches:

- Progression preview/apply; Cleric fixture loop **1→20**
- Feature grants, subclass timing, improvement-after-choice
- Required, optional (deferrable), invalid, and prerequisite choices
- Resource max tables, usage persistence, short-one vs long-all
- **Proficiency-based max uses `atLevel`:** Ki-style fixture is 2 at level 4, 3 at level 5, 4 at level 9; 4→5 preview reports `fromMax: 2, toMax: 3` while `identity.level` is still 4
- **Identity gate:** 2014 Cleric fixture + 2024 Cleric definition rejected; Barbarian + Fighter definition rejected; empty `classes[]` rejected
- **`engineReadiness`:** 20-length arrays with duplicate level 1, missing 20, or level 0 are refused
- Legacy dedicated resource adapter; parse stripping of competing usage keys
- Unregistered / incomplete mechanic refs
- All six fixtures (plus unimplemented + 2014-shaped Cleric isolation)
- Existing 2014 Cleric / Adrik tests still green (level-up, rests, backups); Adrik + 2024 fixture is rejected by the engine boundary
- **Choice mutation gate:** mismatched class/ruleset, unknown choice/option/subclass ids, missing primary class; valid Fighter style / Cleric Divine Order / Blessed Strikes writes
- **Legacy resource gate:** 2024 Cleric fixture and 2014 Barbarian cannot list/spend/restore dedicated Cleric fields; Adrik 2014 spend/restore of Channel Divinity and Warding Flare still writes only those dedicated fields
- **Duplicate option ids:** public `selectChoice` rejects `['stealth', 'stealth']`; stored duplicates are `invalid`, not `completed`; a partial Expertise pick remains allowed
- **Subclass timing:** non-null `selectSubclass` is refused below `definition.subclassLevel` (Cleric fixture level 2) and accepted at that level (level 3); `null` still clears before the required level

---

## 7.1 Corrective patch (review)

Review of the first 2.4B drop found two correctness issues. This patch does not expand the engine.

1. **Proficiency max.** `resourceMaximum()` now calls `proficiencyBonus(atLevel)`, not `state.identity.level`. Level-up previews that cross 4→5, 8→9, etc. report the new maximum.

2. **Class / ruleset identity.** Public operations take `EngineSubject { state, ruleset }`. `ruleset` is the CharacterRecord value passed in by the caller — it is not stored on `CharacterState` and is not taken from the definition. Mismatched class id, mismatched ruleset, or missing primary class returns `{ ok: false, errors }` from preview, apply, feature resolution, and resource ops.

3. **`engineIsReady` / `engineReadiness`.** Implemented definitions must have **exactly one** progression row for each integer level 1–20. Duplicate, missing, and out-of-range levels fail even if `progression.length === 20`.

`DATA_VERSION` remains 3. No schema change. Live 2014 Cleric path still unwired. 2024 Cleric still not implemented.

---

## 7.2 Final API boundary patch (review)

The second review found a remaining consistency gap: choice writes and the null-definition resource route still skipped identity validation.

1. **Choice mutations.** `selectChoice` and `selectSubclass` are no longer exported from `resolve.ts`. Callers use the public API in `api.ts`. Both take `EngineSubject` and `ClassEngineDefinition`, run `matchEngineSubject` (class id, authoritative ruleset, missing primary class), then validate the write. Failures return `{ ok: false, errors }` and do not change state.

2. **Legacy resources.** `listClassResources` / `spendClassResource` / `restoreClassResource` with `definition === null` require `matchLegacyClericResources`. That is the 2014 Cleric compatibility path only. 2024 characters and non-Clerics are rejected. Spend/restore also refuse ids that are not `channel-divinity` or `warding-flare`. Dedicated Adrik fields are still the persistence for that path.

3. **Tests.** Mismatched class and ruleset on choice writes; unknown choice/option/subclass ids; legacy list/spend/restore against a 2024 Cleric fixture sheet and a 2014 Barbarian; valid Adrik 2014 spend/restore of Channel Divinity and Warding Flare; valid fixture choice writes (Fighter style, Rogue expertise, Wizard subclass, Cleric 1–20 loop). Over-pick and ineligible options now fail at the API instead of writing an `invalid` status.

`DATA_VERSION` remains 3. No schema change. No UI. Adrik-table not modified. Do not start 2.4C or 2024 Cleric.

---

## 7.3 Final choice validation correction (review)

Narrow correctness patch. Does not expand the engine.

1. **Duplicate option ids.** `choiceSelectionErrors()` rejects duplicate option ids with `Duplicate option(s): …`. The public write does not change state. `choiceStatusFor` treats stored duplicates as `invalid`, so a pick-2 list of `['stealth', 'stealth']` is not reported as completed. Incomplete selections that stay at or under `pick` are still allowed so a required choice can be filled progressively. Unknown-option, ineligible-option, and maximum-pick checks are unchanged.

2. **Subclass timing.** Public `selectSubclass()` refuses a non-null subclass id when `classLevelNumber(state) < definition.subclassLevel`. The error does not modify state. Selection at the required level is unchanged. Passing `null` remains allowed at any valid identity so a deferred or cleared subclass can still be written. Unknown subclass ids are still rejected first.

`DATA_VERSION` remains 3. No schema change. No UI. Adrik-table not modified. Do not start 2.4C or 2024 Cleric.

---

## 8. Remaining limitations

- Live UI still uses `progression.ts` Cleric special cases. The engine is library + tests until a later milestone wires it.
- Mechanic **handlers** are stubs (registration only).
- Spellcasting snapshots do not compute 2014 `level + Wis` prepared caps or write slots.
- 2024 Cleric, Life Domain, and gated Light/Trickery/War are not in the production catalog.
- Multiclass, feats, character creator: out of scope.
- `applyShortRest` / `applyLongRest` do not call `applyResourceRest`; engine rest is a separate function. Adrik rest is unchanged.
- Single-class only: apply still writes `classes[0].levels`.

---

## 9. Recommended next milestone

Do **not** start 2024 Cleric until review.

Suggested **2.4C** (spellcasting foundations, formerly 2.4D in the 2.4A sequence): dispatcher for prepared models, slot table registry, always-prepared ids — still no 2024 Cleric fill. Resource/choice **foundations** from the 2.4A 2.4C slice are already in this milestone.

Alternatively, if review prefers a thinner next drop: wire engine rest into rest helpers **without** changing Adrik dedicated behaviour, then 2024 Cleric (2.4E) after spellcasting.

---

*End of Milestone 2.4B. Stop for review. Do not begin 2.4C or 2024 Cleric implementation.*
