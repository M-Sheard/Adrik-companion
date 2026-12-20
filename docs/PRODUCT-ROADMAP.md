# Authoritative product roadmap

This is the current roadmap for the companion application. It consolidates the 20 December 2026 character-building audit, the product-identity audit, the accepted work already on this branch, and the product direction agreed after those investigations.

The audit reports remain historical evidence. They are not rewritten to match this roadmap:

- [ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md](ADRIK-COMPANION-2014-CHARACTER-BUILDING-COVERAGE-AUDIT.md)
- [ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md](ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md)

Where an older status document, implementation report, or audit roadmap disagrees with this file, this file is the current plan. Investigation findings are not implemented features.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `feature/character-builder-foundations-audit` (working branch; based on `feature/complete-2014-class-system`) |
| Roadmap date | 20 December 2026 |
| Application source at roadmap creation | `333247e`, with documentation commits `e81f4dc` and `a196554` after it |
| Implementation | Workstream A code audit/fix complete. Workstream B's 2014 SRD background, starting-equipment, and origin-choice foundation is integrated into the creation draft. Automated CI passed on 20 December 2026; Android device testing remains pending. B and E are not yet accepted. |

## Status words

- **Implemented and accepted** — already built, and recorded here as Android-tested and accepted. Do not schedule it for redevelopment.
- **Implemented but awaiting user testing** — present in the current application, and not in the accepted list above.
- **Outstanding** — required work that is not done.
- **Deliberately deferred** — kept outside the immediate 2014 beta.
- **Awaiting a user decision** — blocked on Marc’s approval. Do not invent the decision.

## Product direction

The application is becoming a general-purpose D&D 5e character companion for any player and any supported character.

It must no longer be designed, branded, or functionally dependent on Adrik Frostbeard. Adrik remains a useful regression-test character and a future paper-sheet import test case. Otherwise he is an ordinary character.

A new application name has not been approved. Do not invent or implement one.

Preserve the existing local-first architecture. Do not add accounts, cloud sync, or a server as part of this roadmap.

The repository name, package name, Android application id, storage keys, and backup format strings still contain the current project identifiers. Those identifiers are compatibility details until a later approved migration. They are not the future product name.

## Implemented and accepted

Do not schedule these for redevelopment.

- Five independently customisable tabs: Combat, Spells, Features, Journal, and Character.
- Universal section collapsing.
- Horizontal overflow correction.
- Standalone and context-aware dice roller.
- Manual physical dice result entry.
- Secure digital dice randomness, with no insecure fallback.
- Pending roll handling, cancellation, and multiple requests.
- Bottom navigation labels and responsive header corrections.
- New-character default ruleset set to 2014. 2024 remains an explicit choice.
- Preservation of saved rulesets through duplication, import, restore, and merge.
- All 12 2014 PHB classes and 40 subclasses in the production class engine.

The class engine’s descriptive and manual mechanics stay distinct from automated mechanics. The engine tracks resources, choices, slots, and feature text. It does not resolve combat. Fighting Style attack and AC bonuses, maneuver results, smites, and similar table results remain displayed or recorded unless a later agreed task automates a specific number. Creation and level-up must not be described as complete merely because the class engine exists.

## Current application facts that are not new roadmap work

These were confirmed by source inspection and the two audits. They are existing behaviour, not newly implemented roadmap items.

- A fresh installation starts with an empty character library. The application does not create Adrik for a new user.
- Users can create, import, duplicate, archive, and restore characters.
- Character data belongs to the selected character record.
- New characters use a blank sheet. They do not copy Adrik’s gear, spells, or story.
- Class automation dispatches by class id and ruleset, not by Adrik’s name.
- Light Domain helpers apply to a 2014 Light Domain cleric, not only to Adrik.
- Local-first storage is in place: browser `localStorage`, and Android JSON files under the existing native directory.

The identity audit also found remaining Adrik-specific behaviour. That work is outstanding under workstream G. It is not accepted as complete.

## Workstream status

| Workstream | Status | Notes |
| --- | --- | --- |
| Accepted dice, layout, navigation, ruleset default, and class engine | Implemented and accepted | See the accepted list. |
| Empty first launch | Implemented but awaiting user testing | Source and tests already start empty. Onboarding copy still mentions Adrik. |
| Character library, backup, restore, merge, and corrupt-data recovery | Implemented but awaiting user testing | Final beta preparation must revalidate these. Older backup compatibility is part of that validation. |
| G — Remove Adrik-specific dependencies | Outstanding, except the name | Safe generic corrections can proceed. Visible branding awaits a name. |
| Application name and branding | Awaiting a user decision | Do not invent a name. |
| A — Correct character foundations | Implemented but awaiting user testing | Source audit complete. Draconic Resilience starting HP corrected; class saves, creation ability entry, level handling, race speed, and saved-value preservation verified. Automated CI passed; Android device testing remains pending. |
| B — Complete essential character creation | Implemented but awaiting user testing | 2014 SRD backgrounds, all twelve class starting-equipment packages, background gear, race choices, source-attributed proficiency grants, and mandatory creation gates are integrated. Scope and remaining gaps are documented in ORIGIN-AND-STARTING-EQUIPMENT-2014.md. |
| C — Complete essential 2014 spell coverage | Outstanding | The permitted spell-description source is awaiting a user decision. |
| D — Ability score improvements and feats | Outstanding | Part of the complete 2014 ambition. A full feat-effects engine is not required for ASI. |
| E — Racial features | Implemented but awaiting user testing | 2014 SRD racial choices, ability bonuses, languages, tool/skill grants, darkvision/speed metadata, Dragonborn ancestry, and racial cantrip metadata are structured. Full live trait automation and sheet presentation remain outstanding. |
| F — Paper character-sheet scanning and import | Outstanding | Depends on A, and on B and C being sufficiently complete. Not a gate for the first usable beta. |
| Final beta preparation | Outstanding | Starts only after the agreed beta requirements are satisfied. |
| iOS implementation and physical testing | Outstanding | Required before the first shared Android/iOS beta. No iOS project is in the repository. |
| 2024 ruleset completion, multiclassing, DM tools, enemy statistics, encounters, party and campaign linking, cloud accounts, identifier migration, multiplayer | Deliberately deferred | |

## G — Remove Adrik-specific dependencies

Status: outstanding. The product name is awaiting a user decision.

Safe work, which can run alongside A:

- Separate Adrik’s confirmed character fixture from production defaults. Keep the fixture for tests.
- Replace Lightbringer-specific attack handling with generic equipped-weapon handling.
- Replace Dragonguard-specific and Shield-specific display logic with generic equipment-category handling.
- Make dice requests use the selected character’s actual equipment.
- Remove Adrik-specific user-facing wording that does not require a new product name, including empty-state and creation copy that currently names Adrik.
- Keep existing storage keys, backup identifiers, application id, and legacy character ids readable.
- Keep existing saves and backups compatible.
- Retain Adrik’s regression fixture and the historical documentation.

Branding work, which waits for an approved name:

- Prepare the branding changes now: titles, manifest name, Android display name, in-app header, README product name, and backup error wording.
- Apply those changes only after the name is approved.
- Do not change `com.adrikcompanion.app`, storage keys, or backup format strings as part of the branding pass.

A fresh installation must remain empty. Existing libraries that already contain Adrik must keep that record. No gameplay may depend on Adrik’s identity or attributes.

## A — Correct character foundations

Status: implemented but awaiting user testing. G’s safe generic equipment corrections can run alongside this workstream.

- Correct starting hit points from class, level, and Constitution.
- Apply Hill Dwarf Toughness at creation and keep the existing level-up +1.
- Correct Wood Elf movement speed to 35 feet.
- Apply class saving-throw proficiencies to the save bonus, without wiping a manual tick.
- Let ability scores be entered during creation, and do not treat placeholder scores of 10 as a finished character.
- Stop identity level and class progression level from drifting apart.
- Preserve existing character records and values the player has already corrected. Do not rewrite stored hit points, AC, speed, or scores on load.

Point buy and standard array are not required for A if manual ability entry exists.

## B — Complete essential character creation

Status: implemented but awaiting user testing. The 2014 creation draft now requires origin and starting-equipment selections before finalisation. The current catalogue is deliberately limited to SRD 5.1 content; custom background names remain manually tracked.

- Structured background grants and duplicate-proficiency alternatives are implemented for the six 2014 SRD backgrounds.
- Starting equipment choices are implemented for all twelve 2014 SRD base classes, including the separate class starting-wealth alternative.
- Race choices include Half-Elf, Dragonborn, High Elf, Human, and other supported 2014 SRD entries. Unsupported races remain manual.
- The creation draft requires origin and equipment choices and revalidates duplicate grants before saving.
- Remaining: full character-sheet presentation of origin features, richer custom background/race editing, and Android device testing.

Existing characters must not be forced back through creation.

## C — Complete essential 2014 spell coverage

Status: outstanding. The permitted source for spell descriptions is awaiting a user decision. Do not add PHB spell text until that source is approved.

- Resolve every missing granted spell id: `thorn-whip`, `ensnaring-strike`, `crusaders-mantle`, `destructive-wave`, and `grasping-vine`.
- Ensure granted and always-prepared spells resolve to usable records and appear on the Spells tab.
- Fill the essential gaps in ordinary 2014 PHB spell selection, starting with spells a class cannot function without, including Hex, Armor of Agathys, and the missing Paladin and Ranger spells.
- Preserve class-list eligibility and domain spell rules. A spell added to one class list must not become an ordinary Cleric preparation unless the 2014 Cleric list contains it.

Custom spells remain a manual fallback. They are not a substitute for library ids used by class lists and grants.

## D — Ability score improvements and feats

Status: outstanding. Part of the complete 2014 ambition.

- Apply ASI choices correctly.
- Support +2 or +1/+1, with the ability-score maximum of 20.
- Add a feat catalogue, prerequisites, and recording.
- Do not make a full feat-effects engine a prerequisite for correct ASI application.

The first usable beta may leave feat effects descriptive if the feat can be recorded and ability scores remain editable. Correct ASI application should not be blocked on feat automation. Existing level-up history must stay readable.

## E — Racial features

Status: implemented but awaiting user testing. The first 2014 SRD racial catalogue and origin-choice layer is integrated.

- Ability bonuses are applied from a saved pre-racial base, so changing race does not stack bonuses.
- Languages, skill/tool grants, speed/darkvision metadata, racial cantrips, Dragonborn ancestry, breath-weapon shape/range, and resistance metadata are stored structurally.
- Proficiency duplicates are source-attributed and revalidated before creation finalises.
- Remaining: full sheet presentation and live automation for every racial trait, plus structured editing for custom/homebrew races.

Wood Elf speed and Hill Dwarf starting hit points remain covered by A. Unsupported and custom race names continue to work as manual entries.

## F — Paper character-sheet scanning and import

Status: outstanding. Missing today. Depends on A, and on B and C being sufficiently complete, because import must write the same kind of reliable record that hand creation writes.

- Camera capture and image or PDF upload.
- Multiple pages and different sheet layouts.
- Extract as much information as possible.
- Review extracted information against the original images.
- Highlight uncertain, missing, or conflicting fields.
- Never silently invent missing values. Do not copy the current creation placeholders into an import.
- Validate against the selected ruleset and the character engine.
- Convert the reviewed result into a native editable character record.
- Keep the imported character independent of the original images.
- Use Adrik’s confirmed saved sheet as a regression and import test case, not as a production default.

Scanning is not required for the first usable beta. It must not start until the character foundations and creation data model are reliable enough that import does not save a plausible sheet with wrong hit points, saves, or speeds.

## Final beta preparation

Status: outstanding. Do not start this workstream until the agreed beta requirements have been satisfied.

Agreed beta requirements for this roadmap:

- G safe corrections, and G wording that removes Adrik-specific assumptions.
- Approved application name applied to visible branding. This step cannot finish while the name is unapproved.
- A complete.
- B complete enough that creation does not present an incomplete character as finished.
- C complete enough that granted spells resolve and essential ordinary spell choices exist, using the approved spell-text source.
- Existing saves, backups, and the local-first architecture preserved.
- D and E may still have deferred advanced automation, provided the sheet remains editable and A’s numerical corrections are done.

Then:

- New-user onboarding.
- Empty first-launch experience, with no Adrik-specific assumptions.
- Full-library backup and restore validation.
- Older backup compatibility.
- Corrupt-data recovery.
- Visual and usability review.
- Final Android regression testing.
- iOS implementation and physical testing before the first shared Android/iOS beta release.

## Deliberately deferred

Keep these outside the immediate 2014 beta:

- 2024 ruleset completion.
- Multiclassing.
- DM permissions and DM-only functionality.
- Creature library expansion and enemy statistics.
- Encounter management.
- Party and campaign linking.
- Cloud accounts and synchronisation.
- Optional migration of legacy storage identifiers.
- Broader multiplayer or shared campaign features.

Do not expose creature statistics or enemy hit points to ordinary players. The existing companion creature library is already in the application for companion records. It is not scheduled for redevelopment, and it is not a licence to show enemy statistics.

## Sequence

This order minimises rework. Several items inside a workstream can be implemented together. They are not each a separate large milestone.

1. **G safe corrections and A, together.** Fixture separation, generic weapons and equipment, dice requests from the selected character’s equipment, and removal of Adrik-specific wording that does not need a new name. In parallel or immediately beside that, correct hit points, Hill Dwarf Toughness, Wood Elf speed, class saves, creation ability entry, and level drift. Preserve stored character values.
2. **B and C.** B's SRD origin and starting-equipment foundation is now integrated but awaits device testing and fuller sheet presentation. Close the spell-library holes; C waits on the approved spell-text source. B and C should be far enough along before any importer is built.
3. **D and remaining E.** Apply ASI correctly, then complete feat recording and the remaining racial sheet presentation/live automation. Advanced feat effects and table-side racial automation may follow the first usable beta. A's racial numbers should already be correct.
4. **F, after A, B, and C.** Build scanning and import only when a hand-built character is reliable. Use Adrik’s saved sheet as a test case.
5. **Branding, after the name is approved.** This can happen as soon as the name exists. It does not have to wait for F. It must happen before the shared beta is presented as the general companion.
6. **Final beta preparation, last.** Onboarding, backup and recovery validation, usability review, Android regression, then iOS implementation and physical testing before a shared Android/iOS beta.

Do not start final beta preparation early. Do not rebuild the accepted class engine, dice system, or layout customisation to reach these workstreams.

## Dependencies

- G safe corrections do not depend on a product name. Visible branding does.
- A does not depend on scanning. Scanning depends on A.
- B depends on the existing creation and choice gate. Scanning depends on B being sufficiently complete.
- C depends on an approved spell-description source. Scanning depends on granted and chosen spells resolving.
- D depends on the class tables already knowing ASI levels. Feat effects do not block ASI.
- E’s catalogue does not block A’s speed and hit-point corrections.
- F depends on A, B, and C, and on a storage rule for review images that does not reuse the companion portrait limit.
- Final beta preparation depends on the agreed beta requirements, including an approved name for visible branding, and on iOS before a shared release.
- Identifier migration is deferred and is not a beta dependency while current keys remain readable.

## Awaiting a user decision

- The application name and any new branding.
- The permitted source for 2014 spell descriptions that are not already covered by the current SRD 5.1 attribution.
- Whether the first usable beta must include ASI application and feat recording, or whether those may follow while scores remain manually editable. This roadmap treats ASI application as part of the complete 2014 ambition, and allows feat effects to stay descriptive.
- Whether the GitHub repository name should change. That is separate from the application display name, and it is not required for the first branding pass.

## Contradictions recorded, not rewritten

These older documents remain as evidence. They are not the current plan.

- `PROJECT_STATUS.md` previously described only nine production classes, a 2024 new-character default, `localStorage`-only persistence, and no Android acceptance. Current source registers all 12 production 2014 classes, defaults new characters to 2014, and stores Android libraries in native JSON files. This roadmap records the later accepted Android work listed above.
- `DEVELOPMENT_WORKFLOW.md` and `README.md` previously said a fresh install seeds Adrik, or that the legacy key is still written whenever Adrik is on the device. Current source starts empty, and current library saves write the library keys only.
- `docs/ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md` still says the new-character default is 2024. Current source defaults to 2014.
- The character-building audit and the identity audit each contain a milestone list. Those lists are historical. This file is the authoritative roadmap.
- The 19 December class-system validation report said the Android application had not been installed or launched in that environment. Later accepted work is recorded here from the product direction for this roadmap. The validation report is not rewritten.

## What this roadmap does not do

- It does not change application code, tests, branding, package identifiers, storage, backups, or character data.
- It does not approve a product name.
- It does not merge, release, or deploy.
- It does not change `main` or Adrik-table.
