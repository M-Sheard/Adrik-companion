/**
 * 2014 PHB Fiendish Resilience (The Fiend 10).
 *
 * Choose one damage type after a short or long rest. Bludgeoning, piercing, and
 * slashing remain legal picks; that resistance does not apply to damage from
 * magical or silvered weapons.
 */

import type { CharacterState } from '../../types.ts'
import { classLevelNumber } from './definition.ts'
import { PHB_DAMAGE_TYPES } from './production/phbChoices2014.ts'

export const FIENDISH_WEAPON_DAMAGE_TYPES = ['bludgeoning', 'piercing', 'slashing'] as const

export type FiendishWeaponDamageType = (typeof FIENDISH_WEAPON_DAMAGE_TYPES)[number]

export function isFiendishWeaponDamageType(id: string): id is FiendishWeaponDamageType {
  return (FIENDISH_WEAPON_DAMAGE_TYPES as readonly string[]).includes(id)
}

export function fiendishDamageTypeName(id: string): string {
  return PHB_DAMAGE_TYPES.find((row) => row.id === id)?.name ?? id
}

export function fiendishResilienceCurrentCopy(typeId: string): string {
  const name = fiendishDamageTypeName(typeId)
  if (isFiendishWeaponDamageType(typeId)) {
    return `Current resistance: ${name}. Magical or silvered weapons ignore this ${name.toLowerCase()} resistance.`
  }
  return `Current resistance: ${name}.`
}

export function fiendishResilienceExceptionCopy(): string {
  return 'If you choose bludgeoning, piercing, or slashing, magical or silvered weapons ignore that resistance.'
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
  if (!PHB_DAMAGE_TYPES.some((row) => row.id === damageType)) {
    return { ok: false, errors: ['Choose a 2014 PHB damage type.'] }
  }
  return {
    ok: true,
    state: { ...state, fiendishResilienceType: damageType, fiendishResilienceOpen: false },
  }
}
