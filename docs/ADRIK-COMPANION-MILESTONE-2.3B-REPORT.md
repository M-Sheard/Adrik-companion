# Adrik Companion — Milestone 2.3B report

Storage foundation and persistence architecture. **No Capacitor, SQLite, IndexedDB, or new dependencies.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting commit | `5659d7e00bcb4bea2436fca537170dcdf3b5489b` |
| Implementation commit | `5e1bca29387e435b43058527ce985e393fb4d47b` |
| Date | 17 December 2026 |
| Adrik-table | Untouched |

Based on the tree after Milestone 2.3A and the recommendation in [ADRIK-COMPANION-MILESTONE-2.3A-PLATFORM-ARCHITECTURE-REPORT.md](ADRIK-COMPANION-MILESTONE-2.3A-PLATFORM-ARCHITECTURE-REPORT.md).

---

## 1. Summary of the implemented storage architecture

Character rules, library operations, and backups remain pure TypeScript. Persistence is now a small async port:

```
Screens
  → useCharacter (in-memory library + persist queue)
      → characterLibrary.ts / backup.ts / validate.ts   (no I/O)
      → CharacterLibraryRepository.load / save
          → web adapter (localStorage, interim)
```

The live library is still one JSON document. The web adapter still uses the existing keys (`adrik-companion-library-v1` and sidecars). A storage `revision` is written next to `savedAt` on that document only. It is **not** part of the portable backup format.

The application continues to run as a Vite PWA. First paint still loads synchronously from `localStorage` so the character list does not flash empty.

---

## 2. Storage interface and design decisions

Defined in `src/logic/characterLibraryRepository.ts`.

| Method | Responsibility |
| --- | --- |
| `load()` | Read the library. Never writes. Distinguishes empty, legacy Adrik, valid primary, recovered tmp/last-good, and unreadable with no recovery. |
| `save(library, { expectedRevision, overwriteUnreadable? })` | Write the whole library. Refuses quota, stale revision, and unreadable primary unless the user confirmed overwrite. |
| `readCorruptRaw()` | Return the stashed unreadable payload for export. |
| `subscribeToExternalWrites?(onChange)` | Optional. Web adapter uses `storage` events. Native adapters may omit it. |
| `loadSync?()` | Optional. Web adapter only, so the first React paint can use the stored library. |

**CRUD is not on the repository.** Create, update, delete, duplicate, and switch already exist as pure functions in `characterLibrary.ts`. Putting them on the port would duplicate that module and imply per-record I/O the web adapter does not have. The app still: mutate library → `save`.

**Why a revision instead of a sync engine:** two tabs (or a queued write vs a later write) must not silently keep the older library. A monotonic integer on the stored wrapper is enough. There is no merge of two in-memory libraries.

**Why async now:** Capacitor Filesystem / SQLite will be async. `useCharacter` already queues saves and only marks “Saved” after `save` resolves. The web adapter wraps synchronous `localStorage` in `Promise.resolve`, so there is no extra waiting on today’s path.

**Why not IndexedDB/SQLite in this milestone:** 2.3A called both a detour until a native adapter exists. The contract is the port, not the engine.

Errors use `PersistenceError` with `code`: `quota` | `stale` | `unreadable` | `unavailable` | `failed`.

---

## 3. Files changed and their responsibilities

| File | Role |
| --- | --- |
| `src/logic/characterLibraryRepository.ts` | Port types, `PersistenceError`, in-memory adapter for tests, persist queue (`createLibraryPersistSession`) |
| `src/logic/webCharacterLibraryRepository.ts` | Interim `localStorage` adapter + `storage` event subscription |
| `src/logic/storage.ts` | Keys, legacy single-character load/save, load/save policy (tmp / last-good / corrupt / revision) used by the web adapter |
| `src/hooks/useCharacter.ts` | Only persistence caller in the UI. Async persist, dirty flag, recovery, external-write handling |
| `src/App.tsx` | “Saving… / Not saved / Saved”, save-error retry, tab conflict, corrupt recovery copy |
| `src/logic/characterLibraryRepository.test.ts` | New tests against memory adapter, persist queue, and real `localStorage` adapter |
| `src/logic/storage.test.ts` | Corrupt load now also asserts `recoveredFrom: 'none'` and that primary is not overwritten |
| `docs/ADRIK-COMPANION-MILESTONE-2.3B-REPORT.md` | This report |
| `PROJECT_STATUS.md` | Current milestone pointer |

Unchanged on purpose: `characterLibrary.ts`, `backup.ts`, `validate.ts`, ruleset/calculations, screens (except via the store API), `package.json`.

---

## 4. How application logic now interacts with persistence

- **Screens** still call `useCharacter`. They do not import `localStorage` or the repository.
- **Library mutations** still go through `createCharacter`, `deleteCharacter`, `replaceActiveState`, and the other pure helpers.
- **`useCharacter`** updates React state first (so edits stay on screen if save fails), then `session.persist`.
- **`createLibraryPersistSession`** serialises writes. A later library replaces a queued earlier one so an older save cannot finish last.
- **Backups** still use `exportLibraryBackup` / `inspectBackupText` / `validateLibraryBackup` on in-memory objects. Restore/merge then call `save` with `overwriteUnreadable` because the user explicitly chose a file.

---

## 5. Failure handling and recovery behaviour

| Situation | Behaviour |
| --- | --- |
| Save succeeds | `savedAt` updates, dirty clears, status is Saved |
| Save fails (quota / I/O) | Banner with the error. In-memory library kept. Status is not Saved. Retry save |
| Stale revision | Save refused. Other copy on disk is not overwritten. User can retry (will still fail until they reload) or load the stored library |
| Primary valid | Tmp ignored (Milestone 2.1 gap) |
| Primary invalid, tmp valid | Recover tmp, stash corrupt, banner, `recoveredFrom: 'tmp'` |
| Primary invalid, tmp invalid, last-good valid | Recover last-good, same banner |
| Nothing recoverable | Empty **in memory only**. Primary is not replaced. `recoveredFrom: 'none'` |
| “Keep this recovered library and save” | Writes last-good/tmp over unreadable primary |
| Empty + unreadable | That keep-and-save path is refused. User must export, then “Discard unreadable save and start empty” |
| Failed save then more edits | Queue saves the **latest** in-memory library |

A failed save never sets `savedAt`. The header shows the error or “Not saved”, not a previous success time while dirty.

---

## 6. Multi-tab / concurrent-write safeguards

1. **Revision.** Each successful web save stores `revision: n+1`. A save whose `expectedRevision` does not match the readable primary is rejected (`stale`). Existing payloads with no field count as revision `0`.
2. **In-process queue.** Rapid HP ticks share one drain loop; only the latest pending library is written after an in-flight save.
3. **`storage` events.** Another tab’s write notifies this tab. If this tab is dirty, it does **not** apply the remote library (unsaved edits stay). If it is clean, it reloads.

This is not a sync engine. Conflicting dirty tabs must export or pick one copy. Stale writes cannot silently destroy the newer on-disk library.

Limitation: `storage` events do not fire in the tab that wrote, and they do not fire across unrelated origins. Two Capacitor WebViews would need their own adapter notification later.

---

## 7. Backup compatibility

Unchanged formats:

- Full library: `format: adrik-companion-library`, `formatVersion` 1, `appVersion`, records with `ruleset` and `id`
- Single character: `BackupFile` including `ruleset`

`toLibraryBackup` does not emit `revision`. Invalid JSON and unknown `format` still inspect as invalid and do not call `save`. Tests assert a stored Adrik library is untouched after a rejected inspect.

Android/iOS later should import these same JSON files, not a SQLite dump.

---

## 8. Test coverage and results

New file `src/logic/characterLibraryRepository.test.ts` covers:

- Memory adapter: empty load, save, stale write, unreadable without overwrite, explicit overwrite
- Persist queue: overlapping saves, retry after failure, failed save not reported as success
- Web adapter (real `localStorage`): load/save, 2014 Adrik + 2024 create, duplicate/switch/edit/delete, stale revision, tmp-before-last-good, refuse empty overwrite, quota leaves last-good
- Backups: full export/restore of ids and rulesets, single-character import, invalid backup does not touch storage

Existing `storage.test.ts` and isolation/ruleset tests still exercise the same keys and parse path.

Checks on 17 December 2026:

| Check | Result |
| --- | --- |
| `npm test` | **124/124** passed (12 files) |
| `npm run lint` | pass |
| `npm run build` | pass (`tsc -b && vite build`) |

---

## 9. Known limitations

- **Web storage is still `localStorage`.** Uninstall, clear-site-data, and Android eviction are unchanged. This adapter is interim.
- **Multi-key writes are not one transaction.** Tmp → primary → last-good can still stop in the middle (quota). Load now prefers a **valid** primary and ignores tmp in that case, which is the safe choice.
- **In-memory edits are lost on a full page reload** if they never saved. The dirty flag cannot survive process death; user backups remain the only device-fault protection.
- **Revision is per origin.** The Chrome PWA and a future APK will not share it. Transfer remains JSON export/import (2.3A).
- **First paint is sync only for the web adapter** (`loadSync`). A native adapter will need a short loading state; that was not added here to avoid an empty-library flash.
- **Adrik dual-write** to `adrik-companion-v1` remains web-adapter-only.
- **No component tests** of `useCharacter` / App banners. Persist behaviour is tested at session + adapter level.
- **BroadcastChannel** was not added; `storage` events cover other tabs on the same origin.

---

## 10. How the future Capacitor adapter will integrate

Do not implement Capacitor in the next edit unless Marc/ChatGPT authorise 2.3C.

```
useCharacter(repository)
  → same CharacterLibraryRepository
      → createWebCharacterLibraryRepository()     // today
      → createNativeCharacterLibraryRepository()  // later
```

The native adapter should:

- Implement `load`, `save`, `readCorruptRaw` against app-private files or SQLite
- Honour `expectedRevision` (or an equivalent generation) so two instances cannot clobber
- Treat `overwriteUnreadable` as the only path that replaces a corrupt primary
- **Not** use WebView `localStorage` as the source of truth
- **Not** copy tmp/last-good key names; those are web details
- Leave `backup.ts` JSON as the interchange format
- Omit `loadSync` if file I/O is async; the hook already has an async load path
- Optionally implement `subscribeToExternalWrites` if the OS can notify

`storage.ts` keys stay behind the web adapter. Native code should not import them.

---

## 11. Recommended next milestone

**2.3C is not started.** After review, a sensible order is:

1. Agree this port (this milestone) is the boundary.
2. Optional small follow-up: fixture corpus of library JSON in `src/logic` tests only — already partly covered.
3. **Capacitor Android shell + native file adapter** implementing the same interface (2.3A sequence item 3), **or** 2024 class content on the web UI in parallel, since class work does not depend on the adapter.

Do not introduce IndexedDB as a destination. Do not wrap the PWA while leaving this web adapter as the Android store.
