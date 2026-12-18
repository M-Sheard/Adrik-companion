import { useMemo, useState } from 'react'
import { SpellDetail } from '../components/SpellDetail.tsx'
import { BigButton, Field, Modal, Panel, Pip, TextArea, TextInput } from '../components/ui.tsx'
import {
  SRD_ATTRIBUTION,
  allClassListSpells,
  allLibrarySpells,
  emptyLibrarySpell,
  isDomainSpellId,
  resolveSpell,
} from '../data/spellLibrary.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { preparedSpellLimit } from '../logic/calculations.ts'
import { remainingSlots } from '../logic/resources.ts'
import {
  cantripSelectionAvailability,
  engineSpellcastingView,
  knownSpellSelectionAvailability,
  spellPreparationAvailability,
} from '../logic/classAutomation.ts'
import { isLightDomain } from '../logic/identity.ts'
import { cantripCount, cantripLimit, domainSpells, preparedCount } from '../logic/spellbook.ts'
import type { LibrarySpell } from '../types.ts'
import { ABILITY_LABELS, SPELL_SLOT_LEVELS } from '../types.ts'

type LevelFilter = 'all' | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
type FlagFilter = 'all' | 'yes' | 'no'

export function SpellsScreen({ store }: { store: CharacterStore }) {
  const { state, ruleset, rulesetLabel, rulesetLimitation } = store
  const [query, setQuery] = useState('')
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all')
  const [preparedFilter, setPreparedFilter] = useState<FlagFilter>('all')
  const [concentrationFilter, setConcentrationFilter] = useState<FlagFilter>('all')
  const [ritualFilter, setRitualFilter] = useState<FlagFilter>('all')
  const [castingFilter, setCastingFilter] = useState('all')
  const [open, setOpen] = useState<LibrarySpell | null>(null)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState(() => emptyLibrarySpell({ id: crypto.randomUUID(), name: '' }))
  const [prepareMessage, setPrepareMessage] = useState<string | null>(null)

  const engineView = engineSpellcastingView(state, ruleset)
  const caster = engineView?.kind === 'caster' ? engineView : null
  const isKnownCaster = caster?.collection.kind === 'known'
  const isSpellbookCaster = caster?.collection.kind === 'spellbook'
  const used = isKnownCaster
    ? (caster?.ordinaryKnownCount ?? 0)
    : caster
      ? caster.ordinaryPreparedCount
      : preparedCount(state)
  const limit = isKnownCaster
    ? (caster?.ordinaryKnownLimit ?? 0)
    : (caster?.preparedLimit ?? preparedSpellLimit(state, ruleset))
  const grantedCantrips = useMemo(() => new Set(caster?.grantedCantripIds ?? []), [caster?.grantedCantripIds])
  const cantripsUsed = caster
    ? (state.knownCantripIds ?? []).filter((id) => !grantedCantrips.has(id)).length
    : cantripCount(state)
  const cantripMax = caster?.cantripLimit ?? cantripLimit(state, ruleset)
  const library = allLibrarySpells(state, caster?.listId)
  const domainIds = useMemo(
    () => caster?.alwaysPreparedIds ?? domainSpells(state, ruleset).map((spell) => spell.id),
    [caster?.alwaysPreparedIds, state, ruleset],
  )
  const domain = domainIds
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => Boolean(spell))
  const prepared = (caster ? caster.ordinaryPreparedIds : state.preparedSpellIds)
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => spell != null && !domainIds.includes(spell.id) && spell.level > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
  const knownSpells = (caster?.ordinaryKnownIds ?? [])
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => spell != null && spell.level > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
  const secretSpells = (caster?.magicalSecretsIds ?? [])
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => Boolean(spell))
    .sort((a, b) => a.name.localeCompare(b.name))
  const secretPicker = useMemo(() => {
    if (!caster || caster.magicalSecretsLimit <= 0) return []
    const custom = state.customLibrarySpells ?? []
    const seen = new Set<string>()
    const out: LibrarySpell[] = []
    for (const spell of [...allClassListSpells(), ...custom]) {
      if (seen.has(spell.id)) continue
      seen.add(spell.id)
      out.push(spell)
    }
    return out.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
  }, [caster, state.customLibrarySpells])
  const knownCantripSet = useMemo(
    () => new Set([...(state.knownCantripIds ?? []), ...(caster?.grantedCantripIds ?? [])]),
    [state.knownCantripIds, caster?.grantedCantripIds],
  )
  const cantripsKnown = [...knownCantripSet]
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is LibrarySpell => spell != null && spell.level === 0)
    .sort((a, b) => a.name.localeCompare(b.name))

  const castingTimes = useMemo(() => {
    const set = new Set(library.map((s) => s.castingTime).filter(Boolean))
    return ['all', ...[...set].sort()]
  }, [library])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return library
      .filter((spell) => {
        if (isDomainSpellId(spell.id) || domainIds.includes(spell.id)) return false
        if (levelFilter !== 'all' && spell.level !== levelFilter) return false
        if (q && !`${spell.name} ${spell.description}`.toLowerCase().includes(q)) return false
        if (concentrationFilter === 'yes' && !spell.concentration) return false
        if (concentrationFilter === 'no' && spell.concentration) return false
        if (ritualFilter === 'yes' && !spell.ritual) return false
        if (ritualFilter === 'no' && spell.ritual) return false
        if (castingFilter !== 'all' && spell.castingTime !== castingFilter) return false
        const isPrep = state.preparedSpellIds.includes(spell.id)
        const isKnown = (state.knownSpellIds ?? []).includes(spell.id) || (state.magicalSecretsIds ?? []).includes(spell.id)
        const isCantripKnown = knownCantripSet.has(spell.id)
        if (preparedFilter === 'yes' && !(isPrep || isKnown || isCantripKnown)) return false
        if (preparedFilter === 'no' && (isPrep || isKnown || isCantripKnown)) return false
        return true
      })
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
  }, [library, query, levelFilter, concentrationFilter, ritualFilter, castingFilter, preparedFilter, state.preparedSpellIds, state.knownSpellIds, state.magicalSecretsIds, knownCantripSet, domainIds])

  const isCaster = Boolean(caster)
  const showCantrips = Boolean(caster && caster.cantrips !== 'none')
  const lightDomain = domain.length > 0 || isLightDomain(state, ruleset)
  const abilityLabel = caster ? ABILITY_LABELS[caster.ability] : 'Wisdom'
  const listLabel = caster?.listId ? `${caster.listId} list` : 'class list'
  const preparation = spellPreparationAvailability(state, ruleset)
  const canChangePrepared = !isKnownCaster && preparation !== 'closed'
  const cantripSelection = cantripSelectionAvailability(state, ruleset)
  const canChangeCantrips = cantripSelection !== 'closed'
  const knownSelection = knownSpellSelectionAvailability(state, ruleset)
  const canChangeKnown = isKnownCaster

  const grouped = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => ({
    level,
    title: level === 0 ? 'Cantrips' : `Level ${level}`,
    spells: filtered.filter((s) => s.level === level),
  }))

  function quickPrepare(spell: LibrarySpell) {
    if (spell.level === 0) {
      const result = store.toggleCantrip(spell.id)
      setPrepareMessage(result.ok ? null : result.reason)
      return
    }
    if (isKnownCaster) {
      const result = store.toggleKnownSpell(spell.id)
      setPrepareMessage(result.ok ? null : result.reason)
      return
    }
    if (isSpellbookCaster && !(state.spellbookIds ?? []).includes(spell.id)) {
      const result = store.toggleSpellbookSpell(spell.id)
      setPrepareMessage(result.ok ? null : result.reason)
      return
    }
    const result = store.togglePrepared(spell.id)
    setPrepareMessage(result.ok ? null : result.reason)
  }

  function quickSecret(spell: LibrarySpell) {
    const result = store.toggleMagicalSecret(spell.id)
    setPrepareMessage(result.ok ? null : result.reason)
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl">Spellbook</h1>
        <p className="text-[var(--muted)]">
          {isCaster
            ? `${rulesetLabel} ${listLabel} · ${abilityLabel} spellcasting`
            : `Spells for this character only · ${rulesetLabel}`}
        </p>
      </header>
      {rulesetLimitation ? (
        <Panel>
          <p className="text-sm">{rulesetLimitation} Spell text is from the 2014 SRD until 2024 lists are loaded.</p>
        </Panel>
      ) : null}

      {isCaster ? (
      <Panel>
        <p className="font-[Palatino,Georgia,serif] text-2xl">
          {isKnownCaster ? 'Known spells' : isSpellbookCaster ? 'Prepared from the spellbook' : 'Prepared spells'}: {used} / {limit ?? 0}
        </p>
        <p className="text-sm">
          {showCantrips ? `Cantrips: ${cantripsUsed} / ${cantripMax}. ` : 'This class has no cantrips. '}
          {isKnownCaster && caster && caster.magicalSecretsLimit > 0
            ? ` Magical Secrets: ${caster.magicalSecretsIds.length} / ${caster.magicalSecretsLimit}.`
            : ''}
          {caster && !isKnownCaster
            ? ' Always-prepared subclass spells and granted bonus cantrips do not count against these limits.'
            : lightDomain
              ? ' Light Domain spells are always prepared and do not count.'
              : ''}
        </p>
        {caster ? (
          <p className="mt-1 text-sm panel-muted">
            Spell save DC {caster.saveDc} · spell attack {caster.spellAttack >= 0 ? '+' : ''}
            {caster.spellAttack}. {isKnownCaster ? 'Learning a spell does not spend a slot.' : isSpellbookCaster ? 'The spellbook is not a known-spell list. Prepare from the book; finding a spell does not inscribe it.' : 'Preparation does not spend a slot.'}
          </p>
        ) : null}
        {preparation === 'open' ? (
          <div className="mt-3 space-y-2">
            <p className="text-sm">
              You may replace your full prepared list now. Always-prepared subclass spells stay prepared and do not count.
              Tap Finish preparing when the list is ready.
            </p>
            <BigButton
              tone="gold"
              onClick={() => {
                store.finishSpellPreparation()
                setPrepareMessage(null)
              }}
            >
              Finish preparing
            </BigButton>
          </div>
        ) : null}
        {preparation === 'closed' ? (
          <p className="mt-2 text-sm">Prepared spells are locked until you finish a long rest.</p>
        ) : null}
        {showCantrips && cantripSelection === 'open' ? (
          <div className="mt-3 space-y-2">
            <p className="text-sm">
              Choose your starting cantrips now. Granted bonus cantrips do not use a slot and cannot be dropped. Tap
              Finish choosing cantrips when the list is ready.{' '}
              {caster?.replaceCantripOnLevelUp
                ? 'After that you may replace one ordinary cantrip when you gain a class level.'
                : 'This class does not replace cantrips when gaining a level.'}
            </p>
            <BigButton
              tone="gold"
              onClick={() => {
                store.finishCantripSelection()
                setPrepareMessage(null)
              }}
            >
              Finish choosing cantrips
            </BigButton>
          </div>
        ) : null}
        {showCantrips && cantripSelection === 'closed' ? (
          <p className="mt-2 text-sm">
            {caster?.replaceCantripOnLevelUp
              ? 'Ordinary cantrips are locked. You may replace one when you gain a class level.'
              : 'Ordinary cantrips are locked. This class does not replace cantrips when gaining a level.'}
          </p>
        ) : null}
        {isSpellbookCaster ? (
          <p className="mt-2 text-sm">
            Spellbook: {(state.spellbookIds ?? []).length} of {6 + 2 * (Math.max(1, state.identity.level) - 1)} for this
            Wizard level. Found, not yet copied: {(state.wizardFoundSpellIds ?? []).length}.
          </p>
        ) : null}
        {isKnownCaster && knownSelection === 'open' ? (
          <div className="mt-3 space-y-2">
            <p className="text-sm">
              You may add or drop known spells within the class limit now. After you finish, you can still fill new
              slots when a class level grants them, and you may replace one known spell when you gain a class level.
            </p>
            <BigButton
              tone="gold"
              onClick={() => {
                store.finishKnownSpellSelection()
                setPrepareMessage(null)
              }}
            >
              Finish choosing known spells
            </BigButton>
          </div>
        ) : null}
        {isKnownCaster && knownSelection === 'closed' ? (
          <p className="mt-2 text-sm">
            Known spells can still be filled up to the class limit. Replacing a spell you already know waits until you
            gain a class level.
          </p>
        ) : null}
        {prepareMessage ? <p className="mt-2 rounded-lg border border-[#c44532] p-2 text-sm">{prepareMessage}</p> : null}
      </Panel>
      ) : (
        <Panel>
          <p className="text-sm">
            This sheet is not an automated spellcaster. Add a custom spell below if this character has any.
          </p>
          {prepareMessage ? <p className="mt-2 rounded-lg border border-[#c44532] p-2 text-sm">{prepareMessage}</p> : null}
        </Panel>
      )}

      {isCaster ? (
      <Panel>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Spell slots</p>
        <p className="mb-3 text-sm panel-muted">Preparing a spell does not spend a slot. Tap a pip to spend or restore.</p>
        {SPELL_SLOT_LEVELS.filter((level) => state.spellSlots[level].max > 0).map((level) => {
          const row = state.spellSlots[level]
          const remaining = remainingSlots(state.spellSlots, level)
          return (
            <div key={level} className="mb-3">
              <div className="mb-1 flex justify-between text-sm">
                <span>Level {level}</span>
                <span>
                  {remaining} left · {row.used} used · {row.max} max
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: row.max }, (_, i) => {
                  const filled = i < remaining
                  return (
                    <Pip
                      key={i}
                      filled={filled}
                      label={filled ? `Spend a level ${level} slot` : `Restore a level ${level} slot`}
                      onClick={() => {
                        if (filled) store.spendSlot(level)
                        else store.restoreSlot(level)
                      }}
                    />
                  )
                })}
              </div>
            </div>
          )
        })}
      </Panel>
      ) : null}

      {isSpellbookCaster ? (
      <SpellGroup
        title="Spellbook"
        hint="Ordinary prepared spells come from this list. Finding a spell does not inscribe it. These are not known spells."
        spells={(state.spellbookIds ?? [])
          .map((id) => resolveSpell(state, id))
          .filter((spell): spell is LibrarySpell => spell != null && spell.level > 0)
          .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))}
        store={store}
        onOpen={setOpen}
        onToggle={(spell) => {
          const result = store.toggleSpellbookSpell(spell.id)
          setPrepareMessage(result.ok ? null : result.reason)
        }}
        allowPreparedChanges
        knownList
        empty="The spellbook is empty. Add six 1st-level wizard spells at 1st level."
      />
      ) : null}

      {isSpellbookCaster && (state.wizardFoundSpellIds ?? []).length ? (
      <SpellGroup
        title="Found, not yet copied"
        hint="These spells are found but not in the book. Inscribe them to copy (Savant halves gold and time for your school — confirm at the table)."
        spells={(state.wizardFoundSpellIds ?? [])
          .map((id) => resolveSpell(state, id))
          .filter((spell): spell is LibrarySpell => Boolean(spell))
          .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))}
        store={store}
        onOpen={setOpen}
        onToggle={(spell) => {
          const result = store.inscribeFoundSpell(spell.id)
          setPrepareMessage(result.ok ? null : result.reason)
        }}
        allowPreparedChanges
        knownList
        empty="No found spells waiting to be copied."
      />
      ) : null}

      {isCaster && !isKnownCaster ? (
      <SpellGroup
        title="Prepared spells"
        hint={
          canChangePrepared
            ? 'Pinned until you unprepare them. These use ordinary spell slots.'
            : 'Locked until you finish a long rest. These use ordinary spell slots.'
        }
        spells={prepared}
        store={store}
        onOpen={setOpen}
        onToggle={quickPrepare}
        allowPreparedChanges={canChangePrepared}
        empty="None prepared yet. Choose from the library below."
      />
      ) : null}

      {isKnownCaster ? (
      <SpellGroup
        title="Known spells"
        hint="These are independent of prepared lists. Casting still uses a spell slot."
        spells={knownSpells}
        store={store}
        onOpen={setOpen}
        onToggle={quickPrepare}
        allowPreparedChanges={canChangeKnown}
        knownList
        empty="No known spells yet. Choose from the class list below."
      />
      ) : null}

      {isKnownCaster && caster && caster.magicalSecretsLimit > 0 ? (
      <SpellGroup
        title="Magical Secrets"
        hint="Chosen from any class list. Independent of the ordinary known-spell list."
        spells={secretSpells}
        store={store}
        onOpen={setOpen}
        onToggle={quickSecret}
        allowPreparedChanges
        knownList
        empty="No Magical Secrets chosen yet."
      />
      ) : null}

      {domain.length ? (
      <SpellGroup
        title={lightDomain ? 'Always prepared · Light Domain' : 'Always prepared'}
        hint="These cannot be removed and never use ordinary preparation slots."
        spells={domain}
        store={store}
        onOpen={setOpen}
        domain
        empty="No domain spells unlocked."
      />
      ) : null}

      {showCantrips ? (
          <SpellGroup
            title="Known cantrips"
            hint="Do not use spell slots or preparation slots. Granted bonus cantrips do not use the ordinary cantrip limit."
            spells={cantripsKnown}
            store={store}
            onOpen={setOpen}
            onToggle={quickPrepare}
            allowCantripChanges={canChangeCantrips}
            grantedIds={caster?.grantedCantripIds ?? []}
            empty="No cantrips chosen."
          />
      ) : null}

      {isCaster ? (
      <>
      <Panel>
        <h2 className="text-2xl">Filters</h2>
        <TextInput value={query} onChange={setQuery} placeholder="Search spell name" />
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <label>
            Spell level
            <select
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
              value={String(levelFilter)}
              onChange={(e) => setLevelFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as LevelFilter))}
            >
              <option value="all">All levels</option>
              <option value="0">Cantrips</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  Level {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Prepared
            <select
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
              value={preparedFilter}
              onChange={(e) => setPreparedFilter(e.target.value as FlagFilter)}
            >
              <option value="all">Any</option>
              <option value="yes">Prepared / known</option>
              <option value="no">Not prepared</option>
            </select>
          </label>
          <label>
            Concentration
            <select
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
              value={concentrationFilter}
              onChange={(e) => setConcentrationFilter(e.target.value as FlagFilter)}
            >
              <option value="all">Any</option>
              <option value="yes">Concentration</option>
              <option value="no">Not concentration</option>
            </select>
          </label>
          <label>
            Ritual
            <select
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
              value={ritualFilter}
              onChange={(e) => setRitualFilter(e.target.value as FlagFilter)}
            >
              <option value="all">Any</option>
              <option value="yes">Ritual</option>
              <option value="no">Not ritual</option>
            </select>
          </label>
        </div>
        <label className="mt-2 block text-sm">
          Casting time
          <select
            className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc]"
            value={castingFilter}
            onChange={(e) => setCastingFilter(e.target.value)}
          >
            {castingTimes.map((time) => (
              <option key={time} value={time}>
                {time === 'all' ? 'Any casting time' : time}
              </option>
            ))}
          </select>
        </label>
      </Panel>

      {grouped.map((group) =>
        group.spells.length ? (
          <SpellGroup
            key={group.level}
            title={group.title}
            hint={group.level === 0 ? 'Choose up to the cantrip limit.' : group.level > 3 ? 'Listed for reference and future levels. You can still prepare only spells you can currently use.' : ''}
            spells={group.spells}
            store={store}
            onOpen={setOpen}
            onToggle={quickPrepare}
            allowPreparedChanges={isKnownCaster ? canChangeKnown : canChangePrepared}
            allowCantripChanges={canChangeCantrips}
            knownList={isKnownCaster}
            grantedIds={group.level === 0 ? (caster?.grantedCantripIds ?? []) : undefined}
          />
        ) : null,
      )}

      {filtered.length === 0 ? <p className="text-sm text-[var(--muted)]">No spells match these filters.</p> : null}

      {isKnownCaster && caster && caster.magicalSecretsLimit > 0 ? (
        <Panel>
          <h2 className="text-2xl">Magical Secrets catalogue</h2>
          <p className="text-sm panel-muted">
            Pick from any class list, including cantrips, up to a level you can cast. {caster.magicalSecretsIds.length} /{' '}
            {caster.magicalSecretsLimit} chosen. Use the search box above to find spells from other class lists.
          </p>
          <div className="mt-3 space-y-2">
            {(query.trim()
              ? secretPicker.filter((spell) => spell.name.toLowerCase().includes(query.trim().toLowerCase()))
              : secretSpells
            ).map((spell) => {
              const selected = (state.magicalSecretsIds ?? []).includes(spell.id)
              return (
                <div key={`secret-${spell.id}`} className="panel flex items-stretch gap-2 p-0">
                  <button type="button" onClick={() => setOpen(spell)} className="min-h-14 flex-1 px-4 py-3 text-left">
                    <span className="block font-[Palatino,Georgia,serif] text-lg">{spell.name}</span>
                    <span className="text-sm panel-muted">
                      {spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}
                      {spell.school ? ` · ${spell.school}` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => quickSecret(spell)}
                    className="min-w-24 px-3 text-sm font-semibold"
                  >
                    {selected ? 'Drop' : 'Learn'}
                  </button>
                </div>
              )
            })}
          </div>
        </Panel>
      ) : null}
      </>
      ) : null}

      <BigButton
        tone="ink"
        onClick={() => {
          setDraft(emptyLibrarySpell({ id: crypto.randomUUID(), name: '' }))
          setAdding(true)
        }}
      >
        Add a spell not in the SRD list
      </BigButton>
      {isCaster ? <p className="text-xs text-[var(--muted)]">{SRD_ATTRIBUTION}</p> : null}

      {state.spells.some((s) => s.kind === 'other') ? (
        <Panel>
          <h2 className="text-2xl">Historical notes</h2>
          <p className="text-sm panel-muted">Spells used earlier. Not a current prepared list.</p>
          {state.spells
            .filter((s) => s.kind === 'other')
            .map((s) => (
              <p key={s.id} className="mt-2 text-sm">
                <strong>{s.name}</strong> (level {s.level}). {s.notes}
              </p>
            ))}
        </Panel>
      ) : null}

      {open ? <SpellDetail spell={open} store={store} onClose={() => setOpen(null)} /> : null}

      {adding ? (
        <Modal title="Manual spell" onClose={() => setAdding(false)}>
          <div className="space-y-3">
            <Field label="Name">
              <TextInput value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
            </Field>
            <Field label="Level (0 = cantrip)">
              <TextInput type="number" value={draft.level} onChange={(v) => setDraft({ ...draft, level: Number(v) || 0 })} />
            </Field>
            <Field label="School">
              <TextInput value={draft.school} onChange={(school) => setDraft({ ...draft, school })} />
            </Field>
            <Field label="Casting time">
              <TextInput value={draft.castingTime} onChange={(castingTime) => setDraft({ ...draft, castingTime })} />
            </Field>
            <Field label="Range">
              <TextInput value={draft.range} onChange={(range) => setDraft({ ...draft, range })} />
            </Field>
            <Field label="Duration">
              <TextInput value={draft.duration} onChange={(duration) => setDraft({ ...draft, duration })} />
            </Field>
            <Field label="Description (only what you know)">
              <TextArea value={draft.description} onChange={(description) => setDraft({ ...draft, description })} />
            </Field>
            <Field label="At higher levels">
              <TextArea value={draft.higherLevel} onChange={(higherLevel) => setDraft({ ...draft, higherLevel })} rows={3} />
            </Field>
            <BigButton
              onClick={() => {
                if (!draft.name.trim()) return
                store.addCustomLibrarySpell(draft)
                setAdding(false)
              }}
            >
              Save to library
            </BigButton>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}

function SpellGroup({
  title,
  hint,
  spells,
  store,
  onOpen,
  onToggle,
  domain,
  grantedIds,
  empty,
  allowPreparedChanges = true,
  allowCantripChanges = true,
  knownList = false,
}: {
  title: string
  hint: string
  spells: LibrarySpell[]
  store: CharacterStore
  onOpen: (spell: LibrarySpell) => void
  onToggle?: (spell: LibrarySpell) => void
  domain?: boolean
  grantedIds?: string[]
  empty?: string
  allowPreparedChanges?: boolean
  allowCantripChanges?: boolean
  knownList?: boolean
}) {
  const { state } = store
  const granted = new Set(grantedIds ?? [])
  return (
    <div className="space-y-2">
      <h2 className="text-2xl">{title}</h2>
      {hint ? <p className="text-sm text-[var(--muted)]">{hint}</p> : null}
      {spells.length === 0 && empty ? <p className="text-sm text-[var(--muted)]">{empty}</p> : null}
      {spells.map((spell) => {
        const prepared =
          state.preparedSpellIds.includes(spell.id) ||
          (state.knownSpellIds ?? []).includes(spell.id) ||
          (state.magicalSecretsIds ?? []).includes(spell.id)
        const known = state.knownCantripIds.includes(spell.id) || granted.has(spell.id)
        const alwaysGranted = granted.has(spell.id)
        return (
          <div key={spell.id} className="panel flex items-stretch gap-2 p-0">
            <button type="button" onClick={() => onOpen(spell)} className="min-h-14 flex-1 px-4 py-3 text-left">
              <span className="block font-[Palatino,Georgia,serif] text-lg">{spell.name}</span>
              <span className="text-sm panel-muted">
                {spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}
                {spell.school ? ` · ${spell.school}` : ''}
                {spell.concentration ? ' · C' : ''}
                {spell.ritual ? ' · R' : ''}
                {domain ? ' · Domain' : ''}
                {alwaysGranted ? ' · Granted' : ''}
              </span>
            </button>
            {domain || alwaysGranted ? (
              <span className="flex items-center px-3 text-xs uppercase tracking-wide panel-muted">Always</span>
            ) : spell.level > 0 && !allowPreparedChanges ? (
              <span className="flex items-center px-3 text-xs uppercase tracking-wide panel-muted">
                {prepared ? (knownList ? 'Known' : 'Prepared') : 'Locked'}
              </span>
            ) : spell.level === 0 && !allowCantripChanges ? (
              <span className="flex items-center px-3 text-xs uppercase tracking-wide panel-muted">
                {known ? 'Known' : 'Locked'}
              </span>
            ) : onToggle ? (
              <button
                type="button"
                onClick={() => onToggle(spell)}
                className={`min-h-14 min-w-24 px-3 text-sm font-semibold ${
                  prepared || known ? 'bg-[#d4b45a] text-[#24190f]' : 'text-[#6a563d]'
                }`}
              >
                {spell.level === 0
                  ? known
                    ? 'Known'
                    : 'Choose'
                  : knownList
                    ? prepared
                      ? 'Known'
                      : 'Learn'
                    : prepared
                      ? 'Prepared'
                      : 'Prepare'}
              </button>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
