# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Scope correction — expand Customisable Sheet to all five tabs and move controls into Game Settings |
| Branch | `feature/complete-2014-class-system` |
| Start commit | `22f5620` |
| Implementation commit | `38bf3135eeab4b9d67d0f8212d0ab1a9b6c56063` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Merge, release, deploy | Not done. `main` was not modified. |

## Result

Layout customisation now covers Combat, Spells, Features, Journal, and Character. Each tab has its own section list. Changing one tab does not change another tab.

Each tab can reorder its sections and hide or show them. Collapse and expand stay on the tab and are separate from hiding. Layouts are stored on the character. Global defaults are copied only when a new character is created. An existing character with no saved layout keeps the built-in order and does not inherit a later global default. Resetting one tab leaves the other tabs unchanged. Game Settings can also reset the defaults for one tab, or reset every global default.

The Character tab no longer has a Customise sheet button. A settings icon in the app header opens Game Settings. There is no sixth main tab. Enable layout customisation is off by default. When it is off, the five gameplay tabs show no layout editor. When it is on, the editor stays inside Game Settings. The toggle is stored with the character library and survives a restart. Turning it off does not delete saved layouts. Saved layouts still apply while the editor is hidden.

An older Character-only `sheetLayout` migrates into the Character tab. Other tabs stay at their built-in order until that character saves a layout for them. Older backups without `tabLayouts`, `tabLayoutDefaults`, or `layoutCustomisationEnabled` still load. Layout changes do not change hit points, armour class, abilities, spell slots, resources, or other mechanics.

The five tabs and their customisable sections are:

- Combat: Hit points and combat stats, Death saves, Pact Magic, Spell slots, Ability scores, Saving throws, Proficiency and passive scores, Class resources, Concentration and effects, Attacks and armour, Spell shortcuts, This turn, Conditions, Temporary effects, Exhaustion, Dice and checks.
- Spells: Spellcasting summary, Spell slots, Spellbook, Found spells, Prepared spells, Known spells, Book of Shadows rituals, Magical Secrets, Always prepared, Known cantrips, Spell catalogue, Historical notes. Filters stay inside the catalogue. Add a spell stays outside the section list.
- Features: Class controls, Class resources, Channel Divinity, Scaling features, Combat Superiority, Class features, Choices, Rest, Arcane Recovery, Companions, Companion tracker.
- Journal: Story so far, Sessions. Add a session stays with Sessions.
- Character: Identity, Companions, Ability scores, Saving throws, Skills, Progression, Currency, Custom resources, Equipment, Personality, Backstory, Notes. Backup and restore stays outside the section list.

Conditional sections appear only when that character has them. They remain in the saved order.

## Files changed

- `src/types.ts` — five-tab layout fields on the character and the library.
- `src/logic/sheetLayout.ts` — per-tab order, hiding, migration helpers, global defaults, and the customisation toggle.
- `src/logic/validate.ts` — reads old Character-only layouts and the new tab layouts.
- `src/logic/characterLibrary.ts` — copies defaults only onto new characters and preserves the toggle.
- `src/logic/backup.ts` — writes the new library fields.
- `src/hooks/useCharacter.ts` — saves per-tab defaults and the toggle.
- `src/components/LayoutSection.tsx` — applies one tab’s order and hidden state.
- `src/components/SheetCustomiser.tsx` — edits one selected tab from Game Settings.
- `src/components/GameSettings.tsx` — settings screen and the Enable layout customisation toggle.
- `src/App.tsx` — header settings icon. The five tabs are unchanged.
- `src/screens/CharacterScreen.tsx` — removes the inline customise button.
- `src/screens/CombatScreen.tsx`, `SpellsScreen.tsx`, `FeaturesScreen.tsx`, `JournalScreen.tsx` — apply each tab’s layout.
- `src/logic/sheetLayout.test.ts` — reorder, hide, independence, persistence, defaults, reset, toggle, migration, backup, and unchanged mechanics.
- `PROJECT_STATUS.md` — records this scope.
- `docs/ai-communication/CURSOR-REPORT.md` — this report.

## Checks run

- `npm test`: 47 files, 732 tests, all passed.
- `src/logic/sheetLayout.test.ts`: 16 tests, all passed.
- `npm run lint`: passed, with the existing warning at `src/components/WizardSchoolControls.tsx:343`.
- `npx tsc -b`: passed.
- `npm run build`: passed. Vite warned that the main chunk is larger than 500 kB.
- `npm run cap:sync`: passed.
- Android debug APK: `assembleDebug` succeeded.
- Browser check: the Character tab had no Customise sheet button. Game Settings opened from the header icon with the toggle off and no editor. After enabling it, hiding Dice and checks on Combat left Journal unchanged, and moving Story so far below Sessions changed Journal only. Identity still collapsed. Turning the toggle off hid the editor and kept the hidden Combat section and the Journal order. A reload kept the toggle off and kept both layouts.

## APK

- Location: `/agent/repos/Adrik-companion/android/app/build/outputs/apk/debug/app-debug.apk`
- Copy: `/opt/cursor/artifacts/adrik-companion-debug.apk`
- Size: 5,430,803 bytes
- Time: 20 December 2026, 13:13
- SHA-256: `d7e866b2d72bcc1af94e40e2583b4aa949e0d561f2f756918bb79dc6158232d4`
- The packaged script contains “Game Settings” and “Enable layout customisation”. It does not contain “Customise sheet”.

The Android app was not installed or launched. No physical-device test was performed.

## Outstanding issues

- This branch is not merged.
- Stopped for ChatGPT review and Android testing. No further milestone was started.
