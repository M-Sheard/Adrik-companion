# 2014 Origin and Starting Equipment Foundations

This document records the first implementation layer for race, background, and starting equipment data. It is not a claim that the character-creation UI is complete.

## Rules and content boundary

- Catalogue entries in this implementation are limited to material checked against the 2014 SRD 5.1 and carry the existing SRD 5.1 / CC BY 4.0 metadata.
- The catalogue includes all thirteen 2014 Player's Handbook backgrounds. Six are SRD 5.1 / CC BY 4.0 entries; the other seven use original concise summaries and are clearly labelled as Player's Handbook (2014) content without reproducing its rules text.
- The racial catalogue covers the supported 2014 SRD race/subrace entries and includes separately labelled Drow and Variant Human entries using original concise summaries, not SRD attribution or copied Player's Handbook text.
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
- Variant Human is available in the race selector, with two ability increases, one skill proficiency, and a selectable 1st-level feat. Feat ability increases and prerequisites are validated; feat-specific choices are recorded. The racial feat is tracked separately from ASI feats and removed if the race changes.
- High Elf Wizard cantrip, Forest Gnome Minor Illusion, Tiefling Thaumaturgy, and Dragonborn ancestry choices are recorded as racial grants/selections. These are kept separate from class cantrip limits.
- Dragonborn ancestry resolves damage type, breath weapon shape/range, and matching resistance metadata.
- Ability scores are recalculated from a saved pre-racial base. Changing a race does not stack bonuses or rewrite that base.
- Selected racial speed now feeds sheet calculations. Hill Dwarf Toughness is included in starting and level-up HP; Dragonborn breath weapon and Half-Orc Relentless Endurance have use tracking; racial spells and rest resets are recorded. Other traits such as Fey Ancestry, Lucky, and several weapon/armour proficiencies remain descriptive or manual.
- Unsupported races do not receive guessed ability bonuses or traits. Switching from an automated race to a custom/unsupported race clears the previous structured racial benefits without removing independent proficiencies or ASI feats.

## Character-creation integration

- The 2014 creation modal now includes race/background choices and starting-equipment choices.
- The character remains an unsaved draft until origin choices, equipment choices, and existing class-choice requirements are complete.
- Race and background benefits are applied with source attribution. Finalisation revalidates both after later class choices so a duplicate proficiency cannot silently slip through.
- Class equipment and background equipment are materialised as character-owned inventory only at finalisation. Changing a choice does not append duplicate inventory copies.
- Choosing class starting wealth suppresses the class equipment package, accepts the player's rolled total, and still adds the separate background package and background currency.
- Custom background names and unsupported races can be recorded without receiving guessed SRD benefits. Their detailed benefits and equipment remain manual.

## Remaining implementation work

1. Complete character-sheet presentation of all stored origin benefits, including language and tool proficiency sources, background equipment, and feature notes.
2. Finish appropriate live automation for remaining racial traits where it can be represented reliably by the app; keep table-dependent effects clearly manual rather than pretending they are resolved.
3. Add structured editing for custom/homebrew backgrounds and races. The current custom-background path records the name; it does not yet provide a full custom benefits editor.
4. Complete the full 2014 rules audit and automated regression suite.
5. Defer Android device testing until the implementation is complete, as requested; it is the final acceptance stage, not an immediate development task.

## Automated validation

- The last fully successful baseline remains GitHub Actions run 50667999088 on commit a17b7d12e8846f9540edb982933ab034eb0bab59: 855 tests across 63 files, lint, web build, and Android debug APK build all passed.
- That baseline predates the current origin, ASI, racial-feature, and HP corrections and must not be treated as validation of the current branch head.
- The last run on commit d514789c passed all 893 automated tests and lint but exposed a TypeScript literal-type error in the feat-origin field during the web build. That compile error has been corrected in the latest branch work; a fresh full CI run is required before the branch is considered green.
- Android device testing is deliberately deferred until all implementation work is complete.

## Important workflow constraints

- Existing saved characters must not have ability scores, inventory, currency, or proficiencies recalculated merely because these optional fields are introduced.
- Class equipment and background equipment are separate grants. Selecting class starting wealth replaces the class package only; it does not remove the background package.
- Catalogue data is immutable. Each character receives its own inventory copy.
- A change to a selection must replace only the benefits and inventory created by that origin, not erase manually added or independently granted items.
