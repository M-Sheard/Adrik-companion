/**
 * 2014 PHB Fiendish Resilience (The Fiend 10).
 *
 * After a short or long rest, choose one damage type other than bludgeoning,
 * piercing, or slashing. Existing saved types are not rewritten on load.
 */

import type { CharacterState } from '../../types.ts'
import { classLevelNumber } from './definition.ts'
import { PHB_DAMAGE_TYPES } from './production/phbChoices2014.ts'

export const FIENDISH_EXCLUDED_DAMAGE_TYPES = ['bludgeoning', 'piercing', 'slashing'] as const

export type FiendishExcludedDamageType = (typeof FIENDISH_EXCLUDED_DAMAGE_TYPES)[number]

export function isFiendishExcludedDamageType(id: string): id is FiendishExcludedDamageType {
  return (FIENDISH_EXCLUDED_DAMAGE_TYPES as readonly string[]).includes(id)
}

export function fiendishResilienceSelectableTypes() {
  return PHB_DAMAGE_TYPES.filter((row) => !isFiendishExcludedDamageType(row.id))
}

export function fiendishDamageTypeName(id: string): string {
  return PHB_DAMAGE_TYPES.find((row) => row.id === id)?.name ?? id
}

export function fiendishResilienceCurrentCopy(typeId: string): string {
  return `Current resistance: ${fiendishDamageTypeName(typeId)}.`
}

export function chooseFiendishResilience(
  state: CharacterState,
  damageType: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (state.classes[0]?.subclassId !== 'warlock-fiend' || classLevelNumber(state) < 10) {
    return { ok: false, errors: ['Fiendish Resilience requires The Fiend at 10th level.'] }
  }
  if (state.fiendishResilienceOpen !== true) {
    return { ok: false, errors: ['Choose a damage type when you finish a short or long rest.'] }
  }
  if (isFiendishExcludedDamageType(damageType) || !PHB_DAMAGE_TYPES.some((row) => row.id === damageType)) {
    return {
      ok: false,
      errors: ['Choose a 2014 PHB damage type other than bludgeoning, piercing, or slashing.'],
    }
  }
  return {
    ok: true,
    state: { ...state, fiendishResilienceType: damageType, fiendishResilienceOpen: false },
  }
}
