import type { Ability, CharacterState, Equipment, Spell } from '../types.ts'
import { SKILLS } from '../types.ts'

export function abilityModifier(score: number): number {
  return Math.floor((Number(score) - 10) / 2)
}

/** 2014 PHB proficiency bonus. */
export function proficiencyBonus(level: number): number {
  const lvl = Math.max(1, Math.min(20, Math.floor(Number(level) || 1)))
  return 2 + Math.floor((lvl - 1) / 4)
}

export function formatMod(n: number): string {
  return n >= 0 ? `+${n}` : String(n)
}

export function effectiveAbilityMod(state: CharacterState, ability: Ability): number {
  if (state.overrides.abilityMods[ability] && state.abilityModOverrides[ability] != null) {
    return state.abilityModOverrides[ability]
  }
  return abilityModifier(state.abilities[ability])
}

export function effectiveProficiency(state: CharacterState): number {
  if (state.overrides.proficiency && state.proficiencyOverride != null) {
    return state.proficiencyOverride
  }
  return proficiencyBonus(state.identity.level)
}

export function calculatedSpellSaveDc(state: CharacterState): number {
  return 8 + effectiveProficiency(state) + effectiveAbilityMod(state, 'wis')
}

export function calculatedSpellAttack(state: CharacterState): number {
  return effectiveProficiency(state) + effectiveAbilityMod(state, 'wis')
}

export function effectiveSpellSaveDc(state: CharacterState): number {
  if (state.overrides.spellSaveDc && state.spellSaveDcOverride != null) {
    return state.spellSaveDcOverride
  }
  return calculatedSpellSaveDc(state)
}

export function effectiveSpellAttack(state: CharacterState): number {
  if (state.overrides.spellAttack && state.spellAttackOverride != null) {
    return state.spellAttackOverride
  }
  return calculatedSpellAttack(state)
}

export function calculatedInitiative(state: CharacterState): number {
  return effectiveAbilityMod(state, 'dex')
}

export function effectiveInitiative(state: CharacterState): number {
  if (state.overrides.initiative && state.initiativeOverride != null) {
    return state.initiativeOverride
  }
  return calculatedInitiative(state)
}

export function preparedSpellLimit(state: CharacterState): number {
  return Math.max(1, state.identity.level + effectiveAbilityMod(state, 'wis'))
}

export function preparedSpellCount(spells: Spell[]): number {
  return spells.filter((s) => s.kind === 'prepared' && s.prepared && s.level > 0).length
}

export function savingThrowBonus(state: CharacterState, ability: Ability): number {
  const mod = effectiveAbilityMod(state, ability)
  const prof = state.savingThrowProficiency[ability] ? effectiveProficiency(state) : 0
  return mod + prof
}

export function skillBonus(state: CharacterState, skillId: string): number {
  const skill = SKILLS.find((s) => s.id === skillId)
  if (!skill) return 0
  const mod = effectiveAbilityMod(state, skill.ability)
  const prof = state.skillProficiency[skillId] ? effectiveProficiency(state) : 0
  return mod + prof
}

/**
 * Breastplate: 14 + Dex modifier (max +2).
 * The brief's equipment breakdown uses a Dex contribution floor of 0
 * for this calculation (Adrik Dex 8 would otherwise be −1).
 */
export function breastplateDexContribution(dexMod: number): number {
  return Math.min(2, Math.max(0, dexMod))
}

export function calculatedEquipmentAc(equipment: Equipment[], dexMod: number): {
  total: number
  breakdown: string[]
} {
  const breakdown: string[] = []
  let total = 10 + dexMod
  breakdown.push(`Unarmoured 10 ${formatMod(dexMod)}`)

  const armor = equipment.find((e) => e.category === 'armor' && e.equipped)
  const shield = equipment.find((e) => e.category === 'shield' && e.equipped)

  if (armor) {
    const name = armor.name.toLowerCase()
    if (name.includes('breastplate') || name.includes('dragonguard')) {
      const dexPart = breastplateDexContribution(dexMod)
      total = 14 + dexPart + (armor.magicalBonus || 0)
      breakdown.length = 0
      breakdown.push('Breastplate 14')
      breakdown.push(`Dexterity contribution ${formatMod(dexPart)} (min 0, max +2)`)
      if (armor.magicalBonus) {
        breakdown.push(`Magical bonus ${formatMod(armor.magicalBonus)}`)
      }
    } else {
      total = 10 + dexMod + (armor.magicalBonus || 0)
      breakdown.push(`${armor.name} magical ${formatMod(armor.magicalBonus || 0)}`)
    }
  }

  if (shield) {
    const shieldBonus = 2 + (shield.magicalBonus || 0)
    total += shieldBonus
    breakdown.push(`Shield ${formatMod(shieldBonus)}`)
  }

  return { total, breakdown }
}

export function lightbringerAttackBonus(state: CharacterState): number {
  return effectiveAbilityMod(state, 'str') + effectiveProficiency(state) + 1
}

export function lightbringerDamageBonus(state: CharacterState): number {
  return effectiveAbilityMod(state, 'str') + 1
}

export function dwarfBaseSpeed(): number {
  return 25
}

export function calculatedSpeed(equipment: Equipment[]): number {
  const boots = equipment.find(
    (e) => e.equipped && e.name.toLowerCase().includes('striding'),
  )
  const base = dwarfBaseSpeed()
  if (boots) return Math.max(30, base)
  return base
}

export function effectiveSpeed(state: CharacterState): number {
  if (state.overrides.speed) return state.speed
  return calculatedSpeed(state.equipment)
}

export function effectiveAc(state: CharacterState): number {
  if (state.overrides.ac) return state.ac
  return calculatedEquipmentAc(state.equipment, effectiveAbilityMod(state, 'dex')).total
}
