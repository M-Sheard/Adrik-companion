# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Features tab overflow and universal section collapsing |
| Branch | `feature/complete-2014-class-system` |
| Start commit | `1235507` |
| Implementation commit | `ebbf54c9910420acf243aed426d0226c4b4d27f4` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Merge, release, deploy | Not done. `main` was not modified. |

## Root cause of the horizontal movement

At a 360 px viewport, the Features page was 374 px wide. Combat, Spells, Journal, and Character stayed 360 px wide.

The overflowing content was the Creature Library attribution in Companions. These URLs did not wrap:

- `https://dnd.wizards.com/resources/systems-reference-document`
- `https://creativecommons.org/licenses/by/4.0/legalcode`

The paragraph was wider than its panel, and that extra width expanded the page. A vertical drag could then move the screen sideways.

The five-tab layout change did not add those URLs. Companions were already on the Features tab. On the Character tab, the same attribution sat inside a collapsible with `overflow: hidden`, so the Character page itself did not grow. Features showed Companions directly, so the overflow escaped. The fix wraps long text instead of clipping it. After the fix, all five tabs matched the viewport at 360, 390, and 412 px, and the attribution URLs remain fully visible.

## Universal collapsing

Every section listed in the Game Settings layout customiser now uses the same Collapsible control. The heading stays visible. The control reads Collapse when the section is open and Expand when it is closed. Closing a section hides its contents and leaves the heading and control in place.

Sections that already collapsed, including Character sections and Combat sections such as Dice and checks, use that same control. There is no second collapse control inside those sections. Duplicate section headings were removed where the new control already shows the section name.

Collapse is separate from layout customisation. Hiding, showing, or reordering a section does not change whether it is collapsed. Turning layout customisation off does not remove the Collapse and Expand controls.

Sections that currently have nothing to show, such as Channel Divinity on a level 1 Fighter, stay hidden rather than showing an empty collapse header.

## Collapse state

Collapse state is stored on the character as `sectionOpen`. It is presentation only. It is written into character backups and restored when the character is parsed. An older backup without `sectionOpen` still loads, and each section uses its previous default: Character notes and Combat dice start collapsed, and sections that were always visible start open. Changing collapse state does not change hit points, armour class, abilities, spell slots, or resources.

## Files changed

- `src/index.css` — long words and URLs wrap.
- `src/components/ui.tsx` — one Collapse and Expand control; nested panels inside a section do not draw a second panel.
- `src/components/LayoutSection.tsx` — every layout section uses that control and keeps empty sections hidden.
- `src/types.ts`, `src/logic/sheetLayout.ts`, `src/logic/validate.ts` — store, default, and parse `sectionOpen`.
- `src/screens/CombatScreen.tsx`, `SpellsScreen.tsx`, `FeaturesScreen.tsx`, `JournalScreen.tsx`, `CharacterScreen.tsx` — every customisable section uses the shared control.
- `src/components/CompanionManager.tsx` — removes the duplicate Companions heading.
- `src/logic/sectionCollapse.test.ts` — collapse defaults, independence from hide and reorder, backup restore, and older backups.
- `PROJECT_STATUS.md` — records this work.
- `docs/ai-communication/CURSOR-REPORT.md` — this report.

## Checks run

- `npm test`: 48 files, 736 tests, all passed.
- `src/logic/sectionCollapse.test.ts`: 4 tests, all passed.
- `npm run lint`: passed, with the existing warning at `src/components/WizardSchoolControls.tsx:343`.
- `npx tsc -b`: passed.
- `npm run build`: passed. Vite warned that the main chunk is larger than 500 kB.
- `npm run cap:sync`: passed.
- Android debug APK: `assembleDebug` succeeded.
- Browser check at 360, 390, and 412 px: Combat, Spells, Features, Journal, and Character each had scroll width equal to the viewport. Rest, Story so far, and Hit points collapsed and expanded. Notes expanded from its previous collapsed default. Collapse controls were present with layout customisation off. Collapse state survived a reload.

## APK

- Location: `/agent/repos/Adrik-companion/android/app/build/outputs/apk/debug/app-debug.apk`
- Copy: `/opt/cursor/artifacts/adrik-companion-debug.apk`
- Size: 4,862,786 bytes
- Time: 20 December 2026, 13:42
- SHA-256: `75a77024fe4300386698d7dd0f513fc211cac500d106ac1101f223eb233e2b81`
- The packaged script contains “Collapse”, `sectionOpen`, and “Hit points and combat stats”.

The Android app was not installed or launched. No physical-device test was performed.

## Remaining limitations

- At 360 px the bottom Character tab label is tight and can look clipped. That label does not widen the page.
- The Companions attribution is still repeated inside the creature picker, as before.
- This branch is not merged.
- Stopped for ChatGPT review and Android testing. No further milestone was started.
