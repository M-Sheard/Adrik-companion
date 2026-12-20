# Equipment catalogue

The companion keeps a structured equipment catalogue separate from each character’s inventory.

## Source and licence

Every shipped catalogue entry was checked against the official SRD 5.1 equipment tables in the Creative Commons edition:

https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf

Shared declaration, also stored on each entry:

- Source: `SRD 5.1`
- Licence: `CC BY 4.0`

Required attribution:

> This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

The same statement is shown in Game Settings and on the equipment search panel.

## What is included

Weapons, armour, a shield, adventuring gear, equipment packs, tools, mounts, tack, vehicles, and trade goods that appear in those SRD 5.1 tables.

Short descriptions are condensed mechanical notes from the SRD 5.1 text. They are not Player’s Handbook prose.

## What is left out

- 2024 equipment. The catalogue is ruleset-tagged, and a 2024 character is not offered 2014 entries.
- Player’s Handbook items, tables, or descriptions that are not in SRD 5.1.
- Lifestyle expenses. Those are costs, not inventory items.
- Any entry whose SRD presence was not checked.

Do not import an unverified third-party equipment database. If a later entry cannot be checked against a licensed source, leave it out.

## Inventory copies

Adding a catalogue item creates a character-owned inventory row. The row stores the catalogue id, copied properties, quantity, weight, and cost. Editing or removing that row does not change the catalogue. A second add of the same catalogue id asks whether to increase quantity or add a separate copy.

Manual items are marked `custom`. Older inventory rows are left unchanged and are labelled as saved items.

## Code

- Data: `src/data/equipmentCatalog.ts`
- Search and inventory copies: `src/logic/equipmentCatalog.ts`
- Search panel: `src/components/EquipmentCatalogPanel.tsx`
