# Adrik Companion — Milestone 2.3C2B report

Native backup and restore through Android’s Storage Access Framework. **No cloud, campaigns, SQLite, IndexedDB, share-sheet-only export, schema change, or Adrik-table changes.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting commit | `600b098` (Milestone 2.3C2A docs SHA) |
| Implementation commit | recorded in `PROJECT_STATUS.md` after this commit lands |
| Date | 17 December 2026 |
| Adrik-table | Untouched |

---

## Export and import architecture

Existing `backup.ts` remains the only library backup format and the only merge implementation.

```
Characters screen  Backup and Restore
  → libraryBackupOperations.ts
      inspectBackupText / validateLibraryBackup / mergeLibrariesWithReport
      persistCommitted (revision queue)
      createSafetySnapshot (app-private, verified)
  → BackupDocuments port
      Android: ACTION_CREATE_DOCUMENT / ACTION_OPEN_DOCUMENT
      Web/PWA: existing blob download + file input
```

Character create/edit/delete still go through `characterLibrary.ts` + the 2.3B repository. Restore and merge wait for `persistCommitted` and only then update on-screen state.

---

## Android document-picker implementation

Local Capacitor plugin `BackupDocuments` (`com.adrikcompanion.app.BackupDocumentsPlugin`), registered from `MainActivity` before `super.onCreate`.

| Action | Intent | Result |
| --- | --- | --- |
| Export | `ACTION_CREATE_DOCUMENT` | User picks Downloads, Drive, or another document provider; UTF-8 JSON is written to that URI |
| Import | `ACTION_OPEN_DOCUMENT` | File bytes are read as UTF-8; JSON is validated in JS. Filename and MIME are ignored as proof |

Default export name: `adrik-companion-library-YYYY-MM-DD.json`.

Cancellation (`RESULT_CANCELED`) resolves as `{ cancelled: true }`, not an error, and does not touch the library.

No extra Android storage permission: SAF grants a one-shot URI. App-private `Directory.Data` is **not** used as the export destination.

The TypeScript port `src/platform/backupDocuments.ts` is the iOS seam: a future iOS plugin can implement the same `BackupDocuments` name (`UIDocumentPicker` / `FileManager` equivalent) without changing restore logic.

Web/PWA keeps blob download and `<input type="file">`. That is not used as the Android path.

A share sheet was **not** added. SAF save-location is the export path.

---

## Backup format

Unchanged `LibraryBackupFile`:

- `format`: `adrik-companion-library` (legacy `adrik-table-library` still accepted on read)
- `formatVersion`: `1` (higher versions are rejected)
- `version`: sheet `DATA_VERSION` (3)
- `appVersion`, `savedAt`, `app`, `activeCharacterId`
- `characters[]`: full `CharacterRecord` including id, ruleset, schemaVersion, timestamps, archived, and `state`

Preview summaries now list per-character rulesets and warnings. That is UI metadata, not a file-schema change.

---

## Replace and merge behaviour

**Replace**

1. Validate JSON and library structure. Invalid files stop here.
2. User confirms a warning that the current library will be replaced.
3. Write and verify an app-private safety snapshot of the current library.
4. If the snapshot cannot be written or verified, abort. Current library stays.
5. `persistCommitted` saves the backup through the existing tmp → verify → primary → last-good path.
6. Only after that save resolves is React state updated.
7. If the save fails, in-memory and on-disk libraries remain the previous copy.

**Merge**

Reuses `mergeLibraries` / `mergeLibrariesWithReport`:

- Every current character is kept.
- Incoming characters are appended.
- Duplicate ids are **not** overwritten; the imported copy gets a new id.
- The UI reports how many were imported and how many ids were reassigned.

---

## Safety snapshot and recovery

| Platform | Snapshot location |
| --- | --- |
| Android | `Directory.Data` / `adrik-companion/library.replace-snapshot.json` |
| Web | `localStorage` key `adrik-companion-library-v1-replace-snapshot` |

The snapshot is the same versioned library document as primary storage. Write is read-back verified (ids must match). It is extra insurance beside last-good. It is **not** auto-applied on the next launch (that would surprise the user after a successful replace). Last-good recovery from 2.3C2A is unchanged.

---

## Tests added and actual results

`src/logic/libraryBackupOperations.test.ts` drives the real operations module plus the real native adapter (memory `NativeLibraryIo`) and a memory document picker. It is not only a mock of the repository interface.

Covered: export round trip; 2014 and 2024 rulesets; multiple characters; ids and metadata; valid import; invalid JSON; unsupported `formatVersion`; corrupt/incomplete files; empty backup; picker cancellation; read/write failures; replace; snapshot create/verify; failed replace preserving original; merge and duplicate ids; no writes before validation; persistence visible to a new repository instance on the same files.

| Check | Ran? | Result |
| --- | --- | --- |
| `npm test` | Yes | **159/159** passed (15 files) |
| `npm run lint` | Yes | pass |
| `npm run build` | Yes | pass |
| `npx cap sync android` | Yes | success; App 8.1.2, Filesystem 8.1.6, Keyboard 8.0.6; local `BackupDocuments` plugin compiled in `:app` |
| `./gradlew assembleDebug` | Yes | **BUILD SUCCESSFUL**; APK 7.3 MB |
| Physical-device SAF (Downloads / Drive) | **No** | no adb devices / no `/dev/kvm` in this environment |

---

## Limitations and outstanding risks

- SAF UI was not exercised on a phone. Unit tests cover the JS/native-adapter path and a memory document port, not Android document providers.
- `openOutputStream(uri, "wt")` is used on API 29+; API 24–28 uses `openOutputStream(uri)` without an explicit truncate mode.
- Some providers may offer only `*/*`; import still validates JSON body, not MIME.
- Web export is still a browser download. That is acceptable for PWA, not for the APK.
- Share sheet not implemented (optional in the spec).
- Safety snapshot is not a user-facing Undo. Failed replace keeps the previous primary; the snapshot remains for diagnosis.
- iOS picker is not implemented; the port is ready.
- No backup reminders during play.

Stop here. Do not start the next milestone until this has been reviewed.
