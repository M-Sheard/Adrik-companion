import { restoreSpellSlot } from '../resources.ts'
import type { CharacterState, SpellSlotLevel } from '../../types.ts'
import { SPELL_SLOT_LEVELS } from '../../types.ts'
import { classLevelNumber } from './definition.ts'
import { listClassResourcesUnchecked, spendClassResource } from './resources.ts'
import type { ClassEngineDefinition } from './types.ts'

export const DRUID_NATURAL_RECOVERY_ID = 'druid-land-natural-recovery' as const

export type SlotRestorePlan = Partial<Record<SpellSlotLevel, number>>

export function naturalRecoveryBudget(classLevel: number): number {
  return Math.max(0, Math.ceil(Math.max(0, Math.floor(classLevel) || 0) / 2))
}

export function naturalRecoveryPlanCost(plan: SlotRestorePlan): number {
  let total = 0
  for (const level of SPELL_SLOT_LEVELS) {
    total += level * Math.max(0, Math.floor(plan[level] ?? 0))
  }
  return total
}

export function applyNaturalRecovery(
  state: CharacterState,
  definition: ClassEngineDefinition,
  plan: SlotRestorePlan,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const level = classLevelNumber(state)
  const view = listClassResourcesUnchecked(state, definition).find((row) => row.id === DRUID_NATURAL_RECOVERY_ID)
  if (!view || view.remaining <= 0) {
    return { ok: false, errors: ['Natural Recovery is not available until you finish a long rest.'] }
  }

  const budget = naturalRecoveryBudget(level)
  const errors: string[] = []
  let restoring = 0
  for (const slotLevel of SPELL_SLOT_LEVELS) {
    const count = Math.max(0, Math.floor(plan[slotLevel] ?? 0))
    if (count === 0) continue
    restoring += count
    if (slotLevel >= 6) {
      errors.push('Natural Recovery cannot restore 6th-level or higher slots.')
      continue
    }
    const used = state.spellSlots[slotLevel]?.used ?? 0
    if (count > used) {
      errors.push(`You have only used ${used} ${slotLevel}${ordinal(slotLevel)}-level slot${used === 1 ? '' : 's'}.`)
    }
  }
  if (restoring === 0) errors.push('Choose at least one expended spell slot to recover.')
  const cost = naturalRecoveryPlanCost(plan)
  if (cost > budget) {
    errors.push(
      `Those slots have a combined level of ${cost}. You can recover a combined level of ${budget} (half your Druid level, rounded up).`,
    )
  }
  if (errors.length) return { ok: false, errors }

  let slots = state.spellSlots
  for (const slotLevel of SPELL_SLOT_LEVELS) {
    const count = Math.max(0, Math.floor(plan[slotLevel] ?? 0))
    for (let i = 0; i < count; i += 1) {
      slots = restoreSpellSlot(slots, slotLevel)
    }
  }
  const spent = spendClassResource({ ...state, spellSlots: slots }, definition, DRUID_NATURAL_RECOVERY_ID)
  return { ok: true, state: spent }
}

function ordinal(level: number): string {
  if (level === 1) return 'st'
  if (level === 2) return 'nd'
  if (level === 3) return 'rd'
  return 'th'
}
