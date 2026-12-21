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
| Roadmap date | 21 December 2026 |
| Application source at roadmap creation | `333247e`, with documentation commits `e81f4dc` and `a196554` after it |
| Implementation | The 2014 character-builder scope (origin choices, all thirteen backgrounds, all twelve class starting-equipment packages, ability-score methods, ASIs/feats, structured supported racial benefits, and 2014 PHB spell catalogue coverage) is implemented on this branch. Current-head CI passed 931 tests, lint, web production build, and Android debug APK build before the latest choice-control contrast fix; that fix also passed CI. Table-dependent racial effects and unsupported/custom race mechanics remain manual. Android device acceptance is the next stage; `main` remains untouched. |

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
| A — Correct character foundations | Implementation complete; current-head CI passed, device acceptance pending | Starting HP, Hill Dwarf Toughness, race speed, and creation HP recalculation after racial and starting ASI Constitution increases are covered. Existing saved values remain untouched. |
| B — Complete essential character creation | Implemented; device acceptance pending | All thirteen backgrounds and twelve class starting-equipment packages are audited and covered by regression tests. Custom backgrounds have structured skill/tool/language grants; feature and custom equipment remain manual notes. Unsupported races remain manual. |
| C — Complete essential 2014 spell coverage | Implemented; CI verified | The 361-name 2014 PHB manifest is covered by class lists. The 57 non-SRD records use independently authored summaries and `isSrd: false`; bundled SRD records use `isSrd: true`. Granted spell ids resolve, class eligibility is tested, and provenance remains backend-only. |
| D — Ability score improvements and feats | Supported 2014 creation scope implemented; current-head CI passed | ASI/feat selection and application cover all 2014 class improvement levels, Fighter/Rogue bonus levels, sequential score projection, prerequisites, the score cap, feat ability increases, history records, and final HP recalculation. Feat effects remain descriptive/manual where unsupported. |
| E — Racial features | Supported 2014 catalogue implemented; final audit in progress | Structured racial choices, ability bonuses, languages, proficiency grants, speed/darkvision, resistance metadata, racial spells, Dragonborn breath weapon, Half-Orc Relentless Endurance, and Variant Human's 1st-level feat are presented. Table-dependent effects remain manual until reliable roll/combat integration exists. |
| F — Paper character-sheet scanning and import | Outstanding | Depends on A, and on B and C being sufficiently complete. Not a gate for the first usable beta. |
| Final beta preparation | Outstanding | Starts only after the agreed beta requirements are satisfied. |
| iOS implementation and physical testing | Outstanding | Required before the first shared Android/iOS beta. No iOS project is in the repository. |
| 2024 ruleset completion, multiclassing, DM tools, enemy statistics, encounters, party and campaign linking, cloud accounts, identifier migration, multiplayer | Deliberately deferred | |

## G — Remove Adrik-specific dependencies

Status: safe functional corrections complete; visible branding awaits a user decision.

Completed safe work:

- Adrik’s confirmed sheet is isolated in `src/data/adrikFixture.ts` and is used as a regression/import fixture, not a production default.
- Combat attack calculations use the selected character’s equipped weapons and stored weapon properties; the dice roller uses those same character-owned attack records.
- Armour and shield presentation is based on equipment categories rather than Adrik-specific item ids.
- Empty-state and new-character copy no longer names Adrik or implies that another character’s data is copied.
- Existing saves, backup formats, storage keys, application id, and legacy character ids remain readable.
- Adrik’s regression fixture and historical documentation are retained.

Branding work, which waits for an approved name:

- Prepare the branding changes now: titles, manifest name, Android display name, in-app header, README product name, and backup error wording.
- Apply those changes only after the name is approved.
- Do not change `com.adrikcompanion.app`, storage keys, or backup format strings as part of the branding pass.

A fresh installation must remain empty. Existing libraries that already contain Adrik must keep that record. No gameplay may depend on Adrik’s identity or attributes.

## A — Correct character foundations

Status: core corrections implemented; current changes await CI and final acceptance. G’s safe generic equipment corrections can run alongside this workstream.

- Correct starting hit points from class, level, and Constitution.
- Apply Hill Dwarf Toughness at creation and keep the existing level-up +1.
- Correct Wood Elf movement speed to 35 feet.
- Apply class saving-throw proficiencies to the save bonus, without wiping a manual tick.
- Let ability scores be entered during creation, and do not treat placeholder scores of 10 as a finished character.
- Stop identity level and class progression level from drifting apart.
- Preserve existing character records and values the player has already corrected. Do not rewrite stored hit points, AC, speed, or scores on load.

Point buy and standard array are not required for A if manual ability entry exists.

## B — Complete essential character creation

Status: implementation in progress. The 2014 creation draft requires origin and starting-equipment selections before finalisation. All thirteen 2014 backgrounds are represented with SRD and non-SRD provenance distinguished. Custom 2014 backgrounds support two skills and two tool proficiencies and/or languages from the sample backgrounds; their feature and equipment remain notes/manual.

- Structured background grants and duplicate-proficiency alternatives are implemented for all thirteen 2014 backgrounds, with SRD and non-SRD sources labelled separately.
- Starting equipment choices are implemented for all twelve 2014 SRD base classes, including the separate class starting-wealth alternative.
- Race choices include supported 2014 SRD entries and separately labelled Drow and Variant Human options. Variant Human's two ability increases, one skill, one additional language and one feat are recorded; unsupported races remain manual and clear prior structured racial benefits.
- The creation draft requires origin and equipment choices and revalidates duplicate grants before saving.
- The full current-scope rules audit is complete. Regression tests cover every background and class equipment package, including the restored Paladin holy symbol, Tempest Cleric proficiency eligibility, and the Druid wooden shield. Unsupported/custom races and custom background feature/equipment details remain manual by design. Android device acceptance is deferred until implementation is complete.

Existing characters must not be forced back through creation.

## C — Complete essential 2014 spell coverage

Status: implemented and CI verified. All 361 names in the 2014 PHB manifest are covered by class lists; the 57 non-SRD additions use independently authored descriptions and backend-only provenance markers. Do not add copied PHB text.

- Keep the 361-name 2014 PHB manifest, class-list coverage, and grant-resolution regression tests current.
- Preserve class-list eligibility and domain spell rules. A spell added to one class list must not become an ordinary Cleric preparation unless the 2014 Cleric list contains it.

Custom spells remain a manual fallback. They are not a substitute for library ids used by class lists and grants.

## D — Ability score improvements and feats

Status: supported 2014 ASI/feat creation scope implemented; current-head CI passed.

- Audit the implemented ASI/feat creation flow against all 2014 class ASI levels, including Fighter and Rogue bonus levels.
- Verify sequential score projection, the ability-score maximum of 20, feat prerequisites, feat ability increases, and level-history records.
- Keep feat effects descriptive/manual where no reliable automation exists; do not block correct ASI application on a full feat-effects engine.
- Do not make a full feat-effects engine a prerequisite for correct ASI application.

The first usable beta may leave feat effects descriptive if the feat can be recorded and ability scores remain editable. Correct ASI application should not be blocked on feat automation. Existing level-up history must stay readable.

## E — Racial features

Status: supported 2014 racial catalogue, creation choices, sheet presentation, and final catalogue-to-trait-to-summary regression audit implemented. A structured custom/homebrew race profile editor is now available during creation and on the saved character sheet. It stores description, ability-bonus notes, movement, senses, resistances, proficiencies, languages, and traits; these remain descriptive and do not grant unverified mechanics. Table-dependent effects remain manual where reliable roll/combat integration is unavailable.

- Ability bonuses are applied from a saved pre-racial base, so changing race does not stack bonuses.
- Languages, skill/tool grants, speed/darkvision metadata, racial cantrips, Dragonborn ancestry, breath-weapon shape/range, and resistance metadata are stored structurally.
- Proficiency duplicates are source-attributed and revalidated before creation finalises.
- Regression tests confirm every selectable 2014 race has structured trait data and every trait has a visible summary.
- Custom/homebrew race profiles are editable and persist through character saves/backups. Their benefits remain descriptive/manual; the app does not guess or automatically grant custom mechanics. Table-dependent effects remain clearly manual where the app has no reliable roll or combat integration.

Selected racial speed now feeds calculations. Hill Dwarf Toughness is included in starting and level-up HP. Creation HP is recalculated after Constitution increases. Unsupported and custom race names continue to work as manual entries.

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
2. **B and C.** B's 2014 origin, background, and starting-equipment foundation is implemented; C's 361-spell manifest and class-list coverage are implemented and CI-verified. Both await device acceptance. Keep the importer deferred until hand-built character records are reliable.
3. **D and remaining E.** D's supported ASI/feat workflow is implemented. Finish the racial catalogue-to-trait-to-summary audit and structured custom/homebrew race editing; preserve clear manual handling for table-dependent effects.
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
- Whether the user wants to supply licensed spell descriptions later; the current catalogue deliberately uses independently authored summaries.
- No further decision is required to implement 2014 ASI selection and feat recording; this remains part of the agreed complete 2014 ruleset work.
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
\n
## Early external beta: feedback collection

Status: Supabase project, private database schema, and public Edge Function deployed; client form connected. Production secrets and end-to-end delivery verification remain outstanding.

The immediate goal is an invite-led Android and iOS beta to collect real tester feedback. Paper-sheet scanning is not a prerequisite and remains deferred.

- The Game Settings screen includes a feedback form for bug reports and suggestions.
- Reports are text-only in this first version. Contact email is optional.
- The client submits only the report type, description, optional reproduction details, optional contact email, app version, platform, and basic user-agent metadata.
- Character sheets, campaign notes, backups, screenshots, dice history, and account identifiers are not attached.
- Feedback is stored in a separate Supabase project in the London region. The public Edge Function validates submissions, checks allowed origins, applies a five-per-24-hour limit using a keyed HMAC IP hash, and stores reports in tables with RLS enabled and direct client access revoked.
- The app remains local-first; the feedback endpoint is independent of gameplay storage and does not require tester accounts.
- Before enabling tester submissions, configure `ALLOWED_ORIGINS`, `IP_HASH_SECRET`, and Resend notification secrets in Supabase Function Secrets. Then verify successful submission, storage, notification, rate limiting, and failure handling on web and native builds.
- The private database is the source of truth. Email is a notification channel, not the only copy. Do not auto-create public GitHub issues from unreviewed submissions.
- A private dashboard, screenshot attachments, report status management, and automated GitHub issue creation are later improvements, not part of this first pass.

### First beta sequence

1. Configure Supabase function secrets and complete end-to-end feedback tests.
2. Complete final Android backup/restore, onboarding, and usability checks.
3. Add the Capacitor iOS platform and verify a simulator build.
4. Arrange physical iPhone testing with an external tester.
5. Produce signed Android and iOS beta builds and distribute through appropriate closed-testing channels.
6. Collect reports through the in-app form and prioritise fixes before widening access.

