# Phase 1 — Architectural preparation

This document is the Phase 1 deliverable for Adrik Companion v2.0. It is a plan and a foundation, not a rewrite.

**Status:** live app still stores one character in `localStorage` under `adrik-companion-v1`. Envelope types and migration helpers exist in code but are **not** wired to `App` or `useCharacter`. There is no authentication and no cloud backend.

Do not switch the save path, add accounts, or introduce Supabase until this plan has been reviewed.

---

## 1. Architectural assessment of the existing implementation

### What the app is today

Adrik Companion is a mobile-first Vite 8 + React 19 + TypeScript PWA. It is a **single-character, device-local companion** for Adrik Frostbeard (level 5 Hill Dwarf Light Domain Cleric, 2014 5e). There is no router, no user accounts, and no shared campaign state.

After first load, a service worker caches the shell so the sheet can open offline. Combat is the default tab.

### Layers (current)

| Layer | Where | Responsibility |
| --- | --- | --- |
| UI | `src/App.tsx`, `src/screens/*`, `src/components/*` | Tabs, combat dashboard, spell library, features, journal, character sheet |
| App state | `src/hooks/useCharacter.ts` | One `CharacterState` in React state, undo stack, persist on every commit |
| Persistence | `src/logic/storage.ts` | Read/write `localStorage` key `adrik-companion-v1` as `{ app, version, savedAt, character }` |
| Validation / migration | `src/logic/validate.ts` | Parse backups, reject newer versions, fill missing v1/v2 fields up to `DATA_VERSION` 3 |
| Character math | `src/logic/calculations.ts`, `resources.ts`, `spellbook.ts`, `progression.ts`, `dice.ts` | AC, mods, rests, slots, prepare limits, level-up checklist |
| Content | `src/data/defaults.ts`, `src/data/spellLibrary.ts`, `srdClericSpells.json` | Adrik’s confirmed sheet plus SRD cleric spells (CC-BY-4.0) |
| Types | `src/types.ts` | `CharacterState` is the whole character |

### Data model today

`CharacterState` is both **identity/build** and **live session state** in one object:

- Identity (name, race, class, subclass, level, personality, backstory)
- Ability scores, overrides, proficiencies
- HP, temp HP, AC, speed
- Spells list (legacy), prepared IDs, known cantrips, custom library spells, spell notes, slots
- Cleric resources hard-wired as `wardingFlare` and `channelDivinity`
- Equipment, extra weapons, currency
- Conditions, concentration, death saves, exhaustion, action economy, effects
- Journal and progression/XP

The backup file wraps that object:

```ts
{ version: 3, savedAt: string, app: 'adrik-companion', character: CharacterState }
```

`DATA_VERSION` is **3**. Empty first visit does **not** write storage until the first edit.

### What is already in good shape

- Combat, spells, rests, journal, backup/restore, and PWA all work against one `CharacterState`.
- Validation is conservative: corrupt JSON shows a default Adrik sheet and does not overwrite until the user chooses.
- AC 18 is an explicit override; equipment math is 16 (breastplate 14, Dex −1, shield +2, Dragonguard +1).
- Spell preparation limits and Light Domain “always prepared” rules live in `spellbook.ts`, not only in the UI.
- Tests already cover calculations, rests, spellbook, progression, storage, and backup import.

### What will not scale as-is

1. **One save slot.** `useCharacter` and `storage.ts` assume a single character. A second character would overwrite Adrik.
2. **Adrik is baked into the product surface.** Defaults, copy, PWA name, Features screen, prepare-limit messages, and reset all assume this one cleric.
3. **Class features are fields, not definitions.** `wardingFlare` / `channelDivinity` are first-class keys. A fighter or wizard cannot share this shape without either unused fields or a rewrite.
4. **Domain spells are a constant.** `LIGHT_DOMAIN_UNLOCKS` is not a generic subclass table.
5. **Journal is per-character only.** There is no campaign, party, or shared encounter object.
6. **No identity, no revision, no owner.** The sheet has no character id, user id, ruleset field, or updated-at on the character itself (`savedAt` lives on the backup wrapper).
7. **Last-write-wins locally.** `commit` replaces the whole JSON blob. Fine for one device; unsafe once two devices or two players edit related data.
8. **UI holds rules text.** Features and some combat copy name Adrik and Light Domain directly.

None of this is a reason to rebuild the screens. The sheet UI can keep taking a `CharacterState`. The missing piece is an **envelope** around that state, plus a library of envelopes.

---

## 2. Proposed target architecture

Keep the frontend as Vite + React + TypeScript. Add layers; do not replace working screens.

```
UI (screens, components)
  → character session hook (active CharacterState + patch)
  → character library (many CharacterRecord)
  → later: campaign session (membership, party view, encounters)
  → persistence adapters
       local: localStorage / IndexedDB
       later: Supabase (auth + Postgres + realtime)
  → sync queue (Phase 3)
```

### CharacterRecord (defined now, unused by App)

Each character becomes:

| Field | Purpose |
| --- | --- |
| `id` | Permanent unique id (never reuse) |
| `ownerUserId` | `null` while local-only; auth user id later |
| `ruleset` | `'dnd-5e-2014'` for Adrik |
| `schemaVersion` | Mirrors `CharacterState.version` |
| `createdAt` / `updatedAt` | ISO timestamps |
| `archived` | Hidden from play until restored |
| `state` | Existing `CharacterState`, unchanged as the sheet payload |

`CharacterState` stays the foundation of one character’s data. Do not split HP, spells, and equipment into separate live objects in Phase 2.

### LocalCharacterLibrary (defined now, unused by App)

```ts
{
  format: 'adrik-companion-library',
  formatVersion: 1,
  activeCharacterId: string,
  characters: CharacterRecord[]
}
```

Phase 2 will persist this under a **new** key such as `adrik-companion-library-v1`, while continuing to **read** `adrik-companion-v1` for migration. The live key must not change in Phase 1.

### Rules for later phases (do not implement yet)

- **UI** talks to hooks, not to Supabase.
- **Character logic** (`calculations`, `resources`, `spellbook`) stays pure functions of `CharacterState`.
- **Campaign logic** is a separate module. Campaigns store **character ids**, not copies of sheets.
- **Auth** is a later adapter. Roles live on campaign membership, never on the account.
- **Content** (races, classes, subclasses, spells) should move toward data tables. Adrik’s Light Domain features become one instance of a feature definition, not a second app.
- **Offline character play** remains local-first. Shared combat and party dashboards require a network in Phase 4–5.

### Suggested future folders (Phase 2+, not now)

- `src/logic/character/` — wrap, library, archive, duplicate
- `src/logic/campaign/` — empty until Phase 4
- `src/content/` — ruleset-tagged definitions
- `src/sync/` — queue, revision, conflict UI (Phase 3)

Keep screens where they are until a character picker needs a route.

---

## 3. Proposed database schema (future multi-user; not created)

Preferred host later: **Supabase** (Auth, Postgres, Realtime, RLS). Anon key in the client only. Service role never ships in the app.

All tables use `uuid` primary keys and `timestamptz` `created_at` / `updated_at`. Characters keep a `revision` integer (or `updated_at` + checksum) so two devices cannot silently overwrite each other.

### Identity

```sql
-- Supabase auth.users is the account.
profiles (
  user_id uuid primary key references auth.users,
  display_name text not null,
  created_at timestamptz,
  updated_at timestamptz
)
```

Accounts are not “DM” or “player”. Campaign membership is.

### Characters (source of truth for sheets)

```sql
characters (
  id uuid primary key,
  owner_user_id uuid not null references auth.users,
  ruleset text not null default 'dnd-5e-2014',
  schema_version int not null,
  revision int not null default 1,
  archived_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  -- public-enough for party dashboard
  name text not null,
  portrait_url text,
  race text,
  class_name text,
  subclass text,
  level int,
  -- live combat fields the party may see if privacy allows
  hp_current int,
  hp_max int,
  ac int,
  conditions jsonb not null default '[]',
  -- full sheet; RLS must not allow other players to select this column
  state jsonb not null
)
```

Party dashboard should read **columns**, not the full `state` json. Private notes live only inside `state` (or a separate `character_private` table) and are never granted to other members.

Optional later: `character_revisions (character_id, revision, state, saved_at)` for recovery after bad sync.

### Campaigns

```sql
campaigns (
  id uuid primary key,
  owner_user_id uuid not null references auth.users,
  name text not null,
  description text,
  ruleset text not null default 'dnd-5e-2014',
  archived_at timestamptz,
  settings jsonb not null default '{}', -- include treasure, require join approval, etc.
  created_at timestamptz,
  updated_at timestamptz
)

campaign_members (
  campaign_id uuid references campaigns,
  user_id uuid references auth.users,
  role text not null check (role in ('owner', 'dm', 'player')),
  status text not null check (status in ('pending', 'active', 'removed')),
  joined_at timestamptz,
  primary key (campaign_id, user_id)
)

campaign_invites (
  id uuid primary key,
  campaign_id uuid not null references campaigns,
  code text not null unique,          -- unguessable, not the campaign id
  created_by uuid not null,
  expires_at timestamptz,
  revoked_at timestamptz,
  max_uses int,
  use_count int not null default 0,
  require_approval boolean not null default true
)

campaign_party (
  campaign_id uuid references campaigns,
  user_id uuid references auth.users,
  character_id uuid references characters,
  active boolean not null default true,
  primary key (campaign_id, user_id)
)
```

Constraint to enforce later: at most one `active` party character per `(campaign_id, user_id)`. Archived characters cannot be active. Deleting a campaign **must not** delete `characters` rows.

### Shared campaign content (lightweight)

```sql
campaign_sessions (... campaign_id, number, date, summary ...)
campaign_notes (... campaign_id, author_id, visibility in ('shared','private'), body ...)
campaign_npcs / campaign_locations / campaign_quests / campaign_events
campaign_treasure (... optional, gated by campaigns.settings)
```

Private notes: `visibility = 'private'` plus RLS `author_id = auth.uid()`. Shared notes: member of campaign.

### Combat (Phase 5)

```sql
encounters (
  id uuid primary key,
  campaign_id uuid not null,
  status text check (status in ('prep', 'active', 'complete')),
  round int not null default 1,
  current_turn_index int not null default 0,
  notes text,
  created_by uuid
)

encounter_combatants (
  id uuid primary key,
  encounter_id uuid not null,
  kind text check (kind in ('character', 'enemy')),
  character_id uuid null references characters, -- null for enemies
  display_name text not null,
  initiative int,
  hp_current int,          -- enemies only; PCs use characters.hp_*
  hp_max int,
  ac int,
  conditions jsonb,
  notes text,
  sort_order int
)
```

Player HP, slots, and resources stay on `characters.state` / combat columns. Encounter rows must not duplicate a second HP pool for PCs.

### Row Level Security (intent)

| Data | Who can read | Who can write |
| --- | --- | --- |
| `characters.state` | owner only (plus explicit DM grant later) | owner; DM only if a future grant row exists |
| Party fields (name, HP, AC, conditions) | campaign members of a campaign that lists that character | owner; DM may update HP/conditions only with an explicit campaign setting |
| `campaigns` / notes / encounters | members | owner/DM per role |
| Invites | creator and DMs of that campaign | DMs/owners |
| Private notes / backstory | owner | owner |

Never rely on hiding fields in React.

Realtime: subscribe to `campaign_party`, encounter tables, and the **party-visible** character columns — not the full sheet json.

---

## 4. Migration plan for Adrik Frostbeard

### Non-negotiable

- Do not delete or rewrite `adrik-companion-v1` in Phase 1.
- Do not change `DATA_VERSION` (still 3) until a real schema change to `CharacterState` is required.
- `createDefaultAdrik()` remains the empty-device fallback.
- Confirmed numbers stay: name Adrik Frostbeard, Hill Dwarf, Cleric, Light Domain, level 5, HP 38, AC 18 (override), Wis 18, slots 4/3/2, cantrips light / sacred flame / thaumaturgy, prepared list empty until chosen, Lightbringer, Dragonguard.

### Stable local id

When the library envelope is first built from today’s backup, Adrik’s record id is **`local-adrik-frostbeard`**. That id is deterministic so a second migration pass does not create a duplicate.

`ownerUserId` stays `null` until Phase 3. `ruleset` is `dnd-5e-2014`.

### Sequence (later phases — not now)

1. **Keep writing the old key** until library load/save is tested in production with dual-read.
2. On first launch of the library-aware app:
   - If `adrik-companion-library-v1` exists, use it.
   - Else if `adrik-companion-v1` exists, `libraryFromLegacyPayload(...)`, write the library key, **leave the old key in place** as a rollback copy.
   - Else start with wrapped `createDefaultAdrik()`.
3. Dual-write for a short period: every save updates both the active record in the library **and** the legacy single-character file if the active id is Adrik. This protects devices that miss an update.
4. Import: keep accepting today’s `BackupFile`. Wrap imported sheets as new records (new id) unless the file already is a library export.
5. Export: Phase 2 adds per-character export. Account/campaign export waits for Phase 3–4.
6. Phase 3: after login, upload owned records with `owner_user_id`. If the device already has `local-adrik-frostbeard`, attach that row rather than creating a second Adrik. Never merge two different HP values silently — show a conflict if cloud and device both changed.
7. Campaign delete / leave campaign never deletes the character row.

### Safety checks before flipping the save path

- Characterization tests (below) green.
- Manual: export current phone backup, import in a fresh browser profile, confirm HP, prepared spells, journal, currency.
- After dual-write: kill the tab, reopen, confirm one Adrik not two.
- Keep a JSON export before the first library write on a real device.

Helper already in repo (unused by App): `src/logic/characterLibrary.ts`.

---

## 5. Existing features that could be affected

| Feature | Risk if we rush | How to protect |
| --- | --- | --- |
| Combat dashboard | Hook rewrite could drop HP/undo | Keep `useCharacter` API; add `activeId` later |
| Character sheet | Identity fields mixed with campaign name | `identity.campaign` is a label today; later it is derived from membership |
| Spell library / prepare / cast / slots | Prepare lists stored on the character — good | Do not move slots onto the encounter |
| Concentration, death saves, conditions | Session state inside the sheet | Same; optional encounter overlay later must reference, not copy, PC HP |
| Warding Flare / Channel Divinity / Radiance | Hard-coded UI and fields | Phase 6 feature definitions; do not remove fields until a mapper exists |
| Hit dice, short/long rest | Pure functions of `CharacterState` | Leave `resources.ts` as the single rest implementation |
| Equipment, inventory, currency | On the sheet | Campaign treasure is a **separate** table; do not dump party gold onto Adrik |
| Dice roller | Local, no persistence | Unaffected |
| Journal | Per-character today | Split “personal journal” vs “campaign journal” in Phase 4 without deleting sessions |
| Progression / level-up | Checklist is Light Domain cleric | Gate behind class/subclass data later; keep Adrik path identical |
| Backup / restore | Single-character JSON | Continue to accept it forever; library export is additive |
| PWA / offline | Workbox caches the shell | New keys must be included in any persist layer; do not require network for the sheet |
| AC 18 override | Easy to “fix” accidentally | Tests lock 18 + override flag |
| Corrupt-save recovery | Default Adrik fallback | Must not wipe a second character if one blob is corrupt |

---

## 6. Technical risks and difficult areas

1. **Save-path cutover.** One bug here can replace Adrik with a blank default. Dual-read, dual-write, and never delete the old key until proven.
2. **Whole-document writes.** Today every tap saves the entire character. Multi-user combat needs field-level or revision-checked updates or last-write-wins will drop spell slots.
3. **Hard-coded Light Domain cleric.** Features screen, spell limits, PWA copy, and `wardingFlare` fields. Generic characters too early will break Adrik’s session UX.
4. **Privacy vs party view.** HP is both a sheet field and a shared combat field. Schema must separate “party-visible columns” from `state` jsonb.
5. **Offline + realtime.** Character play must work offline; encounters will not. Sync queue and conflict UI are easy to get wrong. Never drop a side silently.
6. **PWA stale shells.** `registerType: 'autoUpdate'` can serve old JS against new storage. Migration must tolerate both old and new clients during dual-write.
7. **Import collision.** Importing Adrik’s backup after a cloud copy exists could duplicate him. Match on stable id + owner, then conflict-check.
8. **RLS complexity.** Membership, invites, pending joins, and “DM may see HP but not backstory” is the hardest backend piece. Design grants as rows, not as “DMs can read characters”.
9. **Licensed content.** SRD spells are CC-BY-4.0 and already attributed. Do not dump non-SRD books into the repo during this migration.
10. **Scope creep.** Accounts, campaigns, and VTT-like maps are later phases. Implementing them now would freeze or regress the live companion.

---

## 7. Sequence of small implementation tasks

Phase 1 (this pass) — **done or in this document**:

1. Audit the tree and persistence key.
2. Document target architecture and schema (this file).
3. Add `CharacterRecord` / `LocalCharacterLibrary` types without changing `DATA_VERSION`.
4. Add wrap / unwrap / legacy-to-library helpers that **do not write** `localStorage`.
5. Add characterization tests for Adrik invariants and isolation between two records.

Do **not** start the following until this plan is reviewed:

**Phase 2 — multiple characters (local only)**

6. New storage key `adrik-companion-library-v1`; dual-read old key.
7. Character list screen (name, race, class, level, archived).
8. Create / duplicate / archive / restore / delete-with-confirm.
9. Per-character export/import; keep legacy backup import.
10. Switch `useCharacter` to “active record” without changing screen props.
11. Dual-write Adrik back to `adrik-companion-v1` until the next review.
12. Stop dual-write only after a real-device export/import rehearsal.

**Phase 3 — accounts (after review)**

13. Supabase project, `profiles`, `characters` tables, RLS owner-only.
14. Auth UI (register, login, logout, password recovery).
15. Upload local library; attach `local-adrik-frostbeard`.
16. Sync status on the existing save indicator; pending queue; conflict dialog.

**Phase 4+** — campaigns, invites, party dashboard, shared combat, then generic content and a guided creator. See the master spec. Do not pull those into Phase 2.

---

## 8. Tests needed to prove existing functionality remains intact

Already present and still required on every change:

- `calculations.test.ts` — proficiency, mods, equipment AC 16 vs stored 18
- `resources.test.ts` — damage/heal, flare/channel caps, short/long rest, death saves, concentration
- `spellbook.test.ts` — prepare limit 9, domain excluded, cantrip 3/4, backup of prepared ids
- `progression.test.ts` — level-up confirmation path
- `validate.test.ts` — backup import, domain spells stay locked
- `storage.test.ts` — round-trip HP, corrupt JSON recovery
- `dice.test.ts`

Added in Phase 1:

- `characterLibrary.test.ts` — Adrik identity/HP/AC/slots/cantrips; wrap does not mutate or persist; legacy backup becomes one library record with id `local-adrik-frostbeard`; updating Adrik does not change a second character
- `storage.test.ts` lock: `STORAGE_KEY === 'adrik-companion-v1'` and `DATA_VERSION === 3`

Still needed before a save-path switch (Phase 2):

- Dual-read: library key wins; old key used if library missing
- Dual-write: saving Adrik updates both keys
- Archive: archived character cannot become `activeCharacterId`
- Delete: confirmation required; Adrik default recreation is explicit
- Import: legacy `BackupFile` adds a character; it does not wipe others
- Duplicate: new id, independent HP
- Hook test: `useCharacter` still exposes the same combat actions

Manual (cannot be replaced by unit tests):

- Phone PWA: change HP offline, kill Chrome, reopen, HP remains
- Export from the live app, import into a clean profile
- Confirm Features (Warding Flare, Channel Divinity, Radiance) and Combat shortcuts still match the current session flow

---

## What was changed in this Phase 1 pass

| Change | Live app effect |
| --- | --- |
| `CharacterRecord` and `LocalCharacterLibrary` in `src/types.ts` | None |
| `src/logic/characterLibrary.ts` helpers | None (not imported by App) |
| New tests | None |
| This document | None |

Not changed: `STORAGE_KEY`, `DATA_VERSION`, `useCharacter`, screens, PWA, defaults for Adrik.
