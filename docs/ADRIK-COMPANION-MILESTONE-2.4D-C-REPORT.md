# Adrik Companion — Milestone 2.4D-C report

Production 2014 Cleric and Light Domain engine definition. **Not** live UI integration and **not** legacy retirement.

| | |
| --- | --- |
| Repository | https://github.com/M-Sheard/Adrik-companion |
| Branch | `main` |
| Starting HEAD | `c32f92a` (Milestone 2.4D-B docs SHA) |
| Implementation commit | `822aae7` |
| Related | [2.4D-B](ADRIK-COMPANION-MILESTONE-2.4D-B-LEGACY-RETIREMENT-INVESTIGATION.md), [2.4D-A](ADRIK-COMPANION-MILESTONE-2.4D-A-INTEGRATION-INVESTIGATION.md), [2.4C-B](ADRIK-COMPANION-MILESTONE-2.4C-B-REPORT.md) |

---

## 1. Production definitions added

| Definition | Origin | Ruleset | `implemented` |
| --- | --- | --- | --- |
| `CLERIC_2014` (`id: 'cleric'`) | `production` | `dnd-5e-2014` | `true` |
| Light Domain (`id: 'cleric-light'`) | on that class | `dnd-5e-2014` | `true` |
| Other PHB 2014 domains (Knowledge, Life, Nature, Tempest, Trickery, War) | named subclasses only | `dnd-5e-2014` | `false` |

Lookup: `engineDefinitionFor(classId, ruleset)` and `productionClassDefinitions()`. These return **only** `origin: 'production'` rows. `FIXTURE_CLERIC` / `FIXTURE_CLERIC_2014` stay architecture fixtures and are **not** in the registry, even though they share the class id `cleric`.

No other production classes were added. The 2014 full-caster slot table (`full-caster-2014`) is now tagged `origin: 'production'` because the production Cleric uses it. Other slot/pact tables remain architecture-fixture.

---

## 2. How Cleric and Light Domain are represented

Generic engine types only. No Adrik name/id checks.

**Class.** Hit die d8. Saves Wisdom and Charisma. Subclass at level 1 (`subclassChoicePrompt`: “Choose a Divine Domain”). Spellcasting: Wisdom, full caster, `full-caster-2014`, class-list collection, prepare **ability + class level** (minimum 1), replace all prepared spells on a long rest, rituals if prepared, cantrip table 3 / 4 / 5 at levels 1 / 4 / 10, **no** cantrip replacement on level-up (2014).

**Class features (with display descriptions).** Proficiencies, Spellcasting, Divine Domain, Channel Divinity, Turn Undead, ASI at 4/8/12/16/19, Destroy Undead at 5 with CR improvements at 8/11/14/17, Divine Intervention at 10 and automatic success at 20.

**Resources (engine-owned ids, not dedicated live fields).**

| Engine id | Max | Recharge | Used storage |
| --- | --- | --- | --- |
| `cleric-channel-divinity` | table: 1 at 2, 2 at 6, 3 at 18 | short **all**, long **all** | `classResourceUsage` |
| `cleric-light-warding-flare` | Wisdom modifier, minimum 1 | short none, long **all** | `classResourceUsage` |

These ids are **not** `channel-divinity` / `warding-flare`, so spend/restore does not touch `CharacterState.channelDivinity` / `wardingFlare`. Live compatibility is unchanged.

**Light Domain.** Bonus cantrip *light* (`grantedCantrips`, does not use the cantrip table), domain spells as `alwaysPreparedSpells` (same ids/levels as existing `LIGHT_DOMAIN_UNLOCKS`), Warding Flare, Radiance of the Dawn, Improved Flare, Potent Spellcasting, Corona of Light.

**Choices.** Divine Domain is the existing subclass choice (`selectSubclass`). Required at level 1. Unknown ids refused. Unimplemented PHB domains may be stored; they grant no Light features and no domain spells.

---

## 3. Rules fully supported (engine math / data)

- Levels 1–20 progression rows, feature unlocks, ASI events (no Epic Boon).
- 2014 full-caster slot maximums (match live `clericSpellSlotsForLevel`).
- Cantrip table 3/4/5 (match live `clericCantripsKnown`).
- Prepared cap = Wis mod + Cleric level, minimum 1 (match live `preparedSpellLimit` on a 2014 Cleric sheet).
- Channel Divinity uses 0 / 1 / 2 / 3 by level (match live `channelDivinityMax`).
- Warding Flare max from Wisdom (match live `wardingFlareMax`).
- Destroy Undead CR thresholds (match live `destroyUndeadCr`).
- Light Domain spell unlocks at 1/3/5/7/9.
- Resource recharge: Channel short+long; Flare long only.
- Ruleset isolation: 2024 subject + 2014 production definition fails `matchEngineSubject`.
- Feature descriptions present for eventual Features-screen use.
- `engineReadiness` succeeds; incomplete/mismatched definitions still fail.

---

## 4. Remaining limitations (documented, not faked)

- **Not connected to live UI**, level-up, or rest. Screens still use `progression.ts` / dedicated Channel and Flare.
- **Other Divine Domains** are names only. Selecting Life Domain does not invent Life features.
- **Skill proficiencies** stay on `skillProficiency`. Not a second engine choice (would duplicate the sheet and block Adrik-shaped apply).
- **Mechanic handlers** are still registration-only (`cantrip-damage-ability-mod`, `destroy-undead`, `divine-intervention`, armour/weapon grants). No combat automation.
- **Divine Intervention** is described; the engine does not roll percentile dice.
- **Spell-level vs slot gating** for the prepared list is not enforced (same as live helpers).
- **Ritual tags** on individual spells live in library JSON, not in the engine.
- **`selectPrepared` still does not exist.** Preparation *policy* is on the definition; the live `togglePrepared` path is untouched.
- **Bonus cantrip vs live known list.** Engine `grantedCantripIds` excludes *light* from the table cap. Adrik’s live `knownCantripIds` still include `light` — live behaviour unchanged.
- **Two resource homes until integration.** Production uses `classResourceUsage`; live Adrik uses dedicated fields. That is intentional for this milestone.
- **2014 Cleric catalog `implemented: true`** still means live `progression.ts` automation, not “engine wired.”
- No 2024 Cleric, no multiclass, no Hill Dwarf HP in the engine.

---

## 5. Test coverage and results

`src/logic/classEngine/production/cleric2014.test.ts` plus existing engine and live Adrik tests.

| Area | Covered |
| --- | --- |
| Registry vs fixtures | `engineDefinitionFor` returns `CLERIC_2014` only; 2024 Cleric null; fixtures excluded |
| Cleric 1–20 | slots, cantrips, prepared cap, Channel max, Destroy Undead CR vs live helpers |
| Light Domain 1–20 | feature unlocks, domain spells, granted *light*, Flare max vs Wisdom |
| Resources | used in `classResourceUsage`; dedicated fields unchanged; short vs long recharge |
| Choices | pending subclass, unknown domain refused, unimplemented domain stores without Light grants |
| Isolation | 2014 production vs 2024 fixture / 2024 ruleset |
| Live path | Adrik cap 9, slots 4/3/2→6, Channel/Flare dedicated, rest, `DATA_VERSION` 3 |

**Checks (17 Dec 2026):** `npm test` **256/256**, `npm run lint` pass, `npm run build` pass. Native APK was not rebuilt.

---

## 6. Live implementation remains untouched

- No edits to `progression.ts`, `resources.ts`, `spellbook.ts`, `calculations.ts` Cleric helpers, screens, `useCharacter`, `createDefaultAdrik`, `looksLikeAdrik`, dedicated Channel/Flare, storage, backup, or `DATA_VERSION`.
- Screens and hooks still do not import `classEngine`.
- Spending production resources on an Adrik-shaped sheet writes `classResourceUsage` and leaves `channelDivinity` / `wardingFlare` as they were.
- Adrik-table was not modified.

---

## 7. What must happen before live integration

1. Review this definition (especially unimplemented domains, skill-choice limitation, and separate resource ids).
2. 2.4D plumbing with a **temporary** `live-helpers` shim (2.4D-A / 2.4D-B): do not make `legacy-cleric-2014` permanent.
3. Sequential state composition (2.4D-A1) when rest or level-up calls the engine.
4. Map Features/Combat pips to `listClassResources` **without** writing dedicated fields until an explicit migration.
5. Ungate Spells on `spellcastingView` only for `engine` automation, using these descriptions and always-prepared / granted-cantrip lists.
6. Do **not** delete live Cleric helpers or Adrik recovery until dual-run tests and a restore of a complete JSON backup pass (2.4D-B stages R3–R6).
7. Do not fill 2024 Cleric in that wiring slice.

---

*End of Milestone 2.4D-C. Live app behaviour is unchanged. Engine now has a real, tested 2014 Cleric + Light Domain production definition.*
