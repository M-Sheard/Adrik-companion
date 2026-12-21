import { useMemo, useState } from 'react'
import { LayoutSection } from '../components/LayoutSection.tsx'
import { SpellDetail } from '../components/SpellDetail.tsx'
import { inscriptionHint } from '../components/WizardSchoolControls.tsx'
import { BigButton, Field, Modal, Panel, Pip, TextArea, TextInput } from '../components/ui.tsx'
import { signatureSpellIds, spellMasteryIds, wizardCastModesFor } from '../logic/classEngine/wizardCasting.ts'
import {
  SRD_ATTRIBUTION,
  allClassListSpells,
  allLibrarySpells,
  emptyLibrarySpell,
  resolveSpell,
} from '../data/spellLibrary.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { effectiveAbilityMod, effectiveProficiency, preparedSpellLimit } from '../logic/calculations.ts'
import { markRacialSpellUsed, racialSpellUsesRemaining } from '../logic/racialSpellUses.ts'
import { remainingSlots } from '../logic/resources.ts'
import {
  bookOfAncientSecretsSpellIds,
  bookRitualTranscriptionCost,
  eligibleBookRituals,
  hasBookOfAncientSecrets,
  inscribeBookOfAncientSecretsRitual,
  maxBookRitualSpellLevel,
  removeBookOfAncientSecretsRitual,
} from '../logic/classEngine/bookOfAncientSecrets.ts'
import { createdUnusedSlots } from '../logic/classEngine/sorcererFont.ts'
import {
  cantripSelectionAvailability,
  engineSpellcastingView,
  knownSpellSelectionAvailability,
  spellPreparationAvailability,
} from '../logic/classAutomation.ts'
import { isLightDomain } from '../logic/identity.ts'
import { wizardSpellbookTargetAt } from '../logic/classEngine/index.ts'
import {
  heldSpellIds,
  magicalSecretOffered,
  permittedSpellLevelFromView,
  spellChoiceOffered,
  spellShownInOrdinaryCatalogue,
} from '../logic/spellChoiceEligibility.ts'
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
  const [inscribeId, setInscribeId] = useState<string | null>(null)
  const [bookRitualPick, setBookRitualPick] = useState('')
  const [bookMessage, setBookMessage] = useState<string | null>(null)
  const [castSlot, setCastSlot] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9>(1)

  const engineView = engineSpellcastingView(state, ruleset)
  const caster = engineView?.kind === 'caster' ? engineView : null
  const grantedCantripIds = useMemo(
    () => engineView?.grantedCantripIds ?? [],
    [engineView?.grantedCantripIds],
  )
  const isKnownCaster = caster?.collection.kind === 'known'
  const isSpellbookCaster = caster?.collection.kind === 'spellbook'
  const used = isKnownCaster
    ? (caster?.ordinaryKnownCount ?? 0)
    : caster
      ? caster.ordinaryPreparedCount
      : preparedCount(state, ruleset)
  const limit = isKnownCaster
    ? (caster?.ordinaryKnownLimit ?? 0)
    : (caster?.preparedLimit ?? preparedSpellLimit(state, ruleset))
  const grantedCantrips = useMemo(() => new Set(grantedCantripIds), [grantedCantripIds])
  const cantripsUsed = caster
    ? (state.knownCantripIds ?? []).filter((id) => !grantedCantrips.has(id)).length
    : cantripCount(state)
  const cantripMax = caster?.cantripLimit ?? cantripLimit(state, ruleset)
  const library = useMemo(() => {
    const base = allLibrarySpells(state, caster?.listId)
    const extra = (caster?.extraListSpellIds ?? [])
      .map((id) => resolveSpell(state, id))
      .filter((spell): spell is LibrarySpell => Boolean(spell))
    const seen = new Set(base.map((spell) => spell.id))
    return [...base, ...extra.filter((spell) => !seen.has(spell.id))]
  }, [state, caster?.listId, caster?.extraListSpellIds])
  const racialCantripIds = state.racialGrantedCantripIds ?? []
  const racialSpellGrants = state.racialSpellGrants ?? []
  const racialSpellSaveDc = state.racialSpellcastingAbility
    ? 8 + effectiveProficiency(state) + effectiveAbilityMod(state, state.racialSpellcastingAbility)
    : null
  const racialSpellAttack = state.racialSpellcastingAbility
    ? effectiveProficiency(state) + effectiveAbilityMod(state, state.racialSpellcastingAbility)
    : null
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
  const permittedSpellLevel = permittedSpellLevelFromView(caster)
  const heldIds = useMemo(() => heldSpellIds(state), [state])
  const secretPicker = useMemo(() => {
    if (!caster || caster.magicalSecretsLimit <= 0) return []
    const custom = state.customLibrarySpells ?? []
    const seen = new Set<string>()
    const out: LibrarySpell[] = []
    const selected = new Set(caster.magicalSecretsIds)
    for (const spell of [...allClassListSpells(), ...custom]) {
      if (seen.has(spell.id)) continue
      if (!magicalSecretOffered(spell, permittedSpellLevel, selected.has(spell.id))) continue
      seen.add(spell.id)
      out.push(spell)
    }
    return out.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
  }, [caster, state.customLibrarySpells, permittedSpellLevel])
  const knownCantripSet = useMemo(
    () => new Set([...(state.knownCantripIds ?? []), ...grantedCantripIds]),
    [state.knownCantripIds, grantedCantripIds],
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
        if (!spellShownInOrdinaryCatalogue(spell.id, domainIds)) return false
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
        if (
          caster &&
          !spellChoiceOffered(spell, permittedSpellLevel, heldIds.has(spell.id) || isPrep || isKnown || isCantripKnown)
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
  }, [library, query, levelFilter, concentrationFilter, ritualFilter, castingFilter, preparedFilter, state.preparedSpellIds, state.knownSpellIds, state.magicalSecretsIds, knownCantripSet, domainIds, caster, permittedSpellLevel, heldIds])

  const isCaster = Boolean(caster)
  const showCantrips = Boolean(caster && caster.cantrips !== 'none')
  const lightDomain = isLightDomain(state, ruleset)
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
      const result = store.toggleFoundSpell(spell.id)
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
    <div className="flex flex-col gap-4">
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

      {(racialCantripIds.length > 0 || racialSpellGrants.length > 0) ? (
        <LayoutSection store={store} tab="spells" id="racialMagic">
          <Panel>
            <h2 className="text-xl font-semibold">Racial Magic</h2>
            {state.racialSpellcastingAbility ? (
              <p className="mt-1 text-sm panel-muted">
                Spellcasting ability: {ABILITY_LABELS[state.racialSpellcastingAbility]}
                {racialSpellSaveDc != null ? ' · Spell save DC ' + racialSpellSaveDc : ''}
                {racialSpellAttack != null ? ' · Spell attack ' + (racialSpellAttack >= 0 ? '+' : '') + racialSpellAttack : ''}
              </p>
            ) : null}
            {racialCantripIds.length ? (
              <div className="mt-3">
                <h3 className="font-semibold">Racial cantrips</h3>
                <ul className="mt-1 space-y-1 text-sm">
                  {racialCantripIds.map((id) => (
                    <li key={id}>{resolveSpell(state, id)?.name ?? id.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {racialSpellGrants.length ? (
              <div className="mt-3 space-y-3">
                <h3 className="font-semibold">Level-gated racial spells</h3>
                {racialSpellGrants.map((grant) => {
                  const spell = resolveSpell(state, grant.spellId)
                  const available = state.identity.level >= grant.minimumLevel
                  const remaining = racialSpellUsesRemaining(state, grant.spellId)
                  const used = grant.usesPerLongRest - remaining
                  return (
                    <div key={grant.spellId} className="border-t border-[var(--line)] pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>{spell?.name ?? grant.spellId.split('-').map((part) => part[0]!.toUpperCase() + part.slice(1)).join(' ')}</strong>
                        <span className="text-xs panel-muted">
                          {available ? 'Level ' + grant.spellLevel + ' · ' + used + '/' + grant.usesPerLongRest + ' used · resets on long rest' : 'Level ' + grant.spellLevel + ' · Available at character level ' + grant.minimumLevel}
                        </span>
                      </div>
                      {available && remaining > 0 ? (
                        <BigButton
                          tone="gold"
                          onClick={() => store.patch((current) => {
                            const result = markRacialSpellUsed(current, grant.spellId)
                            return result.ok ? result.state : current
                          })}
                        >
                          Mark {spell?.name ?? grant.spellId} used
                        </BigButton>
                      ) : null}
                      {!spell ? <p className="mt-1 text-xs panel-muted">This spell is not in the current spell library; add its details manually if needed.</p> : null}
                    </div>
                  )
                })}
              </div>
            ) : null}
            <p className="mt-3 text-xs panel-muted">Racial spells are tracked separately from class preparation and spell limits. Long rests restore their uses.</p>
          </Panel>
        </LayoutSection>
      ) : null}

      <LayoutSection store={store} tab="spells" id="castingSummary">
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
            Spellbook: {(state.spellbookIds ?? []).length} of {wizardSpellbookTargetAt(Math.max(1, state.identity.level))}{' '}
            class-learned spells for this Wizard level (starting six plus two per Wizard level). Found copies are
            inscribed separately and do not use that quota. Found, not yet copied:{' '}
            {(state.wizardFoundSpellIds ?? []).length}.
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
      </LayoutSection>

      {isCaster ? (
      <LayoutSection store={store} tab="spells" id="spellSlots">
      <Panel>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#6a563d]">Spell slots</p>
        <p className="mb-3 text-sm panel-muted">Preparing a spell does not spend a slot. Tap a pip to spend or restore.</p>
        {SPELL_SLOT_LEVELS.filter(
          (level) => state.spellSlots[level].max > 0 || createdUnusedSlots(state, level) > 0,
        ).map((level) => {
          const row = state.spellSlots[level]
          const remaining = remainingSlots(state.spellSlots, level)
          const created = createdUnusedSlots(state, level)
          return (
            <div key={level} className="mb-3">
              <div className="mb-1 flex justify-between text-sm">
                <span>Level {level}</span>
                <span>
                  {remaining} left · {row.used} used · {row.max} max
                  {created > 0 ? ` · ${created} created` : ''}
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
                        if (filled) store.spendSlot(level, 'ordinary')
                        else store.restoreSlot(level)
                      }}
                    />
                  )
                })}
                {Array.from({ length: created }, (_, i) => (
                  <Pip
                    key={`created-${i}`}
                    filled
                    label={`Spend a created level ${level} slot`}
                    onClick={() => store.spendSlot(level, 'created')}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </Panel>
      </LayoutSection>
      ) : null}

      {isSpellbookCaster ? (
      <LayoutSection store={store} tab="spells" id="spellbook">
      <SpellGroup
        hideTitle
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
      </LayoutSection>
      ) : null}

      {isSpellbookCaster ? (
      <LayoutSection store={store} tab="spells" id="foundSpells">
      <SpellGroup
        hideTitle
        title="Found, not yet copied"
        hint="Mark a wizard spell as found from the catalogue. Inspect it here, then confirm inscription. Starting spells and the two spells gained with a Wizard level are learned directly into the book, not copied from this list."
        spells={(state.wizardFoundSpellIds ?? [])
          .map((id) => resolveSpell(state, id))
          .filter((spell): spell is LibrarySpell => Boolean(spell))
          .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))}
        store={store}
        onOpen={setOpen}
        onToggle={(spell) => setInscribeId(spell.id)}
        allowPreparedChanges
        knownList
        empty="No found spells waiting to be copied. Use Mark found on the catalogue."
        foundList
      />
      </LayoutSection>
      ) : null}

      {isCaster && !isKnownCaster ? (
      <LayoutSection store={store} tab="spells" id="preparedSpells">
      <SpellGroup
        hideTitle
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
        wizardCast={isSpellbookCaster}
        castSlot={castSlot}
        onCastSlot={setCastSlot}
        onWizardCast={(spell, mode) => {
          const result = store.castWizardSpell(spell.id, mode, mode === 'slot' ? castSlot : undefined)
          setPrepareMessage(result.ok ? null : result.errors[0] ?? 'Could not cast that spell.')
        }}
      />
      </LayoutSection>
      ) : null}

      {isKnownCaster ? (
      <LayoutSection store={store} tab="spells" id="knownSpells">
      <SpellGroup
        hideTitle
        title="Known spells"
        hint={
          caster?.ritual === 'known'
            ? 'These are independent of prepared lists. You can cast a known Bard spell as a ritual if it has the ritual tag. Casting a ritual this way does not spend a slot; ordinary casting still does.'
            : 'These are independent of prepared lists. Casting still uses a spell slot.'
        }
        spells={knownSpells}
        store={store}
        onOpen={setOpen}
        onToggle={quickPrepare}
        allowPreparedChanges={canChangeKnown}
        knownList
        empty="No known spells yet. Choose from the class list below."
      />
      </LayoutSection>
      ) : null}

      {isKnownCaster && hasBookOfAncientSecrets(state) ? (
      <LayoutSection store={store} tab="spells" id="bookOfShadows">
      <Panel>
        <p className="text-sm panel-muted">Rituals from Book of Ancient Secrets.</p>
        <p className="mt-1 text-sm panel-muted">
          Ritual spells recorded in your Book of Shadows do not count against your Warlock spells known. You may cast
          them only as rituals. Your two starting rituals came with the invocation.
        </p>
        <p className="mt-2 rounded-lg border border-[#c9b17a] p-2 text-sm">
          <strong>Additional rituals are not free.</strong> When you find a ritual spell of level{' '}
          {maxBookRitualSpellLevel(state.identity.level)} or lower (half your Warlock level, rounded up), you must
          transcribe it into the book: <strong>2 hours and 50 gp of rare inks per spell level</strong>. Spend the time
          and gold at the table first, then record the ritual here. The app does not track the time or gold.
        </p>
        {bookMessage ? <p className="mt-2 rounded-lg border border-[#c44532] p-2 text-sm">{bookMessage}</p> : null}
        {bookOfAncientSecretsSpellIds(state).length ? (
          <ul className="mt-3 space-y-2">
            {bookOfAncientSecretsSpellIds(state)
              .map((id) => resolveSpell(state, id))
              .filter((spell): spell is LibrarySpell => Boolean(spell))
              .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
              .map((spell) => (
                <li key={spell.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#c9b17a] p-2">
                  <button type="button" className="text-left text-sm font-semibold underline" onClick={() => setOpen(spell)}>
                    {spell.name} (L{spell.level} ritual)
                  </button>
                  {!(state.classes[0]?.choices['warlock-ancient-secrets-rituals'] ?? []).includes(spell.id) ? (
                    <BigButton
                      tone="ink"
                      onClick={() => {
                        const res = removeBookOfAncientSecretsRitual(state, spell.id)
                        if (res.ok) {
                          store.patch(() => res.state, true)
                          setBookMessage(null)
                        } else {
                          setBookMessage(res.errors[0] ?? 'Could not remove ritual.')
                        }
                      }}
                    >
                      Remove
                    </BigButton>
                  ) : (
                    <span className="text-xs panel-muted">Starting ritual</span>
                  )}
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm panel-muted">Choose your two starting 1st-level rituals on the Features tab.</p>
        )}
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[200px] flex-1">
            <Field label="Record a transcribed ritual">
              <select
                className="mt-1 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] p-2 text-sm text-[#24190f]"
                value={bookRitualPick}
                onChange={(e) => setBookRitualPick(e.target.value)}
              >
                <option value="">Choose a ritual you have transcribed</option>
                {eligibleBookRituals(state)
                  .filter((spell) => !bookOfAncientSecretsSpellIds(state).includes(spell.id))
                  .map((spell) => {
                    const cost = bookRitualTranscriptionCost(spell.level)
                    return (
                      <option key={spell.id} value={spell.id}>
                        L{spell.level} · {spell.name} — {cost.hours} h, {cost.gp} gp
                      </option>
                    )
                  })}
              </select>
            </Field>
            {bookRitualPick ? (
              (() => {
                const picked = resolveSpell(state, bookRitualPick)
                if (!picked) return null
                const cost = bookRitualTranscriptionCost(picked.level)
                return (
                  <p className="mt-1 text-xs panel-muted">
                    Transcribing {picked.name} requires {cost.hours} hours and {cost.gp} gp of rare inks.
                  </p>
                )
              })()
            ) : null}
          </div>
          <BigButton
            tone="gold"
            disabled={!bookRitualPick}
            onClick={() => {
              if (!bookRitualPick) return
              const res = inscribeBookOfAncientSecretsRitual(state, bookRitualPick)
              if (res.ok) {
                store.patch(() => res.state, true)
                setBookRitualPick('')
                setBookMessage(null)
              } else {
                setBookMessage(res.errors[0] ?? 'Could not record ritual.')
              }
            }}
          >
            Record after transcribing
          </BigButton>
        </div>
      </Panel>
      </LayoutSection>
      ) : null}

      {isKnownCaster && caster && caster.magicalSecretsLimit > 0 ? (
      <LayoutSection store={store} tab="spells" id="magicalSecrets">
      <SpellGroup
        hideTitle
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
      </LayoutSection>
      ) : null}

      {domain.length ? (
      <LayoutSection store={store} tab="spells" id="alwaysPrepared">
      <SpellGroup
        hideTitle
        title={lightDomain ? 'Always prepared · Light Domain' : 'Always prepared'}
        hint="These cannot be removed and never use ordinary preparation slots."
        spells={domain}
        store={store}
        onOpen={setOpen}
        domain
        empty="No domain spells unlocked."
      />
      </LayoutSection>
      ) : null}

      {showCantrips ? (
      <LayoutSection store={store} tab="spells" id="cantrips">
          <SpellGroup
            hideTitle
            title="Known cantrips"
            hint="Do not use spell slots or preparation slots. Granted bonus cantrips do not use the ordinary cantrip limit."
            spells={cantripsKnown}
            store={store}
            onOpen={setOpen}
            onToggle={quickPrepare}
            allowCantripChanges={canChangeCantrips}
            grantedIds={grantedCantripIds}
            empty="No cantrips chosen."
          />
      </LayoutSection>
      ) : null}

      {isCaster ? (
      <LayoutSection store={store} tab="spells" id="catalogue">
      <>
      <Panel>
        <h2 className="text-2xl">Filters</h2>
        <TextInput value={query} onChange={setQuery} placeholder="Search spell name" />
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <label>
            Spell level
            <select
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] text-[#24190f]"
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
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] text-[#24190f]"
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
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] text-[#24190f]"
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
              className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] text-[#24190f]"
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
            className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] text-[#24190f]"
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
            hint={
              group.level === 0
                ? 'Choose up to the cantrip limit.'
                : isSpellbookCaster
                  ? 'Mark found to start the copy workflow. Learn adds a class-learned spell while the book is under this Wizard level’s quota. Only spells of a level you can prepare are offered. Extra list spells from a patron appear here when you have that feature.'
                  : group.level === 1
                    ? 'Only spells of a level you can currently cast are offered.'
                    : ''
            }
            spells={group.spells}
            store={store}
            onOpen={setOpen}
            onToggle={quickPrepare}
            allowPreparedChanges={isKnownCaster ? canChangeKnown : canChangePrepared}
            allowCantripChanges={canChangeCantrips}
            knownList={isKnownCaster}
            foundList={isSpellbookCaster && group.level > 0}
            classLearn={
              isSpellbookCaster && group.level > 0
                ? (spell) => {
                    const result = store.toggleSpellbookSpell(spell.id)
                    setPrepareMessage(result.ok ? null : result.reason)
                  }
                : undefined
            }
            classLearnOpen={
              isSpellbookCaster &&
              (state.spellbookIds ?? []).length < wizardSpellbookTargetAt(Math.max(1, state.identity.level))
            }
            grantedIds={group.level === 0 ? grantedCantripIds : undefined}
            permittedSpellLevel={permittedSpellLevel}
          />
        ) : null,
      )}

      {filtered.length === 0 ? <p className="text-sm panel-muted">No spells match these filters.</p> : null}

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
      </LayoutSection>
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
      <LayoutSection store={store} tab="spells" id="historicalNotes">
        <Panel>
          <p className="text-sm panel-muted">Spells used earlier. Not a current prepared list.</p>
          {state.spells
            .filter((s) => s.kind === 'other')
            .map((s) => (
              <p key={s.id} className="mt-2 text-sm">
                <strong>{s.name}</strong> (level {s.level}). {s.notes}
              </p>
            ))}
        </Panel>
      </LayoutSection>
      ) : null}

      {open ? <SpellDetail spell={open} store={store} onClose={() => setOpen(null)} /> : null}

      {inscribeId ? (
        <Modal
          title="Inscribe found spell"
          onClose={() => setInscribeId(null)}
        >
          <div className="space-y-3">
            <p className="text-sm">{inscriptionHint(store, inscribeId)}</p>
            <p className="text-sm panel-muted">
              Confirm at the table that you spent the gold and time. This removes the spell from Found and adds it to
              the spellbook. Starting spells and the two spells gained with a Wizard level are learned separately.
            </p>
            <BigButton
              tone="gold"
              onClick={() => {
                const result = store.inscribeFoundSpell(inscribeId)
                setPrepareMessage(result.ok ? null : result.reason)
                if (result.ok) setInscribeId(null)
              }}
            >
              Confirm inscription
            </BigButton>
            <BigButton tone="ink" onClick={() => setInscribeId(null)}>
              Cancel
            </BigButton>
          </div>
        </Modal>
      ) : null}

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
  foundList = false,
  classLearn,
  classLearnOpen = false,
  permittedSpellLevel = 0,
  wizardCast = false,
  castSlot = 1,
  onCastSlot,
  onWizardCast,
  hideTitle = false,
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
  foundList?: boolean
  classLearn?: (spell: LibrarySpell) => void
  classLearnOpen?: boolean
  permittedSpellLevel?: number
  wizardCast?: boolean
  castSlot?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  onCastSlot?: (level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9) => void
  onWizardCast?: (spell: LibrarySpell, mode: 'slot' | 'spell-mastery' | 'signature-free') => void
  hideTitle?: boolean
}) {
  const { state } = store
  const granted = new Set(grantedIds ?? [])
  const book = new Set(state.spellbookIds ?? [])
  const found = new Set(state.wizardFoundSpellIds ?? [])
  const mastery = new Set(spellMasteryIds(state))
  const signatures = new Set(signatureSpellIds(state))
  return (
    <div className="space-y-2">
      {hideTitle ? null : <h2 className="text-2xl">{title}</h2>}
      {hint ? <p className="text-sm panel-muted">{hint}</p> : null}
      {wizardCast ? (
        <label className="block text-sm">
          Slot level for ordinary Wizard casting
          <select
            className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] text-[#24190f]"
            value={castSlot}
            onChange={(e) => onCastSlot?.(Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9)}
          >
            {SPELL_SLOT_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {spells.length === 0 && empty ? <p className="text-sm panel-muted">{empty}</p> : null}
      {spells.map((spell) => {
        const prepared =
          state.preparedSpellIds.includes(spell.id) ||
          (state.knownSpellIds ?? []).includes(spell.id) ||
          (state.magicalSecretsIds ?? []).includes(spell.id)
        const known = state.knownCantripIds.includes(spell.id) || granted.has(spell.id)
        const alwaysGranted = granted.has(spell.id)
        const inBook = book.has(spell.id)
        const isFound = found.has(spell.id)
        const modes = wizardCast ? wizardCastModesFor(state, spell.id) : []
        const buttonLabel = spell.level === 0
          ? known
            ? 'Known'
            : 'Choose'
          : foundList
            ? isFound
              ? 'Found'
              : 'Mark found'
            : knownList
              ? prepared
                ? 'Known'
                : 'Learn'
              : prepared
                ? 'Prepared'
                : 'Prepare'
        return (
          <div key={spell.id} className="panel space-y-0 p-0">
            <div className="flex items-stretch gap-2">
              <button type="button" onClick={() => onOpen(spell)} className="min-h-14 flex-1 px-4 py-3 text-left">
                <span className="block font-[Palatino,Georgia,serif] text-lg">{spell.name}</span>
                <span className="text-sm panel-muted">
                  {spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}
                  {spell.school ? ` · ${spell.school}` : ''}
                  {spell.concentration ? ' · C' : ''}
                  {spell.ritual ? ' · R' : ''}
                  {domain ? ' · Domain' : ''}
                  {alwaysGranted ? ' · Granted' : ''}
                  {inBook ? ' · In book' : ''}
                  {mastery.has(spell.id) ? ' · Spell Mastery' : ''}
                  {signatures.has(spell.id) ? ' · Signature' : ''}
                </span>
              </button>
              {domain || alwaysGranted ? (
                <span className="flex items-center px-3 text-xs uppercase tracking-wide panel-muted">Always</span>
              ) : spell.level > 0 && !allowPreparedChanges && !foundList ? (
                <span className="flex items-center px-3 text-xs uppercase tracking-wide panel-muted">
                  {prepared ? (knownList ? 'Known' : 'Prepared') : 'Locked'}
                </span>
              ) : spell.level === 0 && !allowCantripChanges ? (
                <span className="flex items-center px-3 text-xs uppercase tracking-wide panel-muted">
                  {known ? 'Known' : 'Locked'}
                </span>
              ) : onToggle &&
                (spell.level === 0 ||
                  spell.level <= permittedSpellLevel ||
                  prepared ||
                  known ||
                  isFound) ? (
                <button
                  type="button"
                  onClick={() => onToggle(spell)}
                  className={`min-h-14 min-w-24 px-3 text-sm font-semibold ${
                    prepared || known || isFound ? 'bg-[#d4b45a] text-[#24190f]' : 'text-[#6a563d]'
                  }`}
                >
                  {buttonLabel}
                </button>
              ) : null}
              {classLearn && spell.level > 0 && spell.level <= permittedSpellLevel && !inBook && classLearnOpen ? (
                <button
                  type="button"
                  onClick={() => classLearn(spell)}
                  className="min-h-14 min-w-20 px-3 text-sm font-semibold text-[#6a563d]"
                >
                  Learn
                </button>
              ) : null}
            </div>
            {wizardCast && onWizardCast && spell.level > 0 ? (
              <div className="flex flex-wrap gap-2 border-t border-[#c9b17a] px-3 py-2">
                {modes.includes('slot') ? (
                  <button
                    type="button"
                    className="min-h-10 rounded-lg px-3 text-sm font-semibold text-[#6a563d]"
                    onClick={() => onWizardCast(spell, 'slot')}
                  >
                    Cast with slot
                  </button>
                ) : null}
                {modes.includes('spell-mastery') ? (
                  <button
                    type="button"
                    className="min-h-10 rounded-lg px-3 text-sm font-semibold text-[#6a563d]"
                    onClick={() => onWizardCast(spell, 'spell-mastery')}
                  >
                    Spell Mastery (free)
                  </button>
                ) : null}
                {modes.includes('signature-free') ? (
                  <button
                    type="button"
                    className="min-h-10 rounded-lg px-3 text-sm font-semibold text-[#6a563d]"
                    onClick={() => onWizardCast(spell, 'signature-free')}
                  >
                    Signature (free)
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
