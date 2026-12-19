import { useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  beastMasterCompanionHpMax,
  emptyCompanion,
  moonWildShapeCrAt,
  wildShapeLimitsAt,
} from '../logic/classEngine/index.ts'
import { isMoonDruid, MOON_ELEMENTALS, moonFormHealDice } from '../logic/classEngine/moonForms.ts'
import { SPELL_SLOT_LEVELS, type CompanionKind, type CompanionRecord, type SpellSlotLevel } from '../types.ts'
import { BigButton, Field, Panel, Select, TextInput } from './ui.tsx'

const KINDS: { id: CompanionKind; label: string }[] = [
  { id: 'wild-shape', label: 'Wild Shape form' },
  { id: 'beast-companion', label: 'Beast companion' },
  { id: 'familiar', label: 'Familiar' },
  { id: 'undead-thrall', label: 'Undead thrall' },
  { id: 'other', label: 'Other creature' },
]

export function CompanionTracker({ store }: { store: CharacterStore }) {
  const companions = store.state.companions ?? []
  const [draft, setDraft] = useState<CompanionRecord>(() => emptyCompanion('wild-shape'))
  const [healLevel, setHealLevel] = useState<SpellSlotLevel>(1)
  const [healRoll, setHealRoll] = useState(4)
  const [message, setMessage] = useState<string | null>(null)
  const classId = store.state.classes[0]?.classId
  const classLevel = store.state.identity.level
  const moon = isMoonDruid(store.state)
  const moonCr = moon ? moonWildShapeCrAt(classLevel) : null
  const landLimits = classId === 'druid' ? wildShapeLimitsAt(classLevel) : null
  const rangerLevel = classId === 'ranger' ? classLevel : 0
  const active = companions.find((row) => row.id === store.state.activeFormId)
  const healDice = moonFormHealDice(healLevel)
  const unusedSlots = SPELL_SLOT_LEVELS.filter((level) => {
    const slot = store.state.spellSlots[level]
    return Boolean(slot && slot.max - slot.used > 0)
  })

  return (
    <Panel>
      <h2 className="text-2xl">Creatures and forms</h2>
      <p className="text-sm panel-muted">
        Track Wild Shape, undead thralls, and other manual forms here. Official familiars, Pact of the Chain, Beast
        Master companions, and HOMEbrew companions are managed in Companions. The app does not resolve attacks.
      </p>
      {moon && moonCr ? (
        <p className="mt-2 text-sm">
          Circle of the Moon Circle Forms: CR {moonCr} or lower at Druid {classLevel}. Swimming and flying still follow
          the Wild Shape table
          {landLimits
            ? landLimits.flying
              ? ' (flying permitted).'
              : landLimits.swimming
                ? ' (swimming permitted, flying prohibited).'
                : ' (swimming and flying prohibited).'
            : '.'}
        </p>
      ) : null}
      {!moon && landLimits ? (
        <p className="mt-2 text-sm">
          Wild Shape: CR {landLimits.cr} or lower. This is Circle of the Land’s table, not Moon Circle Forms.
        </p>
      ) : null}
      {classId === 'ranger' && store.state.classes[0]?.subclassId === 'ranger-beast-master' ? (
        <p className="mt-2 text-sm">
          Beast Master companion: Medium or smaller, CR 1/4 or lower. 2014 allows a fly speed. Hit point maximum is the
          beast’s HP or {4 * rangerLevel} (four times Ranger level), whichever is higher.
        </p>
      ) : null}

      {companions.length === 0 ? (
        <p className="mt-2 text-sm">No creatures on this sheet yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {companions.map((row) => (
            <li key={row.id} className="rounded-lg border border-[#c9b17a] p-3">
              <p className="font-semibold">
                {row.name || 'Unnamed'}
                {store.state.activeFormId === row.id ? ' · current form' : ''}
              </p>
              <p className="text-sm panel-muted">
                {KINDS.find((kind) => kind.id === row.kind)?.label}
                {row.creatureType ? ` · ${row.creatureType}` : ''}
                {row.size ? ` · ${row.size}` : ''} · CR {row.cr || '—'} · AC {row.ac} · HP {row.currentHp}/{row.maxHp}
                {row.speed ? ` · ${row.speed}` : ''}
              </p>
              {row.kind === 'beast-companion' && rangerLevel >= 3 ? (
                <p className="mt-1 text-sm panel-muted">
                  Suggested HP floor: {beastMasterCompanionHpMax(row.maxHp, rangerLevel)}
                </p>
              ) : null}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Field label="Name">
                  <TextInput value={row.name} onChange={(value) => store.upsertCompanion({ ...row, name: value })} />
                </Field>
                <Field label="Type">
                  <TextInput
                    value={row.creatureType}
                    onChange={(value) => store.upsertCompanion({ ...row, creatureType: value })}
                  />
                </Field>
                <Field label="Size">
                  <TextInput value={row.size} onChange={(value) => store.upsertCompanion({ ...row, size: value })} />
                </Field>
                <Field label="CR">
                  <TextInput value={row.cr} onChange={(value) => store.upsertCompanion({ ...row, cr: value })} />
                </Field>
                <Field label="Max HP">
                  <TextInput
                    type="number"
                    value={row.maxHp}
                    onChange={(value) => {
                      const maxHp = Math.max(0, Number(value) || 0)
                      store.upsertCompanion({ ...row, maxHp, currentHp: Math.min(row.currentHp, maxHp) })
                    }}
                  />
                </Field>
                <Field label="Current HP">
                  <TextInput
                    type="number"
                    value={row.currentHp}
                    onChange={(value) => store.setCompanionHp(row.id, Number(value) || 0)}
                  />
                </Field>
                <Field label="AC">
                  <TextInput
                    type="number"
                    value={row.ac}
                    onChange={(value) => store.upsertCompanion({ ...row, ac: Number(value) || 0 })}
                  />
                </Field>
                <Field label="Speed">
                  <TextInput value={row.speed} onChange={(value) => store.upsertCompanion({ ...row, speed: value })} />
                </Field>
              </div>
              {row.notes ? <p className="mt-1 text-sm">{row.notes}</p> : null}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <BigButton tone="ink" onClick={() => store.setActiveForm(row.id)}>
                  Use as current form
                </BigButton>
                <BigButton tone="ember" onClick={() => store.removeCompanion(row.id)}>
                  Remove
                </BigButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {store.state.activeFormId ? (
        <BigButton tone="ink" onClick={() => store.setActiveForm(null)}>
          Drop current form
        </BigButton>
      ) : null}

      {moon && active?.kind === 'wild-shape' ? (
        <div className="mt-4 space-y-2">
          <p className="font-semibold">Combat Wild Shape healing</p>
          <p className="text-sm panel-muted">
            Bonus action. Spend a slot and enter 1d8 hit points per slot level to heal the current form.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Slot level">
              <Select value={String(healLevel)} onChange={(value) => setHealLevel(Number(value) as SpellSlotLevel)}>
                {(unusedSlots.length ? unusedSlots : SPELL_SLOT_LEVELS).map((level) => (
                  <option key={level} value={level}>
                    {level}
                    {level === 1 ? 'st' : level === 2 ? 'nd' : level === 3 ? 'rd' : 'th'}
                    {unusedSlots.includes(level) ? '' : ' (none left)'}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={`${healDice.count || 1}d8 total`} hint={`${healDice.min}–${healDice.max}`}>
              <TextInput type="number" value={healRoll} onChange={(value) => setHealRoll(Number(value) || 0)} />
            </Field>
          </div>
          <BigButton
            onClick={() => {
              const result = store.healMoonFormFromSlot(healLevel, healRoll)
              setMessage(result.ok ? `Healed the form by ${healRoll} HP.` : result.errors.join(' '))
            }}
          >
            Spend slot and heal form
          </BigButton>
        </div>
      ) : null}

      {moon && classLevel >= 10 ? (
        <div className="mt-4 space-y-2">
          <p className="font-semibold">Elemental Wild Shape</p>
          <p className="text-sm panel-muted">
            Costs two Wild Shape uses (none at 20th). Record the elemental, then enter its HP, AC, and speed.
          </p>
          <div className="flex flex-wrap gap-2">
            {MOON_ELEMENTALS.map((kind) => (
              <BigButton
                key={kind}
                tone="ink"
                onClick={() => {
                  const result = store.assumeElementalWildShape(kind)
                  setMessage(result.ok ? `Assumed ${kind} elemental form.` : result.errors.join(' '))
                }}
              >
                {kind}
              </BigButton>
            ))}
          </div>
        </div>
      ) : null}

      {message ? <p className="mt-2 text-sm">{message}</p> : null}

      <div className="mt-4 grid gap-2">
        <p className="font-semibold">Add a creature</p>
        <Field label="Kind">
          <Select
            value={draft.kind}
            onChange={(value) => setDraft({ ...draft, kind: value as CompanionKind })}
          >
            {KINDS.map((kind) => (
              <option key={kind.id} value={kind.id}>
                {kind.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Name">
          <TextInput value={draft.name} onChange={(value) => setDraft({ ...draft, name: value })} />
        </Field>
        <Field label="Creature type">
          <TextInput value={draft.creatureType} onChange={(value) => setDraft({ ...draft, creatureType: value })} />
        </Field>
        <Field label="Size">
          <TextInput value={draft.size} onChange={(value) => setDraft({ ...draft, size: value })} />
        </Field>
        <Field label="Challenge rating">
          <TextInput value={draft.cr} onChange={(value) => setDraft({ ...draft, cr: value })} />
        </Field>
        <Field label="Max HP">
          <TextInput
            type="number"
            value={draft.maxHp}
            onChange={(value) => {
              const maxHp = Math.max(0, Number(value) || 0)
              setDraft({ ...draft, maxHp, currentHp: maxHp })
            }}
          />
        </Field>
        <Field label="AC">
          <TextInput type="number" value={draft.ac} onChange={(value) => setDraft({ ...draft, ac: Number(value) || 0 })} />
        </Field>
        <Field label="Speed">
          <TextInput value={draft.speed} onChange={(value) => setDraft({ ...draft, speed: value })} />
        </Field>
        <Field label="Notes">
          <TextInput value={draft.notes} onChange={(value) => setDraft({ ...draft, notes: value })} />
        </Field>
        <BigButton
          onClick={() => {
            store.upsertCompanion({ ...draft, id: crypto.randomUUID() })
            setDraft(emptyCompanion(draft.kind))
            setMessage(null)
          }}
        >
          Add creature
        </BigButton>
      </div>
    </Panel>
  )
}
