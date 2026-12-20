# Cursor report

**Owner:** Cursor

| Field | Value |
| --- | --- |
| Task | Product identity audit — remove Adrik-specific identity, added to the current investigation |
| Branch | `feature/complete-2014-class-system` |
| Source inspected | `e81f4dc` |
| Push destination | `origin` → `https://github.com/M-Sheard/Adrik-companion.git`, branch `feature/complete-2014-class-system` |
| Application code | Not modified |
| Branding, package identifiers, data, tests | Not modified |
| Merge, release, deploy | Not done. `main` was not modified. Adrik-table was not touched. |

## Result

The identity findings are in [docs/ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md](../ADRIK-COMPANION-PRODUCT-IDENTITY-AUDIT.md). The character-building roadmap now includes this work as Milestone G.

Fresh installations already start with an empty library. The app does not create Adrik for a new user. Creation and character switching already use the selected character record. A newly created sheet named Adrik Frostbeard does not receive his gear or spells.

Must change before beta, after a name is approved where the change is visible branding:

- User-facing name `Adrik Companion` in `index.html`, `src/App.tsx`, the PWA manifest, Android display strings, Capacitor `appName`, and the README.
- Empty-state and creation copy that still mentions Adrik.
- Backup error text that still says “Adrik Companion”.
- Combat and dice paths that only recognise equipment ids `lightbringer`, `dragonguard`, and `shield`.
- Current workflow text that still says a fresh install seeds Adrik. Current source does not.

Keep for compatibility:

- Storage keys, native file paths, backup format strings, Android application id `com.adrikcompanion.app`, and legacy record id `local-adrik-frostbeard`.
- Adrik’s confirmed sheet as a test fixture, separated from production defaults, and later as a paper-import test case.

Already generic:

- Empty first launch.
- Class engine, Light Domain helpers, and per-character library records.
- PWA icons, which are a gold circle with no character name.
- Android launcher and splash art, which are the default Capacitor mark and contain no character name.

No new product name was proposed.

## Checks run

- Repository search for Adrik, Frostbeard, Lightbringer, Dragonguard, and `adrik-companion` across source, tests, docs, Android, and build configuration.
- Read first-launch storage, legacy migration, creation copy, combat and dice weapon paths, and the default Adrik fixture.
- Confirmed `createDefaultAdrik` is imported by production code only through the test helper `emptyAdrikLibrary`, and that an empty store loads zero characters.
- Confirmed current library saves write the library keys and do not dual-write `adrik-companion-v1`.
- Inspected PWA icons and Android launcher and splash art.
- Did not re-run the full test suite. No application code changed.

## Stopped

Waiting for review. No implementation was started. No product name was chosen.
