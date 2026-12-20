# 2014 Origin and Starting Equipment Foundations

This document records the first implementation layer for race, background, and starting equipment data. It is not a claim that the character-creation UI is complete.

## Rules and content boundary

- Catalogue entries in this implementation are limited to material checked against the 2014 SRD 5.1 and carry the existing SRD 5.1 / CC BY 4.0 metadata.
- The background catalogue currently includes the six SRD backgrounds: Acolyte, Criminal, Folk Hero, Noble, Sage, and Soldier. It is not the complete 2014 Player's Handbook background list.
- The racial catalogue covers the 2014 SRD-supported race/subrace entries. Drow is intentionally not automated because it is not in SRD 5.1, even though the existing race picker includes it.
- Unsupported Player's Handbook and homebrew options must remain manually trackable; the app must not invent their rules or bonuses.
- The 2024 ruleset is not modified by these 2014 catalogues.

## Background layer

- Stable background ids, skill/tool/language grants, selectable proficiency choices, feature names and concise summaries.
- Source-attributed equipment packages and background starting gold.
- Duplicate skill/tool/language grants are detected. The player must select a valid alternative where a duplicate would otherwise occur.
- Switching backgrounds removes only the previous background's tracked grants; it does not erase other sources or independent manual entries.
- Equipment package resolution requires all mandatory equipment choices and returns an error if a referenced catalogue item is missing. It does not silently substitute an item.
- Inventory materialisation uses the existing equipment catalogue conversion path. Background currency remains separate from class equipment/wealth choices.

## Class starting equipment layer

- SRD 5.1 starting equipment definitions exist for all twelve 2014 base classes.
- Every alternative is represented as a choice group. Open-ended weapon, focus, and instrument choices are resolved against typed catalogue pools.
- The class starting-wealth alternative is represented as its dice formula, separate from background equipment. The builder must not award both class equipment and class starting wealth.
- Options that require a proficiency (for example, a Cleric choosing chain mail or a warhammer) are gated by explicit eligibility tokens supplied by the caller.
- The resolver returns catalogue references; materialisation creates character-owned inventory records with the existing enhancement default of Normal.

## Racial layer

- SRD 5.1 race/subrace entries include ability-score bonuses, speed/darkvision metadata, language grants, skill/tool choices, and feature identifiers.
- Half-Elf flexible ability increases and skill/language choices are validated.
- High Elf Wizard cantrip, Forest Gnome Minor Illusion, Tiefling Thaumaturgy, and Dragonborn ancestry choices are recorded as racial grants/selections. These are kept separate from class cantrip limits.
- Dragonborn ancestry resolves damage type, breath weapon shape/range, and matching resistance metadata.
- Ability scores are recalculated from a saved pre-racial base. Changing a race does not stack bonuses or rewrite that base.
- Descriptive feature identifiers are recorded, but this layer does not yet implement every racial feature as a live rules engine. For example, Fey Ancestry, Lucky, Relentless Endurance, and spell-like racial features still need sheet presentation and any appropriate action/rest automation.
- Unsupported races do not receive guessed ability bonuses or traits.

## Remaining implementation work

1. Integrate these data resolvers into the character-creation draft UI and mandatory-choice gate.
2. Add an origin review step before permanent character creation; keep the draft unsaved until all mandatory selections are valid.
3. Connect class wealth rolling to the app's dice workflow and add the rolled amount to currency only when that alternative is selected.
4. Display racial/background features, languages, tool proficiencies, darkvision, resistance, breath weapon, and racial cantrips on the character sheet without mixing racial cantrips into class spell limits.
5. Add an editable custom background/race path that preserves unsupported material as user-entered data without claiming official automation.
6. Complete regression coverage for migration, backup, changing choices, inventory duplication, class feature choices, and both ruleset boundaries.
7. Run the full CI suite and build the Android APK; then manually test the creation journey on an Android device.

## Important workflow constraints

- Existing saved characters must not have ability scores, inventory, currency, or proficiencies recalculated merely because these optional fields are introduced.
- Class equipment and background equipment are separate grants. Selecting class starting wealth replaces the class package only; it does not remove the background package.
- Catalogue data is immutable. Each character receives its own inventory copy.
- A change to a selection must replace only the benefits and inventory created by that origin, not erase manually added or independently granted items.
