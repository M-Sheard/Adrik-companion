# Adrik Companion — Milestone 2.3C2A report

Native Android JSON storage. **No backup export/import UI, file picker, cloud, campaigns, SQLite, IndexedDB, iOS, or Adrik-table changes.** 2.3C2B is not started.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting commit | `a34095b` (Milestone 2.3C1 docs SHA) |
| Implementation commit | recorded in `PROJECT_STATUS.md` after this commit lands |
| Date | 17 December 2026 |
| Adrik-table | Untouched |
| Application ID | `com.adrikcompanion.app` |

---

## Architecture implemented

The 2.3B `CharacterLibraryRepository` port is unchanged as the I/O unit (whole-library load/save, revision, `overwriteUnreadable`). Character create/edit/delete/duplicate/switch stay in `characterLibrary.ts`.

```
Browser / PWA
  useCharacter → webCharacterLibraryRepository → localStorage keys

Android Capacitor
  useCharacter (storageReady gated)
    → nativeCharacterLibraryRepository
      → Capacitor Filesystem, Directory.Data (app-private filesDir)
      → first-run migrate from WebView localStorage if no native files exist
```

`getCharacterLibraryRepository()` picks native when `Capacitor.isNativePlatform()` is true, otherwise the existing web adapter. The web adapter is still the store for `npm run dev` and the PWA. It does not call Filesystem (the plugin’s web implementation uses IndexedDB; that path is never selected).

Shared parse/recovery lives in `storage.ts`:

- `parseLibraryDocument` / `serializeLibraryDocument`
- `interpretStoredDocuments(primary, tmp, lastGood)` — same recovery order for web keys and native files

The native adapter implements the existing repository contract. Character logic does not see Android paths.

No schema, ruleset, or backup-format change. New characters still default to 2024. Missing/empty legacy ruleset still means 2014. No cross-ruleset fallbacks.

---

## Native file locations and structure

Capacitor `Directory.Data` on Android is `Context.getFilesDir()`:

`/data/data/com.adrikcompanion.app/files/adrik-companion/`

| File | Role |
| --- | --- |
| `library.json` | Authoritative character library (JSON, `revision`, `savedAt`) |
| `library.json.tmp` | In-flight write; leftover is a recovery source |
| `library.last-good.json` | Last verified successful write |
| `library.corrupt.json` | Stash of unreadable bytes for diagnosis |

The same relative paths are valid for a later iOS adapter (`Directory.Data` maps to the app Documents directory there). Uninstall deletes `filesDir`. `android:allowBackup="false"` is unchanged (no cloud backup of app-private files).

WebView `localStorage` is **not** the Android source of truth after a successful native load. Browser cache, session storage, and IndexedDB are not used.

---

## Save and recovery strategy

Writes are async. The adapter enqueues saves so overlapping `save()` calls cannot finish out of order. `createLibraryPersistSession` still coalesces in-process UI writes and stamps `expectedRevision`.

Capacitor `writeFile` on Android is a truncate-then-write, **not** an atomic replace. `rename` exists but replacing an existing destination is not reliable (destination-already-exists failures). This adapter therefore **does not** treat tmp+rename as atomic.

Practical write sequence:

1. Refuse stale `expectedRevision` when the primary file is valid.
2. Refuse replacement of an unreadable primary unless `overwriteUnreadable`.
3. Write tmp → read back → parse. On failure, primary and last-good are untouched.
4. Write primary → read back → require **byte-for-byte** match and a valid library parse. On failure, do not update last-good; tmp remains for recovery.
5. Write last-good (best effort). Primary already verified; a last-good failure does not undo the save.
6. Delete tmp (best effort).
7. Only then resolve the save promise.

Load recovery (same as web): valid primary → else valid tmp → else valid last-good. Unreadable primary is copied to `library.corrupt.json` and is not replaced with an empty library. If nothing recoverable exists, the UI shows the corrupt/unavailable state; it does not silently start empty.

---

## Migration strategy

On first native launch:

1. If any native library document exists (primary / tmp / last-good), load it. **Never** overwrite it with WebView `localStorage`.
2. If none exist, read the existing web store via `loadLibraryFromStorage()` (library-v1 keys, then the legacy Adrik `adrik-companion-v1` key).
3. Valid leftover data is written through the native save path and verified by reading `library.json` back. Character ids, records, rulesets, schema versions, state, timestamps, and metadata are the same JSON already used on web.
4. WebView keys are **not** deleted after success (retry-safe; source remains if the user needs it).
5. If migration write/verify fails, source `localStorage` is left intact, `unavailable` is set, and the UI shows retry. Nothing is replaced with an empty native library.
6. If neither native nor leftover data exists, the library is genuinely empty (no files written until the first real save).
7. Unreadable leftover with no native files: stash corrupt bytes, block empty overwrite until the user confirms.

Migration is idempotent: a later launch with a valid native primary does not consult leftover WebView data.

---

## Initialisation and readiness

Native adapters omit `loadSync`. `useCharacter` starts with `storageReady: false` and does not persist, create, edit, or delete until `load()` (including recovery/migration) finishes.

- Loading: “Opening character storage” — no character list, no sheet.
- Failure (`unavailable` or thrown I/O): error screen and **Retry opening storage**. The empty placeholder library is not interactive.
- Web `loadSync` path is unchanged (ready on first paint).

---

## Tests added and results

`src/logic/nativeCharacterLibraryRepository.test.ts` drives the **real native adapter** with an in-memory `NativeLibraryIo` (same write/verify/recovery/migration code as device I/O). It does not mock the repository interface.

Covered:

- Empty first installation
- Save and reload
- Multiple characters and an update
- Sequential saves
- Stale revision rejection
- Interrupted primary write
- Truncated primary (verify fail); recover from tmp; last-good preserved
- Corrupt primary; last-good recovery; corrupt bytes preserved
- Invalid JSON; no empty overwrite
- Failed initialisation (`unavailable`)
- Legacy localStorage-shaped migration (ids, 2014 Adrik, timestamps)
- Migration retry without duplication
- Native library takes precedence over leftover data
- No accidental empty-library overwrite of unreadable leftover

Existing web repository and persist-session tests remain.

| Check | Ran? | Result |
| --- | --- | --- |
| `npm test` | Yes | **141/141** passed (14 files) |
| `npm run lint` | Yes | pass (`oxlint`) |
| `npm run build` | Yes | pass (`tsc -b && vite build`) |
| `npx cap sync android` | Yes | success; plugins App 8.1.2, **Filesystem 8.1.6**, Keyboard 8.0.6 |
| `./gradlew assembleDebug` | Yes | **BUILD SUCCESSFUL** in 41s; APK **7.3 MB** at `android/app/build/outputs/apk/debug/app-debug.apk` (not committed) |
| Launch / kill / reopen on a physical phone | **No** | this environment has no adb devices and no `/dev/kvm` |

**Do not treat the Gradle success as a device persistence test.** Character data surviving process death was verified in unit tests against the native adapter’s file map, not on hardware.

---

## Limitations

- **writeFile is not atomic.** Interrupted overwrite can leave a truncated primary. tmp and last-good exist specifically for that case. A save is not reported successful unless the primary read-back matches.
- **rename is not used as the commit.** Capacitor exposes it, but replacing an existing file is not guaranteed on every filesystem the plugin supports.
- Last-good write after a verified primary is best-effort. If it fails, the next crash still has a valid primary; last-good may be the previous copy.
- tmp delete is best-effort. A leftover tmp is ignored when primary is valid.
- WebView `localStorage` is preserved after migration. It can drift from native files if something else writes those keys. Native files win on the next launch.
- `Directory.Data` is cleared on uninstall, same as any app-private file.
- Capacitor Filesystem’s **web** plugin uses IndexedDB; this app never selects it.
- No physical-device verification in this environment.
- Backup export/import UI and Android file picker are **2.3C2B**, not this milestone.
- Capacitor 9 still not used (CLI needs Node >= 24; this workbench is Node 22). Stack remains Capacitor 8.7.1, compileSdk 36, minSdk 24.

---

## Manual device-testing instructions

Install the debug APK over the previously tested 2.3C1 build (`com.adrikcompanion.app`) so WebView `localStorage` from the disposable test character is still present.

1. Open the app. You should see “Opening character storage”, then the character list — **not** an empty first-run if the old test character was valid.
2. Confirm the migrated character: same name, id behaviour, ruleset (2014 if it was the Adrik default / missing ruleset; 2024 if it was created as 2024), HP and other state.
3. Force-stop the app (not only Home). Reopen. The same character must still be there.
4. Edit HP, force-stop, reopen. The edit must persist.
5. Create a second 2024 character, switch, duplicate, delete with confirmation. Sheets must not mix.
6. Airplane mode: create/edit still works (local files).
7. If you need to simulate failure: the unreadable-file banner must offer export before an empty start. The app must not invent a character.

Web regression: `npm run dev` still uses localStorage; first paint should not flash the native loading screen.

---

## Out of scope (unchanged)

Backup export/import UI, Android file picker, cloud, campaigns, SQLite, IndexedDB migration, new classes, multiclassing, Adrik-table, unrelated UI redesign.

Stop here. Do not start 2.3C2B until this report and code have been reviewed.
