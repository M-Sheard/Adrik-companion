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

## Character-creation integration

- The 2014 creation modal now includes race/background choices and starting-equipment choices.
- The character remains an unsaved draft until origin choices, equipment choices, and existing class-choice requirements are complete.
- Race and background benefits are applied with source attribution. Finalisation revalidates both after later class choices so a duplicate proficiency cannot silently slip through.
- Class equipment and background equipment are materialised as character-owned inventory only at finalisation. Changing a choice does not append duplicate inventory copies.
- Choosing class starting wealth suppresses the class equipment package, accepts the player's rolled total, and still adds the separate background package and background currency.
- Custom background names and unsupported races can be recorded without receiving guessed SRD benefits. Their detailed benefits and equipment remain manual.

## Remaining implementation work

1. Present the stored racial traits and background features more fully on the character sheet, including languages, tool proficiencies, darkvision, resistance, breath weapon, and racial cantrips.
2. Connect racial features that need ongoing rules automation (for example, Fey Ancestry, Lucky, Relentless Endurance, and racial spellcasting) to the relevant sheet actions and rest workflows.
3. Add structured editing for custom/homebrew backgrounds and races. The current custom-background path records the name; it does not yet provide a full custom benefits editor.
4. Add clearer in-app explanations for unsupported non-SRD 2014 options. The current SRD catalogue intentionally does not reproduce the complete Player's Handbook background/race lists.
5. Manually test the complete creation flow on an Android device, including duplicate proficiencies, all class equipment alternatives, starting-wealth rolls, background packages, and custom/unsupported options.

## Automated validation

- GitHub Actions run 50667999088 on code commit a17b7d12e8846f9540edb982933ab034eb0bab59 completed successfully.
- 855 automated tests passed across 63 test files.
- Lint completed with no errors.
- The web production build succeeded.
- Android debug APK compilation succeeded. APK size: 4.7 MB. SHA-256: 5eba2c7caa3374f9d93430b08e7755cfe9d0784fcdd88a69767f5ece91072397.
- The APK has not yet been manually installed and tested on an Android device.

## Important workflow constraints

- Existing saved characters must not have ability scores, inventory, currency, or proficiencies recalculated merely because these optional fields are introduced.
- Class equipment and background equipment are separate grants. Selecting class starting wealth replaces the class package only; it does not remove the background package.
- Catalogue data is immutable. Each character receives its own inventory copy.
- A change to a selection must replace only the benefits and inventory created by that origin, not erase manually added or independently granted items.
