import { useState } from 'react'
import { backgroundDefinition2014 } from '../data/backgroundCatalog2014.ts'
import { classStartingEquipment2014, type StartingEquipmentGroup2014 } from '../data/startingEquipment2014.ts'
import { materializeBackgroundStartingEquipment } from '../logic/backgrounds2014.ts'
import {
  materializeClassStartingEquipment,
  startingItemPool2014,
  type ClassEquipmentSelections,
} from '../logic/startingEquipment2014.ts'
import type { Equipment } from '../types.ts'
import { BigButton, Field, Panel, TextInput } from './ui.tsx'

export type StartingEquipmentDraft = {
  equipment: Equipment[]
  startingGold: number
  notes: string[]
}

type Props = {
  state: import('../types.ts').CharacterState
  onApply: (draft: StartingEquipmentDraft) => void
  onDirty: () => void
}

function pretty(value: string): string {
  return value.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function ChoiceGroup({
  group,
  value,
  eligibleRequirements,
  onChange,
}: {
  group: StartingEquipmentGroup2014
  value?: ClassEquipmentSelections[string]
  eligibleRequirements: string[]
  onChange: (next: ClassEquipmentSelections[string]) => void
}) {
  const option = group.options.find((item) => item.id === value?.optionId)
  return (
    <div className="rounded-lg border border-[var(--line)] p-3">
      <Field label={group.label}>
        <select
          value={value?.optionId ?? ''}
          onChange={(event) => onChange({ optionId: event.currentTarget.value, itemSelections: {} })}
          className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
        >
          <option value="">Choose…</option>
          {group.options.map((item) => (
            <option
              key={item.id}
              value={item.id}
              disabled={Boolean(item.requires && !eligibleRequirements.includes(item.requires))}
            >
              {item.label}{item.requires && !eligibleRequirements.includes(item.requires) ? ' — not proficient' : ''}
            </option>
          ))}
        </select>
      </Field>
      {option?.itemChoices?.map((choice) => {
        const pool = startingItemPool2014(choice.pool)
        return (
          <Field key={choice.id} label={choice.label} hint={`Choose exactly ${choice.count}.`}>
            <select
              multiple={choice.count > 1}
              size={choice.count > 1 ? 5 : 1}
              value={choice.count === 1
                ? value?.itemSelections?.[choice.id]?.[0] ?? ''
                : value?.itemSelections?.[choice.id] ?? []}
              onChange={(event) => {
                const selected = Array.from(event.currentTarget.selectedOptions).map((item) => item.value)
                onChange({
                  optionId: option.id,
                  itemSelections: {
                    ...(value?.itemSelections ?? {}),
                    [choice.id]: choice.count === 1 ? selected.slice(0, 1) : selected,
                  },
                })
              }}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
            >
              {choice.count === 1 ? <option value="">Choose…</option> : null}
              {pool.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </Field>
        )
      })}
    </div>
  )
}

export function CreationStartingEquipment({ state, onApply, onDirty }: Props) {
  const classId = state.identity.className.trim().toLowerCase()
  const definition = classStartingEquipment2014(classId)
  const backgroundId = state.originSelections?.backgroundId ?? ''
  const background = backgroundDefinition2014(backgroundId)
  const backgroundChoices = state.originChoiceSelections?.background ?? {}
  const [mode, setMode] = useState<'equipment' | 'wealth'>('equipment')
  const [choices, setChoices] = useState<ClassEquipmentSelections>({})
  const [wealthRoll, setWealthRoll] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState(false)

  const subclass = state.identity.subclass.toLowerCase()
  const eligibleRequirements: string[] = []
  if (classId === 'cleric') {
    if (['life', 'nature', 'tempest', 'war'].some((name) => subclass.includes(name))) {
      eligibleRequirements.push('heavy-armor-proficiency')
    }
    if (subclass.includes('war')) eligibleRequirements.push('warhammer-proficiency')
  }

  function dirty() {
    setApplied(false)
    setError(null)
    onDirty()
  }

  function apply() {
    let backgroundEquipment: StartingEquipmentDraft = { equipment: [], startingGold: 0, notes: [] }
    if (background) {
      const result = materializeBackgroundStartingEquipment(background.id, backgroundChoices, 'background-start')
      if ('errors' in result) {
        setError(result.errors.join(' '))
        return
      }
      backgroundEquipment = {
        equipment: result.equipment,
        startingGold: result.startingGold,
        notes: result.notes,
      }
    }

    let classEquipment: Equipment[] = []
    let classGold = 0
    if (definition) {
      const result = materializeClassStartingEquipment({
        classId,
        mode,
        choices,
        eligibleRequirements,
      }, 'class-start')
      if ('errors' in result) {
        setError(result.errors.join(' '))
        return
      }
      classEquipment = result.equipment
      if (result.wealth) {
        const rolled = Number(wealthRoll)
        const { diceCount, diceSides, multiplier } = result.wealth
        const diceTotal = rolled / multiplier
        if (!Number.isInteger(rolled) || !Number.isInteger(diceTotal)
          || diceTotal < diceCount || diceTotal > diceCount * diceSides) {
          setError(`Enter the result of ${diceCount}d${diceSides} × ${multiplier} gp as a whole number.`)
          return
        }
        classGold = rolled
      }
    }

    setError(null)
    setApplied(true)
    onApply({
      equipment: [...backgroundEquipment.equipment, ...classEquipment],
      startingGold: backgroundEquipment.startingGold + classGold,
      notes: [
        ...backgroundEquipment.notes,
        definition && mode === 'wealth'
          ? `Class starting wealth rolled: ${wealthRoll} gp.`
          : '',
      ].filter(Boolean),
    })
  }

  return (
    <Panel>
      <h3 className="text-lg font-semibold">Starting equipment</h3>
      <p className="mb-3 text-sm panel-muted">
        Background equipment is added separately from the class package. Choosing class starting wealth replaces the
        class equipment package only; it does not remove the background package.
      </p>
      {background ? (
        <p className="mb-3 text-sm">
          Background: <strong>{background.name}</strong> · {background.startingGold} gp and its selected equipment package.
        </p>
      ) : (
        <p className="mb-3 text-sm panel-muted">
          No automated SRD background package is selected. Custom background equipment must be added manually.
        </p>
      )}
      {definition ? (
        <>
          <Field label="Class starting option">
            <select
              value={mode}
              onChange={(event) => {
                setMode(event.currentTarget.value as 'equipment' | 'wealth')
                dirty()
              }}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[var(--ink)]"
            >
              <option value="equipment">Choose class starting equipment</option>
              <option value="wealth">Roll class starting wealth instead</option>
            </select>
          </Field>
          {mode === 'equipment' ? (
            <div className="mt-3 space-y-3">
              {definition.fixedItems.length ? (
                <p className="text-sm panel-muted">
                  Included automatically: {definition.fixedItems.map((item) => `${item.quantity} × ${item.itemName}`).join(', ')}.
                </p>
              ) : null}
              {definition.choices.map((group) => (
                <ChoiceGroup
                  key={group.id}
                  group={group}
                  value={choices[group.id]}
                  eligibleRequirements={eligibleRequirements}
                  onChange={(next) => {
                    setChoices((current) => ({ ...current, [group.id]: next }))
                    dirty()
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              <p className="text-sm">Roll: <strong>{definition.wealth.diceCount}d{definition.wealth.diceSides} × {definition.wealth.multiplier} gp</strong>.</p>
              <Field label="Your rolled class starting gold" hint="Roll the dice, multiply as shown, and enter the total.">
                <TextInput type="number" value={wealthRoll} onChange={(value) => { setWealthRoll(value); dirty() }} placeholder="Total gp" />
              </Field>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm panel-muted">
          No SRD starting-equipment package is defined for this class. The character can still be created; add custom equipment afterwards.
        </p>
      )}
      {error ? <p role="alert" className="mt-3 rounded-lg border border-[#c44532] p-2 text-sm">{error}</p> : null}
      {applied ? <p className="mt-3 text-sm text-[#6caa78]">Starting equipment and currency are ready for the unsaved character.</p> : null}
      <div className="mt-3">
        <BigButton onClick={apply}>Apply starting equipment</BigButton>
      </div>
    </Panel>
  )
}
