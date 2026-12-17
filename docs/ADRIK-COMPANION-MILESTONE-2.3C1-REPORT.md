# Adrik Companion — Milestone 2.3C1 report

Capacitor Android foundation around the existing React app. **No native JSON storage, SQLite, IndexedDB, iOS, or cloud.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting commit | `1037967641400ea04f690f843f915cbe2ccadbbf` |
| Implementation commit | `842788e346e299736f107517357ed453526b81a3` |
| Date | 17 December 2026 |
| Adrik-table | Untouched |
| Application ID | `com.adrikcompanion.app` |
| App name | Adrik Companion |

---

## Capacitor architecture and package versions

The Vite + React 19 UI is unchanged as a web app. Capacitor copies `dist/` into the Android project and shows it in a WebView. Character logic still uses the Milestone 2.3B repository. The **web `localStorage` adapter is still the store**.

```
Vite build → dist/
  → cap sync android → android/app/src/main/assets/public/
  → WebView (Capacitor BridgeActivity)
  → useCharacter → webCharacterLibraryRepository → localStorage
```

### Versions actually installed

| Package | Version | Role |
| --- | --- | --- |
| `@capacitor/core` | 8.7.1 | Runtime + `isNativePlatform()` |
| `@capacitor/cli` | 8.7.1 | `cap sync` / `cap add` |
| `@capacitor/android` | 8.7.1 | Android project + WebView bridge |
| `@capacitor/app` | 8.1.2 | Android back button |
| `@capacitor/keyboard` | 8.0.6 | Keyboard resize / reveal |

**Why not Capacitor 9.2.0 (npm `latest`):** the 9.x CLI requires **Node >= 24**. This workbench (and the cloud agent `PATH`) is **Node 22.24.0**. Capacitor 9 also wants compileSdk 37 / AGP 9.4.1. Capacitor **8.7.1** is the current 8.x line (`latest-8`), matches Node 22, and uses compileSdk 36 / AGP 8.13.0 / Gradle 8.14.3 / minSdk 24. Upgrading to 9 is a later, explicit Node 24 decision — not required to wrap this app.

Plugins added only because this milestone asked for them: **App** (back), **Keyboard** (inputs). No Filesystem, SQLite, Share, or StatusBar.

---

## Android project structure

Created by `npx cap add android` at `android/`:

| Path | Notes |
| --- | --- |
| `android/app/src/main/java/com/adrikcompanion/app/MainActivity.java` | Empty `BridgeActivity` |
| `android/app/src/main/AndroidManifest.xml` | `adjustResize`; `allowBackup=false` |
| `android/variables.gradle` | minSdk 24, compile/target 36 |
| `android/gradle/wrapper` | Gradle 8.14.3 |
| Copied `dist/` | Generated on `cap sync`; **not committed** (`android/.gitignore`) |

Debug APK (local, not committed): `android/app/build/outputs/apk/debug/app-debug.apk` (4.2 MB in this environment).

---

## Changes made

Compatibility issues **verified**, then small fixes — not a rewrite:

1. **Vite `base: './'`** — default `/` asset URLs break in the WebView. Relative URLs work for both the PWA and the APK. `start_url` / `scope` in the web manifest are `./`.
2. **Do not register the service worker on native** — Play Store / APK updates the binary. `registerSW` still runs in the browser PWA only (`isNativeApp()`).
3. **Android back** — close character list if it is an overlay; otherwise return to Combat; otherwise exit. There is no client router.
4. **Keyboard** — `windowSoftInputMode=adjustResize`, Keyboard plugin `resize: 'native'`, scroll focused input into view.
5. **`android:allowBackup="false"`** — Android Auto Backup would be cloud storage of WebView data. Product forbids cloud stores. User JSON backups remain the portable copy.
6. **`INTERNET` permission** — Capacitor’s WebView uses an internal `https://localhost` server. Character data is not fetched from the network. Assets are inside the APK.

No schema, ruleset, backup format, or storage-adapter changes. No automatic library migration. First Android launch uses empty WebView `localStorage` (not the Chrome PWA origin).

---

## Build and launch instructions

**Web (unchanged):**

```bash
npm install
npm run dev          # http://127.0.0.1:4321
npm test
npm run build
```

**Android debug APK** (needs JDK 21 and Android SDK 36):

```bash
export JAVA_HOME=/path/to/jdk-21
export ANDROID_SDK_ROOT=/path/to/android-sdk
npm run cap:sync          # production web build + copy into android/
npm run android:gradle    # ./gradlew assembleDebug
```

Or open the `android/` folder in Android Studio (Ladybug / SDK 36) and Run on a phone.

Install the debug APK with `adb install app-debug.apk`. This is **not** a Play Store listing.

---

## Android application identifier

`com.adrikcompanion.app`

`versionName` 1.2.0 (matches `package.json`). `versionCode` 1.

---

## Storage architecture compatibility (2.3C2, not done)

The 2.3B port remains the right boundary:

| Need | 2.3B port | This milestone | 2.3C2 |
| --- | --- | --- | --- |
| Android app-private files | `save` / `load` on the whole library | Still WebView `localStorage` | `@capacitor/filesystem` (or equivalent) adapter; **do not** keep `localStorage` as source of truth |
| iOS later | same interface | n/a | Second adapter, same JSON |
| Web adapter | `createWebCharacterLibraryRepository()` | Still default | Keep for `npm run dev` |
| Shared logic | `characterLibrary.ts`, `validate.ts`, `backup.ts` | Untouched | Untouched |
| Portable backups | `LIBRARY_FORMAT` JSON | Untouched | Share/open document plugins; same files |

Native adapter notes for 2.3C2:

- Implement `CharacterLibraryRepository`; do not import `storage.ts` keys.
- Omit `loadSync` if file I/O is async — `useCharacter` already has an async load path.
- Omit `subscribeToExternalWrites` unless the OS can notify.
- Honour `expectedRevision` and `overwriteUnreadable`.
- First-run must **not** copy or reset a Chrome PWA library (different origin). Prompt export/restore with existing JSON.
- Replace Blob `<a download>` / hidden file input with native share + open document (this milestone left those web helpers in place).

No storage-related code change was required to wrap the UI.

---

## Tests executed and their actual results

| Check | Ran? | Result |
| --- | --- | --- |
| `npm test` | Yes | **125/125** passed (13 files), including `isNativeApp() === false` in jsdom |
| `npm run lint` | Yes | pass |
| `npm run build` | Yes | pass; `dist/index.html` uses `./assets/…` |
| `npx cap sync android` | Yes | success; plugins App 8.1.2, Keyboard 8.0.6 |
| `./gradlew assembleDebug` | Yes | **BUILD SUCCESSFUL**; APK 4.2 MB; package `com.adrikcompanion.app` |
| APK contains `index.html`, JS, CSS, icons | Yes | listed under `assets/public/` |
| Web app still builds | Yes | same `npm run build` |
| **Launch on a physical Android phone** | **No** | this environment has **no adb devices** and **no `/dev/kvm`** |
| Emulator UI / airplane-mode on a device | **No** | same |
| Open / edit / save a character in the APK | **No** | would require a device |
| Backup buttons in the APK | **No** | code path unchanged; not exercised on Android |

**Do not treat the Gradle success as a device test.** Offline-on-device was not run. Offline *packaging* was verified: the APK includes the production bundle; `index.html` does not load a remote app origin; CSS/JS are local; fonts are system stacks (Tailwind’s license URL in CSS is a comment, not a font CDN).

`INTERNET` is present for Capacitor’s local WebView server. That is not the same as “the UI is fetched from the internet.”

---

## Known limitations

- **WebView `localStorage` is still the store.** Uninstall clears it. It is not the Chrome PWA library. 2.3C2 must replace this.
- **No physical-device verification** in this environment.
- Default Capacitor launcher icon, not the PWA 192/512 PNGs.
- Service worker files are still copied into the APK but are not registered.
- `allowBackup=false` means Android system backup will not preserve the WebView store (intentional until native files + user JSON).
- Capacitor 9 not used (Node 24).
- Blob download/import on Android remains the web implementation (often awkward); native share/open is 2.3C2.
- Bottom tab bar may sit above the keyboard when `adjustResize` shrinks the WebView — preferable to covering inputs.

---

## Remaining work for 2.3C2

Stop here. 2.3C2 should:

1. Native JSON-file adapter implementing `CharacterLibraryRepository`.
2. Native export/import (Share + Storage Access Framework).
3. First-run copy: empty vs restore backup (never silent empty overwrite of a readable file).
4. Device QA: launch, create 2024 character, keep 2014 Adrik, kill/reopen, airplane mode, backup round-trip.
5. Optional: launcher icons, Capacitor 9 once Node 24 is the project runtime.

Not in 2.3C2 unless separately authorised: iOS, cloud, SQLite, class content.
