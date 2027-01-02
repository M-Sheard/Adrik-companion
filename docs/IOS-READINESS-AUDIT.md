# iOS Readiness Audit — Adrik Companion

**Audit date:** 2 January 2027  
**Audited ref:** `feature/complete-2014-class-system` after the character-builder and browser-test work was brought onto that branch.  
**Scope:** Read-only assessment of the current Capacitor/React application for adding an iOS target. No iOS project was added by this audit.

This replaces the 28 December 2026 note that inspected `main`. That older branch does not contain the current companion screens, dice roller, equipment catalogue, or character-builder flow.

## Executive summary

Adrik Companion remains a candidate for one shared Android/iOS Capacitor application. The React screens, TypeScript rules, character model, JSON backup format, and repository interface can be shared. A second rules engine is not justified.

The repository is not yet iOS-buildable. It has an Android Capacitor project only, does not declare `@capacitor/ios`, and implements the backup document plugin only in Android Java.

## Repository facts

| Area | Finding | Assessment |
|---|---|---|
| UI | React 19 + Vite + Tailwind, five-tab companion | Reusable |
| Domain | TypeScript character, 2014 builder, combat, spells, progression | Reusable |
| Native wrapper | Capacitor 8 | Shared shell is the right approach |
| Android | `android/` project and `BackupDocumentsPlugin.java` | Present |
| iOS | No `ios/` project | Missing |
| Capacitor iOS package | `@capacitor/ios` is absent from `package.json` | Missing |
| Native storage | Filesystem adapter under `Directory.Data` | Likely reusable; confirm the iOS directory |
| Backup interchange | JSON library backup and validation | Reusable |
| Native backup picker | Android `BackupDocuments` only | iOS implementation required |
| Browser journeys | Playwright coverage of creation and level 1–20 | Shared web-layer checks |

`capacitor.config.ts` uses app id `com.adrikcompanion.app`, app name `Adrik Companion`, and `webDir: dist`. It does not set `server.url`.

## What can be reused

- Current React screens, including character creation, origin choices, starting equipment, combat, spells, features, journal, and Game Settings.
- Character validation, library backup, merge/replace, rules, spells, equipment, and progression.
- The `CharacterLibraryRepository` contract and the Filesystem JSON repository.
- The browser adapter and Vitest suite.
- The Playwright journeys, as web-layer regression coverage.

Do not fork character models or rule calculations for iOS.

## Required implementation work

### Build blockers

1. Add `@capacitor/ios` on the same Capacitor 8 line as the existing packages.
2. Generate and commit the iOS project with the matching Capacitor CLI.
3. Confirm bundle identifier, display name, deployment target, signing, and version numbers.
4. Implement the existing `BackupDocuments` contract on iOS: save through the document exporter, open through the document picker, and return UTF-8 JSON with the current saved/cancelled/failed and opened/cancelled/failed results.
5. Add iOS sync and Xcode build scripts.

### Platform correctness

1. Confirm Capacitor Filesystem 8 directory mapping. `nativeCharacterLibraryRepository.ts` says `Directory.Data` maps to the iOS Documents folder. Keep the private character library in app-private storage, and do not change the directory without a migration for existing installs.
2. Confirm those files survive restart and upgrade, and understand iOS device-backup behaviour.
3. Confirm `BackupDocuments` is registered on iOS before the TypeScript wrapper calls it.
4. Route browser-style downloads through the shared document abstraction. `CharactersScreen.tsx` and `GameSettings.tsx` still create a `Blob`, an object URL, and a temporary anchor. That is not a dependable native iOS export path. The library backup flow already uses `BackupDocuments`; the unreadable-file export and single-character download need the same check.
5. Verify keyboard handling. `subscribeNativeKeyboard()` scrolls the focused element into view after `keyboardDidShow`. Check that against iOS WebView resizing and safe areas.
6. Keep Android back handling Android-only. `subscribeNativeBack()` exits the app when the web UI does not consume the event. Do not add that exit behaviour on iOS.
7. Keep the service worker disabled in native builds. `App.tsx` already skips PWA registration when `isNativeApp()` is true.
8. Check safe areas. `index.html` sets `viewport-fit=cover`, and the bottom navigation uses `env(safe-area-inset-bottom)`. The top inset still needs a device check.

### Release quality

- iOS icons and launch screens.
- Privacy declarations based on actual behaviour, including the optional feedback form.
- VoiceOver, contrast, and touch-target checks.
- TestFlight and a repeatable release build.

## Not done by this audit

No iOS project, dependency, or signing change was made. Android device testing of the current APK is a separate outstanding check.
