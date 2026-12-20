# Project status

Factual snapshot for review. The authoritative plan is [docs/PRODUCT-ROADMAP.md](docs/PRODUCT-ROADMAP.md).

**Repository:** https://github.com/M-Sheard/Adrik-companion  
**Date:** 20 December 2026  
**Branch:** `feature/complete-2014-class-system`  
**Application source:** `333247e` — secure dice randomness and the narrow-header correction.  
**Documentation after that source:** `e81f4dc` character-building audit, `a196554` product-identity audit, and the roadmap consolidation that points here.

This branch is not merged into `main`. Do not merge, release, or deploy it from this status note. Adrik-table is a separate frozen repository and is not changed from here.

## Current product direction

The application is becoming a general-purpose D&D 5e character companion. It is no longer designed around Adrik Frostbeard. Adrik remains a regression-test character and a future paper-sheet import test case. A new application name has not been approved. The local-first architecture stays.

## Authoritative roadmap

[docs/PRODUCT-ROADMAP.md](docs/PRODUCT-ROADMAP.md) is the current plan. It consolidates:

- [docs/ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md](docs/ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md)
- [docs/ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md](docs/ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md)

Those audits are historical evidence. Their milestone lists are not the current roadmap.

## Implemented and accepted

Do not schedule these for redevelopment.

- Five independently customisable tabs.
- Universal section collapsing.
- Horizontal overflow correction.
- Standalone and context-aware dice roller.
- Manual physical dice result entry.
- Secure digital dice randomness, with no insecure fallback.
- Pending roll handling, cancellation, and multiple requests.
- Bottom navigation labels and responsive header corrections.
- New-character default ruleset set to 2014.
- Saved rulesets preserved through duplication, import, restore, and merge.
- All 12 2014 PHB classes and 40 subclasses in the production class engine.

The class engine tracks and describes mechanics. It does not resolve combat. Descriptive and manual class features remain distinct from automated numbers.

## Current source facts

Confirmed from current source and the two audits. These are existing facts, not newly completed roadmap items.

- A fresh installation starts with an empty library. The application does not create Adrik for a new user.
- New characters default to 2014. `DEFAULT_NEW_CHARACTER_RULESET` is `dnd-5e-2014`.
- Production class dispatch registers Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock, and Wizard.
- Browser storage uses the library keys. Android storage uses native JSON files under `adrik-companion/`.
- Current library saves do not dual-write the legacy single-character key.
- `createDefaultAdrik()` is a test and export fixture. It is not a fresh-install seed.
- No iOS project is present. Capacitor configuration in this repository is the Android shell.

## Outstanding

The roadmap workstreams are outstanding until implemented and reviewed:

- G, except the unapproved product name.
- A, B, C, D, E, and F.
- Final beta preparation, including iOS before a shared Android/iOS beta.

Visible branding waits for an approved name. Storage keys, backup identifiers, the Android application id, and `local-adrik-frostbeard` stay readable so existing saves and backups continue to open.

## Awaiting a user decision

- Application name and branding.
- Permitted source for spell descriptions that the current SRD 5.1 files do not cover.

## Deliberately deferred

2024 ruleset completion, multiclassing, DM permissions, enemy statistics, encounter management, party and campaign linking, cloud accounts, legacy identifier migration, and multiplayer. Ordinary players must not be shown creature statistics or enemy hit points.

## Checks last recorded on this branch

The last full suite recorded after the dice and header correction was 51 files and 762 tests, with lint, TypeScript, the production build, Capacitor sync, and the Android debug APK build passing. The two audits and this roadmap task did not change application code and did not re-run that suite.

## Historical records

Older milestone reports, class-system audits, and the two 20 December investigations remain in `docs/`. Some of those files still describe earlier defaults, including a 2024 new-character default and a smaller set of production classes. Current source and [docs/PRODUCT-ROADMAP.md](docs/PRODUCT-ROADMAP.md) take precedence for planning.

Class-system records:

- [docs/ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md](docs/ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md)
- [docs/ADRIK-COMPANION-FINAL-CLASS-SYSTEM-VALIDATION.md](docs/ADRIK-COMPANION-FINAL-CLASS-SYSTEM-VALIDATION.md)
- [docs/ADRIK-COMPANION-CHOICE-ELIGIBILITY-AUDIT.md](docs/ADRIK-COMPANION-CHOICE-ELIGIBILITY-AUDIT.md)

The 19 December validation report recorded that the Android application had not been installed in that environment. Later accepted work is listed above and in the roadmap. The validation report is unchanged.

## Frozen sibling

https://github.com/M-Sheard/Adrik-table

Do not develop the table app from this repository.
