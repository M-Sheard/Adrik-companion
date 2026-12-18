# Adrik Companion — 2.8 caster architecture design

Wizard, Sorcerer, and Warlock (2014 PHB). **Design only. No application code in this commit.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Authoritative baseline | [Complete 2014 class/subclass audit](ADRIK-COMPANION-COMPLETE-2014-CLASS-SUBCLASS-AUDIT.md) (`62ba38e`) |
| Production baseline HEAD | `1fc5c6d` (2.7C accepted) plus later documentation commits |
| Ruleset | 2014 Player’s Handbook only |
| 2024 / multiclassing / extra books | Out of scope |
| 2.7C | Complete: reviewed, Android-tested, accepted |

`CharacterRecord.ruleset` remains the sole ruleset authority. Architecture fixtures never dispatch. Unimplemented subclasses stay `implemented: false` with the existing stored-only contract.

This design does **not** start 2.8A–C. Implementation waits until Marc agrees the sequence and the product answers in §12.

**2014 only.** Do not import Tasha’s optional class features (including cantrip replacement on level-up) or 2024 rules. Existing Bard `replaceCantripOnLevelUp: true` is out of 2.8 and must not be copied.

---

## 1. Recommended architecture (one page)

Do not rewrite the class engine. Add three **typed collections / slot models** that the live UI currently collapses into “known vs prepared”:

| Class | Collection | Slots | New sheet fields | Reuse |
| --- | --- | --- | --- | --- |
| Wizard | `spellbook` | Ordinary full caster `spellSlots[1–9]` | `spellbookIds?: string[]` | Cleric prepare-from-cap, Druid Arcane-like recovery |
| Sorcerer | `known` | Ordinary full caster `spellSlots[1–9]` plus optional created extras | `createdSpellSlots?: Partial<Record<1–5, number>>` | Bard/Ranger known path, Ki-like points pool |
| Warlock | `known` | **Pact Magic only** | `pactMagicUsage?: { used: number }` | Known path, choice `pickByMinLevel`, **not** `spellSlots` |

**Hard separations**

- Wizard **found** ≠ **book** ≠ **prepared**: `wizardFoundSpellIds` ≠ `spellbookIds` ≠ `preparedSpellIds`. None of these is `knownSpellIds`.
- Book of Ancient Secrets ≠ Wizard spellbook ≠ Warlock `knownSpellIds`.
- Pact usage ≠ `spellSlots[1–9]`. `projectEngineSlots` continues to zero ordinary maxes for pact casters.
- Mystic Arcanum ≠ 6th–9th ordinary slots and ≠ pact slots. Four long-rest resources + four spell choices.
- Flexible Casting is the **only** dual-write: sorcery points (`classResourceUsage`) ↔ ordinary slots (table + `createdSpellSlots`). That is conversion, not duplicated truth.
- Combat effects stay descriptive. Tracking uses and showing PHB text is honest; auto-maxing Overchannel or Agonizing Blast damage is not.
- 2014 cantrips are **gained** at table levels only. There is **no** cantrip replacement on level-up for Wizard, Sorcerer, or Warlock.

**DATA_VERSION stays 3** if and only if the safety checklist in §8 passes. Optional fields are **not** automatically safe. A bump to 4 is required if any existing field changes meaning.

**Build order:** shared spellbook + generalised slot recovery with **2.8A Wizard + Evocation**, then **2.8B Sorcerer + Draconic + Font of Magic**, then **2.8C Warlock + Fiend**. Do not combine the three classes.

---

## 2. Current production constraints (evidence)

Live dispatch (`src/logic/classAutomation.ts`) returns `engine` only for the nine production classes. Wizard / Sorcerer / Warlock: catalogue `implemented: false`, `engineDefinitionFor` → `null`.

Engine **types** already allow `collection: 'spellbook' | 'known' | 'class-list'` and `slotProgression: 'pact'` (`src/logic/classEngine/types.ts`). Fixtures exercise those tags. The **sheet and UI do not**.

| Runtime fact | Evidence | Design consequence |
| --- | --- | --- |
| UI forks on `collection.kind === 'known'` vs everything else | `SpellsScreen.tsx`, `CombatScreen.tsx`, `SpellDetail.tsx` | Wizard spellbook currently looks like a Cleric. Need a third mode. |
| Creation spell sections: cantrips / known / secrets only | `choiceCompletion.ts` `creationSpellSections` | Wizard starting book is ungated today. Add a `spellbook` section. |
| `selectPrepared` uses the class `listId`, not a book | `prepare.ts` | Must reject ids not in `spellbookIds`. |
| `highestPermittedSpellLevel(null) === 0` | `prepare.ts` | Pact casters cannot learn leveled spells until this reads pact slot level. |
| `projectSlotUsage(null)` writes all-zero `spellSlots` | `spellcasting.ts` | Correct for Warlock **if** pact is stored elsewhere. Fatal if pact is stuffed into 1–9. |
| Long rest restores every `spellSlots.used` | `resources.ts` `restoreAllSpellSlots` | Must not be the Pact Magic restore. Pact restores on **short** rest (and long rest as well, PHB). |
| Short rest does not touch `spellSlots` | `applyShortRest` | Pact restore belongs in engine `applyResourceRest` **or** a dedicated pact branch — not in ordinary slots. |
| Slot recovery is Druid-id-hardcoded and **not** gated on a short rest | `slotRecovery.ts`; `ClassResourceControl.tsx` Recover anytime remaining > 0 | Generalise the helper **and** fix eligibility. Do not copy Land’s current anytime button. |
| Unarmoured Defence only adds extra abilities to **10**+Dex | `unarmouredDefence.ts`, `calculatedEquipmentAc` | Draconic 13+Dex needs a **base**, not Monk/Barb numbers. |
| `maxHp` is a stored sheet number | `CharacterState.maxHp` | Do not silently rewrite Adrik’s 38. Draconic HP is a derived bonus with a visible breakdown. |
| `classResourceUsage` stores **used** only | `types.ts` | Fits sorcery points, Arcane Recovery (1), Arcanum (1 each), Dark One’s Own Luck. Does **not** encode pact slot **level**. |
| Choice prerequisites have no “know this cantrip” | `ChoiceRequirement` | Agonizing Blast needs a new requirement kind in 2.8C. Pact Boon gates already work via `{ kind: 'choice', featureId, optionId }`. |
| `pact-2014` is still `architecture-fixture` | `slotTables.ts` | Promote in 2.8C, not 2.8A. |
| 2024 sorcerer fixture is prepared class-list | `FIXTURE_SORCERER_2024` | Must not leak into 2014 production. |

Adrik remains a 2014 Light Domain Cleric. Every 2.8 milestone regressions that sheet.

---

## 3. Proposed data model and types

### 3.1 Fields to add on `CharacterState`

```ts
/** Wizard: 1st+ spells found and table-approved, not yet inscribed. Never cantrips. */
wizardFoundSpellIds?: string[]

/** Wizard: 1st+ spells inscribed in the book. Never cantrips. Independent of preparedSpellIds. */
spellbookIds?: string[]

/**
 * True only as part of finishing a short rest, for Arcane Recovery / Natural Recovery.
 * Omitted or false: applySlotRecovery must fail even if the daily use remains.
 */
slotRecoveryEligible?: boolean

/**
 * Sorcerer Flexible Casting: extra 1st–5th slots created from points.
 * Cleared on long rest. Table maxes still come from the slot registry.
 */
createdSpellSlots?: Partial<Record<1 | 2 | 3 | 4 | 5, number>>

/**
 * Warlock Pact Magic expended count. Slot level and max count come from the
 * pact table via SpellcastingView.pact — never from spellSlots[1–9].
 */
pactMagicUsage?: { used: number }

/**
 * Book of Ancient Secrets ritual spells. Independent of spellbookIds and knownSpellIds.
 * Initial two 1st-level rituals plus later found rituals.
 */
bookOfAncientSecretsIds?: string[]

/** Fiendish Resilience: current damage type. Changed after a short or long rest, not a permanent L10 pick. */
fiendishResilienceType?: string

/** True after a Fiend 10+ short or long rest until the type is confirmed or the window is closed. */
fiendishResilienceOpen?: boolean
```

Optional, omitted when empty / unused / false, added to `KNOWN_CHARACTER_KEYS`. Parse must **not** infer:

- `spellbookIds` from `wizardFoundSpellIds`, `preparedSpellIds`, or `knownSpellIds`
- `bookOfAncientSecretsIds` from `spellbookIds` or `knownSpellIds`
- `pactMagicUsage` from `spellSlots`
- `createdSpellSlots` from `spellSlots.max` above the table
- `slotRecoveryEligible: true` from an unused recovery resource
- `fiendishResilienceOpen: true` on old Fiend sheets (omit = closed)

`knownSpellIds` stays Ranger/Bard/Sorcerer/Warlock **known lists** only. Wizard never writes it. *Find familiar* from Pact of the Chain is a **granted ritual**, not an entry in `knownSpellIds`.

### 3.2 Alternatives compared

#### Spellbook storage

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **A. `wizardFoundSpellIds` + `spellbookIds`** | Found/approved ≠ inscribed ≠ prepared; copy cannot browse the full list into the book | Two arrays | **Choose** |
| B. `spellbookIds` only, with a confirm modal to add any Wizard-list spell | Smaller | The list still *is* unrestricted add-from-catalogue; easy to treat as a known list | **Reject** |
| C. Reuse `knownSpellIds` as the book | No new field | Mixes Ranger known-list rules with book+prepare | **Reject** |

#### Pact Magic storage

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **A. `pactMagicUsage?: { used: number }` + view for level/max** | Cannot collide with `spellSlots`; long-rest `restoreAllSpellSlots` cannot “fix” pact by accident; UI can show “2 × 3rd-level pact slots” | New field + spend path in `SpellDetail` | **Choose** |
| B. `classResourceUsage['warlock-pact-magic']` | Short-rest recharge already exists | Pact slots are not Ki; Features pips would duplicate Spells pips unless special-cased; slot **level** still not in the map | Acceptable fallback, worse honesty |
| C. Project into `spellSlots[pactLevel]` | Existing pip UI | Mixes with ordinary slots; `applyLongRest` restores them as full-caster slots; multiclass later becomes poisonous | **Forbidden** |

Max and level are **never** stored on the sheet. They are always `pactFrom(definition, classLevel)`. Used is clamped to that max on read (same pattern as `projectSlotUsage`).

#### Created sorcery slots (Flexible Casting → slot)

PHB: creating a slot can exceed the table; created slots vanish on long rest; cannot create 6th+.

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **A. `createdSpellSlots` extras; effective max = table + created** | Table max stays registry truth; long rest deletes extras by omitting the field | UI must show effective max | **Choose** |
| B. Inflate `spellSlots[n].max` in place | Simple write | Duplicates registry; must remember to reset max on long rest or `projectEngineSlots` | Easy to leave a 6th phantom max |
| C. Only refund expended slots (no extras) | Smaller change | Not 2014 Flexible Casting | **Reject** |

Slot → points spends an **unexpended** effective slot: decrement `createdSpellSlots` first, else increment `spellSlots[n].used`.

#### Draconic hit points

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **A. Derived bonus in `effectiveMaxHp`, stored `maxHp` unchanged** | Cannot rewrite Adrik; breakdown can show “+N Draconic Resilience” | Player who already typed the +1 into Max HP double-counts | **Choose**, with Character-tab copy that Max HP is before this bonus |
| B. Write +1 into `maxHp` on each level-up | Matches some paper sheets | Changing subclass or loading old drafts double-applies; Adrik-style overrides become unclear | Reject |

#### Draconic AC

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **A. Extend unarmoured AC with `unarmouredBase` (13) when no armour** | One calculation path; Monk/Barb stay 10 + extras | Small change to `calculatedEquipmentAc` | **Choose** |
| B. New unrelated AC formula in Combat only | Isolated | Two AC engines | Reject |
| C. Reuse Monk `unarmoured-defence` 10+Dex+Wis | Fast | **Wrong rule** | **Forbidden** |

PHB Draconic Resilience: “While you aren’t wearing armor, your AC equals 13 + your Dexterity modifier.” It does **not** forbid a shield. **Recommended product answer:** shield +2 still applies (same as unarmoured 10+Dex+shield). Record as a decision in §12.

#### Mystic Arcanum

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **A. Four choice features (11/13/15/17) + four 1/long-rest resources; spell id is the chosen option** | No 6–9 `spellSlots`; Magical Secrets stays Bard-only | Cast UI must spend the matching resource | **Choose** |
| B. Write `spellSlots[6–9].max = 1` | Existing pips | Explicitly forbidden by the audit | **Forbidden** |
| C. Treat as extra known spells cast with pact slots | Simple | Illegal 2014 (Arcanum is not Pact Magic) | **Forbidden** |

#### DATA_VERSION

| Option | When | Verdict |
| --- | --- | --- |
| **Stay at 3** | New keys optional; whitelist; no reinterpretation of existing keys; tests prove Light Cleric backups bit-identical in meaning | **Default** |
| Bump to 4 | Any change to what `spellSlots`, `knownSpellIds`, or omitted flags mean | Use only if 3 cannot be honest |

Optional fields failed this bar if: old Light Cleric would gain a spellbook; Warlock projection filled 1–9; prepare accepted class-list ids for a book caster.

---

## 4. Shared engine changes (build once)

No generic rules language. These are typed extensions of existing modules.

### 4.1 Spellcasting view and prepare

- Keep `SpellCollection` as four kinds. UI and `choiceCompletion` must switch on `known` | `spellbook` | `class-list`, not a boolean.
- `selectPrepared`: if `collection.kind === 'spellbook'`, every toggled id must be in `spellbookIds` (plus existing always-prepared grants). Class-list prepare (Cleric/Druid/Paladin) unchanged.
- New `recordFoundWizardSpell` (found list only) and `inscribeFoundWizardSpell` (found → book). Starting six and level-up +2 write **directly** to `spellbookIds` (PHB “Learning Spells of 1st Level and Higher”), never through the found queue. There is no free `selectSpellbookSpell` from the full Wizard list.
- **No** cantrip replace helper for 2014 Wizard, Sorcerer, or Warlock. Leave `replaceCantripOnLevelUp` unset/false on those definitions. Do not copy Bard’s current flag.
- `highestPermittedSpellLevel` becomes:

  `max(ordinary highest from slotMaxes, pact?.slotLevel ?? 0)`

  Wizard/Sorcerer ignore pact (null). Warlock ignores ordinary maxes (null). Do not special-case class id.

- `ritual: 'book'`: view flag only for UI copy (“Ritual from the book, even if not prepared”). Do not auto-cast.

### 4.2 Slot recovery (Wizard Arcane Recovery + Land Natural Recovery)

PHB:

- **Arcane Recovery:** once per day **when you finish a short rest**, recover expended slots totaling ≤ half Wizard level (rounded up); no 6th+.
- **Natural Recovery:** **during a short rest**, same budget rule; cannot use again until a long rest.

Today’s Land implementation is **not** rules-accurate. `applyNaturalRecovery` succeeds whenever the daily resource remains (`slotRecovery.ts`). `ClassResourceControl` offers Recover on Features at any time. Tests in `druid2014.test.ts` recover without a short rest. **Do not perpetuate that.**

**Shared correction** (2.8A, both classes):

1. Keep the existing resource: max 1, `{ short: 'none', long: 'all' }`, ids `druid-land-natural-recovery` and `wizard-arcane-recovery`. That still means “once until a long rest.”
2. Add `slotRecoveryEligible?: boolean`. Omitted/false = not finishing a short rest.
3. `applyCharacterRest(..., 'short')` sets `slotRecoveryEligible: true` only if that character has remaining recovery uses. Long rest sets it **false** and recharges the resource.
4. Extract `applySlotRecovery(state, definition, plan, spec)`. It **fails** unless `slotRecoveryEligible === true` **and** the resource remains. On success: restore slots, spend the resource, set `slotRecoveryEligible: false`.
5. Short-rest UI is the **only** place to choose the slot plan. Offer recovery as a step of the short-rest modal. Confirming rest without a plan clears eligibility (they missed that rest’s window). A later short rest the same day may open it again **only if** the resource is still unused.
6. Remove the anytime Features Recover button (Land regression: replace with rest-modal copy).

Do not auto-apply a plan. Do not recover on long rest. Cleric/Paladin short rest must not set the flag.

### 4.3 Unarmoured base (Sorcerer)

`calculatedEquipmentAc` when no armour:

- Default base **10** (today).
- If a granted mechanic supplies `unarmouredBase: 13` (Draconic), base is 13 + Dex, then extras (none for Draconic), then shield.
- Monk/Barbarian mechanics keep current extras on base 10. Do not pass `unarmouredBase` on those classes.

### 4.4 Choice requirements (Warlock)

Add `{ kind: 'known-cantrip'; spellId: string }` evaluated against `knownCantripIds` (and granted cantrips). Needed for Agonizing Blast / Eldritch Spear / Repelling Blast.

Do not add a scripting language. One new discriminant is enough.

### 4.5 Expanded subclass spell lists (Warlock Fiend)

Subclass or feature field `expandedSpellIds: string[]` merged into the **learnable** set for `collection.kind === 'known'`. **Not** auto-known. 2014 Fiend text adds spells to the Warlock list; it does not grant them.

Do not reuse `alwaysPreparedSpells` (that is Cleric/Paladin/Land).

### 4.6 What not to share

- Do not generalise Magical Secrets into “any extra spell.” Arcanum is a different grant.
- Do not generalise Pact Magic into “alternate slot table on `spellSlots`.”
- Do not build Flexible Casting as a generic resource converter for future classes.

### 4.7 Files expected (when implementation is approved)

| Area | Likely files |
| --- | --- |
| Types / validate | `src/types.ts`, `src/logic/validate.ts` |
| Prepare / view | `src/logic/classEngine/prepare.ts`, `spellcasting.ts` |
| Slot recovery | `src/logic/classEngine/slotRecovery.ts` |
| Flexible Casting | **new** `src/logic/classEngine/flexibleCasting.ts` |
| Pact spend/rest | `src/logic/classEngine/pactMagic.ts` **or** focused helpers in `classAutomation.ts` |
| AC | `src/logic/calculations.ts`, `unarmouredDefence.ts` |
| UI | `SpellsScreen.tsx`, `CombatScreen.tsx`, `SpellDetail.tsx`, `CreationSpellChoices.tsx`, `choiceCompletion.ts`, `ClassResourceControl.tsx` |
| Definitions | `production/wizard2014.ts`, `sorcerer2014.ts`, `warlock2014.ts`, `production/index.ts` |
| Invocation catalogue | **new** `src/data/eldritchInvocations2014.ts` |
| Pact table | `slotTables.ts` promote `pact-2014` to `origin: 'production'` in 2.8C |

---

## 5. Class-specific definitions

### 5.1 Wizard 2014 + School of Evocation (2.8A)

**Core:** d6, Int+Wis saves, subclass at **2**, Intelligence spellcasting, `full-caster-2014`, `collection: spellbook`, prepare `ability-plus-level` (Int + class level, min 1), `preparationChange` replace-all on long rest, `ritual: 'book'`, cantrips table **3 / 4 / 5 at 1 / 4 / 10**. **No** `replaceCantripOnLevelUp`. Extra cantrips are **gained** at 4th and 10th only.

**Spellbook rules**

Three collections, never mixed:

| Collection | Field | What it means |
| --- | --- | --- |
| Found | `wizardFoundSpellIds` | Table approved that this Wizard spell was found (scroll, captured book, etc.). Not in the book. Not preparable. |
| Book | `spellbookIds` | Inscribed. Rituals from here. Source for preparation. |
| Prepared | `preparedSpellIds` | Subset of the book. Cap Int mod + Wizard level (min 1). |

| Event | Where spells go | Cantrips |
| --- | --- | --- |
| Create at level 1 | **6** first-level Wizard-list spells **directly into the book** (class learning, not copying) | **Gain** 3. No replace. |
| Create at level L | **6 + 2×(L−1)** Wizard spells of a preparable level **directly into the book** | Table: +1 at 4, +1 at 10 |
| Gain a Wizard level | Add **2** Wizard spells of a preparable level **directly into the book** | Gain one more only at 4 and 10. **Never replace.** |
| Record found spell | Explicit action → **found** list only. Confirmation that the DM/table approved the source. Gold, time, and where it was found stay at the table. Not the full list dumped into the book. | n/a |
| Inscribe | Explicit action: **found → book** only. Confirmation that the table completed time and gold. Cannot inscribe an id that is not in `wizardFoundSpellIds`. | n/a |

There is **no** control that adds an arbitrary Wizard-list spell straight to `spellbookIds` except the class-feature +2 / starting 6 pickers (those lists are still Wizard-list + preparable level, and they are labelled as learning, not copying).

Prepared spells: subset of the **book**, never of found-only ids. Always-prepared: none for Evocation. Ritual: any **book** spell with the ritual tag, prepared or not.

**Arcane Recovery:** resource `wizard-arcane-recovery`, max 1, long-rest recharge; **usable only when `slotRecoveryEligible` after finishing a short rest** (§4.2). Budget ⌈Wizard level / 2⌉, slots 1st–5th only.

**Progression (class features, descriptive except where noted)**

| Level | Feature | App |
| --- | --- | --- |
| 1 | Spellcasting, Arcane Recovery | Automated as above |
| 2 | Arcane Tradition (subclass) | Required choice |
| 4 / 8 / 12 / 16 / 19 | ASI | Existing event |
| 18 | Spell Mastery | **Unsupported as automation** until a product design exists (two 1st/2nd at-will). Descriptive text only in 2.8A. |
| 20 | Signature Spells | Descriptive + two 3rd-level “1/short rest without slot” would need extra resources; **defer automation**, text only |

**School of Evocation** (`implemented: true`)

| Level | Feature | App |
| --- | --- | --- |
| 2 | Evocation Savant | Descriptive (gold/time to copy evocation — no gold economy) |
| 2 | Sculpt Spells | Descriptive |
| 6 | Potent Cantrip | Descriptive |
| 10 | Empowered Evocation | Descriptive (add Int to evocation damage) |
| 14 | Overchannel | Descriptive; optional uses-since-long-rest counter. Do not auto-max damage. First use free; later uses cost HP in play, not in the app. |

Other seven schools: `implemented: false`, no features.

**Must not:** prepare from the full Wizard list; add catalogue spells to the book without the found→inscribe path; put book or found spells in `knownSpellIds`; auto-learn Evocation list spells; replace cantrips.

### 5.2 Sorcerer 2014 + Draconic Bloodline (2.8B)

**Core:** d6, Con+Cha saves, origin at **1**, Charisma, `full-caster-2014`, `collection: known`, `preparation: none`, `knownChange` replace-one **spell** on class level (PHB), cantrips **4 / 5 / 6 at 1 / 4 / 10**. **No** `replaceCantripOnLevelUp`. Extra cantrips are **gained** at 4th and 10th only. `ritual: none` (2014 Sorcerer has no ritual casting). Do not add Metamagic replacement (Tasha/2024).

**Spells known (PHB table — do not copy the incomplete fixture)**

| L | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Known | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 12 | 13 | 13 | 14 | 14 | 15 | 15 | 15 | 15 |

List: `sorcerer` only. No Magical Secrets.

**Sorcery Points:** from **2nd** level, max = class level, `classResourceUsage['sorcerer-sorcery-points']`, presentation `pool`, recharge `{ short: 'none', long: 'all' }`. Hidden at 1st (`minLevel: 2`).

**Flexible Casting** (`flexibleCasting.ts`)

Create a slot (points → slot), PHB costs, **no 6th+**:

| Slot created | 1st | 2nd | 3rd | 4th | 5th |
| --- | --- | --- | --- | --- | --- |
| Cost | 2 | 3 | 5 | 6 | 7 |

Result: increment `createdSpellSlots[level]`. Effective unexpended slots at that level increase by 1. Long rest: drop `createdSpellSlots` and restore table `used` to 0.

Convert a slot (slot → points): gain **slot level** points; consume one effective unexpended slot of that level (created extras first). Cannot convert if no unexpended slot remains. Points cannot exceed max (PHB: “you can’t have more sorcery points than shown on the table”; leftover conversion is illegal if it would exceed — **recommended:** reject the convert).

**Metamagic:** required choice, `pickByMinLevel` `{ 3: 2, 10: 3, 17: 4 }`. Eight PHB options, recorded only (Careful, Distant, Empowered, Extended, Heightened, Quickened, Subtle, Twinned). Costs stay in option descriptions. Do not modify spell-cast UI to apply metamagic. **No** Metamagic replacement on level-up (not in 2014 PHB).

**Draconic Bloodline**

| Level | Feature | App |
| --- | --- | --- |
| 1 | Dragon Ancestor | Required choice of PHB colour/metal; stores damage type + language text |
| 1 | Draconic Resilience | AC 13+Dex unarmoured (`unarmouredBase: 13`); HP +1 per Sorcerer level in `effectiveMaxHp`; language descriptive |
| 6 | Elemental Affinity | Descriptive (spend 1 sorcery point to gain resistance — optional later spend; 2.8B may leave spend as text) |
| 14 | Dragon Wings | Descriptive |
| 18 | Draconic Presence | Descriptive |

Wild Magic: stored-only.

**Must not:** 2024 prepared-sorcerer shape; Font of Magic at level 1; creating 6th-level slots; writing Draconic AC as 10+Dex+Cha; replacing cantrips or Metamagic on level-up.

### 5.3 Warlock 2014 + The Fiend (2.8C)

**Core:** d8, Wis+Cha saves, patron at **1**, Charisma, `slotProgression: 'pact'`, `pactTableId: 'pact-2014'` **production**, `collection: known`, `knownChange` replace-one **spell** on class level, cantrips **2 / 3 / 4 at 1 / 4 / 10**. **No** cantrip replacement. Extra cantrips are **gained** at 4th and 10th only. Class ritual casting is **none**. Pact of the Chain and Book of Ancient Secrets grant **separate** ritual lists (§5.3.1–5.3.2).

**Pact Magic table (already in `PACT_2014`; verify in tests)**

| L | 1 | 2 | 3–4 | 5–6 | 7–8 | 9–10 | 11–16 | 17–20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Slot level | 1 | 1 | 2 | 3 | 4 | 5 | 5 | 5 |
| Slots | 1 | 2 | 2 | 2 | 2 | 2 | 3 | 4 |

Recover **all** pact uses on short rest and on long rest. Ordinary `spellSlots` stay max 0. Cast UI offers pact slot level only (upcast is automatic: all slots are that level).

**Spells known (PHB — fixture rows are incomplete and must not be copied)**

| L | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Known | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 10 | 11 | 11 | 12 | 12 | 13 | 13 | 14 | 14 | 15 | 15 |

Permitted spell **level** for learning = current pact slot level (1–5). Mystic Arcanum is separate.

**Eldritch Invocations — known count** from 2nd, `pickByMinLevel` `{ 2: 2, 5: 3, 7: 4, 9: 5, 12: 6, 15: 7, 18: 8 }`. That count is **only** how many invocations are known.

**Eldritch Invocations — replacement (2014 PHB):** whenever the character **gains a Warlock level**, they may replace **one** known invocation with another they qualify for **at the new level**. This is independent of a pick-count increase. Level 3 (count stays 2) still allows one replace. Level 5 allows one **additional** pick **and** one replace. Replacement is optional. The replacement must satisfy prerequisites after the level is applied. Dropping an invocation removes its grants (skills, Book of Ancient Secrets list, 1/long-rest invocation spells).

Catalogue: every 2014 PHB invocation, no omissions — §5.3.3.

**Mystic Arcanum** at 11 / 13 / 15 / 17: pick one Warlock spell of 6th / 7th / 8th / 9th; resource 1/long rest each. Combat/Spells: list as Arcanum, spend that resource, never a 6th-level pip.

**Eldritch Master (20):** descriptive (regain pact uses on 1/long rest via 1-minute rite) — optional later as a button that zeros `pactMagicUsage.used` once per long rest. 2.8C may ship as text to avoid a second once-per-day resource unless tests are cheap.

**The Fiend** (`implemented: true`)

| Level | Feature | App |
| --- | --- | --- |
| 1 | Expanded Spell List | `expandedSpellIds` on the subclass; **not** auto-known |
| 1 | Dark One’s Blessing | Descriptive (temp HP formula in text) |
| 6 | Dark One’s Own Luck | Resource max 1, long rest |
| 10 | Fiendish Resilience | After **each short or long rest**, may choose one damage type. Not a permanent level-10 pick. See below. |
| 14 | Hurl Through Hell | Descriptive; optional 1/long-rest tracker |

**Fiendish Resilience:** persist `fiendishResilienceType`. After short **or** long rest at 10+, set `fiendishResilienceOpen: true`. Player may pick a new type or keep the current one, then close the window. Changing the type between rests must fail. Resistance is **descriptive** (including the magical/silvered-weapon exception). Suggested types: acid, cold, fire, force, lightning, necrotic, poison, psychic, radiant, thunder, bludgeoning, piercing, slashing.

Archfey and Great Old One: stored-only.

**Must not:** fill `spellSlots[1–9]`; show a full-caster grid; treat Arcanum as pact upcast; auto-know Fiend list spells; replace Warlock cantrips; treat Book of Ancient Secrets as `spellbookIds`; treat *find familiar* as a known spell.

#### 5.3.1 Pact Boon (level 3, required)

| Boon | App |
| --- | --- |
| **Pact of the Blade** | Descriptive weapon bond. Gates Blade invocations. No weapon entity. |
| **Pact of the Chain** | Grants ***find familiar*** as a **ritual-only** spell that **does not** count against spells known and is **not** in `knownSpellIds`. The Warlock can cast it as a ritual (PHB). Special familiar forms (imp, pseudodragon, quasit, sprite) are **descriptive**. Companion statistics and attacks are **unsupported**. |
| **Pact of the Tome** | Grants **three cantrips** from **any** class list (`grantedCantrips`). They do **not** count against Warlock cantrips known. Required picks when Tome is selected. Cast at will as cantrips. Not a spellbook. |

Changing Pact Boon is **not** a 2014 class feature. Do not offer boon replacement on level-up. If a stored sheet somehow drops Chain, *find familiar* is no longer granted.

#### 5.3.2 Book of Ancient Secrets (invocation, requires Pact of the Tome)

Independent of the Wizard spellbook and of Warlock spells known.

1. **Taking the invocation** requires choosing **exactly two 1st-level spells with the ritual tag from any class list**. Those two are written to `bookOfAncientSecretsIds`. Creation/level-up is blocked until both are valid. They do not count against spells known. They can be cast **only as rituals** unless also known by another means.
2. **Additional rituals:** explicit “Record found ritual” action (same honesty as Wizard found spells). The spell must have the ritual tag, be 1st level or higher, and have level ≤ ⌈Warlock level / 2⌉. Confirmation: the table approved the source, time, and 50 gp per level. This is **not** an unrestricted add-from-all-lists control. New ids append to `bookOfAncientSecretsIds`.
3. **UI:** Spells tab section **Book of Shadows (rituals)** — only `bookOfAncientSecretsIds`. Badge “ritual only”. Separate from Known, Pact Magic, Arcanum, and any Wizard book. Combat shortcuts: do not treat these as slotted pact casts.
4. **Dropping the invocation** (replacement) clears `bookOfAncientSecretsIds`.
5. Chain’s *find familiar* stays on the Chain grant, not in this book, even if the Warlock has both.

#### 5.3.3 Complete 2014 PHB Eldritch Invocation inventory (32)

Every PHB invocation is a catalogue option. Prerequisites are enforced. **Support** means what the app actually does. Descriptive ≠ automated.

Legend: **Grant** = stored list/skill/cantrip/ritual. **Track** = 1/long-rest use recorded; spell effect still descriptive. **Descriptive** = listed with PHB text only.

| Invocation | Prerequisites | App |
| --- | --- | --- |
| Agonizing Blast | *eldritch blast* cantrip | Descriptive (Cha to blast damage). Not automated. |
| Armor of Shadows | — | Descriptive (*mage armor* at will on self). Do not rewrite AC. |
| Ascendant Step | 9th level | Descriptive (*levitate* at will). |
| Beast Speech | — | Descriptive (*speak with animals* at will). |
| Beguiling Influence | — | **Grant:** Deception and Persuasion via `grantsSkillProficiency` + `skillProficiencySources`. Independent ticks preserved. |
| Bewitching Whispers | 7th level | **Track:** *compulsion* 1/long rest using a pact slot. Effect descriptive. Not a known spell. |
| Book of Ancient Secrets | Pact of the Tome | **Grant:** §5.3.2 ritual book. |
| Chains of Carceri | 15th level, Pact of the Chain | Descriptive (*hold monster* at will on celestial/fiend/elemental, with PHB targeting limit). |
| Devil’s Sight | — | Descriptive (120 ft vision in magical darkness). |
| Dreadful Word | 7th level | **Track:** *confusion* 1/long rest using a pact slot. Effect descriptive. |
| Eldritch Sight | — | Descriptive (*detect magic* at will). |
| Eldritch Spear | *eldritch blast* cantrip | Descriptive (300 ft range). |
| Eyes of the Rune Keeper | — | Descriptive (read all writing). |
| Fiendish Vigor | — | Descriptive (*false life* at will, 1st-level). Do not auto-apply temp HP. |
| Gaze of Two Minds | — | Descriptive. |
| Lifedrinker | 12th level, Pact of the Blade | Descriptive (extra necrotic on pact-weapon hits). |
| Mask of Many Faces | — | Descriptive (*disguise self* at will). |
| Master of Myriad Forms | 15th level | Descriptive (*alter self* at will). |
| Minions of Chaos | 9th level | **Track:** *conjure elemental* 1/long rest using a pact slot. Effect descriptive. No summoned entity. |
| Mire the Mind | 5th level | **Track:** *slow* 1/long rest using a pact slot. Effect descriptive. |
| Misty Visions | — | Descriptive (*silent image* at will). |
| One with Shadows | 5th level | Descriptive (invisible in dim light/darkness until you move or act). |
| Otherworldly Leap | 9th level | Descriptive (*jump* at will). |
| Repelling Blast | *eldritch blast* cantrip | Descriptive (push 10 ft). |
| Sculptor of Flesh | 7th level | **Track:** *polymorph* 1/long rest using a pact slot. Effect descriptive. |
| Sign of Ill Omen | 5th level | **Track:** *bestow curse* 1/long rest using a pact slot. Effect descriptive. |
| Thief of Five Fates | — | **Track:** *bane* 1/long rest using a pact slot. Effect descriptive. |
| Thirsting Blade | 5th level, Pact of the Blade | Descriptive (extra attack with pact weapon). Do not stack with Extra Attack automation. |
| Visions of Distant Realms | 15th level | Descriptive (*arcane eye* at will). |
| Voice of the Chain Master | Pact of the Chain | Descriptive (perceive/speak through familiar). |
| Whispers of the Grave | 9th level | Descriptive (*speak with dead* at will). |
| Witch Sight | 15th level | Descriptive (see shapechangers and illusion/transmutation concealment within 30 ft). |

**32 / 32 PHB invocations.** No ellipses. No leftover “and others.” Invocation spells that spend a pact slot still use `pactMagicUsage`, plus a per-invocation 1/long-rest resource so they cannot be recast every slot. They never enter `knownSpellIds`.

---

## 6. UI and interaction flows

### 6.1 Collection modes (Spells, Combat, SpellDetail, creation)

Replace `isKnownCaster` boolean with:

```ts
type CasterCollectionUi = 'known' | 'prepared-list' | 'spellbook' | 'none'
```

| Mode | Learn/prepare | Slot pips |
| --- | --- | --- |
| `known` | `knownSpellIds` (± Magical Secrets for Bard only) | Ordinary 1–9 **or** pact row |
| `prepared-list` | `preparedSpellIds` from class list | Ordinary 1–9 |
| `spellbook` | Book list + prepare subset | Ordinary 1–9 |
| Pact | Independent of collection | `view.pact` + `pactMagicUsage` only |

Bard Magical Secrets UI stays behind `magicalSecretsLimit > 0`, not behind “is a full caster.”

### 6.2 Character creation

| Class | Mandatory before Finish | Optional in the same modal |
| --- | --- | --- |
| Wizard | Subclass at 2+; cantrips for that level (3/4/5); **book count** (starting 6 or 6+2×(L−1)) | Prepared subset (not blocking). Found/inscribe is post-creation. |
| Sorcerer L1 | Origin (Draconic ancestor colour); 4 cantrips; 2 known | — |
| Sorcerer L4 / L10 | Additional cantrip gained (5th / 6th). No replace. | — |
| Sorcerer L3+ | Metamagic picks | — |
| Warlock L1 | Patron; 2 cantrips; 2 known | — |
| Warlock L2+ | Invocation **count** for that level | — |
| Warlock L3+ | Pact Boon; Tome: 3 granted cantrips; Chain: *find familiar* granted | Book of Ancient Secrets: two 1st-level rituals if that invocation is taken |
| Warlock L4 / L10 | Additional Warlock cantrip gained. No replace. | — |
| Warlock L10 Fiend | Fiendish Resilience type after first rest, not at creation | — |

Higher-level creation uses the same gates at the created level (book size 6+2×(L−1), known tables, invocation `pickByMinLevel`, Arcanum if 11+). Optional invocation **replacement** is a level-up action, not a creation deficit.

`finalizeCreationSheet` closes cantrip and known windows as today; add closing of a **spellbook fill** window once the class-feature book count is met. Found→inscribe stays available after creation and is never the starting-six path.

### 6.3 Level-up (`CharacterScreen` preview)

| Class | Extra controls |
| --- | --- |
| Wizard | Add 2 book spells of preparable level (class learning). **No cantrip replace.** Gain a cantrip only when the table says 4th or 10th. Prepared limit readout. |
| Sorcerer | Learn additional known; replace **one known spell**; **no cantrip replace**; gain a cantrip only at 4th and 10th; sorcery point max preview |
| Warlock | Learn additional known (cap = pact level); replace **one known spell**; **no cantrip replace**; gain a cantrip only at 4th and 10th; invocation **pick increase** when the table says so; **optional replace one invocation** on every Warlock level from 2nd; Pact Boon at 3; Tome/Chain grants; Book of Ancient Secrets two rituals if taken; Arcanum at 11+ |

Wizard must **not** get `additionalOrdinaryKnown`. Invocation replace must not run on non-Warlock levels.

### 6.4 Spells tab — Wizard

- Section **Found (not in book):** `wizardFoundSpellIds`. Action **Record found spell…** opens a confirmation: the DM/table has approved that this spell was found; source, time, and gold stay at the table. Picker is Wizard-list spells of a preparable level that are not already found or inscribed. This does **not** write `spellbookIds`.
- Section **Spellbook:** `spellbookIds` only. Class-feature +2 / starting 6 use a labelled **Learn into spellbook** picker (not the found action). Action **Inscribe from found…** moves one found id into the book after a second confirmation that the table completed copying. No other add-to-book control.
- Section **Prepared:** subset of the **book**, count / cap, locked by `spellPreparationOpen` like Cleric. Found-only ids cannot be prepared.
- Ritual badge if `ritual: 'book'` and the spell is in the **book**.
- Arcane Recovery: **not** a Features anytime button. Offered only on the short-rest modal while eligible (§4.2).

### 6.5 Spells tab — Sorcerer

- Known path identical to Bard/Ranger (no secrets).
- Slot pips show **effective** max (table + created). Created extras labelled (e.g. “includes 1 created”).
- Adjacent to slots: **Flexible Casting** — Create slot (pick 1–5, show cost, disable 6+ and unaffordable) / Convert slot (pick a level with remaining effective slots).
- Sorcery points: pool control on Features and Combat (Lay on Hands pattern).

### 6.6 Spells tab — Warlock

- Known path; learn filter = Warlock list ∪ Fiend expanded ids; max level = pact slot level. *Find familiar* and Book of Ancient Secrets rituals are **not** in this list.
- **No** 1–9 grid. One pact row: `count` pips at `slotLevel`, spend/restore one, copy “Pact Magic · all slots are Nth level · regain on a short rest.”
- Section **Pact of the Chain:** *find familiar* as ritual-only if Chain is selected.
- Section **Book of Shadows (rituals):** `bookOfAncientSecretsIds` only; **Record found ritual…** with confirmation and ⌈level/2⌉ gate; not the Wizard found/book UI.
- Arcanum section from 11: named spells, 1 pip each, long rest.
- Invocations and Pact Boon live on Features (`ChoiceList`). Invocation 1/long-rest spells appear as labelled grants, not as known spells.

### 6.7 Combat

- Shortcuts: prepared subset, known list, or **prepared-from-book** (not the whole book).
- Slot spend: ordinary vs pact vs arcanum resource, never mixed.
- AC: `characterEffectiveAc` includes Draconic base 13 when unarmoured.
- HP bar: `effectiveMaxHp` includes Draconic +level when that subclass is active.

### 6.8 Rests (`FeaturesScreen`)

Existing `applyCharacterRest` order stays: live short/long → engine `applyResourceRest` → Cleric `spellPreparationOpen`.

Additions:

- Long rest: also **delete** `createdSpellSlots`; restore `pactMagicUsage.used` to 0 (if not already covered by a resource recharge); `slotRecoveryEligible: false`; recharge Arcane/Natural Recovery resources; for Fiend 10+ set `fiendishResilienceOpen: true`.
- Short rest: restore `pactMagicUsage.used` to 0. Do **not** restore ordinary `spellSlots`. Set `slotRecoveryEligible: true` only if a recovery use remains. For Fiend 10+ set `fiendishResilienceOpen: true`. Short-rest modal may collect a slot-recovery plan; applying rest without a plan clears eligibility.
- Arcane Recovery / Natural Recovery are **never** available from Features outside that short-rest step.

---

## 7. Resource and spellcasting state transitions

### Wizard found / book / prepare

- Record found: append to `wizardFoundSpellIds` only after confirmation. Reject if already in found or book, or if the spell is not a Wizard-list spell of a preparable level.
- Inscribe: move id from found to `spellbookIds`. Fail if not in found. Do not touch `knownSpellIds`.
- Learn (starting 6 / +2): write to `spellbookIds` only.
- Prepare: subset of `spellbookIds`. Removing a book spell **drops** it from prepared. Found-only ids are not preparable.

### Arcane Recovery / Natural Recovery

Fail unless `slotRecoveryEligible === true` and the daily resource remains. On success: decrement chosen `spellSlots[level].used` within budget, no 6th+; spend resource; `slotRecoveryEligible = false`. Identical eligibility for Land and Wizard; different resource ids and error copy.

### Flexible Casting create

Check points ≥ cost, level ≤ 5, remaining points after spend ≥ 0. Spend points. `createdSpellSlots[level] = (n ?? 0) + 1`. Effective remaining++.

### Flexible Casting convert

Require effective remaining at `level` ≥ 1. If `createdSpellSlots[level] > 0`, decrement created; else `spellSlots[level].used++`. Restore `level` sorcery points if `used + gain ≤ max`; else reject **before** mutating slots.

### Long rest (Sorcerer)

`createdSpellSlots` omitted; `spellSlots[*].used = 0`; sorcery points used = 0; table max unchanged.

### Pact spend / rest

Spend: `pactMagicUsage.used = min(max, used + 1)` if remaining. Restore one: decrement used. Short or long rest: `used = 0`. `spellSlots` remain `{ max: 0, used: 0 }` at every level.

### Mystic Arcanum

Cast: spend `warlock-mystic-arcanum-N`. Independent of pact remaining. Long rest: those resources recharge `all`.

### Invocation replacement

On Warlock level-up: optional drop exactly one current invocation option id and add one other eligible id. Pick **count** still comes from `pickByMinLevel`. Replacing Book of Ancient Secrets clears `bookOfAncientSecretsIds`. Replacing Beguiling Influence uses `skillProficiencySources` (independent ticks remain).

### Fiendish Resilience

Short or long rest → `fiendishResilienceOpen: true`. While open, set `fiendishResilienceType`. Closing the window sets open false. Setting the type while open is false must fail.

---

## 8. Migration and backup implications

### 8.1 Safety checklist (required if DATA_VERSION stays 3)

1. Add new keys to `KNOWN_CHARACTER_KEYS`. If omitted, data lands in `unrecognized` and the engine never sees it (`validate.ts` `collectUnrecognized`).
2. Parse: include arrays/objects only when present and well-typed; **never** backfill Wizard books from prepared or found lists; **never** set `slotRecoveryEligible` true because a recovery resource is unused.
3. `migrateCharacter` / `projectEngineSlots`: pact still zeros ordinary maxes; do not copy pact used into `spellSlots`.
4. `serializeCharacter` round-trip: Light Cleric fixture omits new 2.8 fields. Existing Land Druids omit `slotRecoveryEligible` (treated as not eligible until the next short rest — tighter than today’s anytime button, and correct).
5. Old APK reading a new Wizard backup: unknown keys → `unrecognized` on that old APK (acceptable). New APK reading old Cleric: unchanged.
6. `version > DATA_VERSION` still rejected. Staying at 3 means old APKs do not reject new backups; they ignore unknown keys. That is the same contract as `knownSpellIds` in 2.7C — **only valid because meaning of old keys is unchanged.**

Bump to 4 if implementation cannot meet (2) or (3).

### 8.2 Existing engine characters

| Character | Effect of 2.8 fields |
| --- | --- |
| Adrik Light Cleric | No new keys; prepared/cantrip windows unchanged; AC/HP unchanged |
| Ranger / Bard | Still `knownSpellIds`; no book; no pact |
| Land Druid | Recovery **id** unchanged; eligibility **corrected** to short-rest-only. Anytime Recover is removed. |
| Catalogue Wizard/Sorcerer/Warlock stubs | Stay `automation: none` until each class’s milestone registers production |

### 8.3 Duplicate mutable state (forbid)

- Do not store book spells in `knownSpellIds` or found spells in `spellbookIds`.
- Do not store Book of Ancient Secrets in `spellbookIds` or `knownSpellIds`.
- Do not store pact remaining both in `pactMagicUsage` and `spellSlots` or `classResourceUsage`.
- Do not store created-slot extras both as inflated `max` and `createdSpellSlots`.
- Sorcery points live only in `classResourceUsage`.
- *Find familiar* is not a `knownSpellIds` entry.

---

## 9. Dependency map

```
2.8A  wizardFoundSpellIds + spellbookIds + prepare-from-book
      + collection UI third mode
      + generalised slot recovery + short-rest eligibility (fixes Land)
      + production Wizard + Evocation
      + creation book section + level-up +2 into the book (not found queue)
         │
         │  (Sorcerer does not need the book)
         ▼
2.8B  knownChange Sorcerer table
      + sorcery-point resource
      + createdSpellSlots + flexibleCasting.ts + conversion UI
      + unarmouredBase 13 + effectiveMaxHp bonus
      + Metamagic pickByMinLevel
      + production Sorcerer + Draconic
         │
         │  (Warlock needs known UI, not Font of Magic)
         ▼
2.8C  promote pact-2014
      + pactMagicUsage + pact pips + highestPermitted from pact
      + known-cantrip requirement
      + expandedSpellIds
      + invocations catalogue (all 32) + invocation replace-on-level
      + Pact Boon (Chain find familiar, Tome cantrips)
      + Book of Ancient Secrets field
      + Fiendish Resilience rest window
      + Arcanum
      + production Warlock + Fiend
```

**True shared-before-class work** that must ship with the first consumer, not as a fourth milestone:

- With 2.8A: collection UI, found+book fields, slot-recovery helper **and** Land eligibility fix.
- With 2.8B: unarmoured base, created slots, conversion helper.
- With 2.8C: pact field, permitted-level, known-cantrip requirement, expanded lists.

Warlock is **technically** independent of 2.8B except regression load. Sequence B then C matches “one new known caster with ordinary slots, then the dangerous slot model.”

Land Druid is a regression dependency of the slot-recovery extract (2.8A). Bard/Ranger are regression dependencies of known-list work (2.8B and 2.8C). Cleric is a regression dependency of prepare-from-book (2.8A) and of every caster UI change.

---

## 10. Automated test matrix

### 10.1 Wizard (`wizard2014.test.ts`)

| Case | Expect |
| --- | --- |
| Registry | `engineDefinitionFor('wizard', 2014)` production; 2024 null |
| L1 book | Creation blocked until 6 first-level **book** spells and 3 cantrips. Found list empty. |
| L5 create | Book target 14; cantrips **4** (gained at 4, not replaced); prepare cap Int+5 |
| Cantrips | Level 1→2 does **not** offer cantrip replace. Level 3→4 gains a 4th cantrip. Level 9→10 gains a 5th. |
| Prepare ⊂ book | Cannot prepare a Wizard-list spell that is only found, or not in the book |
| Prepare cap | Int 16 L5 → 8; cannot exceed |
| Ritual | View `ritual: 'book'`; no ritual automation |
| +1 level | Book +2 of preparable level **directly**; not written to found or `knownSpellIds` |
| Record found | Confirmation required; writes `wizardFoundSpellIds` only; not preparable |
| Inscribe | Moves found → book only; cannot inscribe an id not in found; cannot add from the full list |
| Remove from book | Drops from prepared if it was prepared; does not re-enter found |
| Arcane Recovery | Fails if `slotRecoveryEligible` is not true, even with remaining use; succeeds only after a short rest that set the flag; budget ⌈L/2⌉; reject 6th; spend resource; flag clears |
| Land shared | Natural Recovery fails without eligibility; short rest on a Land Druid with remaining use sets the flag; skipping the rest step clears it; second use before long rest fails |
| Slots | `full-caster-2014` matches Cleric at same level |
| Evocation | Features at 2/6/10/14; other schools grant none |
| Spell Mastery / Signature | Present as text; no at-will slot skip |
| Backup | Omit `spellbookIds` on Cleric; Wizard backup omits `knownSpellIds` and pact |
| Isolation | `preparedSpellIds` of a Cleric unchanged when a Wizard is in the library |

### 10.2 Sorcerer (`sorcerer2014.test.ts`)

| Case | Expect |
| --- | --- |
| Known table | Matches §5.2 at 1, 11, 12, 17, 20 |
| L1 | 4 cantrips, 2 known, **0** sorcery points |
| L2 | Points max = 2 |
| Replace spell | One **known spell** on level-up; list stays sorcerer-only |
| Cantrips | No replace on any level-up. Gain 5th at 4, 6th at 10. |
| Create slot | 3rd costs 5; 6th rejected; `createdSpellSlots[3]` +1; points spent |
| Convert | 2nd yields 2 points; extras consumed before table `used` |
| Over-max points | Convert rejected |
| Long rest | Created extras gone; points full; table used 0 |
| Metamagic | 2 at 3, 3 at 10, 4 at 17; required; **no** replacement option |
| Draconic AC | Unarmoured 13+Dex; armour replaces; shield stacks (per §12) |
| Draconic HP | `effectiveMaxHp = maxHp + level`; Adrik 38 unchanged |
| Wild Magic | Stored; no surge table; no Draconic AC |
| 2024 fixture | Still not dispatched |

### 10.3 Warlock (`warlock2014.test.ts`)

| Case | Expect |
| --- | --- |
| Pact table | Level/count per §5.3; `slotMaxes` null; `spellSlots.*.max === 0` after project |
| Learn cap | L5 cannot learn 4th-level; can learn 3rd |
| Known table | §5.3, not the incomplete fixture |
| Short rest | `pactMagicUsage.used → 0`; ordinary slots untouched |
| Long rest | Pact used 0; still no 1–9 maxes |
| Cantrips | No replace. Gain 3rd at 4, 4th at 10. |
| Invocations count | Pick 2 at 2, 3 at 5, 4 at 7, 5 at 9, 6 at 12, 7 at 15, 8 at 18 |
| Invocation replace | On 2→3, may replace one while count stays 2. On 4→5, may replace one **and** select one additional. Cannot replace two. Replacement must meet new-level prerequisites. |
| Invocation prereqs | Lifedrinker blocked before 12 and without Blade; Agonizing Blast / Eldritch Spear / Repelling Blast blocked without *eldritch blast*; Book of Ancient Secrets blocked without Tome |
| Catalogue | Definition lists all **32** PHB invocations; no extra-book options |
| Pact Boon | Required at 3; Tome grants 3 cantrips **not** in Warlock cantrip count; Chain grants *find familiar* ritual-only, **not** in `knownSpellIds`; Blade descriptive |
| Book of Ancient Secrets | Taking it requires two 1st-level rituals from any list; they are not known spells; found extra ritual requires confirmation and level ≤ ⌈L/2⌉; dropping the invocation clears the book |
| Arcanum | L11 one 6th; resource 1; `spellSlots[6].max === 0` |
| Fiend list | Expanded ids learnable, not auto-known |
| Fiendish Resilience | Type unchanged between rests; after short rest may change; after long rest may change; setting while window closed fails |
| Archfey | No Fiend luck resource; no resilience window |
| Backup | Pact used round-trips; Cleric backup has no `pactMagicUsage` |

### 10.4 Shared / regression (every 2.8 PR)

| Class | Must still pass |
| --- | --- |
| **Cleric Light (Adrik)** | Prepared list = cleric ∪ domain; long-rest replace-all; Warding Flare; Channel; `maxHp` 38; AC override 18; omits `wizardFoundSpellIds`, `spellbookIds`, `slotRecoveryEligible`, pact, created slots, Book of Ancient Secrets, Fiendish Resilience |
| Paladin Devotion | Half caster, oath always-prepared, no book |
| Druid Land | Natural Recovery **id** and budget unchanged; **eligibility now requires a short rest**; anytime Recover gone; Wild Shape uses |
| Ranger Hunter | Known table, fighting style, no pact; no cantrip table |
| Bard Valor | Known + Magical Secrets budget; `ritual` flag unchanged; **do not change** Bard cantrip replacement in 2.8 (existing Tasha/2024 leakage is out of scope) |
| Fighter BM / Rogue Thief / Barbarian Berserker / Monk Open Hand | No slot/UI regression; rest still restores their resources |

Also: `productionClassDefinitions` grows only by the class that milestone adds; fixtures never appear in `engineDefinitionFor`.

---

## 11. Android device-testing requirements

Device testing is **required** before each of 2.8A/B/C is called complete. Automated tests cannot prove pip layout, rest copy, or SAF backups of new keys.

| Milestone | On a physical Android device |
| --- | --- |
| **2.8A** | Create L1 and L5 Wizard; fill **book** (not found); prepare subset; **record found** then **inscribe** (two confirms); cannot add a list spell straight to the book; long rest re-prepare; short rest offers Arcane Recovery, Features does not; Land Druid recovery only on short rest; Light Cleric still prepares from the class list; backup/restore Wizard and Adrik |
| **2.8B** | Create Draconic Sorcerer; known learn/replace **spell**; **no** cantrip replace at 2 or 3; gain cantrip at 4; convert points both ways including an extra created slot; long rest drops extras; unarmoured 13+Dex vs armour; Max HP breakdown; Metamagic at 3; Bard/Ranger known tabs still correct |
| **2.8C** | Pact pips only (no 1–9); short rest refills pact not Cleric slots; invocations count + **replace one** on level-up; Pact of the Chain *find familiar* ritual not in known; Tome cantrips extra; Book of Ancient Secrets two rituals + found ritual; Fiendish Resilience change after short **and** after long rest, not between; Arcanum at 11 spends its pip; Fiend expanded spells appear in learn list but are not pre-known |

**Without a device (implementation may still proceed):** definitions, helpers, Vitest, lint, web build, `cap sync`, assembleDebug. Do not skip the device pass at milestone close.

---

## 12. Risks, unresolved decisions, recommended answers

These need Marc’s approval before or during the relevant milestone. Recommended answers are 2014 PHB readings, not 2024.

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | Wizard copy gold and 2 hours/level | **Do not track gold/time.** Two explicit actions: **Record found spell** then **Inscribe from found**. Both confirm that the DM/table handled source, time, and gold. No unrestricted add-from-list into the book. |
| 2 | Higher-level Wizard creation book size | **6 + 2×(level−1)** spells of preparable level **directly into the book**, then prepare Int+level from that book. |
| 3 | Must Finish require prepared Wizard spells? | **No.** Same as Cleric: book + cantrips mandatory; prepared window open. |
| 4 | Arcane Recovery / Natural Recovery timing | **Not optional.** Eligible only as part of finishing a short rest (`slotRecoveryEligible`). Land’s anytime Recover is a bug to fix in 2.8A, not a pattern to copy. |
| 5 | Spell Mastery / Signature Spells in 2.8A | **Text only.** Automating at-will 1st/2nd is a later honesty problem. |
| 6 | Draconic Resilience and shields | **Shield stacks** (PHB does not forbid it). |
| 7 | Draconic HP vs stored `maxHp` | **Derived bonus** on `effectiveMaxHp`; Character tab states Max HP is before Draconic Resilience. |
| 8 | Flexible Casting cannot exceed sorcery-point max | **Reject** the convert if it would overflow. |
| 9 | Elemental Affinity point spend | **2.8B text**; optional spend can wait. |
| 10 | Metamagic apply-on-cast UI | **Do not.** Record the picks. |
| 11 | Invocation catalogue | **All 32 PHB invocations** (§5.3.3). No Tasha/Xanathar extras. Combat riders descriptive. |
| 12 | Book of Ancient Secrets | Separate `bookOfAncientSecretsIds`; two 1st-level rituals on take; found extras with confirmation and ⌈L/2⌉; not a Wizard book; not Pact Magic; not known spells. |
| 13 | Pact of the Chain | Grant *find familiar* as ritual-only, not known. Companion statistics **unsupported**. Special forms descriptive. |
| 14 | Eldritch Master button | **Text in 2.8C** unless restoring pact uses is a one-line resource. |
| 15 | Fiend expanded spells | **List expansion only**, not auto-known. |
| 16 | DATA_VERSION | **Stay at 3** if §8.1 passes; otherwise 4. |
| 17 | Bard ritual inaccuracy (`ritual: 'none'`) | **Out of 2.8.** Do not “fix” it inside Wizard `ritual: 'book'`. |

**Risks**

- Shipping Wizard as class-list prepare would poison books; recovery would be a data migration guess. Worse than leaving Wizard `none`.
- Shipping Warlock on `spellSlots[1–9]` would poison backups and Cleric long rests. Worse than leaving Warlock `none`.
- Extracting slot recovery **and** tightening Land eligibility will change device UX (Recover moves onto the short-rest modal). Tests must lock budget, id, and **new** eligibility, not the old anytime button.
- `effectiveMaxHp` bonus will confuse if the Character tab still looks like the Combat denominator. Copy must be explicit.
- Large invocation lists on a phone: `ChoiceList` already handles maneuvers (16) and must stay searchable/scrollable; device-test 2.8C.

---

## 13. Proposed implementation sequence

Implementation does **not** start in this commit.

### Milestone 2.8A — Wizard foundations + Wizard 2014 + School of Evocation

- **Scope:** §3 found + book fields; §4.1 prepare-from-book and collection UI; §4.2 slot-recovery helper **with short-rest eligibility (Land correction included)**; production `wizard2014.ts`; Evocation implemented; seven schools stored-only; no cantrip replacement; creation/level-up/Spells/Combat/rest as §6.1–6.4; Spell Mastery/Signature text-only.
- **Dependencies:** 2.7C accepted (done). Land Druid tests rewritten for eligibility, not anytime Recover.
- **Risks:** Class-list prepare leak; found vs book confusion; Land UX change; Cleric prepare window.
- **Verify auto:** §10.1 + Cleric/Druid/Paladin isolation + Adrik backup omit.
- **Verify device:** §11 2.8A.
- **Without device:** engine + Vitest + build.

### Milestone 2.8B — Sorcerer 2014 + Draconic Bloodline + Font of Magic

- **Scope:** Known table + `knownChange` (spells only, **no** cantrip replace); sorcery points; `createdSpellSlots`; Flexible Casting both directions; Metamagic without replacement; Draconic AC/HP; Wild Magic stored-only.
- **Dependencies:** 2.8A UI collection enum (so known/spellbook/prepared stay three-way). Does **not** depend on spellbook contents.
- **Risks:** Created-slot max desync; 2024 fixture leak; AC formula hitting Monk/Barb; HP double-count.
- **Verify auto:** §10.2 + Bard/Ranger known + Monk/Barb AC + Adrik HP 38.
- **Verify device:** §11 2.8B.

### Milestone 2.8C — Pact Magic + Warlock 2014 + The Fiend

- **Scope:** Promote `pact-2014`; `pactMagicUsage`; pact UI; permitted level; all 32 invocations + known-cantrip requirement + **replace one invocation per Warlock level**; Pact Boon including Chain *find familiar* and Tome cantrips; Book of Ancient Secrets; Fiendish Resilience rest window; Mystic Arcanum; Fiend expanded list + luck; **no** cantrip replacement; other patrons stored-only.
- **Dependencies:** Known-list UI (2.7C + 2.8B habits). Independent of Font of Magic and spellbook. Highest UI risk — **do not merge with 2.8A/B**.
- **Risks:** Ordinary slot grid; Arcanum as 6th pips; invocation prerequisite graph; short rest restoring the wrong character’s slots (must be pact-only).
- **Verify auto:** §10.3 + every caster’s slot pips + Adrik Channel/slots.
- **Verify device:** §11 2.8C. **Required** before Warlock is called done.

Later PHB subclasses (Lore, other domains, EK, Arcane Trickster, remaining schools/patrons) stay on the audit roadmap after 2.8. Third-caster work is **not** part of 2.8.

---

## 14. Features that stay unsupported in 2.8

Until a later, honest design:

- Wizard Spell Mastery / Signature Spells automation
- Tracking gold/time/source for copying (table-side; app only records found vs inscribed)
- Metamagic modifying casts or Metamagic replacement
- Cantrip replacement on level-up (Tasha optional / 2024)
- Agonizing Blast, Repelling Blast, Thirsting Blade, Lifedrinker, and other invocation combat riders as automated combat
- Wild Magic Surge
- Pact of the Chain companion statistics (the *find familiar* **spell grant** is in 2.8C; the creature is not)
- Moon / Beast Master-style entities
- 2024 class features and Tasha optional class features
- Multiclass slot addition (pact + ordinary on one sheet)

Until those exist, the honest states remain: stored-only subclass, descriptive feature text, or class `implemented: false`.

---

This document authorises **no** production registry changes. 2.8A starts only when Marc agrees this design and the §12 answers.
