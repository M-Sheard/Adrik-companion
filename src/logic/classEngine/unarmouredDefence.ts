/**
 * Shared Unarmoured Defence extras from the registered mechanic.
 * Dexterity is already in the unarmoured 10 + Dex base. Extra abilities
 * (Constitution or Wisdom) are added only when no armour is worn.
 */

import type { Ability, CharacterState } from '../../types.ts'
import { ABILITIES } from '../../types.ts'
import { effectiveAbilityMod } from '../calculations.ts'
import type { ResolvedFeature } from './types.ts'

export type UnarmouredDefenceContribution = {
  ability: Ability
  modifier: number
}

export function unarmouredBaseAc(features: ResolvedFeature[]): number {
  let base = 10
  for (const feature of features) {
    for (const mechanic of feature.mechanics) {
      if (mechanic.mechanicId !== 'unarmoured-defence') continue
      const candidate = Number(mechanic.params?.base)
      if (Number.isFinite(candidate) && candidate > base) {
        base = Math.floor(candidate)
      }
    }
  }
  return base
}

function isAbility(value: unknown): value is Ability {
  return typeof value === 'string' && (ABILITIES as readonly string[]).includes(value)
}

function abilityList(value: unknown): Ability[] {
  if (!Array.isArray(value)) return []
  return value.filter(isAbility)
}

function shieldEquipped(state: CharacterState): boolean {
  return state.equipment.some((item) => item.category === 'shield' && item.equipped)
}

/**
 * Extra ability modifiers granted by `unarmoured-defence` mechanics.
 * Omits Dexterity (already applied as unarmoured Dex). Omits extras when the
 * mechanic forbids a shield and a shield is equipped. Callers still ignore
 * these extras when armour is worn.
 */
export function unarmouredDefenceContributions(
  features: ResolvedFeature[],
  state: CharacterState,
): UnarmouredDefenceContribution[] {
  const extras: UnarmouredDefenceContribution[] = []
  const seen = new Set<Ability>()
  const holdingShield = shieldEquipped(state)
  for (const feature of features) {
    for (const mechanic of feature.mechanics) {
      if (mechanic.mechanicId !== 'unarmoured-defence') continue
      const withShield = mechanic.params?.withShield !== false
      if (!withShield && holdingShield) continue
      for (const ability of abilityList(mechanic.params?.abilities)) {
        if (ability === 'dex') continue
        if (seen.has(ability)) continue
        seen.add(ability)
        extras.push({ ability, modifier: effectiveAbilityMod(state, ability) })
      }
    }
  }
  return extras
}
