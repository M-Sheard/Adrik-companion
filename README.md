# Adrik Companion

Workbench for the future Dungeons & Dragons campaign platform: [github.com/M-Sheard/Adrik-companion](https://github.com/M-Sheard/Adrik-companion). Accounts, shared tables, and cloud sync belong here — not in the table app used at game night.

The playable, frozen companion for real sessions is a **separate repository**: [Adrik-table](https://github.com/M-Sheard/Adrik-table). Install that app on your phone. Changes in this project do not update it.

## This repository

Local multi-character companion used as the development workbench:

- Tap the character name to switch, create, duplicate, archive, delete, or export characters. A new install starts empty. Existing saves, including a saved Adrik sheet, still open.
- Combat-first tracking: hit points, AC, spell slots, class resources. Core math follows the selected character’s class and ruleset. Light Domain automation applies to a 2014 Light Domain cleric.
- Full-library JSON backup and restore (replace or merge). No account required in this slice.
- The Character equipment section can search the 2014 SRD 5.1 catalogue and add a copy to the open character. Custom items can still be entered by hand. Catalogue licensing is documented in [docs/EQUIPMENT-CATALOGUE.md](docs/EQUIPMENT-CATALOGUE.md).

The application is becoming a general-purpose D&D 5e character companion. The current display name has not been replaced, because a new name has not been approved. The current plan is [docs/PRODUCT-ROADMAP.md](docs/PRODUCT-ROADMAP.md).

A saved sheet may keep a confirmed Armour Class override. Equipment AC is calculated separately and can differ from that override. One confirmed historical sheet stores AC 18 while its medium armour and Dexterity currently calculate as 16. That override belongs to the saved character. It is not a default for new characters.

## Run it on a computer

You need [Node.js](https://nodejs.org/) 22 or newer for Capacitor. The web app still runs on Node 20.

```bash
npm install
npm run dev
```

Then open the address shown in the terminal (this project uses `http://127.0.0.1:4321`).

```bash
npm test
npm run build
```

### Android (Capacitor)

Application id: `com.adrikcompanion.app`. The UI is the same React app. Android character data uses native JSON files. Browser and PWA use local storage.

```bash
npm run cap:sync
```

Then open the `android/` folder in Android Studio and run on a phone, or with JDK 21 and Android SDK 36:

```bash
export JAVA_HOME=/path/to/jdk-21
export ANDROID_SDK_ROOT=/path/to/android-sdk
npm run android:gradle
```

The debug APK is written to `android/app/build/outputs/apk/debug/` (not committed).

Details: [docs/ADRIK-COMPANION-MILESTONE-2.3C1-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2.3C1-REPORT.md).

## Two repositories

| Repository | Purpose |
| --- | --- |
| [Adrik-table](https://github.com/M-Sheard/Adrik-table) | Frozen table edition for real games. Local characters only. |
| [Adrik-companion](https://github.com/M-Sheard/Adrik-companion) | Continuing platform work (this repo). |

Do not copy campaign, login, or cloud features into Adrik-table.

## Architecture

The local multi-character library is the current storage model. Current saves use the library key and, on Android, native library files. The legacy key `adrik-companion-v1` remains readable for older single-character saves. Class definitions live in `src/data/classCatalog.ts`, not on the character identity. The Phase 1 plan remains in [docs/PHASE-1-ARCHITECTURE.md](docs/PHASE-1-ARCHITECTURE.md); its opening “not wired” status is outdated.

Authoritative roadmap: [docs/PRODUCT-ROADMAP.md](docs/PRODUCT-ROADMAP.md).  
ChatGPT, Cursor, and GitHub working agreement: [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md).  
Current snapshot for review: [PROJECT_STATUS.md](PROJECT_STATUS.md).  
Milestone 2 report: [docs/ADRIK-COMPANION-MILESTONE-2-REPORT.md](docs/ADRIK-COMPANION-MILESTONE-2-REPORT.md).  
Class-system shape: [docs/CLASS-SYSTEM.md](docs/CLASS-SYSTEM.md).  
Adrik-companion first audit (read-only): [docs/ADRIK-COMPANION-FIRST-AUDIT.md](docs/ADRIK-COMPANION-FIRST-AUDIT.md).  
Adrik-table Milestone 1 audit (read-only): [docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md](docs/ADRIK-TABLE-MILESTONE-1-AUDIT.md).
