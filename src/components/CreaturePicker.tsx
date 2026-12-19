import { useMemo, useState } from 'react'
import {
  CREATURE_LIBRARY_ADAPTATION,
  CREATURE_LIBRARY_ATTRIBUTION,
  CREATURE_LIBRARY_SOURCE_NOTICE,
  beastMasterEligibility,
  formatSpeeds,
  getCreatureTemplate,
  searchCreatureTemplates,
  type CreatureCategory,
  type CreatureTemplate,
} from '../logic/creatureLibrary.ts'
import { Field, TextInput } from './ui.tsx'

export function CreaturePicker({
  category,
  value,
  onChange,
  disabled,
}: {
  category: CreatureCategory
  value: string
  onChange: (id: string) => void
  disabled?: boolean
}) {
  const [query, setQuery] = useState('')
  const results = useMemo(
    () => searchCreatureTemplates(query, category, { includeIneligible: category === 'beast-master' }),
    [category, query],
  )
  const selected = value ? getCreatureTemplate(value) : null

  return (
    <div className="space-y-2">
      <p className="text-sm panel-muted">{CREATURE_LIBRARY_ATTRIBUTION}</p>
      <p className="text-sm panel-muted">{CREATURE_LIBRARY_ADAPTATION}</p>
      <p className="text-sm panel-muted">{CREATURE_LIBRARY_SOURCE_NOTICE}</p>
      <Field label="Search creatures">
        <TextInput value={query} onChange={setQuery} placeholder="Name, type, or size" />
      </Field>
      <ul className="max-h-56 space-y-1 overflow-y-auto">
        {results.length === 0 ? <li className="text-sm panel-muted">No matching creatures.</li> : null}
        {results.map((creature) => {
          const eligibility = category === 'beast-master' ? beastMasterEligibility(creature) : { eligible: true, reasons: [] as string[] }
          const allowed = eligibility.eligible && !disabled
          return (
            <li key={creature.id}>
              <button
                type="button"
                disabled={!allowed}
                onClick={() => onChange(creature.id)}
                className={`min-h-12 w-full rounded-lg border px-3 text-left text-sm ${
                  value === creature.id ? 'border-[#a07d2c] bg-[#d4b45a]' : 'border-[#c9b17a]'
                } disabled:opacity-70`}
              >
                <span className="font-semibold">{creature.name}</span>
                <span className="block panel-muted">
                  {creature.size} {creature.creatureType} · CR {creature.cr} · AC {creature.ac} · HP {creature.maxHp}
                  {creature.flySpeed ? ' · fly' : ''}
                </span>
                {!eligibility.eligible ? <span className="block">{eligibility.reasons.join(' ')}</span> : null}
              </button>
            </li>
          )
        })}
      </ul>
      {selected ? <CreatureStatCard creature={selected} /> : <p className="text-sm panel-muted">Select a creature to see its statistics.</p>}
    </div>
  )
}

export function CreatureStatCard({ creature }: { creature: CreatureTemplate }) {
  return (
    <div className="rounded-lg border border-[#c9b17a] p-3 text-sm">
      <p className="font-semibold">{creature.name}</p>
      <p>
        {creature.size} {creature.creatureType} · CR {creature.cr}
      </p>
      <p>
        AC {creature.ac} · HP {creature.maxHp} · {formatSpeeds(creature.speeds) || 'Speed —'}
      </p>
      <p>
        STR {creature.abilityScores.str} · DEX {creature.abilityScores.dex} · CON {creature.abilityScores.con} · INT{' '}
        {creature.abilityScores.int} · WIS {creature.abilityScores.wis} · CHA {creature.abilityScores.cha}
      </p>
      {creature.attacks.length ? (
        <ul className="mt-1 list-disc pl-5">
          {creature.attacks.map((row) => (
            <li key={row.name}>
              {row.name}: {row.attackBonus >= 0 ? '+' : ''}
              {row.attackBonus} to hit, {row.damage} {row.damageType}
              {row.notes ? ` · ${row.notes}` : ''}
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel-muted">No attacks on this stat block.</p>
      )}
      {creature.abilities ? <p className="mt-1">{creature.abilities}</p> : null}
      {creature.features ? <p>{creature.features}</p> : null}
      <p className="mt-1 panel-muted">
        {creature.reference}. {creature.license}. This entry is adapted or condensed for this application. These are the
        creature’s base statistics. Companion rules are applied after selection.
      </p>
    </div>
  )
}
