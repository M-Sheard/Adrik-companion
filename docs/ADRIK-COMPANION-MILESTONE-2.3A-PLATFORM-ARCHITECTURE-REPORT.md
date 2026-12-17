# Adrik Companion — Milestone 2.3A platform architecture investigation

Native Android-first architecture. **Investigation only. No application code, dependencies, or configuration were changed.**

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting commit | `6415d90f3640b0bccc26bdd01269b9d55024373f` |
| Investigation date | 17 December 2026 |
| Adrik-table | Not opened for edits. Frozen and out of scope. |

Assumptions:

- The finished product is a **standalone Android app first**, iOS later, one shared codebase.
- Character data must live in **app-private storage**, not browser `localStorage` / Cache Storage, as the permanent store.
- User-owned JSON backups remain the way to leave the device and to move Android → iOS later.
- Cloud accounts, sync, and campaigns stay out of scope.
- Product rules from Milestone 2.2 stay: `CharacterRecord.ruleset` is authoritative; new characters default to 2024; Adrik stays 2014; no silent conversion.

This report is based on the current tree, not a restatement of [PROJECT_STATUS.md](../PROJECT_STATUS.md) or [Milestone 2.1](ADRIK-COMPANION-MILESTONE-2.1-ARCHITECTURE-REPORT.md). 2.1 asked how to make **web** storage safer. This report asks how to leave the browser as the product container.

---

## 1. Executive recommendation

**Package the existing Vite + React web application as an Android (then iOS) app with Capacitor. Replace `localStorage` with a native storage adapter behind a small repository interface. Do not rewrite the UI in React Native / Expo for the first Android release.**

Why this, for this repository:

1. **The product already is a mobile-first companion.** Combat, spellbook, features, character, journal, and the library live in working screens. Those screens are HTML + Tailwind v4 (`src/components/ui.tsx` uses `<section>`, `<input>`, `<textarea>`, `<details>`, `className`). They cannot be dropped into React Native.
2. **The valuable, tested core is already non-UI.** Types, library operations, validation, backups, ruleset, calculations, and catalogs are TypeScript modules with Vitest coverage (106 tests as of Milestone 2.2). That core is what a native app must keep, not the DOM widgets.
3. **The requirement that fails today is storage durability and distribution**, not “it looks like a website.” `src/logic/storage.ts` writes four `localStorage` keys. An installed PWA can still lose that origin (Milestone 2.1). A Play Store / sideload APK with **app-private files** does not share that eviction model.
4. **Expo would mean a second UI** (~3 200 lines of screens/components) before 2024 class content exists. That delays the class system without making backups or rulesets safer.
5. **Capacitor is only acceptable if WebView `localStorage` is not the permanent store.** Wrapping the PWA and leaving `saveLibrary` on `localStorage` would fail the product goal. The native shell must call Filesystem (atomic JSON) or SQLite.

**Do not implement this yet.** Agree the direction first.

---

## 2. Current architecture audit

### Framework

- Vite 8 + React 19 + TypeScript (`package.json` 1.2.0).
- Runtime dependencies: **only** `react` and `react-dom`.
- Tailwind CSS v4 via `@tailwindcss/vite`; global theme in `src/index.css`.
- PWA: `vite-plugin-pwa`, `registerType: 'prompt'`, Workbox `generateSW`, `navigateFallback: '/index.html'` (`vite.config.ts`).
- Entry: `src/main.tsx` → `createRoot(document.getElementById('root'))`.
- **No React Router.** `App.tsx` holds `tab` and `pickerOpen`. Tabs: combat, spells, features, journal, character.
- Tests: Vitest + jsdom, `src/**/*.test.ts` only. **No component or Playwright tests.**
- Checks: `npm test`, `oxlint`, `tsc -b && vite build`.
- Dev server: `127.0.0.1:4321`.

### State

`useCharacter` (`src/hooks/useCharacter.ts`) is the only store:

- Loads once: `useMemo(() => loadLibrary(), [])`.
- Holds `library`, `savedAt`, `saveError`, `corrupt`, undo stack.
- Exposes `state` and `ruleset` from the active `CharacterRecord`.
- Every edit: update React state, then **synchronous** `saveLibrary`.
- Screens never import `localStorage`.

There is no repository type. Persistence is a pair of functions in `storage.ts`.

### Data model (must survive any native move)

- `CharacterState` — sheet (`types.ts`, `DATA_VERSION` 3).
- `CharacterRecord` — envelope: `id`, `ownerUserId`, `campaignId`, **`ruleset`**, timestamps, `archived`, `state`.
- `LocalCharacterLibrary` — `format: adrik-companion-library`, `formatVersion` 1, `activeCharacterId`, `characters[]`.
- Adrik id: `local-adrik-frostbeard`. Ruleset `dnd-5e-2014`.
- New characters: `dnd-5e-2024` (`DEFAULT_NEW_CHARACTER_RULESET`).
- Backup files: `BackupFile` (single sheet + `ruleset`) and `LibraryBackupFile` (full library + `appVersion` 1.2.0).

### Persistence today

Keys in `src/logic/storage.ts`:

| Key | Role |
| --- | --- |
| `adrik-companion-library-v1` | Primary library JSON |
| `…-tmp` | Write-ahead |
| `…-last-good` | Last successful snapshot |
| `…-corrupt` | Unreadable payload |
| `adrik-companion-v1` | Legacy Adrik dual-write |

Save: stringify whole library → tmp → primary → last-good → delete tmp → dual-write Adrik. Not one transaction.

Load: primary else tmp; on corrupt stash and try last-good; else migrate legacy key; else empty.

PWA Cache Storage holds **JS/CSS/HTML/icons only**. Character JSON is not in the service worker cache.

Export/import: `Blob` + `<a download>` and hidden `<input type="file">` in `CharactersScreen.tsx`, `CharacterScreen.tsx`, `App.tsx`. That is unreliable in some Android in-app browsers (Milestone 2.1).

### Platform-specific assumptions (web)

| Assumption | Where |
| --- | --- |
| DOM (`div`, `input`, `details`, `className`) | All screens, `ui.tsx` |
| `document.createElement('a')` + `URL.createObjectURL` | Backup download |
| `localStorage` synchronous API | `storage.ts`, tests |
| `virtual:pwa-register` / service worker | `App.tsx` |
| CSS variables, `env(safe-area-inset-bottom)` | `index.css`, `App.tsx` |
| `window.scrollTo` | `App.tsx` |
| jsdom `localStorage` | `storage.test.ts` |

`crypto.randomUUID` and `structuredClone` are used in library code; both exist in current Android WebView and in React Native runtimes.

### Line-count split (approximate)

| Layer | Lines (source, excl. most tests) | Native reuse |
| --- | --- | --- |
| Screens + `App.tsx` + components | ~3 200 | **No** for React Native. **Yes** for Capacitor WebView |
| `useCharacter` | 578 | Logic yes; persist must become async |
| `characterLibrary`, `validate`, `backup`, `ruleset` | ~1 200 | **Yes** |
| Calculations, resources, progression, spellbook, dice, identity, classRules | ~1 200 | **Yes** |
| Catalogs, defaults, spell library | ~900 | **Yes** |
| `storage.ts` | 215 | **Replace** the I/O; keep load/save policy |

---

## 3. Framework comparison

### Option A — React Native with Expo

**What it would mean here:** rewrite every screen and `ui.tsx`. Keep `src/types.ts`, `src/logic/*` (except `storage.ts`), `src/data/*`. Replace `react-dom`, Vite, Tailwind v4, PWA.

| Need | Fit | Implication for this repo |
| --- | --- | --- |
| Android-first | Good | Expo prebuild / EAS produces an APK/AAB. Requires Android SDK/EAS, not Vite. |
| Future iOS | Good | Same RN screens. Does not compromise Android if Android ships first. |
| Native files | Good | `expo-file-system`, `expo-document-picker`, `expo-sharing` — real share sheet, not `<a download>`. |
| Local database | Good | `expo-sqlite` is a first-class, documented path. |
| Offline | Good | Bundle + SQLite/files; no service worker. |
| Notifications | Good | Not required by the current product. |
| Updates | Play Store + optional EAS Update | Would **replace** the current `registerSW` prompt model. |

**Costs specific to this tree:**

- `TextInput` in `ui.tsx` is a DOM `<input onChange={e => onChange(e.target.value)}>`. RN `TextInput` uses `onChangeText`. Every field would change.
- `Collapsible` is HTML `<details>`/`<summary>`. RN has no equivalent.
- Tailwind v4 `@import "tailwindcss"` and `@tailwindcss/vite` do not style RN views. NativeWind is a different toolchain, not a port of `src/index.css`.
- `main.tsx` uses `react-dom/client`. Expo uses a different entry.
- React 19 is already in `package.json`. Expo SDK support for a given RN/React pair is a pin we do not have today; a rewrite would freeze or downgrade that combination.
- Two UIs if the web lab (Cursor/ChatGPT) stays: every Combat change twice.

**When Expo would be justified:** after Android-in-Capacitor is in users’ hands, if WebView keyboard, back-button, or file-picker UX is actually blocking play. Not as the first move.

### Option B — Capacitor (recommended)

**What it would mean here:** keep Vite, React 19, Tailwind, screens. Add an Android native project that loads the built web assets in a WebView. Swap `storage.ts` I/O and the download/import helpers for Capacitor plugins. Disable or ignore the service worker inside the native shell (Play Store updates the APK).

| Need | Fit | Implication for this repo |
| --- | --- | --- |
| Android-first | Good | `npx cap add android` after a Vite build. Android Studio for signing/Play. |
| Future iOS | Good | Second platform, same web assets. No second screen tree. |
| Native files | Good **if used** | `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/filesystem` + Storage Access Framework. Must replace Blob downloads. |
| Local database | Available | `@capacitor-community/sqlite` or a JSON file in `Directory.Data`. See §4. |
| Offline | Good | Assets shipped in the APK. No Workbox required at runtime. |
| WebView limits | Real | It is still HTML. Keyboard covering inputs, Android back (must hook `@capacitor/app`), file inputs. The current UI already targets phones (`min-h-12` controls, bottom nav). |
| Updates | Play Store | The current PWA “Update now” banner (`App.tsx` 95–111) should not be the native update path. |

**Reuse:** screens, CSS, logic, tests of logic. **Replace:** `storage.ts` backend, download/import, PWA registration when `Capacitor.isNativePlatform()`.

**Failure mode to forbid:** Capacitor + unchanged `localStorage`. WebView storage is still origin storage. Uninstalling the app usually clears it (which is acceptable if we also have user backups), but it is **not** “app-private files” in the sense of a named library file with atomic replace, and it is **not** shared with the Chrome PWA the user may already have.

### Option C — other approaches (not recommended)

| Approach | Why not for this repo |
| --- | --- |
| Keep PWA as the Android product | Fails the requirement to stop relying on browser storage. Milestone 2.1 already documented eviction, clear-data, and uninstall. |
| Kotlin (Jetpack Compose) rewrite | Would rebuild Combat/Character/Spells and re-port TypeScript rules. No shared codebase with future iOS. |
| Flutter | Same rewrite cost; none of the 106 Vitest cases run as-is. |
| Tauri | Desktop-first; Android support is not the mature path for a phone companion. |
| Expo later as a second app | Only if Capacitor UX fails. Do not start two native clients. |

### Comparison (this product)

| Criterion | Expo / RN | Capacitor | Stay PWA |
| --- | --- | --- | --- |
| Keep Combat/Character/Spells as written | No | Yes | Yes |
| App-private durable store | Yes (SQLite/files) | Yes **if** plugins replace `localStorage` | No |
| Play Store Android app | Yes | Yes | No (TWA still uses Chrome storage unless given a native store) |
| Time before 2024 class work can resume | Large UI rewrite | Native shell + storage adapter | None, but product goal unmet |
| iOS later | Same RN UI | Same web UI | Still a browser |
| Risk of two character implementations | If web also kept | One web UI; two **storage adapters** | One |

**Prefer Capacitor** because the screens are the expensive, already-working part, and the native requirement is storage + packaging. Prefer Expo only if we explicitly decide the WebView is not good enough for a game-night phone **before** writing those screens a second time.

---

## 4. Native storage comparison

Three **roles**, not three competing “databases”:

1. **Private application storage** — the live library. App sandbox. Survives process death. Cleared on uninstall. Not the user’s backup.
2. **User-accessible backup files** — JSON they can copy, email, put on another phone. Already designed: `LIBRARY_FORMAT` / `BackupFile`.
3. **Future optional cloud** — another adapter of the same repository. Must not own the characters (`campaignId` is a link, `ownerUserId` stays the player).

### Private store options

| Option | Atomicity | Matches current blob | Survives uninstall | Android / iOS | Fit |
| --- | --- | --- | --- | --- | --- |
| WebView `localStorage` | Per key, not multi-key | Yes | No | Both WebViews | **Reject as permanent store** |
| IndexedDB in WebView | Transactions | Possible | No (uninstall) | Both, with quirks | Better than `localStorage`, still browser storage. Skip if native files are coming. |
| **Atomic JSON files** in `Directory.Data` (Capacitor) or Expo document directory | POSIX replace of one file **is** atomic; tmp + rename matches today’s tmp/primary/last-good **better** than four `setItem`s | Exact: same string `saveLibrary` already builds | No (uninstall) — correct for private store | Both | **Best first native store** for this library size |
| SQLite (one `characters` table + metadata) | SQL transactions | Requires mapping `CharacterRecord` rows | No (uninstall) | Both (`expo-sqlite` / capacitor-community sqlite) | Better when libraries grow or cloud syncs **per record** |
| SharedPreferences / UserDefaults | Small prefs | Too small for a library | No | Native only | Use for “last tab”, not characters |

Today’s library is one JSON document (`saveLibrary` in `storage.ts` 177–194). A handful of characters is far below SQLite’s reason to exist. **Atomic files reuse the last-good/corrupt policy already tested.** SQLite is the upgrade when we persist per-character `put` for sync — not required to ship Android.

### User-accessible backups

Keep the **current JSON formats**. They are already versioned (`formatVersion`, `DATA_VERSION`, `appVersion`, `ruleset`).

On Android: write via Storage Access Framework / share sheet (Capacitor Filesystem + Share), not `<a download>`.

On iOS later: Files app / share sheet, same JSON.

**Android → iOS:** export full library on Android, import on iOS. Same `parseLibrary` / `validateBackup`. No proprietary SQLite dump as the interchange format.

### Integrity (must keep)

Already in web code; native adapters must preserve:

- Fail-closed parse (`parseLibrary`, unknown ruleset rejected — Milestone 2.2).
- Corrupt stash; do not write empty over primary without confirmation (2.1 finding; still unfixed).
- Merge vs replace for library restore.
- Duplicate ids get new ids on merge (`backup.ts` `mergeLibraries`).
- Adrik dual-write is a **web legacy** crutch. Native adapter should not invent a second schema for him.

Failed writes: file rename means either old file or new file exists, not a torn `localStorage` pair. That is a real improvement.

App updates: private files live in the app sandbox and survive APK updates. Schema still via `DATA_VERSION` / `formatVersion`. A future app that cannot parse v1 must fail-closed, not empty-write.

---

## 5. Recommended application architecture

```
┌─────────────────────────────────────────────────────────┐
│  Screens (React DOM + Tailwind)                         │
│  App.tsx tabs · Combat · Spells · Features · Character  │
└──────────────────────────┬──────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────┐
│  useCharacter  (async persist, same API to screens)     │
│  ruleset + state from CharacterRecord                   │
└──────────────────────────┬──────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────┐
│  Pure domain (unchanged across web / Android / iOS)     │
│  characterLibrary · validate · backup · ruleset         │
│  calculations · progression · resources · catalogs      │
└──────────────────────────┬──────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────┐
│  CharacterLibraryRepository                             │
│  load() / save(library)                                 │
└───────┬───────────────────────────┬─────────────────────┘
        │                           │
   Web adapter                 Native adapter
   (localStorage,              (atomic JSON files
    transitional)               in app-private dir)
        │
   User files: export/import JSON (already pure functions)
   Cloud later: third adapter, not a rewrite of CharacterState
```

Capacitor Android project sits **around** the Vite `dist/`. iOS is a second shell later.

PWA can remain for the Cursor/ChatGPT lab and for anyone not on the APK. Native and web share domain + screens; they must not share a storage engine.

---

## 6. Storage abstraction recommendation

**Need now (small):**

```ts
type CharacterLibraryRepository = {
  load(): Promise<LibraryLoadResult>
  save(library: LocalCharacterLibrary): Promise<{ savedAt: string }>
}
```

- `useCharacter` already calls only `loadLibrary` / `saveLibrary`. Point those at the repository. Persist becomes `async`.
- `exportLibraryBackup`, `inspectBackupText`, `mergeLibraries`, `parseLibrary` stay **pure**. They are not I/O.
- Do not introduce a DI container, Redux, or a second character type.

**Wait:**

- Per-character SQLite tables until cloud or large libraries exist.
- Abstracting calculations or catalogs.
- Abstracting “file picker” beyond a thin `pickBackupText()` / `shareBackupFile(name, text)` used by two screens.

**Web adapter:** keep `localStorage` + current tmp/last-good algorithm (with 2.1 hardenings if approved). Lets tests stay on jsdom.

**Native adapter:** write the same JSON body `saveLibrary` already produces to `library.json` (plus `library.json.tmp`, `library.last-good.json`, `library.corrupt.json`) using atomic replace.

**Cloud adapter (later):** `load`/`save` against a player-owned library. `campaignId` does not move rows out of that library.

Existing code move: `storage.ts` splits into “policy” (order of tmp/primary/last-good, corrupt handling) and “kv/file driver”. Tests of policy can inject an in-memory driver (no native plugins in Vitest).

---

## 7. Existing code reuse assessment

### Reuse as-is (domain)

`types.ts`, `characterLibrary.ts`, `validate.ts`, `backup.ts`, `ruleset.ts`, `calculations.ts`, `resources.ts`, `progression.ts`, `spellbook.ts`, `dice.ts`, `identity.ts`, `classRules.ts`, `classCatalog.ts`, `defaults.ts`, `spellLibrary.ts`, `srdClericSpells.json`.

These have no `window` / `document` (except tests using jsdom `localStorage`). They encode 2.2 ruleset behaviour. **One implementation** of character data.

### Reuse with a thin change

- `useCharacter.ts` — async `persist`; inject repository.
- `storage.ts` — extract driver.
- Download/import in `CharactersScreen.tsx` / `CharacterScreen.tsx` / `App.tsx` — call `shareBackupFile` / `pickBackupText`.

### Replace for React Native (not for Capacitor)

All of `src/screens/*`, `src/components/ui.tsx`, `SpellDetail.tsx`, `DiceRoller.tsx`, `App.tsx` layout, `index.css`, `main.tsx`, PWA plugin.

### Do not port as “native storage”

Service worker, Workbox precache, `registerSW`. Character data is not there today; do not start putting it there.

---

## 8. Migration strategy

### What can be retained

The web app, the JSON backup format, the character/ruleset model, Vitest domain tests, the screen tree (under Capacitor).

### What needs replacing

Permanent `localStorage`; Blob downloads on device; service worker as the “installed app” story for Android users.

### Gradual migration is possible

1. Repository interface + async persist; **web still on localStorage**. No user-visible change if done carefully.
2. Capacitor Android shell; native file adapter **when `Capacitor.isNativePlatform()`**.
3. Keep `npm run dev` for this workspace.
4. iOS shell later, same adapter.

No complete rewrite.

### How existing users’ characters transfer

**Important:** a Capacitor APK does **not** read Chrome’s PWA `localStorage`. They are different apps.

Transfer path (already exists):

1. In the current PWA: **Export all characters** → `adrik-companion-library.json`.
2. Copy that file onto the phone (Drive, USB, email).
3. In the Android app: **Restore or merge**.

Do not silently create a second empty library and call it a migration. First-run native UI should ask: empty start, or restore a backup.

Adrik’s id and 2014 ruleset round-trip through `parseLibrary` today. Keep that.

### Avoid two character implementations

- One `CharacterState` / `CharacterRecord`.
- One `parseLibrary` / `validateBackup`.
- Two I/O adapters only.
- Do not add a Kotlin character class.

### Should the web version remain?

**Yes, during native development** — this environment, ChatGPT review, and Vitest all run on the Vite app.

After an Android store release: keep web as a lab and as a backup viewer if wanted; **do not** tell players that the PWA is equally durable. The APK is the game-night product.

Adrik-table stays a separate PWA. Do not wrap it in this Capacitor project.

---

## 9. Testing strategy

Keep Vitest as the character-system gate (creation, ruleset, isolation, corrupt JSON, merge). Native must not fork those modules.

Add, when implementation is authorised:

| Risk | How to test |
| --- | --- |
| Offline | Airplane mode; open Combat; change HP; kill app; reopen; HP still there |
| Persistence after close | Force-stop from Android recents; reopen; library intact |
| App update | Install vN with a library; install vN+1 over it; same ids/rulesets |
| Backup / restore | Fixture JSON from web `exportLibraryBackup` restores on device |
| Corrupt backup | Current `inspectBackupText` cases; UI must not write |
| Failed write | Simulate disk full / permission deny; in-memory must not look “Saved” (2.1 gap) |
| Multiple characters | Isolation tests already; plus switch/kill/reopen on device |
| 2014 Adrik | Fixture library containing `local-adrik-frostbeard` + `dnd-5e-2014` |
| 2024 new character | Create on device; record.ruleset stays 2024 after reopen |
| Cross-platform backup | Same file imported in web jsdom test and on Android |
| Future iOS | Same fixture; no Android-only file extension or SQLite dump as the interchange |

**Expensive to correct later:**

- Shipping Capacitor with `localStorage` still as source of truth (users will treat the APK as safe).
- Making SQLite the **backup** format (iOS/web cannot import without a second parser).
- Putting ruleset only in SQL while JSON backups omit it (2.2 already put it on `BackupFile`).
- Rewriting screens in RN while also changing persistence — same class of mixed-risk work Milestone 2 avoided.

No component tests exist today. Native WebView does not require RN snapshot tests. A short manual (or Maestro) checklist on a real Android device is the gap.

---

## 10. Risks and unresolved decisions

### Risks

- WebView UX (IME, back button, file picker) may still feel like a browser. Mitigation: Capacitor App back-handler; native share/open document; evaluate after a device trial, not in the abstract.
- Players who never export lose data on uninstall. True of every private store. Mitigation: backup reminder (2.1), first-run export hint.
- Dual web + APK libraries can diverge. Mitigation: one JSON interchange; copy in the UI that the PWA and the store app are different devices.
- Adrik dual-write to `adrik-companion-v1` is web-only. Native should not recreate it.

### Unresolved (need Marc / ChatGPT)

1. **Capacitor vs Expo for Android 1.0** — this report recommends Capacitor. Confirm before any plugin is added.
2. **Atomic JSON files vs SQLite** for the private store. Recommendation: files first, SQLite when per-record sync exists.
3. **Play Store vs sideload** for the first Android build (signing, listing, name `adrik-companion`).
4. **Whether the published PWA remains** after the APK exists.
5. **Whether Milestone 2.1 localStorage hardenings** are still worth doing for PWA users, or only the repository interface (needed for native anyway).
6. **When 2024 class content (Milestone 3)** runs relative to the Android shell. Recommendation: do not block class work on the native wrapper; do not put IndexedDB on the class-work critical path.

---

## 11. Proposed milestone sequence

This **changes** the 2.1 idea that IndexedDB is the next persistence destination. IndexedDB is still browser storage. If Android-native is the product, IndexedDB is a detour.

| Order | Milestone | Why |
| --- | --- | --- |
| 1 | **Storage repository + async persist** (web adapter = current `localStorage`, plus 2.1 hardenings that are cheap: corrupt confirm, tmp-on-invalid-primary, save-error honesty) | Needed for any native I/O; keeps one character implementation; tests stay in jsdom |
| 2 | **Freeze JSON backup as the interchange contract** (already true; add a fixture corpus in tests if missing) | Android ↔ iOS ↔ web without SQLite dumps |
| 3 | **Capacitor Android shell** + native file adapter + share/open document; disable SW in native | Meets standalone + private storage; keeps screens |
| 4 | Device QA (offline, kill/reopen, update, Adrik 2014, new 2024, backup round-trip) | Cheap to do before iOS |
| 5 | **2024 class catalog (product Milestone 3)** can proceed in parallel with 3–4 on the same web UI | Class content is not platform-specific |
| 6 | Android release (store or sideload, once agreed) | |
| 7 | iOS Capacitor target | Same adapters; same JSON |
| 8 | Cloud adapter (optional, much later) | Same repository; player-owned library |
| 9 | Expo/RN rewrite | Only if WebView is proven inadequate in play |

**Defer:** IndexedDB as a destination; SQLite until sync; notifications; campaign sharing.

---

## 12. Completion (this investigation)

- Three platform approaches compared (Expo, Capacitor, PWA/Kotlin/Flutter).
- Storage roles and engines compared.
- Architecture and abstraction justified against **this** repo’s files.
- Reuse and migration documented, including the PWA ↛ APK localStorage gap.
- No application functionality, dependencies, or Adrik-table changes.

Implementation of Capacitor, SQLite, or a repository interface is **not** authorised by this document.
