/**
 * Equipped-weapon attacks from the character's own gear.
 * Missing weapon properties are reported. They are not guessed.
 */

import type { Ability, CharacterState, Equipment, ExtraWeapon, RulesetId } from '../types.ts'
import { engineFeatures } from './classAutomation.ts'
import { effectiveAbilityMod, effectiveProficiency, formatMod } from './calculations.ts'
import { parseAttackBonus } from './dice.ts'

export type WeaponAttack =
  | {
      kind: 'ready'
      source: 'equipment' | 'extra'
      id: string
      name: string
      attackBonus: number
      damage: string
      damageType: string
      damageBonus: number
      ability: Ability | null
      proficient: boolean | null
      note: string
    }
  | {
      kind: 'limited'
      source: 'equipment' | 'extra'
      id: string
      name: string
      damage: string
      damageType: string
      limitation: string
    }

const MODEL_LIMIT =
  'Thrown, reach, versatile, and two-handed use are not stored, so this attack uses only the recorded range, finesse, training, and magical bonus.'

export function equippedWeapons(equipment: Equipment[]): Equipment[] {
  return equipment.filter((item) => item.category === 'weapon' && item.equipped)
}

export function equippedArmourAndShields(equipment: Equipment[]): Equipment[] {
  return equipment.filter((item) => item.category === 'armor' || item.category === 'shield')
}

export function grantedWeaponProficiencies(state: CharacterState, ruleset: RulesetId): Set<string> {
  const granted = new Set<string>()
  for (const feature of engineFeatures(state, ruleset)) {
    for (const mechanic of feature.mechanics ?? []) {
      if (mechanic.mechanicId !== 'grant-proficiency') continue
      const list = mechanic.params?.proficiencies
      if (!Array.isArray(list)) continue
      for (const id of list) {
        if (typeof id === 'string' && id) granted.add(id)
      }
    }
  }
  return granted
}

function weaponIsProficient(item: Equipment, granted: Set<string>): boolean | null {
  const specific = item.weaponProficiencyId?.trim()
  if (specific && granted.has(specific)) return true
  if (item.weaponTraining === 'simple' && granted.has('simple-weapons')) return true
  if (item.weaponTraining === 'martial' && granted.has('martial-weapons')) return true
  if (item.weaponTraining === 'simple' || item.weaponTraining === 'martial' || specific) return false
  return null
}

function attackAbility(state: CharacterState, item: Equipment): { ability: Ability; note: string } | null {
  if (item.weaponRange !== 'melee' && item.weaponRange !== 'ranged') return null
  if (item.weaponRange === 'ranged') {
    if (item.weaponFinesse === true) {
      const str = effectiveAbilityMod(state, 'str')
      const dex = effectiveAbilityMod(state, 'dex')
      return dex >= str
        ? { ability: 'dex', note: 'Finesse, Dexterity' }
        : { ability: 'str', note: 'Finesse, Strength' }
    }
    if (item.weaponFinesse === false) {
      return { ability: 'dex', note: 'Ranged, Dexterity' }
    }
  }
  if (item.weaponFinesse == null) return null
  if (item.weaponFinesse) {
    const str = effectiveAbilityMod(state, 'str')
    const dex = effectiveAbilityMod(state, 'dex')
    return dex >= str
      ? { ability: 'dex', note: 'Finesse, Dexterity' }
      : { ability: 'str', note: 'Finesse, Strength' }
  }
  return { ability: 'str', note: 'Melee, Strength' }
}

function limitationFor(item: Equipment): string | null {
  const missing: string[] = []
  if (item.weaponRange !== 'melee' && item.weaponRange !== 'ranged') missing.push('melee or ranged')
  if ((item.weaponRange === 'melee' || item.weaponRange === 'ranged') && item.weaponFinesse == null) {
    missing.push('finesse')
  }
  if (item.weaponTraining !== 'simple' && item.weaponTraining !== 'martial' && !item.weaponProficiencyId?.trim()) {
    missing.push('simple or martial training')
  }
  if (!missing.length) return null
  return `${item.name} is equipped, but ${missing.join(' and ')} ${missing.length === 1 ? 'is' : 'are'} not recorded. Set those on the Character tab before this attack is calculated. ${MODEL_LIMIT}`
}

export function equipmentWeaponAttack(
  state: CharacterState,
  ruleset: RulesetId,
  item: Equipment,
): WeaponAttack {
  const limitation = limitationFor(item)
  if (limitation) {
    return {
      kind: 'limited',
      source: 'equipment',
      id: item.id,
      name: item.name,
      damage: item.damage,
      damageType: item.damageType,
      limitation,
    }
  }
  const ability = attackAbility(state, item)
  const proficient = weaponIsProficient(item, grantedWeaponProficiencies(state, ruleset))
  if (!ability || proficient == null) {
    return {
      kind: 'limited',
      source: 'equipment',
      id: item.id,
      name: item.name,
      damage: item.damage,
      damageType: item.damageType,
      limitation: `${item.name} does not have enough recorded weapon properties to calculate an attack.`,
    }
  }
  const magic = item.magicalBonus || 0
  const abilityMod = effectiveAbilityMod(state, ability.ability)
  const prof = proficient ? effectiveProficiency(state) : 0
  return {
    kind: 'ready',
    source: 'equipment',
    id: item.id,
    name: item.name,
    attackBonus: abilityMod + prof + magic,
    damage: item.damage,
    damageType: item.damageType,
    damageBonus: abilityMod + magic,
    ability: ability.ability,
    proficient,
    note: `${ability.note}${proficient ? ', proficient' : ', not proficient'}${magic ? `, magical ${formatMod(magic)}` : ''}. ${MODEL_LIMIT}`,
  }
}

function sameWeaponName(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase()
}

export function characterWeaponAttacks(state: CharacterState, ruleset: RulesetId): WeaponAttack[] {
  const equipped = equippedWeapons(state.equipment).map((item) => equipmentWeaponAttack(state, ruleset, item))
  const extras: WeaponAttack[] = []
  for (const weapon of state.extraWeapons) {
    if (equipped.some((entry) => sameWeaponName(entry.name, weapon.name))) continue
    extras.push(extraWeaponAttack(weapon))
  }
  return [...equipped, ...extras]
}

export function extraWeaponAttack(weapon: ExtraWeapon): WeaponAttack {
  const bonus = parseAttackBonus(weapon.attackBonus)
  if (bonus == null) {
    return {
      kind: 'limited',
      source: 'extra',
      id: weapon.id,
      name: weapon.name,
      damage: weapon.damage,
      damageType: weapon.damageType,
      limitation: `The stored attack bonus “${weapon.attackBonus}” is not a whole number, so this attack stays manual.`,
    }
  }
  return {
    kind: 'ready',
    source: 'extra',
    id: weapon.id,
    name: weapon.name,
    attackBonus: bonus,
    damage: weapon.damage,
    damageType: weapon.damageType,
    damageBonus: weapon.magicalBonus || 0,
    ability: null,
    proficient: null,
    note: 'Stored extra-weapon attack bonus.',
  }
}
