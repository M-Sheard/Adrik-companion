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
        Convert an unused 1st–5th-level slot into that many sorcery points, or spend points to create an additional
        1st–5th-level slot as a bonus action. Created slots sit beside your class-table slots, can be made even when
        ordinary slots of that level are unused or not yet granted, vanish when you finish a long rest, and can be
        expended like any other slot, including converting them back into points. You cannot convert a slot if
        Sorcery Points are already at maximum.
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
