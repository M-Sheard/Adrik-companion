# Adrik Companion — 2014 choice eligibility audit

Isolated pass on `feature/complete-2014-class-system`. **Do not merge into `main`, cherry-pick, deploy, or release.** Adrik-table was not modified.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `feature/complete-2014-class-system` |
| Parent commit | `85a24f53a0d1f144a254e557f3144953949e8929` |
| `main` at start and after this pass | `6bc19f4f786bede0e9d5c1dd143b8b05e871c132` |
| Ruleset | 2014 PHB. `CharacterRecord.ruleset` remains authoritative. |
| `DATA_VERSION` | Still 3. Stored illegal choices are kept, not rewritten. |

This report covers the Android finding that a Wizard was offered spells above the highest level that Wizard could use, then the same eligibility question for every other player-facing choice.

---

## 1. Rules used, by choice kind

A single maximum-spell-level rule was not applied to every spell action.

| Choice | Legal offer | Enforced on save |
| --- | --- | --- |
| Cantrips | Class-list cantrips, up to the cantrip table. No slot-level cap. | `selectCantrip`, `learnKnownCantrip`, `replaceKnownCantrip` require level 0 and the class list. |
| Wizard spells learned on level-up or while the book is under quota | Wizard-list spells of a level the Wizard can prepare at the **destination** level. | `learnSpellbookSpell` |
| Wizard found-then-copy | Same prepare-level cap. Finding a spell does not put it in the book. | `findWizardSpell` when recording a new find; `inscribeFoundSpell` when copying. Unmarking an already found spell is still allowed. |
| Prepared spells (Cleric, Druid, Paladin, Wizard) | Class list, or the Wizard’s book, at a level the caster has slots for. Wizard preparation still requires the book. | `selectPrepared`. Unpreparing an already prepared spell stays allowed. |
| Known spells (Bard, Sorcerer, Ranger, Warlock, Eldritch Knight, Arcane Trickster) | Class list, plus patron extra-list spells, at a level the caster has slots for. Ranger has no known spells at level 1. | `selectKnownSpell`, `learnKnownSpell`, `replaceKnownSpell` |
| Magical Secrets | Any class list or custom spell: a cantrip, or a level the Bard can cast. | `selectMagicalSecret` |
| Class-granted and always-prepared spells | Not picked from the ordinary catalogue. Unlock follows the feature’s `minClassLevel`. | `selectPrepared` refuses to toggle them. |
| Pact Magic known spells | Warlock list up to the current **pact slot level**, not the ordinary 1–9 table. | `permittedSpellLevelForCaster` uses `view.pact.slotLevel`. |
| Mystic Arcanum | The fixed 6th/7th/8th/9th arcanum list at Warlock 11/13/15/17. Not limited to pact slot level 5. | `selectChoice` |
| Book of Ancient Secrets | Starting 1st-level rituals, then later rituals up to half Warlock level rounded up. | Existing Book of Ancient Secrets checks |
| Spell Mastery and Signature Spells | The exact spell level, and the spell must already be in the book. | `selectChoice` and the in-spellbook requirement |
| Full caster | Highest slot with a maximum above 0 on `full-caster-2014`. | Same helper as save |
| Half caster | No leveled spells at Paladin or Ranger 1. First slots at 2. | Same |
| Third caster | No spellcasting before Eldritch Knight or Arcane Trickster 3. | Same |

PHB maximum spell level by class level, used as the independent test oracle:

| Level | Full | Half | Third | Pact |
| --- | --- | --- | --- | --- |
| 1 | 1 | 0 | 0 | 1 |
| 2 | 1 | 1 | 0 | 1 |
| 3 | 2 | 1 | 1 | 2 |
| 4 | 2 | 1 | 1 | 2 |
| 5 | 3 | 2 | 1 | 3 |
| 7 | 4 | 2 | 2 | 4 |
| 9 | 5 | 3 | 2 | 5 |
| 11 | 6 | 3 | 2 | 5 |
| 13 | 7 | 4 | 3 | 5 |
| 15 | 8 | 4 | 3 | 5 |
| 17 | 9 | 5 | 3 | 5 |
| 19 | 9 | 5 | 4 | 5 |
| 20 | 9 | 5 | 4 | 5 |

---

## 2. Issues investigated

### Spell choices

| Issue | Result |
| --- | --- |
| Wizard Spells catalogue listed every Wizard spell, including 9th-level spells, with Mark found and Learn. | **Confirmed.** The catalogue now offers a leveled spell only when it is within the current cap, or when it is already stored. |
| `findWizardSpell` and `inscribeFoundSpell` did not check “a level you can prepare”. A level 1 Wizard could copy Fireball. | **Confirmed bug. Fixed in logic.** |
| `learnSpellbookSpell`, `selectPrepared`, known-spell writes, and Magical Secrets already rejected too-high spells. | Confirmed already enforced. The defect was the offer, plus Wizard copy. |
| Creation spell picker used ordinary `slotMaxes` and `Math.max(1, permitted)`. A Warlock’s `slotMaxes` is null, so creation offered only 1st-level Warlock spells at every level. A level 1 Paladin or Ranger could also be shown 1st-level spells. | **Confirmed bug. Fixed.** Creation now uses pact slot level, and a caster with no slots is offered no leveled spells. Already stored spells stay visible. |
| Level-up known-spell, replacement, and Wizard book pickers listed every class spell. Save already rejected a too-high pick. | **Confirmed offer bug. Fixed.** The lists use the destination level’s cap, so a Wizard leveling from 2 to 3 can be offered a 2nd-level spell. |
| Magical Secrets catalogue listed every level. Save already rejected a secret above the castable level. Cantrips remain legal secrets. | **Confirmed offer bug. Fixed.** |
| Cantrips, granted cantrips, domain and oath spells, circle spells, Spell Mastery, Signature Spells, Mystic Arcanum, and Book of Ancient Secrets. | Investigated. These stay on their own rules. No change to those mechanics. |
| Legacy `spellbook.ts` `togglePrepared` has no class-engine cap. | Live 2014 engine classes prepare through `selectPrepared`. The legacy helper was left unchanged. |
| Backup parse stores spell ids without deleting a stored too-high spell. | Kept. A stored Fireball on a level 1 Wizard remains on the sheet. Preparing, learning, finding, or copying it is refused. |

### Other player-facing choices

| Issue | Result |
| --- | --- |
| `choiceSelectionErrors` checked option ids, duplicates, counts, and option prerequisites, but not feature level or whether the feature was granted. | **Confirmed bug. Fixed.** A save is refused when the feature is above the current class level, when a subclass feature is below the subclass unlock, or when the feature is not currently granted. Pact of the Tome cantrips and Book of Ancient Secrets rituals cannot be saved before those features are granted. |
| Features UI already hid ungranted choices and disabled ineligible options. | Confirmed. The gap was the save path, which the UI and any other caller share. |
| Structured creation UI disables subclass selection before the unlock. | Confirmed. |
| `buildNewCharacterDraft` silently dropped a subclass chosen before the unlock. | **Confirmed.** The draft now returns an error if a subclass id is supplied too early. The creation form still clears the subclass when the level is lowered. |
| Name-only `createBlankCharacter` stored a Fighter subclass at level 1. | **Confirmed bug. Fixed for new name-only creation.** Parse and migrate still rebuild a legacy name-only sheet through `classLevelsFromIdentity`, so an existing stored subclass is not deleted. |
| Load keeps any stored `subclassId`, including an early or foreign id. | Investigated. Left in place so invalid stored data is not silently deleted. A foreign subclass is already shown as an invalid choice. An early same-class subclass still becomes the stored subclass when the unlock level is reached. |
| Fighting Style, Expertise, invocations, maneuvers, Metamagic, Pact Boon, Hunter, Land, Totem, Four Elements, and similar choices. | Option lists and option prerequisites were already enforced once the feature was available. The missing piece was the unlock/grant check on save. Tests now reject representative choices one level before unlock and accept them at unlock. |
| Champion’s second Fighting Style, invocation level and pact prerequisites, Agonizing Blast requiring Eldritch Blast, Rogue Expertise requiring proficiency. | Already enforced when the feature is granted. Reused existing tests; added an Agonizing Blast check beside the new unlock tests. |
| ASI and feats. | Investigated. Level-up records free-text ASI notes. There is no ability-score or feat picker, and no feat-prerequisite validator. No new ASI/feat system was added. |
| Character tab edits `identity.subclass` and `identity.level` as sheet text. | Investigated. Gameplay subclass and engine level still come from `classes[0]`. Not changed; it is sheet presentation, not a choice save. |
| Bard Expertise stored before level 3 would double proficiency, because `hasSkillExpertise` keyed only off the feature id. | **Confirmed consequence of the save gap. Fixed.** Expertise applies only when that feature is currently granted. The stored choice is left on the sheet. |

---

## 3. Corrections

- `src/logic/classEngine/prepare.ts` — shared caster cap, including Pact Magic. Wizard find and inscribe refuse a spell above the prepare level. Inscribe also rechecks the Wizard list.
- `src/logic/classEngine/resolve.ts` — choice saves require the feature to be available and granted.
- `src/logic/spellChoiceEligibility.ts` — shared offer filter. A stored spell stays visible so it can be reviewed or removed.
- `src/components/CreationSpellChoices.tsx`, `src/screens/SpellsScreen.tsx`, `src/screens/CharacterScreen.tsx` — pickers offer only eligible spells, plus already stored spells.
- `src/logic/characterCreation.ts`, `src/logic/identity.ts` — early subclass is rejected or not recorded on new creation.
- `src/logic/calculations.ts` — Expertise applies only while the Expertise feature is granted.

Existing valid choices were not rewritten. No class resource, rest, or combat rule was changed.

---

## 4. Coverage matrix

Automated coverage is logic-level. There are no screen tests.

| Class | Subclass unlock | Subclasses | Spellcasting in the cap matrix | Choice checks in this pass |
| --- | --- | --- | --- | --- |
| Barbarian | 3 | Path of the Berserker; Path of the Totem Warrior | None | Each subclass rejected at 2 and accepted at 3; foreign subclass rejected |
| Bard | 3 | College of Lore; College of Valor | Full, levels 1–20 | Known-spell cap at 2 then 3; Magical Secrets at 10 then 11; Expertise rejected at 1 and accepted at 3 |
| Cleric | 1 | Knowledge; Life; Light; Nature; Tempest; Trickery; War | Full, levels 1–20 | Prepare `spiritual-weapon` rejected at 2 and accepted at 3 |
| Druid | 2 | Circle of the Land; Circle of the Moon | Full caster in existing class and combination tests | Each subclass rejected at 1 and accepted at 2 |
| Fighter | 3 | Battle Master; Champion; Eldritch Knight | Eldritch Knight third-caster, levels 3–20 | Maneuvers rejected on a level 2 Battle Master sheet and accepted at 3; Eldritch Knight `scorching-ray` rejected at 6 and accepted at 7 |
| Monk | 3 | Way of the Open Hand; Way of Shadow; Way of the Four Elements | None | Each subclass rejected at 2 and accepted at 3 |
| Paladin | 3 | Oath of Devotion; Oath of the Ancients; Oath of Vengeance | Half, levels 1–20 | Fighting Style rejected at 1, accepted at 2, Archery rejected; `bless` rejected at 1 and accepted at 2; `magic-weapon` rejected at 4 and accepted at 5 |
| Ranger | 3 | Hunter; Beast Master | Half, known spells from level 2 | Fighting Style rejected at 1 and accepted at 2; `hunters-mark` rejected at 1 and accepted at 2; `pass-without-trace` rejected at 4 and accepted at 5 |
| Rogue | 3 | Thief; Assassin; Arcane Trickster | Arcane Trickster third-caster in existing subclass tests | Each subclass rejected at 2 and accepted at 3 |
| Sorcerer | 1 | Draconic Bloodline; Wild Magic | Full, levels 1–20 | Metamagic rejected at 2, two options accepted at 3, three options rejected at 3; `fireball` rejected at 4 and accepted at 5 |
| Warlock | 1 | The Archfey; The Fiend; The Great Old One | Pact, levels 1–20 | Invocations rejected at 1 and accepted at 2; Pact Boon rejected at 2 and accepted at 3; Tome cantrips and Ancient Secrets rituals rejected without the grant; Mystic Arcanum rejected at 3 and accepted at 11; known `circle-of-death` still rejected at 11; `hold-person` rejected at 2 and accepted at 3; `counterspell` rejected at 4 and accepted at 5 |
| Wizard | 2 | Abjuration; Conjuration; Divination; Enchantment; Evocation; Illusion; Necromancy; Transmutation | Full, levels 1–20 | Learn, find, copy, and prepare Fireball rejected at 1; `scorching-ray` rejected at 2 and accepted at 3; Fireball copy accepted at 5; Spell Mastery rejected at 17 and accepted at 18 |

All 40 subclasses are selected at their unlock level in `choiceEligibility2014.test.ts`. The existing `phb2014Combinations.test.ts` still walks every class and subclass from level 1 to 20, fills legal spells, and checks rests, resources, and backup. That walker chooses only legal spells; it does not itself assert rejection. The new file asserts rejection immediately before and at the unlock.

Resource unlocks and recharge remain covered by the existing class tests and the combinatorial rest walk. This pass did not change recharge rules.

---

## 5. Tests added and tests reused

Added:

- `src/logic/classEngine/production/choiceEligibility2014.test.ts` — 11 tests. Subclass matrix, PHB spell-cap matrix, Wizard copy, full/half/pact/third rejection, Magical Secrets, feature unlocks, stored-choice preservation, creation draft rejection.

Updated:

- `src/logic/classEngine/classEngine.test.ts` — the fixture Cleric walk now selects Blessed Strikes after level 7 is applied. The previous walk saved that level 7 choice while the sheet was still level 6. Level-up still applies the new level first and asks for the new choice afterward.

Reused, not duplicated:

- `phb2014Combinations.test.ts` — 12 classes, 40 subclasses, levels 1–20, legal spell fill, rests, backup.
- Per-class `*2014.test.ts` files — progression, resources, and class-specific choices.
- `spellcasting.test.ts` — slot, pact, and third-caster tables.
- `classAutomation.test.ts` — Light Cleric cannot prepare `guardian-of-faith` at level 5.
- `prerequisites.test.ts`, `choiceCompletion.test.ts`, `characterCreation.test.ts`, `warlock2014.test.ts`, `wizard2014.test.ts`, `classSystemCorrections.test.ts` — existing prerequisite, creation, invocation, and spellbook coverage.

---

## 6. Remaining gaps

- Physical Android testing is still required. The debug APK was built here and was not installed on a phone.
- Screen flows are not covered by Vitest. `vite.config.ts` includes `src/**/*.test.ts` only.
- A stored early subclass, foreign subclass, or too-high spell is kept on load. The engine refuses to use an illegal new pick. It does not delete the stored value.
- An early same-class subclass that is already stored becomes active at the unlock level without asking again.
- Eldritch Knight and Arcane Trickster school limits are enforced on save. The level-up spell list is filtered by spell level. An off-school spell can still appear there and is rejected if chosen.
- `ChoiceList` still shows ineligible feature options as disabled rows marked “not eligible”. They cannot be selected.
- ASI and feats remain notes.
- The SRD lists are not the complete PHB spell lists.
- Multiclassing is out of scope.
- `PROJECT_STATUS.md` on `main` is older than this branch. This branch’s class-system status remains the implementation report plus this audit.

---

## 7. Android UI automation

The app is a Capacitor 8 WebView (`com.adrikcompanion.app`). There is no Maestro, Detox, Appium, or Playwright suite, no `data-testid` hooks, and no CI device job. The Android tree still has the Capacitor template instrumented test.

This environment has no `/dev/kvm`, no emulator, no attached device, and no Maestro install. An Android SDK was installed only so `assembleDebug` could run. Maestro could be a small later smoke suite on a machine with adb and a real phone or an accelerated emulator, after stable selectors exist. It is not practical here, and it would not replace a physical-device check of the WebView, storage, keyboard, and backup pickers.

No UI automation framework was added.

Manual phone checks still needed:

1. Create a level 1 Wizard and confirm Fireball and Wish are not offered for Learn or Mark found.
2. Confirm a stored too-high spell, if present on an old sheet, remains visible and cannot be prepared or copied.
3. Level a Wizard from 2 to 3 and confirm 2nd-level book spells appear, and 3rd-level spells do not.
4. Create a level 5 Warlock and confirm 2nd- and 3rd-level known spells are offered, and 4th-level spells are not.
5. Confirm Fighting Style, subclass, invocations, Metamagic, maneuvers, and Expertise cannot be saved before their unlock, and can be saved at the unlock.
6. Confirm an existing valid character still opens with its previous choices.

---

## 8. Commands and results

| Check | Result |
| --- | --- |
| Targeted `choiceEligibility2014.test.ts` | **1 file, 11 tests passed** |
| Reused `phb2014Combinations.test.ts` and `classAutomation.test.ts` | **2 files, 129 tests passed** |
| Full `npm test` | **43 files, 632 tests passed**, 0 failed |
| `npm run lint` | 0 errors, **1 warning** (`WizardSchoolControls.tsx` Fast Refresh export; pre-existing) |
| `npm run build` (`tsc -b && vite build`) | Succeeded |
| `npm run cap:sync` | Succeeded. 3 Capacitor plugins: app, filesystem, keyboard |
| `./gradlew assembleDebug` with JDK 21 | **BUILD SUCCESSFUL in 1m 17s** (185 tasks executed) |
| Physical Android device | **Not tested** |
| Maestro / emulator | **Not run.** No KVM, emulator, device, or Maestro install |

**APK provenance**

- Path: `android/app/build/outputs/apk/debug/app-debug.apk`
- Size: 4,839,657 bytes
- Timestamp: 2026-12-19 18:58:06 UTC
- SHA-256: `546fc836d24706e2a8bdb7a9ad0b310f85eb5239f75f92cf7334875ef6d84ef9`

`main` was not merged, cherry-picked, released, or deployed. Adrik-table was not modified.
