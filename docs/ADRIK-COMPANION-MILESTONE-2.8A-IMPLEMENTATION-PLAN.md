# Adrik Companion — Milestone 2.8A implementation plan

Investigation and planning only. **No application code, data-model, registry, test, or build-configuration changes in this commit.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Milestone | **2.8A** — 2014 Wizard 1–20 + School of Evocation + Land Natural Recovery timing fix |
| Scope authority | [Master 2014 PHB implementation blueprint](ADRIK-COMPANION-MASTER-2014-PHB-IMPLEMENTATION-BLUEPRINT.md) (`e328077`) |
| Field design (Wizard chassis) | [2.8 caster architecture](ADRIK-COMPANION-2.8-CASTER-ARCHITECTURE-DESIGN.md) (`512ba84`, **approved**) |
| Live dispatch proof | [Complete 2014 class/subclass audit](ADRIK-COMPANION-COMPLETE-2014-CLASS-SUBCLASS-AUDIT.md) (`62ba38e`) |
| Regression lock | 2.7C accepted Adrik Light Cleric |
| Ruleset | 2014 Player’s Handbook only |
| Out of scope | 2.8B/C, other seven Wizard schools, EK/AT, third-caster, 2024, Tasha optional, multiclassing, Adrik-table |

This document is the implementation issue for 2.8A. It does **not** start coding. Do not contradict the master blueprint without an explicit conflict note.

---

## Authority: 2.8 design vs master blueprint

The 2.8 design remains authoritative for **spellbook fields, found→inscribe, prepare-from-book, Evocation feature honesty, DATA_VERSION 3 checklist, and collection UI third mode**. The master blueprint **replaces** three 2.8 answers at 2.8A build time. Do not rewrite the 2.8 document.

| Topic | 2.8 design | Blueprint (wins) |
| --- | --- | --- |
| Slot-recovery eligibility | One `slotRecoveryEligible?: boolean` set on finishing a short rest for **both** classes | Discriminated `slotRecoveryWindow?: 'during-short-rest' \| 'after-short-rest'`. Do **not** ship the boolean |
| Spell Mastery / Signature Spells | Text only (2.8 §12 decision 5) | **Required 2.8A automation** (blueprint §5.8, decision 20) |
| Wizard class skills | Omitted from 2.8 creation table | **2 PHB-list skills** via generic choices + 2.7C sources (blueprint §5.7) |
| Natural Recovery UI | Short-rest modal step; same finish-time flag as Arcane | **During** an in-progress short rest, never after Finish |
| Arcane Recovery UI | Same finish-time flag as Land | **After finishing** a short rest, never during |

If a later implementation issue must choose, follow the blueprint column.

**Do not add in 2.8A:** `createdSpellSlots`, `pactMagicUsage`, `bookOfAncientSecretsIds`, Fiendish Resilience fields, `unarmouredBase`, Flexible Casting, known-cantrip requirements, `highestPermittedSpellLevel` pact max. Those are 2.8B/C.

---

## 1. Current-state findings

Nine production classes dispatch through `engineDefinitionFor` → `resolveClassAutomation` (`src/logic/classEngine/production/index.ts`). Wizard is **not** in `PRODUCTION_DEFINITIONS`. `engineDefinitionFor('wizard', RULESET_2014_5E)` is `null`. Creation label is **Wizard (not automated)**.

| Layer | Today | 2.8A gap |
| --- | --- | --- |
| Catalog | `wizard`, `implemented: false`, eight stub schools, notes “Spellbook … not automated”, resource id `arcane-recovery` | Production class + Evocation `implemented: true`; other seven schools stay stored-only |
| Engine | `FIXTURE_WIZARD` has `collection: spellbook`, `ritual: 'book'`, Int+level prepare — **architecture-fixture, never dispatched** | New `wizard2014.ts` with `origin: 'production'` |
| Sheet | `preparedSpellIds`, `knownCantripIds`, `knownSpellIds?`. **No** `spellbookIds` / `wizardFoundSpellIds` | Optional book/found/window fields |
| Prepare | `selectPrepared` requires class-list membership only (`prepare.ts`) | Must also require membership in `spellbookIds` |
| UI | `isKnownCaster = collection.kind === 'known'`. Everything else is Cleric-style prepare-from-list | Third mode `spellbook` |
| Creation deficits | Cantrips / known / secrets only (`choiceCompletion.ts`) | Spellbook count deficit; Wizard skills |
| Slot recovery | `applyNaturalRecovery` succeeds whenever `druid-land-natural-recovery` remaining > 0. Features **Recover** anytime (`ClassResourceControl.tsx`). Tests recover **without** a short rest | Discriminated windows; remove anytime Recover |
| Rest UI | `FeaturesScreen` local `rest` state. Opening the modal does **not** write the sheet. Cancel = close. Complete = `store.shortRest()` | Must begin/cancel/complete rest as real transitions |
| Cast | `useCharacter.castSpell` always spends a slot when `level != null` | Mastery/signature free-cast modes |
| Skills | Rogue 2.7C `grantsSkillProficiency` + `skillProficiencySources` | Copy for Wizard 2 from the PHB list |
| List data | `srdWizardSpells.json` already on `listId: 'wizard'` | Reuse; do not invent a second list |
| DATA_VERSION | `3`. `KNOWN_CHARACTER_KEYS` has no book/window keys | Stay at 3 if §6 checklist passes |

Live prepared casters (Cleric, Druid, Paladin) are `collection: 'class-list'`. Known casters (Bard, Ranger) are `collection: 'known'`. **No production `spellbook`.**

Adrik Light Cleric remains the regression lock: HP 38, AC override 18, Light prepared list, Channel, Warding Flare. New keys must be omitted on that sheet.

---

## 2. Proposed architecture and data changes

### 2.1 Additive `CharacterState` fields (DATA_VERSION stays 3)

```ts
/** Wizard 1st+ spells the table approved as found. Not in the book. Not preparable. Never cantrips. */
wizardFoundSpellIds?: string[]

/** Wizard 1st+ spells inscribed / class-learned. Rituals from here. Source for preparation. Never cantrips. */
spellbookIds?: string[]

/**
 * Open recovery window. Omitted = closed.
 * Land Natural Recovery: 'during-short-rest'
 * Wizard Arcane Recovery: 'after-short-rest'
 * Never both; never a shared boolean.
 */
slotRecoveryWindow?: 'during-short-rest' | 'after-short-rest'
```

Parse only when present and well-typed. **Never** infer:

- `spellbookIds` from `preparedSpellIds`, `wizardFoundSpellIds`, or `knownSpellIds`
- `slotRecoveryWindow` from an unused recovery resource
- Wizard book contents from a catalogue stub sheet

Add all three to `KNOWN_CHARACTER_KEYS`. Omit on Adrik and on pre-2.8A backups.

Wizard **never** writes `knownSpellIds`. Found is **never** preparable.

### 2.2 Resource and choice ids (engine-owned)

| Id | Role |
| --- | --- |
| `wizard-arcane-recovery` | Max 1, `{ short: 'none', long: 'all' }`. Once until a long rest |
| `druid-land-natural-recovery` | Unchanged id. Timing corrected |
| `wizard-class-skills` | Feature; choice id `class-skills`; pick 2; `grantsSkillProficiency` |
| `wizard-spell-mastery-1st` / `wizard-spell-mastery-2nd` | Required at 18; option ids = spell ids in the book of that level |
| `wizard-signature-spells` | Required at 20; pick 2 distinct 3rd-level book spells |
| `wizard-signature-free:<spellId>` | Two 1-max resources, recharge `{ short: 'all', long: 'all' }`, bound to the two signature ids |
| `wizard-evocation-overchannel` | Uses since long rest (counter). Long rest resets. See §4.4 |

Catalog stub resource `arcane-recovery` is metadata only today. Production must use **`wizard-arcane-recovery`**, matching the Land pattern (`druid-land-natural-recovery`). Update the catalog row when `implemented` flips.

Spell Mastery / Signature **selections** live on `classes[0].choices` (generic choice system). Do not add a parallel Wizard-only picker store. Signature **free uses** are resources, not choices.

### 2.3 Shared slot-recovery helper (not a shared flag)

Extract from `applyNaturalRecovery`:

```ts
applySlotRecoveryBudget(state, plan, budget, classLevelLabel): { ok: true } | { ok: false; errors }
```

Same rules as today: sum of chosen slot levels ≤ ⌈class level / 2⌉; reject 6th+; cannot restore more `used` than expended; at least one slot.

Then:

```ts
applySlotRecovery(state, definition, plan, spec: {
  resourceId: 'druid-land-natural-recovery' | 'wizard-arcane-recovery'
  requiredWindow: 'during-short-rest' | 'after-short-rest'
}): Result
```

Fails unless `state.slotRecoveryWindow === requiredWindow` **and** the daily resource remains. On success: restore slots, spend the resource, **clear** `slotRecoveryWindow`.

Land calls with `'during-short-rest'`. Wizard calls with `'after-short-rest'`. A helper that only checks “a window is open” is forbidden.

Keep `applyNaturalRecovery` as a thin Land wrapper so existing import sites can be redirected in the same PR.

### 2.4 Rest state machine (must implement; do not collapse)

Opening the current short-rest modal does not write the sheet. That cannot support “during a rest.” Add explicit actions:

| Action | Sheet effect |
| --- | --- |
| **Begin short rest** (modal opens) | If Land and Natural Recovery remaining → `slotRecoveryWindow = 'during-short-rest'`. Wizard: do **not** set `'after-short-rest'`. Do **not** apply short-rest restores yet |
| **Cancel** (modal close without Take) | Clear window. Daily uses unchanged. **Do not** call `applyCharacterRest`. Arcane must not open |
| **Complete** (`store.shortRest()` / `applyCharacterRest(..., 'short')`) | Apply existing short-rest restores (Ki, Second Wind, …). Ordinary `spellSlots` stay unrestored. Then: **Land** — clear window (recovered or not). **Wizard** with remaining Arcane use — set `slotRecoveryWindow = 'after-short-rest'` and keep a **post-rest** recovery step open. **Wizard** already spent — window stays omitted |
| Recover Natural (success) | Restore slots, spend Land resource, clear window. Rest is still in progress until Complete or Cancel |
| Recover Arcane (success) | Restore slots, spend Wizard resource, clear window, close post-rest step |
| Complete without recovering | Land: window already cleared on Complete; use remaining. Wizard: if they dismiss the post-rest step without recovering, clear window; use remaining. A later qualifying rest the same day may open the **correct** window again |
| Long rest | Recharge both daily resources; clear window; do not recover slots via these features |
| Wrong class | Cleric/Paladin/etc. never write a window |

**UI placement**

- Natural Recovery: **inside** the in-progress short-rest modal only. Remove Features **Recover** on `ClassResourceControl` for `druid-land-natural-recovery`.
- Arcane Recovery: **post-rest** step after Finish only. Never during the rest. Never Features anytime.
- If the app is killed with `'during-short-rest'` still set: Features must resume the in-progress rest (banner or re-open modal). Do **not** expose Recover on Features as a workaround.

Cancelled rest never counts as finished. Completing without recovering does not spend the daily use.

### 2.5 Spellbook mutations

| Function (new) | Writes | Refuses |
| --- | --- | --- |
| `learnSpellbookSpell` | Append to `spellbookIds` | Not Wizard-list; cantrip; above permitted slot level; already in book; would exceed class-feature book target |
| `recordFoundWizardSpell` | Append to `wizardFoundSpellIds` after confirmation | Not Wizard-list; cantrip; already found or in book; above permitted level |
| `inscribeFoundWizardSpell` | Move found → book after confirmation | Id not in found; already in book |
| `removeSpellbookSpell` (only if needed for tests / mistakes) | Drop from book **and** `preparedSpellIds` | Must not re-enter found |

Starting six and every +2 **only** call `learnSpellbookSpell`. They never touch found.

`selectPrepared` when `collection.kind === 'spellbook'`: id must be in `spellbookIds` **and** on the Wizard list (or custom). Found-only ids fail. Always-prepared (Signature Spells) cannot be toggled off. Cap = Int mod + Wizard level (min 1), counting **ordinary** prepared only.

`spellcastingView`: `ordinaryPreparedIds` remain prepared minus always-prepared. Add `spellbookIds` / `wizardFoundSpellIds` on the caster view (or read from state in UI). Issue if prepared contains an id not in the book.

Ritual: `ritual: 'book'` is a **view flag**. UI badge on book spells with `ritual: true`, prepared or not. Do not auto-cast.

### 2.6 Collection UI discriminant

Replace `isKnownCaster` in `SpellsScreen`, `CombatScreen`, `SpellDetail`, `CreationSpellChoices` with:

```ts
type CasterCollectionUi = 'known' | 'prepared-list' | 'spellbook' | 'none'

function casterCollectionUi(view): CasterCollectionUi {
  if (!view || view.kind !== 'caster') return 'none'
  if (view.collection.kind === 'known') return 'known'
  if (view.collection.kind === 'spellbook') return 'spellbook'
  if (view.collection.kind === 'class-list') return 'prepared-list'
  return 'none'
}
```

`spellbook` must **not** fall through to class-list prepare. Combat shortcuts are **prepared-from-book**, not the whole book and not found.

### 2.7 Book target and cantrips

Class-feature book size at Wizard level L:

`6 + 2 × (L − 1)`

All learned spells must be Wizard-list and of a level the Wizard has slots for (`highestPermittedSpellLevel` from ordinary `full-caster-2014` maxes). 2.8A does **not** change that helper for pact.

Cantrips from progression rows: **3 / 4 / 5 at 1 / 4 / 10**. `replaceCantripOnLevelUp` unset/false. Level 1→2, 3→4, 9→10: gain only when the table increases; **never** offer replace. Do not copy Bard/Cleric/Druid `replaceCantripOnLevelUp: true`.

### 2.8 Spell Mastery and Signature Spells (blueprint §5.8)

**Spell Mastery (18)**

- Two required choices: one 1st-level and one 2nd-level Wizard spell **in `spellbookIds`**.
- Count against the prepare cap. **Not** always-prepared.
- Free cast at **lowest** level only while that id is in `preparedSpellIds`. No daily pip.
- Higher-level casting spends a slot; does not consume a special resource.
- **Restudy:** explicit action, table confirms eight hours (same honesty as inscribe). Reopens one or both pickers. Not a rest. Does not open on short/long rest.
- Unpreparing disables free-cast until prepared again; selection stays.

**Signature Spells (20)**

- Two required distinct 3rd-level Wizard spells in the book. No restudy.
- Engine always-prepared from the two choice ids (`spellcastingView` merges them into `alwaysPreparedIds`). They **do not** consume the prepare cap.
- One free 3rd-level use **per id** (two independent resources). Short **or** long rest refills both. Cancelled rest does not.
- Slot-casting the same spell (3rd or upcast) does **not** spend the free use.
- Dropping Wizard / changing class clears picks and free-use state.

`castSpell` must accept a mode:

```ts
{ kind: 'slot'; level: SpellSlotLevel }
| { kind: 'spell-mastery' }      // no slot; requires prepared mastery at lowest
| { kind: 'signature-free' }     // spend that id's free resource; 3rd only
```

Cantrips still pass `level: null` as today.

### 2.9 What not to change

- Class engine rewrite, generic rules language, second component library.
- Default ruleset (creation still offers 2014 vs 2024; 2024 catalog stays empty). No silent 2014 fallback.
- `unarmouredDefence.ts`, pact tables, Bard ritual flag, live nine class-skill backfill (2.8D).
- Adrik-table.

---

## 3. Detailed UI and player workflows

### 3.1 Character creation (generic choice system)

Finish stays blocked by `canCompleteCreation` until:

| Level created | Mandatory |
| --- | --- |
| 1 | 2 class skills (Arcana, History, Insight, Investigation, Medicine, Religion); 3 Wizard cantrips; **6** 1st-level book spells |
| 2+ | Subclass (Evocation implemented; others stored-only); skills; cantrips for that level (3/4/5); book count `6+2×(L−1)` of preparable Wizard spells |
| 18+ | Spell Mastery 1st + 2nd from the **book as it stands at that level** |
| 20 | Signature Spells two 3rds from the book |

**Not** blocking: prepared subset (same policy as Cleric). Found/inscribe is post-creation.

Extend `creationSpellSections` with `spellbook: boolean` and a book-target deficit (`spell:spellbook`). `CreationSpellChoices` renders a **Learn into spellbook** picker labelled as class learning, not copying. `finalizeCreationSheet` closes the book-fill window once the count is met.

Wizard appears in `creationClassOptions` as **automated** once catalog `implemented: true`. Stored-only schools still show **(not automated)** on the subclass picker (`classSelectLabel` / subclass equivalent). Features copy for those schools remains “Stored only. This subclass has no automated features yet.” (`resolve.ts`).

### 3.2 Level-up (`CharacterScreen` preview)

Mirror `additionalOrdinaryKnown`, but only when `collection.kind === 'spellbook'`:

`additionalSpellbookSpells = 2` on every Wizard level gain (not on a non-Wizard level; there is one class today).

- Add **2** book spells of preparable level via `learnSpellbookSpell`.
- **No** cantrip replace. Gain a cantrip only when 3→4 or 4→5 on the table (levels 4 and 10).
- At 2: subclass required before leaving L2 incomplete (existing subclass-at-level tests).
- At 18 / 20: pending mastery / signature rows; disable further level-up while `requiredPending`.
- Upcoming subclass at L1 must **not** block reaching L2 (already true).

Do not reuse `learnKnownSpell` or write `knownSpellIds`.

### 3.3 Spells tab — Wizard

Four honest sections:

1. **Cantrips** — table cap; no replace control.
2. **Found (not in book)** — `wizardFoundSpellIds`. **Record found spell…** → picker (Wizard list, preparable, not already found or inscribed) → confirmation: the DM/table approved the source; gold and time stay at the table. Writes found only.
3. **Spellbook** — `spellbookIds`. **Learn into spellbook** only when class-feature count is short (creation/level-up). **Inscribe from found…** → pick a found id → confirmation that copying is done. If the spell’s school is Evocation **and** the subclass is Evocation, copy says **half time and gold** (1 hour and 25 gp per level vs 2 hours and 50 gp). No unrestricted add-from-list.
4. **Prepared** — subset of the book; `ordinaryPreparedCount` / `preparedLimit`; locked by `spellPreparationOpen` like Cleric. Signature ids shown as always-prepared and excluded from the count. Mastery ids marked “Spell Mastery — at will at lowest level if prepared.”

Ritual badge if `view.ritual === 'book'` and the spell is in the book.

### 3.4 Combat / SpellDetail

Shortcuts: cantrips + prepared-from-book + always-prepared signatures. Not found, not the whole book.

Cast UI:

- Default: spend selected slot (today).
- If Spell Mastery applies (prepared, casting at lowest): offer **Cast at will (Spell Mastery)** vs **Cast with a slot**.
- If Signature free remaining and casting at 3rd: offer **Free Signature use** vs **Cast with a slot**.
- Upcast never uses free Mastery; Signature free is 3rd only.

### 3.5 Features / rest

Subclass, skills, mastery, signature, Overchannel counter, Arcane Recovery **readout** (remaining 0/1) live on Features. Recovery **actions** only in the rest flow (§2.4).

Evocation features are listed with PHB-accurate descriptions (§4). Overchannel shows uses since long rest and the next-use cost copy.

### 3.6 Switching subclass

Evocation → stored school: drop Evocation features, Overchannel counter, Savant inscribe copy. Book, prepared, mastery, signature, Arcane Recovery **stay** (class chassis). Switching back to Evocation does not invent Overchannel uses.

---

## 4. Feature-by-feature 2014 PHB accuracy

### 4.1 Wizard class chassis

| Level | Feature | App |
| ---: | --- | --- |
| 1 | Hit die d6 | Existing hit-die from catalog/engine |
| 1 | Proficiencies | **Armor none.** Weapons: daggers, darts, slings, quarterstaffs, light crossbows via `grant-proficiency`. Saves Int/Wis. **No** armour training |
| 1 | Skills | **Required** pick 2 from Arcana, History, Insight, Investigation, Medicine, Religion. Rogue pattern. Independent Character-tab ticks preserved |
| 1 | Spellcasting | Int; `full-caster-2014`; prepare Int + Wizard level (min 1); replace-all on long rest; rituals from **book** |
| 1 | Spellbook | Starting 6 first-level into `spellbookIds`; +2 per Wizard level; found→inscribe for copies |
| 1 | Arcane Recovery | §2.3–2.4. Budget ⌈Wizard level / 2⌉, 1st–5th only, once until long rest, **after finishing** a short rest |
| 2 | Arcane Tradition | Required subclass |
| 4/8/12/16/19 | ASI | Existing events; manual scores |
| 18 | Spell Mastery | §2.8 — not text |
| 20 | Signature Spells | §2.8 — not text |

PHB copy time/gold for non-Savant inscription stays **table-confirmed** (2.8 decision 1). The app does not track gp or hours as numbers.

### 4.2 School of Evocation (`implemented: true`)

| Level | Feature | Support | Notes |
| ---: | --- | --- | --- |
| 2 | Evocation Savant | **Copy only**, at inscribe time | PHB: half gold and time to copy an **evocation** spell into the book. Confirmation text: 1 hour and 25 gp per level (vs 2 hours and 50 gp). No gold ledger. Non-evocation inscription copy stays full cost |
| 2 | Sculpt Spells | **Descriptive** | PHB: 1 + spell level creatures automatically succeed the save and take no damage. Feature text must state that formula. **Do not** claim the app picks creatures or skips damage |
| 6 | Potent Cantrip | **Descriptive** | Failed save / missed cantrip still deals half damage. No auto damage |
| 10 | Empowered Evocation | **Descriptive** | Add Int mod to Wizard evocation spell damage. No auto damage |
| 14 | Overchannel | **Track uses + descriptive damage** | See §4.4 |

Do **not** auto-learn evocation list spells. Savant is not a second book.

### 4.3 Other seven schools

`implemented: false`, empty `features` / `resources`, selectable, “Stored only.” Grant nothing. Tests: Abjuration/…/Transmutation isolation like Light vs other domains.

### 4.4 Overchannel — recommendation

PHB: when you cast a **1st–5th** Wizard **evocation** that deals damage, you can deal maximum damage. The **first** use after a long rest has no extra cost. **Each later use** before the next long rest: after the spell, take **2d12 necrotic per slot level**, which ignores resistance and immunity. Not cantrips (1st–5th only).

The app does not resolve combat damage or HP cost. A pure text block would hide the only trackable rule (first use free, later uses cost).

**Recommend: track uses since long rest; do not automate damage or HP.**

- Resource or counter `wizard-evocation-overchannel`, used starts 0, long rest sets used to 0. Player taps **Record Overchannel** when they used it in play.
- UI copy:
  - used = 0: “First Overchannel after a long rest deals maximum damage on a 1st–5th Wizard evocation. No extra cost.”
  - used ≥ 1: “Further Overchannels this rest: after the spell, take 2d12 necrotic per slot level (in play; ignores resistance and immunity). The app does not apply HP.”
- Do **not** auto-max damage, auto-apply necrotic, or spend slots.

This is honest tracking, not fake combat. If Marc prefers text-only, drop the counter; do not pretend HP is applied.

### 4.5 Land Natural Recovery (shared correction)

Keep id, budget, 6th+ rejection, long-rest recharge. **Change only timing** to during an in-progress short rest. Rewrite `druid2014.test.ts` cases that recover without a rest. Anytime Features Recover is a bug, not a pattern.

---

## 5. File-level implementation plan

Shared changes first. Wizard-specific after the book and window primitives exist. Do not redesign the engine.

### 5.1 Shared (also used later by 2.8B/C UI habits)

| File | Change | Why | Affects | Tests |
| --- | --- | --- | --- | --- |
| `src/types.ts` | Optional `wizardFoundSpellIds`, `spellbookIds`, `slotRecoveryWindow` | Persist three collections + recovery window | Backup allowlist; all sheets omit by default | `validate.test.ts` |
| `src/logic/validate.ts` | Keys + parse/serialize; never backfill | DATA_VERSION 3 safety | Old backups; unrecognized keys | Round-trip Adrik omit; Wizard round-trip |
| `src/logic/classEngine/slotRecovery.ts` | Extract budget helper; `applySlotRecovery` with **requiredWindow**; keep Land wrapper | One budget, two timings | Land Recover | New window tests; rewrite anytime cases |
| `src/logic/classAutomation.ts` | `beginShortRest` / `cancelShortRest`; Complete sets Wizard after-window; `applyCharacterNaturalRecovery` + Arcane sibling; book learn/found/inscribe dispatch | Rest machine + mutations | Features rest; Land; Wizard | Rest cancel/complete tests |
| `src/logic/classEngine/prepare.ts` | `selectPrepared` book membership; `learnSpellbookSpell`; found/inscribe | Prepare ⊂ book | Cleric/Druid/Paladin **unchanged** (class-list branch) | Cleric prepare still class-list; Wizard book gate |
| `src/logic/classEngine/spellcasting.ts` | View issues for prepared ⊄ book; expose book/found; merge signature always-prepared | Honesty | Prepared caps | Cap + always-prepared counts |
| `src/logic/choiceCompletion.ts` | `spell:spellbook` deficit; `creationSpellSections.spellbook` | Creation gate | Bard/Ranger known path unchanged | `choiceCompletion.test.ts` |
| `src/components/CreationSpellChoices.tsx` | Book section | Starting 6 / high-level book | Known/cantrip sections unchanged | Creation Wizard |
| `src/screens/SpellsScreen.tsx` | `casterCollectionUi`; found/book/prepared sections; ritual-from-book badge | Third mode | Known vs class-list must keep working | Device + unit where practical |
| `src/screens/CombatScreen.tsx` | Same discriminant; shortcuts = prepared-from-book | Avoid listing the whole book | Bard secrets merge stays on `known` | Combat shortcuts |
| `src/components/SpellDetail.tsx` | Discriminant; free-cast vs slot | Mastery/signature | Cleric cast still spends slots | Cast mode tests |
| `src/components/ClassResourceControl.tsx` | Remove anytime Recover for Land (and never add it for Wizard) | Timing bug | Land Features | No Recover button when window closed |
| `src/screens/FeaturesScreen.tsx` | Begin/cancel/complete; Land recover **in** short-rest modal; Wizard recover **after** complete | Rest machine | All classes’ rest copy | Modal cancel does not restore Ki |
| `src/hooks/useCharacter.ts` | Wire new actions; `castSpell` mode | Persistence | Existing `castSpell(level, concentration)` can wrap `{ kind: 'slot' }` | Slot spend regression |
| `src/screens/CharacterScreen.tsx` | +2 book spells on Wizard level-up; no cantrip replace | Class learning | Bard/Ranger `additionalOrdinaryKnown` unchanged | Level-up +2 |
| `src/logic/classEngine/resources.ts` (if needed) | Dynamic signature free resources keyed by chosen ids | Per-spell free uses | Other resources unchanged | Signature rest refill |

`unarmouredDefence.ts` **untouched**.

### 5.2 Wizard-specific

| File | Change | Why | Affects | Tests |
| --- | --- | --- | --- | --- |
| **New** `src/logic/classEngine/production/wizard2014.ts` | Full 1–20 definition, Evocation implemented, seven schools stored-only, skills, mastery, signature, Arcane Recovery, Overchannel counter | Production class | Dispatch | `wizard2014.test.ts` |
| `src/logic/classEngine/production/index.ts` | Register `WIZARD_2014` | Live dispatch | `productionClassDefinitions` grows by one | Registry tests |
| `src/data/classCatalog.ts` | `wizard.implemented: true`; `wizard-evocation.implemented: true`; notes honest; resource id aligned; other schools stay false | Creation labels | Subclass picker | `characterCreation.test.ts` “Wizard (automated)”; Evocation automated; Abjuration not |
| **New** `src/logic/classEngine/production/wizard2014.test.ts` | Chassis, book, recovery, Evocation, isolation | Lock PHB | — | §7 |
| `src/logic/classEngine/production/druid2014.test.ts` | Recovery **requires** during-window | Land correction | Old anytime tests **must fail then be rewritten** | §7 |
| `src/data/srdWizardSpells.json` | **No content change** unless a missing PHB id blocks a test | List already exists | — | `isSpellOnList('wizard', …)` |

Fixtures (`FIXTURE_WIZARD`) stay architecture-only. Do not dispatch them. Production ids must not be `fx-wizard-*`.

### 5.3 Suggested internal sequence (one milestone, reviewable steps)

1. Types + validate (fields omitted on Adrik).
2. Slot-recovery helper + rest begin/cancel/complete + Land timing (can land with Druid tests **before** Wizard UI).
3. Prepare-from-book + learn/found/inscribe (helpers + tests; UI can follow).
4. Collection UI third mode + creation book section.
5. `wizard2014.ts` + catalog + registry + skills.
6. Spell Mastery + Signature + cast modes.
7. Evocation features + Overchannel counter + Savant inscribe copy.
8. Full regression + Android.

Do not merge 2.8B/C into this sequence.

---

## 6. Migration and compatibility strategy

**DATA_VERSION stays 3** if this checklist holds (2.8 §8.1, adapted to `slotRecoveryWindow`):

1. New keys on `KNOWN_CHARACTER_KEYS`.
2. Parse only when present; never backfill book from prepared/found; never open a recovery window because a resource remains.
3. `migrateCharacter` / `projectEngineSlots` unchanged for ordinary slots; do not invent pact fields.
4. Serialize: Light Cleric fixture omits the three new keys. Existing Land sheets omit `slotRecoveryWindow` (treated as closed — tighter than today’s anytime button, and correct until they begin a short rest).
5. Old APK reading a new Wizard backup: unknown keys → `unrecognized` (same as `knownSpellIds` in 2.7C). New APK reading old Cleric: unchanged.
6. `version > 3` still rejected. Staying at 3 is valid **only** because old keys do not change meaning.

Bump to **4** only if implementation would reinterpret `preparedSpellIds` or `spellSlots`. Prefer not to.

| Existing data | 2.8A effect |
| --- | --- |
| Adrik Light Cleric | No new keys; spells/resources/HP/AC unchanged |
| Ranger / Bard | Still `knownSpellIds`; no book |
| Land Druid | Same recovery id and budget; **eligibility corrected**; Features Recover removed |
| Catalogue Wizard stubs in old backups | Stay `automation: none` until the player’s app has production Wizard **and** they open/create an engine Wizard. Do not auto-migrate a stub into a book |
| Unsupported classes/subclasses | Unchanged stored-only contract |
| `CharacterRecord.ruleset` | Sole ruleset authority. 2.8A is `dnd-5e-2014` only. 2024 catalog remains empty. No fallback |

Independent skill ticks on any sheet stay. Wizard class skills add sources; they do not wipe `independent`.

---

## 7. Test matrix

### 7.1 Automated — Wizard (`wizard2014.test.ts`)

| Case | Expect |
| --- | --- |
| Registry | `engineDefinitionFor('wizard', 2014)` production; 2024 null; fixtures not dispatched |
| L1 creation | Blocked until 2 skills, 3 cantrips, 6 first-level **book** spells. Found empty. Prepared optional |
| L5 create | Book target 14; cantrips **4**; prepare cap Int+5 |
| Cantrips | 1→2 no replace; 3→4 gains 4th; 9→10 gains 5th |
| Prepare ⊂ book | Cannot prepare found-only or off-book Wizard-list id |
| Prepare cap | Int 16 L5 → 8 ordinary; signatures excluded from cap at 20 |
| Ritual | `ritual: 'book'`; no auto-cast |
| +1 level | Book +2 preparable **directly**; not found; not `knownSpellIds` |
| Record found | Confirmation path; found only; not preparable |
| Inscribe | found → book only; cannot inscribe unknown found; Evocation Savant copy when school is Evocation |
| Arcane Recovery | Fails before rest, during rest, after cancel, when spent; succeeds only with `'after-short-rest'` and remaining use; budget ⌈L/2⌉; reject 6th; clears window |
| Multiple short rests | Unused Arcane can open again after a later **completed** short rest the same day; spent cannot |
| Long rest | Recharges Arcane; clears window; does not restore via this feature |
| Spell Mastery | L17 no pending; L18 pending until both picks; reject wrong level / not in book / cantrip / found-only; unprepared cannot free-cast; prepared lowest does not decrement slots; upcast decrements a slot; restudy only after the study action |
| Signature Spells | Two distinct 3rds; always prepared; cap unchanged; each free use independent; short **or** long rest refills; cancel does not; slot-cast leaves free use |
| Evocation | Features at 2/6/10/14; Overchannel counter resets on long rest; other schools grant none |
| Skills | 2 from PHB list; sources on `skillProficiencySources`; independent ticks preserved |
| Backup | Wizard omits `knownSpellIds`; Adrik omits book/found/window |
| Isolation | Cleric `preparedSpellIds` unchanged with a Wizard in the library |

### 7.2 Automated — Land recovery rewrite (`druid2014.test.ts`)

| Case | Expect |
| --- | --- |
| Begin short rest + remaining use | Window `'during-short-rest'`; Recover succeeds |
| Recover during rest | Slots restored; resource spent; window cleared; rest not yet “finished” until Complete |
| Complete after recover | Short-rest resources restore; Arcane window does **not** open on a Druid |
| Complete without recover | Window cleared; daily use remaining; later short rest can open during-window again |
| Cancel | Window cleared; use remaining; no short-rest restores |
| After complete | Recover **fails** (wrong window) |
| Spent use | Begin does not open window |
| Anytime Features | `applyNaturalRecovery` without during-window **fails** (rewrite current tests) |
| Budget / 6th+ / double-use | Unchanged failures |
| Adrik | Never a recovery window |

### 7.3 Automated — rest cancel vs complete (shared)

Ki / Second Wind restore **only** on Complete, not on Cancel. Cleric/Paladin short rest never sets a window. Wizard Complete without remaining Arcane use does not set `'after-short-rest'`.

### 7.4 Automated — regression (every 2.8A PR)

| Class | Must still pass |
| --- | --- |
| **Adrik Light Cleric** | Prepared = cleric ∪ domain; long-rest replace-all; Warding Flare; Channel; HP 38; AC 18; omits new keys |
| Paladin Devotion | Half caster; oath always-prepared; no book |
| Ranger Hunter / Bard Valor | Known tables; Secrets budget; **do not** change Bard cantrip replace in 2.8A |
| Fighter BM / Rogue Thief / Barbarian Berserker / Monk Open Hand | Rest still restores their resources; no slot UI regression |
| Production registry | Grows by Wizard only; fixtures absent from `engineDefinitionFor` |

Existing `*.test.ts` for those classes stay green. Do not weaken them.

### 7.5 Android / device (required before 2.8A is called complete)

Automated tests cannot prove rest-modal layout or SAF backups.

| Flow | Pass |
| --- | --- |
| Create L1 Wizard | Skills, 3 cantrips, 6 book spells; Finish; no found spells |
| Create L5 | Book 14; 4 cantrips; prepare subset; subclass Evocation |
| Record found → inscribe | Two confirmations; cannot add a list spell straight to the book |
| Prepare / long rest | Re-prepare from book only |
| Short rest Wizard | No Recover during modal; after Finish, Arcane plan; cancel does not offer Arcane |
| Short rest Land | Recover **inside** modal only; Features has no Recover; cancel does not restore slots via Natural Recovery |
| L18 / L20 | Mastery/signature pending; free vs slot in SpellDetail; restudy; signature refill on short rest |
| Light Cleric | Still prepares from class list; backup/restore Adrik and Wizard |
| Stored school | Abjuration selectable; no Evocation features |

A screenshot is not verification. Exercise create → choices → rest cancel → rest complete → switch subclass → backup.

**Without a device (implementation may proceed):** Vitest, production lint, web build, `cap sync`, assembleDebug. Do not skip the device pass at milestone close.

---

## 8. Dependencies, risks, and unresolved decisions

### 8.1 Dependencies

- 2.7C accepted (done): choice system, `skillProficiencySources`, Adrik lock.
- Land Druid live (done): recovery id/budget to correct, not replace.
- Wizard SRD list already in `srdWizardSpells.json`.
- **Not** blocked on 2.8D (live-nine skills). Wizard skills ship on this chassis.
- **Not** blocked on 2.8B/C, creature sheet, or other schools.

### 8.2 Risks

| Risk | Mitigation |
| --- | --- |
| Wizard UI falls through `!== 'known'` and prepares from the full list | `casterCollectionUi`; tests that a Wizard-list id not in the book cannot prepare |
| One eligibility boolean makes both recoveries available | Discriminated window; tests listed in §7.2–7.3 |
| Cancelled rest opens Arcane | Cancel clears window and does not call `applyCharacterRest` |
| Land tests still encode anytime Recover | Rewrite in the same PR as the helper |
| Book poisoned by found or `knownSpellIds` | Separate mutations; isolation tests |
| Signature treated as at-will | Free resource per id; slot-cast leaves it |
| Mastery treated as always-prepared | Must sit in ordinary prepared; cap includes them |
| Overchannel auto-HP | Counter + copy only |
| Adrik backup grows new keys | Validate omit tests; device restore |

### 8.3 Decisions for Marc (recommended answers)

| # | Decision | Recommendation |
| ---: | --- | --- |
| A | Overchannel | **Track uses since long rest**; damage/HP stay in play. §4.4 |
| B | Rest in progress after process death | Persist `slotRecoveryWindow`; Features resumes in-progress rest. Do not offer Features Recover |
| C | Remove from spellbook | Allow dropping a book spell (also drops prepared). Does **not** return to found. Rare; needed for mistakes |
| D | Finish require prepared spells? | **No** (2.8 decision 3). Book + cantrips + skills (+ subclass/mastery/signature at those levels) |
| E | Gold/time numbers | **Confirmations only** (2.8 decision 1). Savant changes the confirmation copy, not a ledger |

2.8 §12 decisions 1–3 remain. Decision 4 is replaced by blueprint windows. Decision 5 is replaced by blueprint §5.8.

---

## 9. Recommended implementation sequence and acceptance criteria

### 9.1 Sequence

Ship **one** 2.8A milestone in the internal order in §5.3. Do not open 2.8B/C. Do not implement the other seven schools.

### 9.2 Acceptance — 2.8A is done when all of the following are true

1. `engineDefinitionFor('wizard', 'dnd-5e-2014')` is production; 2024 Wizard is still null.
2. Evocation is `implemented: true`. The other seven schools are stored-only and grant nothing.
3. Wizard 1–20 chassis matches §4.1: skills, cantrips 3/4/5 with **no** replace, book 6 then +2/level, prepare Int+level from the book, rituals from the book, Arcane Recovery after finishing a short rest, Spell Mastery, Signature Spells.
4. Found ≠ book ≠ prepared. No unrestricted add-to-book. Class learning does not use the found queue.
5. Land Natural Recovery works **only** during an in-progress short rest. Features anytime Recover is gone. Cancelled rest does not finish a rest or open Arcane.
6. `canCompleteCreation` / level-up gate on skills, cantrips, book count, subclass at 2+, mastery at 18, signatures at 20. Prepared subset does not block Finish.
7. Adrik Light Cleric unchanged except the Land recovery UX if that character were a Druid (Adrik is not). Adrik backup omits new keys. HP 38, AC 18, Light spells.
8. DATA_VERSION 3 with the §6 checklist, or an explicit bump to 4 if the checklist cannot be met.
9. Automated matrix §7 green. Android §7.5 exercised end to end.
10. No Sorcerer, Warlock, EK, AT, 2024, Tasha, or multiclass leakage.

Until Marc agrees this plan, **do not** change application code, data models, production registries, tests, or build configuration.

---

This document does not start 2.8A coding. Issue implementation from §5.3 after approval.
