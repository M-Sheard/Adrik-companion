# iOS Readiness Audit — Adrik Companion

**Audit date:** 28 December 2026  
**Audited ref:** `main`  
**Scope:** Read-only assessment of the existing Capacitor/React application for adding an iOS target. No application code or dependencies were changed by this audit.

## Executive summary

Adrik Companion is a strong candidate for a shared Android/iOS Capacitor application. The React screens, TypeScript domain logic, character model, progression rules, JSON backup format, and repository abstraction can be shared. A rewrite in React Native or a second iOS-specific rules engine is not justified by the current code.

The repository is **not yet iOS-buildable**. It currently contains an Android Capacitor project only, does not declare `@capacitor/ios`, and has an Android-only native backup document plugin. There are also a few platform-sensitive behaviours to address before treating an iOS build as beta-ready.

**Recommended approach:** keep one React + TypeScript application, add the Capacitor iOS target, implement the iOS document-picker side of the existing backup interface, then validate storage, keyboard, safe-area and lifecycle behaviour on real Apple hardware.

## 1. Repository facts

| Area | Finding | Assessment |
|---|---|---|
| UI | React 19 + Vite + Tailwind | Reusable |
| Domain | TypeScript character, rules, combat, spell and progression logic | Reusable |
| Native wrapper | Capacitor 8 | Correct shared-shell approach |
| Android | `android/` project and custom Java plugin exist | Android target present |
| iOS | No `ios/` project in the repository tree | Missing |
| Capacitor iOS package | `@capacitor/ios` absent from package dependencies | Missing |
| Native storage | `@capacitor/filesystem` repository adapter exists | Likely reusable; verify iOS directory semantics |
| Backup interchange | JSON library backup and validation logic | Reusable |
| Native backup picker | Android Java `BackupDocumentsPlugin` only | iOS implementation required |
| Browser/PWA | Web adapter and PWA registration | Keep separate from native storage |

The current Capacitor configuration uses the shared app ID `com.adrikcompanion.app`, app name `Adrik Companion`, relative asset paths and a bundled `dist/` directory. It does not set a remote `server.url`, which is appropriate for an offline-capable native build.

## 2. What can be reused without an iOS rewrite

- All React screens and shared UI components, subject to device testing and small responsive fixes.
- Character types, validation, JSON serialization, backup merge/replace, ruleset logic, calculations, resources, spells, equipment and progression.
- `useCharacter` and the `CharacterLibraryRepository` contract.
- The native JSON-file repository built on Capacitor Filesystem, subject to the directory and lifecycle checks below.
- The browser/PWA adapter and Vitest tests.
- The existing Playwright browser journeys as shared web-layer regression coverage.

Do not fork character models, rule calculations, spell data or progression logic for iOS.

## 3. Required implementation work

### P0 — Build and native integration blockers

1. Add `@capacitor/ios` at the same compatible Capacitor major/minor line as the existing Capacitor packages; update the lockfile.
2. Generate and commit the iOS project using the matching Capacitor CLI.
3. Confirm the iOS bundle identifier, display name, deployment target, signing configuration and version/build-number strategy.
4. Register an iOS implementation for the existing `BackupDocuments` Capacitor plugin contract.
   - Implement save via Apple's document exporter/document picker.
   - Implement open via Apple's document picker and return UTF-8 JSON.
   - Preserve the TypeScript result contract: saved, cancelled, failed; opened, cancelled, failed.
   - Handle cancellation, provider errors, large files and invalid content without changing the character library.
5. Add iOS build/sync scripts and a reproducible Xcode build path.

### P1 — Platform correctness and data safety

1. **Audit Capacitor Filesystem directory mapping.** The comment in `nativeCharacterLibraryRepository.ts` says `Directory.Data` maps to the iOS Documents folder. Confirm this against the installed Capacitor Filesystem 8 implementation/documentation; Capacitor distinguishes app data/support storage from user-visible Documents storage. Keep the private character database in an app-private location, not a user-visible export folder. Do not change the directory casually: existing installs must retain their data path.
2. Confirm that `Directory.Data` files survive app restarts and normal app upgrades on iOS, and understand backup/restore behaviour under iOS device backups.
3. Confirm the `BackupDocuments` plugin is available on iOS before `getBackupDocuments()` invokes it. The current Android Java class is not an iOS implementation.
4. Route the **export unreadable file** action in `App.tsx` through the shared backup-document abstraction. It currently constructs a browser Blob/object URL and clicks an anchor directly, which is not a dependable native iOS document-export flow.
5. Review native keyboard behaviour. `subscribeNativeKeyboard()` currently scrolls the focused element into view after `keyboardDidShow`; verify this does not fight iOS WebView keyboard resizing, safe-area insets or focused-field positioning.
6. Review Android-only back handling. `subscribeNativeBack()` subscribes to Capacitor's Android back-button event and exits the app when unhandled. iOS should use its own navigation conventions; do not add an artificial Android-style exit action.
7. Verify PWA service-worker/update code remains disabled in native builds. `App.tsx` already avoids registering the PWA service worker when `isNativeApp()` is true; retain this guard.
8. Check iOS safe-area handling for the top status area, Dynamic Island/notch, bottom home indicator and fixed bottom navigation. The viewport already declares `viewport-fit=cover`, and bottom navigation uses `env(safe-area-inset-bottom)`; this is a good start, not proof of full coverage.

### P2 — Release quality

- App icon and launch-screen assets for iOS (including required icon sizes and appearance variants).
- iOS privacy declarations and App Store metadata based on actual app behaviour.
- Accessibility audit: VoiceOver labels/focus order, Dynamic Type implications, contrast and touch targets.
- Verify orientation policy, status-bar style, link handling and external document-provider behaviour.
- Set up TestFlight distribution and a repeatable release build process.

## 4. Specific code findings

### `package.json`

- Capacitor Android, core, app, filesystem and keyboard packages are present.
- `@capacitor/ios` is absent.
- Existing scripts cover Android sync/build only; add equivalent iOS sync/build guidance after adding the target.
- Keep Capacitor package versions aligned to avoid plugin/runtime incompatibilities.

### `capacitor.config.ts`

- Shared app ID/name and local bundled `dist` are suitable.
- Android-specific configuration is present; no iOS-specific configuration or target is present.
- Keep the app loading bundled assets. Do not use a remote development URL in release builds.

### `src/platform/backupDocuments.ts`

- A useful cross-platform TypeScript contract already exists.
- Web and native adapters are separated.
- Native adapter registers `BackupDocuments`; only the Android Java implementation was found in the repository.
- Implement iOS against this existing contract rather than introducing a second backup API.

### `src/logic/nativeCharacterLibraryRepository.ts`

- The native character library is stored as verified JSON files with primary, temporary, last-good, corrupt and replace-snapshot copies.
- The adapter uses Capacitor Filesystem, not browser localStorage, for native storage.
- This implementation is designed to be platform-neutral, but its iOS directory mapping and recovery behaviour need device-level verification.
- The comment describing `Directory.Data` as the iOS Documents folder must be checked and corrected if inaccurate. Keep private app data separate from user-selected backup documents.

### `src/platform/nativeShell.ts` and `src/App.tsx`

- `Capacitor.isNativePlatform()` is correctly used as the native/web distinction, so it can cover both Android and iOS.
- Keyboard listener is shared but needs iOS interaction testing.
- Back-button listener is Android-specific in effect and should remain harmless/no-op on iOS.
- PWA registration is already skipped on native.
- The corrupt-save export UI in `App.tsx` bypasses `BackupDocuments` and uses Blob/object URL download directly. This is a concrete native export gap to fix.

### Android project

- Android has a custom `MainActivity` registering `BackupDocumentsPlugin`.
- The plugin uses Android Storage Access Framework intents and is not portable Java code for iOS.
- Keep the Android plugin; add the corresponding Swift/Capacitor iOS plugin implementation.

## 5. iOS validation matrix

The following should be treated as release gates, not merely simulator smoke tests.

| Test | Simulator | Physical iPhone/iPad |
|---|---:|---:|
| Clean install and first launch | Yes | Yes |
| Create, edit, switch and delete multiple characters | Yes | Yes |
| Character persistence after force-close/relaunch | Yes | Yes |
| Upgrade install preserves existing library | Limited | Yes |
| Offline use with network disabled | Yes | Yes |
| Export JSON through Files/document picker | Yes | Yes |
| Import JSON from Files and cloud document providers | Yes | Yes |
| Cancel import/export without data changes | Yes | Yes |
| Merge/replace and duplicate-ID handling | Yes | Yes |
| Corrupt backup and corrupt local-store recovery | Yes | Yes |
| Keyboard, safe areas, scroll and fixed navigation | Partial | Yes |
| VoiceOver and accessibility | Partial | Yes |
| Background/foreground and memory pressure | Partial | Yes |
| Full character progression and rules regression | Automated | Targeted manual confirmation |

Playwright Chromium desktop/mobile emulation remains valuable for shared UI regression, but it is not an iOS WebKit test and does not exercise native iOS plugins. Add WebKit browser coverage where practical, then use Xcode Simulator and physical devices for native validation.

## 6. Recommended delivery sequence

1. Finish the current Android stability/test work and establish a known-good shared-code baseline.
2. Fix the two known iOS-readiness code gaps: native corrupt-save export routing and the inaccurate/uncertain storage-directory documentation after verifying the actual mapping.
3. Add the iOS Capacitor package and generate the iOS project.
4. Implement and test the iOS `BackupDocuments` plugin.
5. Build on Xcode Simulator; fix build, safe-area, keyboard and navigation issues.
6. Run the shared test suite and add native iOS smoke/regression coverage.
7. Test persistence, upgrades, backups and restore on physical hardware.
8. Configure signing, TestFlight and external beta distribution.
9. Only then consider App Store submission.

## 7. Environment and access requirements

- A Mac with a supported Xcode version is required for the native iOS build, signing and simulator.
- Apple Developer Program membership is required for normal TestFlight distribution and App Store release.
- At least one physical iPhone is strongly recommended; an iPad is useful but not a prerequisite for the first beta.
- A tester can provide device coverage if the project owner does not have an iPhone. Do not treat simulator-only results as proof of device readiness.

## 8. Explicit non-goals for this conversion

- No React Native/Expo rewrite.
- No second iOS-specific character/rules implementation.
- No cloud sync or iCloud sync in the first iOS beta.
- No change to the JSON backup interchange format.
- No redesign of the character builder solely to make it “native”.
- No interruption or merging of the separate Android exhaustive-testing branch.

## Final assessment

**Architecture: suitable. iOS build readiness: incomplete.**

The largest remaining work is native project generation, the iOS document picker plugin, and real-device validation. The existing application logic and most of the interface should carry over. The conversion should be treated as a focused Capacitor platform extension, not a second app rewrite.
