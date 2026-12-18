import { SLOT_CREATION_COST } from '../logic/classEngine/sorcererFont.ts'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { BigButton, Panel } from './ui.tsx'

const CONVERTIBLE_LEVELS = [1, 2, 3, 4, 5] as const

export function FontOfMagicControl({ store }: { store: CharacterStore }) {
  const created = store.state.createdSpellSlots ?? {}
  const hasCreated = CONVERTIBLE_LEVELS.some((level) => (created[level] ?? 0) > 0)
  if (store.state.classes[0]?.classId !== 'sorcerer' || store.state.identity.level < 2) return null

  return (
    <Panel>
      <h2 className="text-2xl">Font of Magic</h2>
      <p className="mt-2 text-sm panel-muted">
        Convert a 1st–5th-level unused slot into that many sorcery points, or spend points to create a slot as a
        bonus action. A slot you create this way cannot be converted back into points, and leftover created slots
        vanish when you finish a long rest. Flexible Casting does not cast the spell.
      </p>
      {hasCreated ? (
        <p className="mt-2 text-sm">
          Created this rest:{' '}
          {CONVERTIBLE_LEVELS.filter((level) => (created[level] ?? 0) > 0)
            .map((level) => `${created[level]} × ${level}${ordinal(level)}`)
            .join(', ')}
        </p>
      ) : null}
      <div className="mt-3 space-y-2">
        <p className="font-semibold">Create a slot</p>
        <div className="flex flex-wrap gap-2">
          {CONVERTIBLE_LEVELS.map((level) => (
            <BigButton
              key={`create-${level}`}
              tone="ink"
              onClick={() => store.createSpellSlotFromPoints(level)}
            >
              {level}
              {ordinal(level)} ({SLOT_CREATION_COST[level]} pts)
            </BigButton>
          ))}
        </div>
        <p className="font-semibold">Convert a slot into points</p>
        <div className="flex flex-wrap gap-2">
          {CONVERTIBLE_LEVELS.map((level) => (
            <BigButton key={`convert-${level}`} tone="ember" onClick={() => store.convertSlotToPoints(level)}>
              {level}
              {ordinal(level)} → {level} pts
            </BigButton>
          ))}
        </div>
      </div>
    </Panel>
  )
}

function ordinal(level: number): string {
  if (level === 1) return 'st'
  if (level === 2) return 'nd'
  if (level === 3) return 'rd'
  return 'th'
}
