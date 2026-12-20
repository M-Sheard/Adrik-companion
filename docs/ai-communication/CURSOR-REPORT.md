# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Implement the 2014 Equipment Catalogue and Inventory Integration |
| Branch | `feature/complete-2014-class-system` |
| Backup format, identifiers, storage | Unchanged |
| `main`, merge, release, deploy | Not done |

## Change

The Character equipment section can search a 2014 SRD 5.1 catalogue by item name and add a character-owned copy to the open inventory. Catalogue records stay separate from inventory rows. Editing a row does not change the catalogue. A second add of the same catalogue item asks whether to increase quantity or add a separate copy. Custom items remain available and are labelled separately. A failed search does not create a catalogue record.

Search is case-insensitive, accepts partial names, and ignores minor spacing and apostrophe differences. Results appear only after a search. The active character’s ruleset decides which entries are offered. No 2024 equipment was added.

## Catalogue

242 entries, all checked against the official SRD 5.1 Creative Commons PDF:

- 37 weapons
- 12 suits of armour and 1 shield
- 99 adventuring gear items
- 7 equipment packs
- 35 tools
- 17 mount and tack entries
- 11 vehicles
- 23 trade goods

Source: SRD 5.1. Licence: CC BY 4.0. The shared declaration is in `src/data/equipmentCatalog.ts` and is also stored on each entry. Maintainer notes are in `docs/EQUIPMENT-CATALOGUE.md`.

## Attribution

The required SRD 5.1 attribution is shown in Game Settings, under Legal, and on the equipment search panel.

## Licensing notes

- Descriptions are condensed mechanical notes from SRD 5.1, not Player’s Handbook prose.
- Trade-good rows that list alternatives were split into separate searchable names. The costs are the SRD row costs.
- Focus and holy-symbol subtypes use searchable names such as `Arcane focus, crystal`.
- Barding keeps the SRD cost and weight multipliers, because the table has no single coin cost.
- Weights omitted by the SRD tables were left blank.
- Player’s Handbook equipment that is not in SRD 5.1 was left out.
- Lifestyle expenses were left out because they are not inventory items.

## Checks

- `npm test`: 58 files, 804 tests, passed.
- `npm run lint`: passed, with the existing `WizardSchoolControls.tsx` warning.
- `npm run build`: passed.
- `npm run cap:sync` and `npm run android:gradle`: passed.
- Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`, 5446544 bytes, SHA-256 `21352e3ef8f1e762871f096df7d8c809d4dfa753620f48f3315ef4f8a175410c`.

## Stopped

No further roadmap task was started.
