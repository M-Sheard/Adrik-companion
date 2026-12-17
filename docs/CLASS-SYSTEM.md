# Class system — Milestone 2 shape

This document shows how Adrik Companion can later hold all 12 classes and 48 subclasses from the 2024 Player’s Handbook without rebuilding character identity, the personal library, or storage.

**Milestone 2 does not implement that content.** It only puts the data in the right places.

## Separation of concerns

| Layer | Lives in | Holds |
| --- | --- | --- |
| Presentation / identity | `CharacterState.identity` | Display name, race, class **label**, subclass **label**, character level |
| Class membership | `CharacterState.classes` | Catalog ids, per-class levels, feature choices |
| Class definitions | `src/data/classCatalog.ts` | Hit die, spellcasting, resources, feature grants, subclasses |
| Library / ownership | `CharacterRecord` | Stable id, `ownerUserId`, `campaignId`, `ruleset` |
| Persistence | `src/logic/storage.ts` | Versioned localStorage library |

Screens must not encode “this is a cleric” except by reading catalog ids or existing Light Domain helpers. Generic parse and create use `createBlankCharacter`, never Adrik.

## Character class membership

```ts
type ClassLevel = {
  classId: string
  subclassId: string | null
  levels: number
  choices: Record<string, string[]>
}
```

A single-class character has one entry. Multiclassing later is another entry, not a new character type.

`identity.className` / `identity.subclass` stay as the sheet labels so old JSON still reads. Parse fills `classes` from those labels when the array is missing.

Adrik is stored as:

```ts
[{ classId: 'cleric', subclassId: 'cleric-light', levels: 5, choices: {} }]
```

## Catalog

`classCatalog(ruleset)` returns class definitions for `dnd-5e-2014` or `dnd-5e-2024`.

Each class has:

- `id`, `name`, `ruleset`, `hitDie`, saving throws, subclass unlock level
- Optional `spellcasting` (`ability`, `progression`: full / half / third / pact, `preparedStyle`)
- Class resources (Rage, Ki, Channel Divinity, …) as data, not UI
- Feature grants with optional choice slots
- Subclass list; each subclass has `implemented: boolean`

Milestone 2 fills 2014 PHB class facts for all twelve classes. Light Domain is the only subclass with `implemented: true`. The 2024 catalog is an empty array keyed by `dnd-5e-2024`.

Adding a 2024 class is a catalog entry. It does not change `CharacterState` or `LocalCharacterLibrary`.

## Ruleset on the record

`CharacterRecord.ruleset` is the authoritative ruleset (`dnd-5e-2014` or `dnd-5e-2024`). New characters default to 2024. 2014 is selectable at creation. Missing values on legacy files are 2014. Unknown values are rejected. The app does not mix 2014 and 2024 math on one sheet.

## What Milestone 2 actually computes

| Topic | Behaviour |
| --- | --- |
| Hit dice | From catalog by class name |
| Spell save DC / attack | From catalog spellcasting ability (override allowed) |
| Prepared-spell cap | Prepared casters only; half-casters use half level |
| Armour class | Light / medium / heavy table + shield + magic |
| Cleric level-up | Automated, including Light Domain resources |
| Other class level-up | Manual HP and notes; does not inject cleric slots |

## Architectural limitations (do not guess past these)

1. **Dedicated cleric fields** remain on `CharacterState` (`wardingFlare`, `channelDivinity`, domain spells). Future classes should use catalog resources instantiated into `customResources`. Migrating those two fields off the sheet is a later, explicit migration.
2. **One hit-die type per character.** Multiclass hit dice (a d10 and a d8 together) need a list of dice, not `hitDice.die`. `classes[]` already has per-class levels; the hit-dice object does not.
3. **One spell-slot table.** Pact Magic and 2014 multiclass slot math need a second table or a combined calculator. Catalog `progression: 'pact'` exists; slots are not filled.
4. **`identity.level` is still the playable level.** Multiclass should eventually set it to the sum of `classes[].levels`. Milestone 2 keeps them in sync only for the primary class on cleric level-up.
5. **2024 subclasses are not enumerated.** Forty-eight stubs would be invented content. The catalog type is enough; names belong in a later ruleset drop.
6. **Eldritch Knight / Arcane Trickster / Paladin / Ranger** spellcasting is catalogued, not calculated.
7. **Unarmoured Defence, Rage, Ki, Sneak Attack dice** are catalog notes, not engine rules.
8. **Feature choices** (`classes[].choices`) are stored but have no picker UI.

None of these require a new character identity, library envelope, or storage format. They need catalog rows and, in two cases (hit dice list, pact slots), additive fields on `CharacterState` behind schema versioning.
