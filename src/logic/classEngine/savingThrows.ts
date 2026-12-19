/**
 * Engine-granted saving throw proficiencies.
 *
 * Independent Character-tab ticks stay as stored. Diamond Soul and Slippery Mind
 * add proficiency through grant-proficiency without rewriting those ticks.
 */

import { ABILITIES, type Ability, type CharacterState } from '../../types.ts'
import { effectiveAbilityMod, effectiveProficiency } from '../calculations.ts'
import type { ResolvedFeature } from './types.ts'

export const SAVING_THROW_PROFICIENCY_IDS: Record<Ability, string> = {
  str: 'strength-saving-throws',
  dex: 'dexterity-saving-throws',
  con: 'constitution-saving-throws',
  int: 'intelligence-saving-throws',
  wis: 'wisdom-saving-throws',
  cha: 'charisma-saving-throws',
}

const ID_TO_ABILITY = new Map<string, Ability>(
  ABILITIES.map((ability) => [SAVING_THROW_PROFICIENCY_IDS[ability], ability]),
)

export function grantedSavingThrowAbilities(features: ResolvedFeature[]): Ability[] {
  const granted = new Set<Ability>()
  for (const feature of features) {
    for (const mechanic of feature.mechanics) {
      if (mechanic.mechanicId !== 'grant-proficiency') continue
      const list = mechanic.params?.proficiencies
      if (!Array.isArray(list)) continue
      for (const id of list) {
        if (typeof id !== 'string') continue
        const ability = ID_TO_ABILITY.get(id)
        if (ability) granted.add(ability)
      }
    }
  }
  return ABILITIES.filter((ability) => granted.has(ability))
}

export function isSavingThrowProficient(
  state: CharacterState,
  features: ResolvedFeature[],
  ability: Ability,
): boolean {
  return Boolean(state.savingThrowProficiency[ability]) || grantedSavingThrowAbilities(features).includes(ability)
}

export function savingThrowBonusFromFeatures(
  state: CharacterState,
  features: ResolvedFeature[],
  ability: Ability,
): number {
  const mod = effectiveAbilityMod(state, ability)
  const prof = isSavingThrowProficient(state, features, ability) ? effectiveProficiency(state) : 0
  return mod + prof
}
