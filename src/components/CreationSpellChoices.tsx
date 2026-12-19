import { useState } from 'react'
import { allClassListSpells, allLibrarySpells } from '../data/spellLibrary.ts'
import {
  applyCreationCantrip,
  applyCreationKnownSpell,
  applyCreationMagicalSecret,
  applyCreationSpellbookSpell,
  creationSpellSections,
} from '../logic/choiceCompletion.ts'
import { permittedSpellLevelFromView } from '../logic/spellChoiceEligibility.ts'
import type { CharacterState, LibrarySpell, RulesetId } from '../types.ts'
import { BigButton, TextInput } from './ui.tsx'

export function CreationSpellChoices({
  state,
  ruleset,
  onChange,
  onMessage,
}: {
  state: CharacterState
  ruleset: RulesetId
  onChange: (next: CharacterState) => void
  onMessage: (message: string | null) => void
}) {
  const sections = creationSpellSections(state, ruleset)
  const view = sections.view
  if (!view || (!sections.cantrips && !sections.known && !sections.spellbook && !sections.secrets)) return null

  const permitted = permittedSpellLevelFromView(view)
  const list = allLibrarySpells(state, view.listId)
  const granted = new Set(view.grantedCantripIds)
  const ordinaryCantrips = (state.knownCantripIds ?? []).filter((id) => !granted.has(id))
  const knownIds = new Set(view.ordinaryKnownIds)
  const secretIds = new Set(view.magicalSecretsIds)
  const cantrips = list.filter((spell) => spell.level === 0)
  const knownOptions = list.filter(
    (spell) =>
      spell.level >= 1 &&
      (spell.level <= permitted ||
        knownIds.has(spell.id) ||
        (state.spellbookIds ?? []).includes(spell.id)),
  )

  function apply(
    result: { ok: true; state: CharacterState } | { ok: false; errors: string[] },
    fallback: string,
  ) {
    if (result.ok) {
      onChange(result.state)
      onMessage(null)
      return
    }
    onMessage(result.errors[0] ?? fallback)
  }

  return (
    <div className="space-y-4">
      {sections.cantrips ? (
        <SpellPickGroup
          title="Cantrips"
          detail={`${ordinaryCantrips.length} of ${view.cantripLimit} ordinary cantrips chosen. Granted cantrips do not count.`}
          spells={cantrips}
          selected={new Set(ordinaryCantrips)}
          granted={granted}
          action="Choose"
          selectedLabel="Known"
          onToggle={(spell) =>
            apply(applyCreationCantrip(state, ruleset, spell.id), 'Could not change that cantrip.')
          }
        />
      ) : null}
      {sections.spellbook ? (
        <FilteredSpellPickGroup
          title="Spellbook"
          detail={`${(state.spellbookIds ?? []).length} of ${6 + 2 * (Math.max(1, state.identity.level) - 1)} wizard spells in the book. Six 1st-level spells at 1st level, then two of a level you can prepare each Wizard level. These are not known spells.`}
          spells={knownOptions}
          selected={new Set(state.spellbookIds ?? [])}
          action="Add"
          selectedLabel="In book"
          onToggle={(spell) =>
            apply(applyCreationSpellbookSpell(state, ruleset, spell.id), 'Could not change the spellbook.')
          }
        />
      ) : null}
      {sections.known ? (
        <FilteredSpellPickGroup
          title="Known spells"
          detail={`${view.ordinaryKnownCount} of ${view.ordinaryKnownLimit} ${view.listId} spells known. Choose from the class list at a level you have slots for.`}
          spells={knownOptions}
          selected={knownIds}
          action="Learn"
          selectedLabel="Known"
          onToggle={(spell) =>
            apply(applyCreationKnownSpell(state, ruleset, spell.id), 'Could not change that known spell.')
          }
        />
      ) : null}
      {sections.secrets ? (
        <SecretPickGroup
          detail={`${view.magicalSecretsIds.length} of ${view.magicalSecretsLimit} Magical Secrets chosen. Search any class list; cantrips or a level you can cast.`}
          selected={secretIds}
          permitted={permitted}
          onToggle={(spell) =>
            apply(applyCreationMagicalSecret(state, ruleset, spell.id), 'Could not change that Magical Secret.')
          }
        />
      ) : null}
    </div>
  )
}

function SpellPickGroup({
  title,
  detail,
  spells,
  selected,
  granted,
  action,
  selectedLabel,
  onToggle,
}: {
  title: string
  detail: string
  spells: LibrarySpell[]
  selected: Set<string>
  granted?: Set<string>
  action: string
  selectedLabel: string
  onToggle: (spell: LibrarySpell) => void
}) {
  return (
    <div>
      <p className="font-semibold">{title}</p>
      <p className="panel-muted">{detail}</p>
      <ul className="mt-2 space-y-2">
        {spells.map((spell) => {
          const always = granted?.has(spell.id)
          const on = selected.has(spell.id)
          return (
            <li key={spell.id}>
              {always ? (
                <p className="rounded-lg border border-[#c9b17a] px-3 py-2">
                  {spell.name} · always granted
                </p>
              ) : (
                <BigButton tone={on ? 'gold' : 'ink'} onClick={() => onToggle(spell)}>
                  {spell.name}
                  {spell.level === 0 ? '' : ` · ${spell.level}`}
                  {on ? ` · ${selectedLabel}` : ` · ${action}`}
                </BigButton>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function FilteredSpellPickGroup({
  title,
  detail,
  spells,
  selected,
  action,
  selectedLabel,
  onToggle,
}: {
  title: string
  detail: string
  spells: LibrarySpell[]
  selected: Set<string>
  action: string
  selectedLabel: string
  onToggle: (spell: LibrarySpell) => void
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const shown = needle
    ? spells.filter((spell) => spell.name.toLowerCase().includes(needle))
    : spells
  return (
    <div>
      <p className="font-semibold">{title}</p>
      <p className="panel-muted">{detail}</p>
      <div className="mt-2">
        <TextInput value={query} onChange={setQuery} placeholder="Filter by name" />
      </div>
      <ul className="mt-2 space-y-2">
        {shown.map((spell) => {
          const on = selected.has(spell.id)
          return (
            <li key={spell.id}>
              <BigButton tone={on ? 'gold' : 'ink'} onClick={() => onToggle(spell)}>
                {spell.name} · {spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}
                {on ? ` · ${selectedLabel}` : ` · ${action}`}
              </BigButton>
            </li>
          )
        })}
      </ul>
      {shown.length === 0 ? <p className="mt-2 panel-muted">No spells match that filter.</p> : null}
    </div>
  )
}

function SecretPickGroup({
  detail,
  selected,
  permitted,
  onToggle,
}: {
  detail: string
  selected: Set<string>
  permitted: number
  onToggle: (spell: LibrarySpell) => void
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const catalogue = allClassListSpells().filter(
    (spell) => spell.level === 0 || spell.level <= permitted || selected.has(spell.id),
  )
  const chosen = catalogue.filter((spell) => selected.has(spell.id))
  const found = needle
    ? catalogue.filter((spell) => spell.name.toLowerCase().includes(needle))
    : chosen
  return (
    <div>
      <p className="font-semibold">Magical Secrets</p>
      <p className="panel-muted">{detail}</p>
      <div className="mt-2">
        <TextInput value={query} onChange={setQuery} placeholder="Search other class lists" />
      </div>
      <ul className="mt-2 space-y-2">
        {found.map((spell) => {
          const on = selected.has(spell.id)
          return (
            <li key={spell.id}>
              <BigButton tone={on ? 'gold' : 'ink'} onClick={() => onToggle(spell)}>
                {spell.name} · {spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}
                {on ? ' · Known' : ' · Learn'}
              </BigButton>
            </li>
          )
        })}
      </ul>
      {!needle && chosen.length === 0 ? (
        <p className="mt-2 panel-muted">Type a spell name to search every class list.</p>
      ) : null}
    </div>
  )
}
