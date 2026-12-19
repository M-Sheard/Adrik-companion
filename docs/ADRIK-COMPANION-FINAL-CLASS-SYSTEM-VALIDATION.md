# Adrik Companion — Final 2014 class-system validation

Isolated validation of `feature/complete-2014-class-system`. **Do not merge into `main`, cherry-pick, deploy, or release.** Adrik-table was not modified. `main` was not checked out or changed. `origin/main` remained `6bc19f4f786bede0e9d5c1dd143b8b05e871c132`.

This report separates automated logic tests, integration-style engine tests, web-app interaction, Android packaging, and physical-device testing. Passing Vitest and a successful APK build do not mean the class system has been accepted.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `feature/complete-2014-class-system` |
| Starting commit | `9ab508e699112fc5975e2457a6edfd78d8ed77e2` — Show shared Light Domain spell ids on ordinary class spell lists. |
| Correction commit | `29a4381c98a06a205955a18441fe8577e33ac1a0` — Keep Light Domain-only spells off other clerics' lists. |
| Final commit | The documentation commit that contains this report. Application code validated by the APK is `29a4381c98a06a205955a18441fe8577e33ac1a0`. |
| Date | 19 December 2026 |
| Ruleset | 2014 PHB |
| Working tree at start | Clean. Branch tracking `origin/feature/complete-2014-class-system`. |

---

## 1. Starting point

Reviewed:

- [ADRIK-COMPANION-CHOICE-ELIGIBILITY-AUDIT.md](ADRIK-COMPANION-CHOICE-ELIGIBILITY-AUDIT.md)
- [ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md](ADRIK-COMPANION-COMPLETE-CLASS-SYSTEM-IMPLEMENTATION-REPORT.md)

Last recorded full test runs before this validation:

| Record | Commit | Result |
| --- | --- | --- |
| Implementation report | `db50ccc324e380586862fd343365fc376b513b35` | 42 files, 621 tests. APK SHA-256 `6D6CDB683970240CA1B3C5DCFE560A734487011C4C77FDA91495E11763F131A8` |
| Choice eligibility audit | `9c0a9b0` | 43 files, 632 tests. APK SHA-256 `546fc836d24706e2a8bdb7a9ad0b310f85eb5239f75f92cf7334875ef6d84ef9` |

Changes after the eligibility audit’s full run, and present at the starting commit:

- `9ab508e` changed 10 files. The Spells tab stopped treating Light Domain spell ids as domain-only for every class. Wizard preparation of Fireball was allowed to survive reload. Light Domain Fireball stayed off the ordinary prepared list. Four tests were added. That correction had not been given its own APK record.

---

## 2. Corrections inspected

### Spell eligibility

Inspected `permittedSpellLevelForCaster`, Wizard find/copy/learn, prepared and known-spell saves, and the offer filters in `spellChoiceEligibility.ts` and the Spells screen.

- Wizard learn, find, and copy reject a spell above the level the Wizard can prepare. A planted found Fireball stays stored and still cannot be inscribed at level 1.
- Full casters, half casters, third casters, and Warlocks use their own caps. Warlock uses pact slot level. A level 5 Warlock cap is 3, and `slotMaxes` is null.
- The save path rejects the illegal pick. The UI filter is additional.
- A stored too-high spell is kept on load. It is not deleted.
- Valid Wizard book fields and a prepared Wizard Fireball survive parse. A learned Sorcerer Fireball survives parse.

### Light Domain spell-list correction

Inspected the `9ab508e` catalogue, preparation, prepared-count, and reload paths, then the running web Spells tab.

At the starting commit, Wizard and Sorcerer lists again showed Burning Hands, Scorching Ray, and Fireball where those spells belong. Light Domain clerics still always-prepared Fireball, and it did not consume the ordinary preparation count.

Validation then found two further defects, both corrected in `29a4381`:

1. `srdClericSpells.json` still contained six spells that are not on the 2014 Cleric list: Burning Hands, Faerie Fire, Flaming Sphere, Scorching Ray, Fireball, and Wall of Fire. Those records date from the original cleric spellbook commit `adc2969`. While every class hid Light Domain ids, the extra cleric entries were not offered. After `9ab508e`, a level 5 Life Domain cleric could prepare Fireball. The engine save returned success. The six spells were removed from the cleric list. Daylight, Guardian of Faith, Flame Strike, and Scrying remain, because they are ordinary cleric spells. Light Domain still always-prepares the domain list, and `resolveSpell` still finds the removed ids on the Wizard, Sorcerer, or Druid lists.
2. The Spells tab titled every always-prepared list `Always prepared · Light Domain` whenever any always-prepared spell was present. A Life Domain cleric showed Life Domain spells under a Light Domain heading. The heading now uses `isLightDomain`.

A stored Fireball on a Life Domain cleric can be removed. A new preparation is refused.

### General eligibility

Re-read and re-ran the existing unlock checks. No further save-path gap was found in this pass.

- Subclass unlock levels for all 12 classes and 40 subclasses. An early subclass is rejected on save and on a creation draft. Name-only creation does not record an early subclass. A stored early subclass is kept on load.
- Feature choices are refused until the feature is granted: invocations, Pact Boon, Metamagic, Battle Master manoeuvres, Fighting Style, Spell Mastery, and Bard Expertise.
- Invocation prerequisites remain after the feature is granted. Agonizing Blast still requires Eldritch Blast.
- Expertise does not apply before level 3. The stored choice is left in place.

---

## 3. Tests run and exact results

### Targeted regression, after the validation corrections

```
npx vitest run
  src/logic/classEngine/production/choiceEligibility2014.test.ts
  src/logic/spellbook.test.ts
  src/logic/spellChoiceEligibility.test.ts
  src/logic/classEngine/production/cleric2014.test.ts
  src/logic/classAutomation.test.ts
  src/data/spellLibrary.test.ts
```

**6 files, 97 tests passed**, 0 failed. Duration 1.52s.

Before the validation corrections, the same eligibility and spell files without `spellLibrary.test.ts` were **5 files, 92 tests passed**.

### Full automated checks, after the validation corrections

| Check | Result |
| --- | --- |
| Full `npm test` | **44 files, 637 tests passed**, 0 failed. Duration 11.59s |
| `npm run lint` | 0 errors, **1 warning**. `WizardSchoolControls.tsx:343:17` `react(only-export-components)`. Pre-existing. |
| `npm run build` (`tsc -b && vite build`) | Succeeded. Production chunk `dist/assets/index-2K8n4wRS.js`. Vite reported the existing chunk-size warning for a bundle over 500 kB. |
| `npm run cap:sync` | Succeeded. 3 Capacitor plugins: app, filesystem, keyboard. |
| `./gradlew clean assembleDebug` with JDK 21 | **BUILD SUCCESSFUL in 7s**. 192 actionable tasks: 167 executed, 25 up-to-date. |

An earlier clean debug build was made from starting commit `9ab508e`, before the cleric-list and heading corrections. That APK is superseded and is not the validation APK.

Vitest includes `src/**/*.test.ts` only. There are no screen tests in that suite.

---

## 4. Android and application interaction

### Android setup in this environment

| Item | Result |
| --- | --- |
| `/dev/kvm` | Absent |
| Android emulator binary | Absent |
| System images | Absent |
| Maestro | Not installed |
| `adb devices` | Daemon started. **No devices attached** |
| Physical phone | Not available |

The newly built APK was **not installed**. The Android application was **not launched**. No Android UI automation was run. No Maestro suite was added.

### Web-app interaction

The same React UI that the APK packages was exercised in desktop Chrome against the Vite dev server at `http://127.0.0.1:4321`. This is web interaction. It is not an Android test and not a physical-device test.

**28 of 28 checks passed** after the validation corrections.

| Check | Result |
| --- | --- |
| Create a level 1 Wizard | Subclass control disabled. Fireball not listed. Burning Hands listed, with Mark found. |
| Level a Wizard from 2 to 3 | Level-up spell lists offered Scorching Ray and did not offer Fireball. After the level, Scorching Ray was listed and Fireball was not. |
| Level 4 Wizard | Fireball not listed. |
| Level 5 Wizard | Fireball listed. Detail did not say Light Domain. The starting book was already at quota, so Fireball was marked found rather than learned. Fireball was still on the Spells tab after reload. |
| Level 5 Sorcerer | Fireball listed and learned. Still present after reload. |
| Level 5 Warlock | Fly listed. Blight not listed. |
| Level 5 Light Domain Cleric | Heading `Always prepared · Light Domain`. Fireball present there. Ordinary catalogue search for Fireball did not list Fireball. Sanctuary appeared because spell search also matches description text. Always-prepared Fireball still present after reload. |
| Level 5 Life Domain Cleric | Always-prepared list showed Bless and did not use the Light Domain heading. Fireball and Burning Hands were not in the ordinary catalogue. |
| Paladin level 1 | Subclass control disabled. Fighting Style not shown. |
| Paladin level 2 | Fighting Style shown. Defense saved and still present after reload. |

Not exercised in the web pass: Wizard inscription of the found Fireball, copying cost, every subclass, invocations, Expertise, manoeuvres, and invalid-choice rejection by calling the save API from the UI. Those save refusals were checked in the logic tests. Where the web UI hid an illegal spell or an early Fighting Style, there was no control with which to commit that choice.

---

## 5. APK

Built from the working tree that was committed as `29a4381`, including the cleric-list correction and the always-prepared heading correction.

| | |
| --- | --- |
| Filename | `app-debug.apk` |
| Path | `android/app/build/outputs/apk/debug/app-debug.apk` |
| Size | 4,837,973 bytes |
| Timestamp | 2026-12-19 19:25:08 UTC |
| SHA-256 | `fb45afdbfb8592ad83f648e508ccf652bbc57bd840bdd42d0bf4240403770aeb` |
| Bundled web code | `assets/public/assets/index-2K8n4wRS.js` |
| Bundle SHA-256 | `c3a3b392a5c6fbf39123298ab55cd33e8d7be56381b525303866a5a48dae9932`, identical to `dist/assets/index-2K8n4wRS.js` |

The documentation commit that adds this report does not change application code. The APK above is the package that contains the validated application corrections.

The APK was not uploaded, installed, or released.

---

## 6. Remaining warnings, limitations, and untested areas

- Physical Android testing has not been done. The APK has not been installed on a phone or emulator.
- Android storage, back button, keyboard, and backup pickers were not exercised.
- Web interaction covered the flows listed above. It did not cover every class, subclass, or choice.
- Vitest does not drive the screens.
- A stored early subclass, foreign subclass, or too-high spell is kept on load. The engine refuses a new illegal pick. It does not delete the stored value.
- An already prepared spell that is no longer on the class list can now be removed. A new preparation of that spell is still refused.
- Spell search matches name and description. A Fireball search can still show Sanctuary.
- Eldritch Knight and Arcane Trickster level-up lists are filtered by spell level. An off-school spell can still appear and is rejected if chosen.
- ASI and feats remain notes.
- The SRD lists are not the complete PHB spell lists.
- Multiclassing is out of scope.
- Lint still reports the pre-existing Fast Refresh warning in `WizardSchoolControls.tsx`.
- The production bundle is still larger than 500 kB.

---

## 7. Whether the latest APK includes every correction

Yes, for application code.

The APK bundle hash matches the production build made from `29a4381`. That tree contains:

- the eligibility corrections from `9c0a9b0`
- the shared Light Domain spell-list correction from `9ab508e`
- the cleric-list and always-prepared heading corrections from `29a4381`

The earlier APK built from `9ab508e` during this validation, SHA-256 `d29e2f518b9d4f9ba0fb060e8ffb11463017cb332fb74e20a308d6967f3fbe34`, does not include the `29a4381` corrections.

Including every correction in the APK does not mean those corrections have been tested inside the Android application.

---

## 8. Issues requiring further work

The class system is **not fully validated for final acceptance**.

Still required:

1. Install this APK on a physical Android phone, or on an emulator with acceleration, and repeat the character, spell-level, shared-spell, Light Domain, Life Domain, reload, and invalid-choice checks in the Android WebView.
2. Confirm Android persistence after closing and reopening the app.
3. A human phone check of storage, keyboard, and backup remains outstanding.

No further application defect was left uncorrected after the cleric-list and heading fixes. Those two fixes should be reviewed with the rest of this branch before any merge.

---

## Verdict by test kind

| Kind | Status |
| --- | --- |
| Automated logic tests | Passed. 637 tests. |
| Integration-style engine tests | Passed, including the choice-eligibility matrix and the new Life Domain Fireball checks. |
| Web application interaction | 28/28 checks passed on the shared UI. Not Android. |
| Running Android application | **Not tested.** No emulator, device, or Maestro. |
| Physical-device testing by a human | **Not performed.** |
