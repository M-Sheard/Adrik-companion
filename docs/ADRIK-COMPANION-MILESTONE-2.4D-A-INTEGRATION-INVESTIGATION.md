# Adrik Companion — Milestone 2.4D-A live class engine integration investigation

Investigation only. **No application code, tests, character data, or Adrik-table changes.** 2024 Cleric has **not** been implemented. Do not start 2.4D implementation until this note is reviewed.

**2.4D-A1 correction:** chained rest and level-up mutations must compose sequentially. Do not pass a stale `CharacterState` or stale `EngineSubject` into a second operation. See §3.0.

This follows Milestone 2.4C-B (spellcasting engine foundations, including 2.4C-B1). In the original 2.4A sequence, “2.4D” meant spellcasting math. That work shipped as **2.4C-B**. **2.4D** now means connecting the engine to existing character workflows.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `db46ccf` (Milestone 2.4C-B1 docs SHA) |
| Investigation commit | `39b7d3f` |
| A1 correction | this commit (sequential rest / level-up composition) |
| Parent | [2.4C-B report](ADRIK-COMPANION-MILESTONE-2.4C-B-REPORT.md) |
| Related | [2.4C-A](ADRIK-COMPANION-MILESTONE-2.4C-A-SPELLCASTING-ARCHITECTURE-REPORT.md), [A2](ADRIK-COMPANION-MILESTONE-2.4C-A2-ARCHITECTURE-CLARIFICATIONS.md), [A3](ADRIK-COMPANION-MILESTONE-2.4C-A3-SPELL-SELECTION-POLICY.md), [2.4B](ADRIK-COMPANION-MILESTONE-2.4B-REPORT.md) |

---

## 1. Current workflow audit

The live app and the class engine are still two stacks. **No screen, hook, or live helper imports `src/logic/classEngine/` except tests.** Architecture fixtures are not in `classCatalog.ts`.

### 1.1 Class progression and level-up

**Live.** `CharacterScreen` opens a modal, calls `previewLevelUp(state, ruleset)`, player enters HP, `store.confirmLevelUp` → `applyLevelUp`.

| Sheet | `automatedClass` | What apply writes |
| --- | --- | --- |
| 2014 Cleric (`isCleric`) | `'cleric'` | level, HP, hit dice, history, `spellSlots` max merge, Channel max, Flare max |
| Anything else (including every 2024 sheet) | `'manual'` | level, HP, hit dice, history only. **No** slot or resource writes |

`isCleric` is false for 2024 because `classDefinition('cleric', 2024)` is null. A 2024 sheet named Cleric never enters the 2014 slot merger.

**Engine.** `previewEngineProgression` / `applyEngineProgression` exist. Apply writes level, HP, hit dice, `classes[0].levels`, history. It **does not** write `spellSlots`, Channel, Flare, or `classResourceUsage`. Required or invalid choices block apply.

Live `featuresGainedAtLevel` is a 2014 Light Cleric string list. Engine features come from definition rows.

### 1.2 Feature and subclass choices

**Live.** `classes[].choices` exists on the sheet. No screen reads or writes it. Subclass is free text on `identity.subclass` plus `classes[0].subclassId` (Adrik: `cleric-light`). Character identity fields are editable text, not a catalog picker.

**Engine.** `resolveChoices` / `selectChoice` / `selectSubclass` validate pick counts, eligibility, duplicates, and subclass timing (`subclassLevel`). Status kinds: `available`, `required-pending`, `completed`, `invalid`. Storage is existing `classes[].choices` and `subclassId`.

### 1.3 Generic class resources

Three homes today:

| Home | Who uses it | Max | Used |
| --- | --- | --- | --- |
| `channelDivinity` / `wardingFlare` | Adrik live UI (`FeaturesScreen`, `CombatScreen`, `useCharacter.spendChannel` / `spendFlare`) | stored on the sheet; live level-up rewrites max | stored |
| `classResourceUsage?: { [id]: { used } }` | Engine only | derived from definition | stored |
| `customResources[]` | Character screen, player-authored | stored | stored |

Live rest restores dedicated Channel (short + long) and Flare (long only), plus `customResources` by each row’s `recharge`. It never touches `classResourceUsage`.

Engine `listClassResources` / `spendClassResource` / `restoreClassResource` / `applyResourceRest` derive max, persist only `used`, and keep Channel/Flare **off** `classResourceUsage` (2.4B compatibility). Null-definition list/spend is 2014 Cleric dedicated fields only.

Combat and Features show Channel/Flare **only when stored `max > 0`**. They never call `listClassResources`.

### 1.4 Spellcasting view, collections, prepared spells, cantrips

**Live.** Spells screen is a 2014 Cleric workbook gated on `isCleric` / `isLightDomain`: prepared count (`preparedSpellLimit`), cantrip count (`cantripLimit` / `cantripProgression`), Light Domain group, 2014 SRD Cleric library, slot pips. Non-clerics get a sentence and “add a custom library spell”.

`togglePrepared` / `toggleCantrip` live in `spellbook.ts`. Caps are the live helpers. Domain ids are refused. 2.4C-B1: `{ kind: 'supported', limit }` vs `{ kind: 'unsupported' }`. Adrik is supported 4. 2024 Cleric is unsupported (cannot add; can deselect).

**Engine.** `spellcastingView` is read-only: collection, preparation, `preparationChange`, cantrip progression, prepared limit, ordinary count (always-prepared grants excluded), slot maxes or pact `{ slotLevel, count }`, issues. No `selectPrepared` yet. Replacement budgets are not live.

There is no `knownSpellIds` or `spellbookIds` on `CharacterState`. Known and spellbook collections cannot persist a distinct list yet.

### 1.5 Ordinary slots and Pact Magic

`CharacterState.spellSlots` is `Record<1–9, { max, used }>`. Combat shows pips if `isSpellcaster` **or** any stored `max > 0`. Spells shows pips only if `isCleric`. Spend/restore mutates `used` only.

Engine ordinary maxes come from the slot registry. Pact Magic is a separate registry; snapshot `spellSlots` is null. There is **no** `pactSlots` field. A Warlock with empty 1–9 rows has no pips.

Live 2014 Cleric maxes are `CLERIC_SLOTS` written at level-up. Engine apply does not write them.

### 1.6 Short and long rests

**FeaturesScreen** owns rest. `applyShortRest`: Channel `used → 0`, short-recharge custom resources. Does **not** restore ordinary slots or Flare.

`applyLongRest`: HP optional, temp HP 0, all ordinary slot `used → 0`, Flare, Channel, half hit dice, exhaustion −1, custom long-recharge resources. Copy on the screen: “Rests do not change prepared spells.”

Engine `applyResourceRest` is not called. Replacement budgets on Long Rest are not opened.

### 1.7 Screens, components, hooks

| Surface | Workflows today |
| --- | --- |
| `App.tsx` tabs | Combat, Spells, Features, Journal, Character (+ character list overlay) |
| `useCharacter` | Patch/persist; spend/restore slots, Channel, Flare; rest; level-up; prepare/cantrip toggles. No engine subject. |
| `CharacterScreen` | Identity, abilities, equipment, **custom** resources, level-up modal, backup |
| `FeaturesScreen` | Hardcoded Flare / Channel / Radiance / Destroy Undead (name-gated), rest, hit dice |
| `CombatScreen` | HP, slots (stored max), Channel/Flare if max > 0, cast list from prepared + domain + cantrips |
| `SpellsScreen` + `SpellDetail` | Cleric-gated prepare/cantrip/slots/library |
| `JournalScreen` / `CharactersScreen` | Out of class-engine scope |

No new screen is required for 2.4D. Missing piece is **dispatch**, not a new tab.

### 1.8 Existing 2014 Cleric / Light Domain

Adrik: level 5, Wis 18, prepared cap **9**, slots 4/3/2, cantrips 4 allowed (3 known), empty `preparedSpellIds`, Light Domain unlocks, Channel 1, Flare 4, `DATA_VERSION` 3. Live `togglePrepared` is unrestricted by Long Rest. That must stay until an explicit later port.

Catalog `classDefinition('cleric', 2014).implemented === true` means **live** `progression.ts` automation. It is **not** an engine-ready flag. Engine `implemented` + `origin: 'production'` are a different bit. Fixtures must never be registered as production.

---

## 2. Recommended screen and component integration

Keep the five tabs. Ungate **existing panels** with an automation dispatcher, not `if (cleric)` forever.

```
type ClassAutomation =
  | { kind: 'legacy-cleric-2014' }   // Adrik and other 2014 Light/Cleric sheets
  | { kind: 'engine'; definition: ClassEngineDefinition }
  | { kind: 'none' }
```

Resolve from `CharacterRecord.ruleset` + primary `classId` only. **Never** load a 2024 definition for a 2014 sheet, never the reverse, never an architecture fixture.

| Workflow | Host screen | When `legacy-cleric-2014` | When `engine` | When `none` |
| --- | --- | --- | --- | --- |
| Level-up preview/apply | Character (existing modal) | `previewLevelUp` / `applyLevelUp` | `previewEngineProgression` / `applyEngineProgression` (+ slot max projection, §3) | current manual preview |
| Pending choices | Character modal **and** Features | none (no engine choices) | `resolveChoices` list; `selectChoice` / `selectSubclass` | none |
| Feature names | Features | current Light/Channel copy | `resolveFeatures` names; keep Adrik prose on the legacy path | identity text only |
| Class resources | Features + Combat “Class resources” | dedicated Channel/Flare pips | `listClassResources` pips; `spendClassResource` / `restoreClassResource` | hide (unless `customResources`) |
| Rest | Features | `applyShortRest` / `applyLongRest` only | live rest **then** `applyResourceRest` on a **fresh** subject built from the live-rest result (§3.0, §3.5) | live rest only (HP/slots/custom) |
| Prepared / cantrips / always-prepared | Spells | current `isCleric` workbook | `spellcastingView`; same Pip/toggle components | current non-cleric sentence |
| Ordinary slots | Combat + Spells | stored `spellSlots` | stored `used` + projected `max` from view (Combat pips keep working) | stored max if any |
| Pact Magic | Combat + Spells | n/a | separate “Pact slots” row from `view.pact` when a pact class is implemented | n/a |

**Do not redesign** SpellDetail, Pip, or the level-up modal chrome. Add choice rows and a generic resource row using the same Pip pattern.

**Do not mark** a production `ClassEngineDefinition.implemented` (or catalog `implemented` for engine automation) until that class’s required rows in the table above actually run in the app. 2.4D must **not** fill 2024 Cleric.

Player-authored `customResources` stay on Character. They are not class-engine resources.

---

## 3. API and state-flow diagrams

### 3.0 Sequential state composition (required)

Engine APIs take an `EngineSubject { state, ruleset }` and return a **new** state. They do not mutate in place. If a workflow runs two operations, the second **must** receive the first’s returned state. Passing the original sheet (or a subject built before the first mutation) into the second operation **overwrites** the first operation’s changes.

This is not optional. It applies to every chained write in 2.4D, including rest and level-up + slot projection.

**Rest (short or long), when `automation.kind === 'engine'`:**

1. Start with the current character state from the store (`current`).
2. Apply the existing live operation: `afterLive = applyShortRest(current)` or `applyLongRest(current, …, ruleset)`.
3. Take that returned state. Do not keep using `current`.
4. Build a **fresh** `EngineSubject`: `{ state: afterLive, ruleset }` using the same authoritative `CharacterRecord.ruleset`. Do not reuse a subject that still holds the pre-rest state.
5. Apply the engine operation: `afterEngine = applyResourceRest(freshSubject, definition, 'short' | 'long')`.
6. Persist **the final returned state once** through the existing `useCharacter` patch/persist queue. Do not write `afterLive` and then write `afterEngine` as two store updates.

```
current
  │
  ▼
applyShortRest / applyLongRest(current, …, ruleset)
  │
  ▼
afterLive                          // HP, hit dice, slot used, dedicated Channel/Flare, customResources
  │
  ▼
freshSubject = { state: afterLive, ruleset }   // ruleset unchanged
  │
  ▼
applyResourceRest(freshSubject, definition, rest)
  │
  ▼
afterEngine                        // classResourceUsage used only, on top of afterLive
  │
  ▼
store.patch → persist once
```

**Forbidden**

- `applyResourceRest({ state: current, ruleset }, …)` after live rest already ran on `current`.
- Reusing a cached `subject` from before the live rest.
- Two `patch` / persist calls for one rest click.
- Building the second subject with a different ruleset, or with no ruleset.

**Level-up followed by slot projection** uses the same rule: `spellcastingView` and `projectSlotUsage` must run on the **newly levelled** state, not the pre-level-up sheet. See §3.6.

**Reads** (list resources, resolve choices, spellcasting view on an unchanged sheet) may use a subject built from the current store state. **Any mutate that is followed by another mutate or a derived write in the same workflow must rebuild the subject from the latest returned state.** D2 may expose `{ automation, subject }` for display; rest and level-up must not reuse that object after a mutation.

`applyResourceRest` is allowed only to restore engine-owned resource **used** counts on the state it was given. Composing it onto `afterLive` is what keeps HP, hit dice, ordinary slots, exhaustion, dedicated Channel/Flare, and custom resources from the live rest. It must not reconstruct those fields from the pre-rest sheet.

For `legacy-cleric-2014` and `none`, skip steps 4–5. Live rest is the only transformation; persist once as today.

### 3.1 Dispatcher (every engine call)

```
CharacterRecord.ruleset + CharacterState
        │
        ▼
resolveClassAutomation(state, ruleset)
        │
        ├── legacy-cleric-2014 ──► existing live helpers (unchanged)
        ├── none ────────────────► current manual / empty-catalog copy
        └── engine
              │
              ▼
         EngineSubject { state, ruleset }
              │
              ▼
         matchEngineSubject(subject, definition)
              │
              ├── { ok: false } ──► treat as none (do not guess another definition)
              └── { ok: true } ──► engine APIs
```

`useCharacter` should expose the authoritative `ruleset` and a subject built from **current** store state for reads. Screens must not invent a second ruleset. After any mutation in a chained workflow, rebuild `{ state: returned, ruleset }` before the next engine call (§3.0). Do not cache one subject across live rest and `applyResourceRest`, or across `applyEngineProgression` and `spellcastingView`.

### 3.2 Choices

```
Features / Level-up modal
  resolveChoices(subject, definition)
       │
       ├── required-pending / available → option buttons
       └── invalid → show reasons; do not silently clear
              │
              ▼
         selectChoice / selectSubclass
              │
              ├── { ok: false, errors } → message, state unchanged
              └── { ok: true, state } → store.patch (classes[].choices / subclassId)
```

Save path is the existing persist queue. No new sheet field.

Level-up apply already refuses required-pending and invalid choices. The UI must let the player complete them **before** Confirm. FeaturesScreen should also show leftover pending choices after a deferrable skip.

### 3.3 Resources

```
Definition.max  ──► listClassResources ──► Pip max (derived)
sheet.used only ──► spend/restore       ──► classResourceUsage[id].used
                                              or dedicated Channel/Flare for legacy ids
```

Do **not** store max in `classResourceUsage`. Do **not** copy engine resources into `customResources`. Do **not** copy Channel/Flare into `classResourceUsage`.

### 3.4 Spellcasting and slots

```
Definition + level + abilities
        │
        ▼
spellcastingView ──► cap, DC, collection, cantripProgression, always-prepared, pact max
        │
        ├── preparedSpellIds / knownCantripIds   (authoritative picks)
        ├── spellSlots[n].used                   (authoritative ordinary usage)
        └── spellSlots[n].max                    (compatibility projection of view.slotMaxes)
```

On engine **apply** (when a class is actually wired): take the state returned by `applyEngineProgression`, build a fresh subject from **that** state and the same ruleset, then call `spellcastingView` and `projectSlotUsage` on the levelled sheet (same clamp as live `mergeSpellSlotMaxes`: `used = min(newMax, oldUsed)`). Persist once. Do not project from the pre-level-up view. Pact: do **not** write `spellSlots`. Pact usage waits for a `{ used }` field when the first Warlock is implemented (not 2.4D).

`togglePrepared` / `toggleCantrip` stay until `selectPrepared` exists. For an engine-wired class, those helpers must eventually use **view** caps (`preparedLimit`, `cantripProgression`), not 2014 `preparedSpellLimit`. Adrik must keep the live helpers. Replacement budgets (A3) are **not** required in the first wiring slice; do not tighten Adrik Long Rest.

### 3.5 Rest

Compose in order. Short rest and long rest are separate workflows; each is one live transform then, if engine-wired, one engine transform on the live result. Do not mix a short-rest live result with a long-rest engine call, or the reverse.

```
FeaturesScreen Short or Long  (one click)
        │
        ▼
afterLive = applyShortRest(current)
         or applyLongRest(current, restoreHp, endConcentration, ruleset)
        │
        ├── automation.kind !== 'engine' ──► persist afterLive once (Adrik / none)
        │
        └── automation.kind === 'engine'
                 │
                 ▼
            freshSubject = { state: afterLive, ruleset }
                 │
                 ▼
            applyResourceRest(freshSubject, definition, same 'short' | 'long')
                 │
                 ▼
            persist final state once
```

For `legacy-cleric-2014`, skip engine rest (dedicated fields already handled). Adrik rest behaviour stays the live helpers only. If 2014 Cleric is later ported to the engine, spend/restore must keep using dedicated fields via the existing adapter — still one used home — and still compose onto the live-rest result rather than the original sheet.

### 3.6 Level-up derived values

```
current + ruleset
        │
        ▼
applyEngineProgression({ state: current, ruleset }, definition, apply)
        │
        ├── { ok: false } ──► no persist; state unchanged
        └── { ok: true, state: levelled }
                 │
                 writes on levelled: identity.level, classes[0].levels, maxHp, hitDice, history
                 does not write: resource max, slot max, prepared cap
                 │
                 ▼
            viewSubject = { state: levelled, ruleset }     // not current
                 │
                 ▼
            view = spellcastingView(viewSubject, definition)
                 │
                 ▼
            projectSlotUsage(levelled.spellSlots, view.slotMaxes)
                 │
                 ▼
            persist once
            (resource maxes stay derived at read time)
```

Do **not** call `spellcastingView` on the pre-level-up subject. Slot tables are keyed by class level; projecting from the old level writes the wrong maxes.

Prepared cap, cantrip cap, resource max, DC/attack stay **derived**. After a Wis drop, the view reports over-cap; do not delete ids.

### 3.7 Incomplete or unsupported definitions

| Situation | Presentation |
| --- | --- |
| No catalog row for this ruleset (2024 today) | existing limitation banner; `automation: 'none'` |
| Catalog stub, engine missing or `implemented: false` | “This class is not automated” (current manual level-up) |
| Engine present but `engineReadiness` fails | treat as none; log/show errors; **never** fail-open cantrips or slots |
| `cantripProgression.kind === 'unsupported'` | no add; deselect still allowed (2.4C-B1) |
| Architecture fixture | tests only; never returned by production lookup |

---

## 4. Adrik compatibility strategy

| Requirement | Strategy |
| --- | --- |
| Preserve 2014 Light Cleric | `resolveClassAutomation` returns `legacy-cleric-2014` while catalog Cleric is live-automated and **no** production 2014 Cleric `ClassEngineDefinition` is registered. Screens keep current helpers. |
| No duplicate Channel/Flare | Engine must not write `classResourceUsage['channel-divinity']`. Live rest/spend stay on dedicated fields. |
| No duplicate slot max | Live path keeps writing `spellSlots.max` from `CLERIC_SLOTS`. Engine path, when wired for **other** classes, projects registry maxes the same way. One used map. |
| No silent ruleset fallback | Dispatcher keys `ruleset` + `classId`. 2024 Cleric named “Cleric” does not get `CLERIC_SLOTS` or `CANTRIPS_AT_2014`. |
| Empty `preparedSpellIds` | Do not backfill from `spells[]`. |
| `DATA_VERSION` 3 | No bump in 2.4D plumbing. Optional `knownSpellIds` / pact `{ used }` wait for the class that needs them. |
| Fixtures | Stay `origin: 'architecture-fixture'`. Production lookup ignores them. |
| Adrik-table | Untouched. |

Do **not** port 2014 Cleric onto the engine in 2.4D. That is a later, explicit slice with its own Adrik regression list.

---

## 5. Identified risks and unresolved decisions

**Risks**

1. **Ungating Spells on `spellcastingView` before a production definition exists** would show empty caster chrome. Gate on `automation.kind === 'engine'`, not merely “view function exists”.
2. **Calling engine rest and live rest on Adrik** would be easy to get wrong if the dispatcher is a class-name check. Use the automation kind; legacy skips engine rest.
3. **`identity.className` vs `classes[0].classId`** — live `isCleric` uses both. Engine match uses `classId` only. Identity text edits must not retarget automation without updating `classId` (out of scope to add a class picker in 2.4D; document the rule).
4. **Library is 2014 Cleric SRD for every sheet.** Engine `listId` cannot filter until lists exist. Do not ungate a Wizard/Paladin picker onto the Cleric JSON.
5. **Engine apply without slot projection** leaves Combat pips at 0 (Wizard fixture tests assert this today). First production engine class **must** include projection or Combat is unusable.
6. **Replacement policy vs live `togglePrepared`.** Enforcing Long Rest on Adrik would be a behaviour change. Keep Adrik unrestricted; engine-wired classes may get `selectPrepared` later.
7. **Destroy Undead copy** on Features is gated on `identity.className.toLowerCase() === 'cleric'`, not `isCleric`. A 2024 sheet typed “Cleric” can still show the 2014 CR table. Dispatcher work should not widen that; a later copy pass should use automation kind.
8. **Stale `EngineSubject`.** `applyResourceRest` / `spellcastingView` return or derive from the `state` they were given. Feeding the pre-rest or pre-level-up subject after a live mutation drops HP, hit-dice, slot, and history writes. 2.4D-A1: compose sequentially; persist once.

**Unresolved (do not invent in 2.4D)**

- When (if ever) 2014 Cleric leaves `progression.ts`.
- Transient vs persisted prepare-replacement budget (A3).
- Pact `{ used }` shape (used-only vs max+used). Recommendation remains used-only + view max, same as resources.
- `knownSpellIds` / `spellbookIds` (first known/book class).
- Subclass-attached third-caster overlay.
- Whether Combat pips should read `view.slotMaxes` live instead of projected `spellSlots.max`. Recommendation: keep projection so Combat stays dumb; revisit only if max/used drift appears.
- Spell list JSON per `listId`.
- Choice UI density (modal-only vs Features list). Recommendation: **both** — modal to unblock level-up, Features for leftover pending.

---

## 6. Proposed sequence of small implementation tasks

2.4D is **plumbing and dispatch**. It does not fill 2024 Cleric. The first production class that rides the engine remains a later milestone (2.4A’s 2.4E).

### Task D1 — Production lookup and automation dispatcher

**Code only, no UI.** `engineDefinitionFor(classId, ruleset)` returns a production `ClassEngineDefinition` or null. `resolveClassAutomation(state, ruleset)` returns the three-way kind. Fixtures excluded. 2014 `cleric` → `legacy-cleric-2014`. Empty 2024 catalog → `none`.

**Acceptance**

- Adrik → `legacy-cleric-2014`; `previewLevelUp` still `'cleric'`.
- 2024 blank Cleric → `none`; `previewLevelUp` still `'manual'`.
- Lookup never returns `origin: 'architecture-fixture'`.
- 2014 subject + 2024 definition still fails `matchEngineSubject` in tests.
- `DATA_VERSION` unchanged. Adrik-table untouched.

### Task D2 — Store subject helper

`useCharacter` (or a small `logic/classAutomation.ts` used by the hook) exposes `{ automation, subject }`. Screens must not invent a ruleset. No visible UI change.

**Acceptance**

- Adrik Character/Features/Spells/Combat still match current copy and numbers (cap 9, slots 4/3/2, cantrips 4, Channel/Flare).
- Hook does not call engine mutate APIs yet.
- Exposed `subject` is a read snapshot of current store state plus `CharacterRecord.ruleset`. Later rest/level-up tasks must not reuse that object after a mutation (§3.0).

### Task D3 — Features: generic resource pips when `kind === 'engine'`

Reuse Pip. `listClassResources` + spend/restore. Legacy path unchanged. Custom resources unchanged.

**Acceptance**

- Adrik Features/Combat still use dedicated Channel/Flare; `classResourceUsage` absent.
- A test harness (or story-style unit test) with a fixture definition shows derived max and persisted `used` only.
- No class-name switch inside the pip mapper.

### Task D4 — Features: pending choices when `kind === 'engine'`

List `required-pending` / `available`; call `selectChoice` / `selectSubclass`; show errors. Level-up modal lists the same pending set and blocks Confirm while required-pending (engine apply already does).

**Acceptance**

- Adrik level-up modal has no Divine Order picker.
- Invalid/over-pick/duplicate option ids leave state unchanged (reuse 2.4B tests).
- Subclass cannot be selected before `subclassLevel`.

### Task D5 — Rest: compose live rest then `applyResourceRest` only for `kind === 'engine'`

One store `patch` per rest click. Inside that patch, run live `applyShortRest` / `applyLongRest` first, then — only when `kind === 'engine'` — build a **fresh** `EngineSubject` from the returned state and the authoritative ruleset, then `applyResourceRest`. Persist the final state once. Do not call engine rest with the pre-rest state. Do not persist an intermediate live-rest snapshot.

**Acceptance**

- Adrik rest behaviour is unchanged: short rest restores Channel and not Flare; long rest restores both and ordinary slot `used`; no `applyResourceRest` call; one persist as today.
- For an engine-wired sheet, generic resource restoration runs on the post-live-rest state and **cannot** overwrite HP, hit dice, ordinary slots, exhaustion, dedicated Channel/Flare, or custom-resource changes from the live rest.
- Short-rest live + engine transforms are composed in that order; long-rest live + engine transforms are composed in that order. A short-rest click never runs the long-rest engine path, and the reverse.
- No duplicate persistence and no intermediate stale-state writes (one patch / one persist queue entry per click).
- `CharacterRecord.ruleset` is the only ruleset passed into live long rest and the fresh `EngineSubject`; it is not swapped or defaulted between steps.
- Engine fixture tests: recharge `'one'` vs `'all'` vs `'none'` as already specified in 2.4B, asserted on a state that already has live-rest changes when composition is tested.
- Live `applyLongRest` still does not rewrite `preparedSpellIds`.

### Task D6 — Level-up dispatch + slot max projection for engine apply

Character modal: engine preview when `kind === 'engine'`. In one persist: `applyEngineProgression` on the current subject; take `levelled`; build a **fresh** subject `{ state: levelled, ruleset }`; `spellcastingView` on that subject; `projectSlotUsage(levelled.spellSlots, view.slotMaxes)` for ordinary casters only. Pact: no `spellSlots` write. Resource maxes not written. Do not project from the pre-level-up view.

**Acceptance**

- Adrik 5→6: third-level max 3, Channel 2, Flare 4, `classResourceUsage` still absent. Legacy path does not call engine apply or projection.
- Engine Wizard-shaped apply: projection uses the **new** class level’s table; `spellSlots[1].max` becomes that value; spent `used` preserved; not reset to 0; HP / history from apply are still present after projection.
- Engine Warlock-shaped apply: all `spellSlots[n].max` stay 0.
- Required pending choice still blocks apply (no persist).
- One persist for the composed levelled+projected state; no intermediate write of unprojected `levelled`.
- Ruleset on the view subject is the same `CharacterRecord.ruleset` as the apply subject.

### Task D7 — Spells/Combat ungating **only** when `kind === 'engine'`

Replace `if (cleric)` with automation kind. Prepared cap and cantrip cap from `spellcastingView`. Always-prepared group from `alwaysPreparedIds`. Ordinary pips from stored max (projected). Pact row later. Keep `togglePrepared` / `toggleCantrip` until `selectPrepared`; for engine classes, those helpers must honour view caps / `cantripProgression` (unsupported cannot add).

**Acceptance**

- Adrik Spells screen still the 2014 Cleric workbook (legacy kind).
- `kind === 'none'` still the non-cleric sentence; 2024 blank still limitation banner; no 2014 list presented as a 2024 class list.
- No Spells layout redesign (same panels, new gate).
- No 2024 Cleric catalog fill.

**Stop.** Do not begin 2024 Cleric content (former 2.4E) in this milestone.

---

## 7. Authoritative vs projected fields (summary)

| Fact | Authoritative | Compatibility projection |
| --- | --- | --- |
| Ruleset | `CharacterRecord.ruleset` | — |
| Class id / level / subclass / choices | `classes[0]` | `identity.className` / `subclass` / `level` (display; live Cleric also reads names) |
| Ordinary slot **used** | `spellSlots[n].used` | — |
| Ordinary slot **max** | engine registry / live `CLERIC_SLOTS` | stored `spellSlots[n].max` after apply |
| Pact max | pact registry via view | none in 2.4D (no field) |
| Class resource max | definition | dedicated Channel/Flare **max** on Adrik only |
| Class resource used | `classResourceUsage[id].used` or dedicated used | — |
| Prepared / cantrip picks | `preparedSpellIds` / `knownCantripIds` | — |
| Prepared / cantrip **cap** | view / live helpers | — |
| Always-prepared | feature grants (engine) / `LIGHT_DOMAIN_UNLOCKS` (live) | `spells[].kind === 'domain'` historical rows |
| Custom resources | `customResources[]` | — |
| Historical notes | `spells[]` `kind: 'other'` | not engine input |

---

*End of Milestone 2.4D-A (including 2.4D-A1 sequential composition). Stop for review. Do not implement 2.4D. Do not begin D1.*
