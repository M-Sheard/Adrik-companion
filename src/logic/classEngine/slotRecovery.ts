/**
 * Shared expended-slot recovery (Natural Recovery, Arcane Recovery).
 *
 * Budget = ceil(class level / 2). Combined slot level of restored slots
 * cannot exceed the budget. 6th-level and higher slots cannot be recovered.
 *
 * The two PHB recoveries do not share a window:
 * - Circle of the Land Natural Recovery: during an unfinished short rest
 * - Wizard Arcane Recovery: after a short rest has finished
 */

import { SPELL_SLOT_LEVELS, type CharacterState, type SpellSlotLevel } from '../../types.ts'
import { classLevelNumber } from './definition.ts'
import { allResources, engineReadiness } from './definition.ts'
import { writeUsage } from './compatibility.ts'
import { listClassResourcesUnchecked } from './resources.ts'
import type { ClassEngineDefinition } from './types.ts'

export const DRUID_NATURAL_RECOVERY_ID = 'druid-land-natural-recovery' as const
export const WIZARD_ARCANE_RECOVERY_ID = 'wizard-arcane-recovery' as const

export type SlotRestorePlan = Partial<Record<SpellSlotLevel, number>>

export function slotRecoveryBudget(classLevel: number): number {
  return Math.max(0, Math.ceil(Math.max(0, Math.floor(classLevel) || 0) / 2))
}

/** @deprecated Use slotRecoveryBudget. Kept so Land tests and UI keep compiling. */
export function naturalRecoveryBudget(classLevel: number): number {
  return slotRecoveryBudget(classLevel)
}

export function slotRecoveryPlanCost(plan: SlotRestorePlan): number {
  let cost = 0
  for (const level of SPELL_SLOT_LEVELS) {
    cost += level * Math.max(0, Math.floor(plan[level] ?? 0))
  }
  return cost
}

export function naturalRecoveryPlanCost(plan: SlotRestorePlan): number {
  return slotRecoveryPlanCost(plan)
}

export function applySlotRecoveryBudget(
  state: CharacterState,
  plan: SlotRestorePlan,
  budget: number,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (budget <= 0) {
    return { ok: false, errors: ['This character has no slot-recovery budget at this level.'] }
  }
  let next = { ...state, spellSlots: { ...state.spellSlots } }
  let cost = 0
  for (const level of SPELL_SLOT_LEVELS) {
    const count = Math.max(0, Math.floor(plan[level] ?? 0))
    if (count <= 0) continue
    if (level >= 6) {
      errors.push('6th-level and higher slots cannot be recovered this way.')
      continue
    }
    const slot = state.spellSlots[level]
    if (count > slot.used) {
      errors.push(`Only ${slot.used} expended ${level}-level slot(s) can be recovered.`)
      continue
    }
    cost += level * count
    next.spellSlots[level] = { ...slot, used: slot.used - count }
  }
  if (cost <= 0) errors.push('Choose at least one expended slot to recover.')
  if (cost > budget) {
    errors.push(`Those slots total combined level ${cost}; the budget is ${budget}.`)
  }
  if (errors.length) return { ok: false, errors }
  return { ok: true, state: next }
}

function omitRecoveryWindow(state: CharacterState): CharacterState {
  if (state.slotRecoveryWindow === undefined) return state
  const next = { ...state }
  delete next.slotRecoveryWindow
  return next
}

export function applySlotRecovery(
  state: CharacterState,
  definition: ClassEngineDefinition,
  resourceId: string,
  plan: SlotRestorePlan,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const ready = engineReadiness(definition)
  if (!ready.ok) return ready
  const resource = allResources(definition).find((row) => row.id === resourceId)
  if (!resource?.slotRecoveryWindow) {
    return { ok: false, errors: ['That resource does not recover expended spell slots.'] }
  }
  if (state.slotRecoveryWindow !== resource.slotRecoveryWindow) {
    return {
      ok: false,
      errors: [
        resource.slotRecoveryWindow === 'during-short-rest'
          ? 'Natural Recovery can only be used during a short rest, before the rest finishes.'
          : 'Arcane Recovery can only be used after you finish a short rest.',
      ],
    }
  }
  const view = listClassResourcesUnchecked(state, definition).find((row) => row.id === resourceId)
  if (!view || view.remaining <= 0) {
    return { ok: false, errors: [`${resource.name} has already been used and returns after a long rest.`] }
  }
  const budget = slotRecoveryBudget(classLevelNumber(state))
  const restored = applySlotRecoveryBudget(state, plan, budget)
  if (!restored.ok) return restored
  const spent = writeUsage(restored.state, resourceId, view.max)
  return { ok: true, state: omitRecoveryWindow(spent) }
}

export function applyNaturalRecovery(
  state: CharacterState,
  definition: ClassEngineDefinition,
  plan: SlotRestorePlan,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  return applySlotRecovery(state, definition, DRUID_NATURAL_RECOVERY_ID, plan)
}

export function applyArcaneRecovery(
  state: CharacterState,
  definition: ClassEngineDefinition,
  plan: SlotRestorePlan,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  return applySlotRecovery(state, definition, WIZARD_ARCANE_RECOVERY_ID, plan)
}

export function beginShortRestWindow(
  state: CharacterState,
  definition: ClassEngineDefinition,
): CharacterState {
  const views = listClassResourcesUnchecked(state, definition)
  const during = views.find(
    (row) => row.slotRecoveryWindow === 'during-short-rest' && row.remaining > 0,
  )
  if (during) return { ...state, slotRecoveryWindow: 'during-short-rest' }
  return omitRecoveryWindow(state)
}

export function afterShortRestWindow(
  state: CharacterState,
  definition: ClassEngineDefinition,
): CharacterState {
  let next = state
  if (next.pactMagicUsage) {
    next = { ...next, pactMagicUsage: { ...next.pactMagicUsage, used: 0 } }
  }
  const views = listClassResourcesUnchecked(next, definition)
  const after = views.find(
    (row) => row.slotRecoveryWindow === 'after-short-rest' && row.remaining > 0,
  )
  if (after) return { ...next, slotRecoveryWindow: 'after-short-rest' }
  return omitRecoveryWindow(next)
}

export function cancelShortRestWindow(state: CharacterState): CharacterState {
  return omitRecoveryWindow(state)
}

export function clearRecoveryWindowOnLongRest(state: CharacterState): CharacterState {
  let next = omitRecoveryWindow(state)
  if (next.createdSpellSlots) {
    const slots = { ...next.spellSlots }
    for (const level of SPELL_SLOT_LEVELS) {
      const extra = next.createdSpellSlots[level] ?? 0
      if (!extra) continue
      const row = slots[level]
      const max = Math.max(0, row.max - extra)
      slots[level] = { max, used: Math.min(max, row.used) }
    }
    next = { ...next, spellSlots: slots }
    delete next.createdSpellSlots
  }
  if (next.pactMagicUsage) {
    next = {
      ...next,
      pactMagicUsage: { ...next.pactMagicUsage, used: 0 },
    }
  }
  return next
}
