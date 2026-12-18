import { useMemo, useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { remainingSlots } from '../logic/resources.ts'
import { naturalRecoveryBudget } from '../logic/classEngine/index.ts'
import type { SlotRestorePlan } from '../logic/classEngine/index.ts'
import { SPELL_SLOT_LEVELS, type SpellSlotLevel } from '../types.ts'
import { BigButton, Modal } from './ui.tsx'

export function SlotRecoveryModal({
  store,
  title,
  copy,
  onClose,
  apply,
}: {
  store: CharacterStore
  title: string
  copy: string
  onClose: () => void
  apply: (plan: SlotRestorePlan) => { ok: true } | { ok: false; errors: string[] }
}) {
  const { state } = store
  const budget = naturalRecoveryBudget(state.identity.level)
  const [plan, setPlan] = useState<SlotRestorePlan>({})
  const [message, setMessage] = useState<string | null>(null)
  const eligible = SPELL_SLOT_LEVELS.filter((level) => level <= 5 && state.spellSlots[level].used > 0)
  const cost = useMemo(() => {
    let total = 0
    for (const level of SPELL_SLOT_LEVELS) total += level * (plan[level] ?? 0)
    return total
  }, [plan])

  function setCount(level: SpellSlotLevel, count: number) {
    const used = state.spellSlots[level].used
    const next = Math.max(0, Math.min(used, Math.floor(count) || 0))
    setPlan((current) => ({ ...current, [level]: next }))
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm">{copy}</p>
      <p className="mt-2 text-sm font-semibold">
        Combined level {cost} / {budget}
      </p>
      <div className="mt-3 grid gap-2">
        {eligible.length ? (
          eligible.map((level) => (
            <label key={level} className="text-sm">
              Level {level} ({state.spellSlots[level].used} used, {remainingSlots(state.spellSlots, level)} left)
              <input
                type="number"
                min={0}
                max={state.spellSlots[level].used}
                className="mt-1 min-h-12 w-full rounded-lg border border-[#c9b17a] bg-[#f7efdc] px-3"
                value={plan[level] ?? 0}
                onChange={(event) => setCount(level, Number(event.target.value))}
              />
            </label>
          ))
        ) : (
          <p className="text-sm">No expended 1st–5th-level slots to recover.</p>
        )}
      </div>
      {message ? <p className="mt-2 rounded-lg border border-[#c44532] p-2 text-sm">{message}</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <BigButton
          tone="gold"
          disabled={cost === 0}
          onClick={() => {
            const result = apply(plan)
            if (result.ok) onClose()
            else setMessage(result.errors[0] ?? 'Could not recover those slots.')
          }}
        >
          Recover
        </BigButton>
        <BigButton tone="ink" onClick={onClose}>
          Cancel
        </BigButton>
      </div>
    </Modal>
  )
}

export function NaturalRecoveryModal({
  store,
  onClose,
}: {
  store: CharacterStore
  onClose: () => void
}) {
  return (
    <SlotRecoveryModal
      store={store}
      title="Natural Recovery"
      copy="Recover expended spell slots during this short rest, before it finishes. Combined level cannot exceed half your Druid level (rounded up). 6th-level and higher slots cannot be recovered. This returns after a long rest."
      onClose={onClose}
      apply={(plan) => store.applyNaturalRecovery(plan)}
    />
  )
}

export function ArcaneRecoveryModal({
  store,
  onClose,
}: {
  store: CharacterStore
  onClose: () => void
}) {
  return (
    <SlotRecoveryModal
      store={store}
      title="Arcane Recovery"
      copy="After you finish a short rest, recover expended spell slots whose combined level is at most half your Wizard level (rounded up). 6th-level and higher slots cannot be recovered. This returns after a long rest."
      onClose={onClose}
      apply={(plan) => store.applyArcaneRecovery(plan)}
    />
  )
}
