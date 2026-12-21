import { isDomainSpellId } from '../data/spellLibrary.ts'
import type { Ability, ArmorKind, CharacterState, Equipment, RulesetId, Spell, SpellSlots } from '../types.ts'
import { ABILITY_LABELS, RULESET_2014_5E, SKILLS, SPELL_SLOT_LEVELS, emptySpellSlots } from '../types.ts'
import { inventoryDisplayName } from './equipmentCatalog.ts'
import { inferArmorFromName, isPreparedCasterClass } from './classRules.ts'
import { engineDefinitionFor } from './classEngine/production/index.ts'
import { resolveFeaturesUnchecked } from './classEngine/resolve.ts'
import { isLightDomain, spellcastingAbility } from './identity.ts'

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

export function calculatedSpellSaveDc(state: CharacterState, ruleset: RulesetId): number {
  const ability = spellcastingAbility(state, ruleset)
  if (!ability) return 0
  return 8 + effectiveProficiency(state) + effectiveAbilityMod(state, ability)
}

export function calculatedSpellAttack(state: CharacterState, ruleset: RulesetId): number {
  const ability = spellcastingAbility(state, ruleset)
  if (!ability) return 0
  return effectiveProficiency(state) + effectiveAbilityMod(state, ability)
}

export function effectiveSpellSaveDc(state: CharacterState, ruleset: RulesetId): number {
  if (state.overrides.spellSaveDc && state.spellSaveDcOverride != null) {
    return state.spellSaveDcOverride
  }
  return calculatedSpellSaveDc(state, ruleset)
}

export function effectiveSpellAttack(state: CharacterState, ruleset: RulesetId): number {
  if (state.overrides.spellAttack && state.spellAttackOverride != null) {
    return state.spellAttackOverride
  }
  return calculatedSpellAttack(state, ruleset)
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

export function preparedSpellLimit(state: CharacterState, ruleset: RulesetId): number {
  const ability = spellcastingAbility(state, ruleset)
  if (!ability || !isPreparedCasterClass(state.identity.className, ruleset)) return 0
  const classId = state.classes[0]?.classId
  const halfCasters = classId === 'paladin' || classId === 'ranger' || classId === 'artificer'
  const level = halfCasters ? Math.floor(state.identity.level / 2) : state.identity.level
  return Math.max(1, level + effectiveAbilityMod(state, ability))
}

export function preparedSpellCountFromList(spells: Spell[]): number {
  return spells.filter((s) => s.kind === 'prepared' && s.prepared && s.level > 0).length
}

export function preparedSpellCount(state: CharacterState, ruleset: RulesetId = RULESET_2014_5E): number {
  if (Array.isArray(state.preparedSpellIds)) {
    return state.preparedSpellIds.filter((id) => !(isLightDomain(state, ruleset) && isDomainSpellId(id))).length
  }
  return preparedSpellCountFromList(state.spells)
}

export function passivePerception(state: CharacterState): number {
  return 10 + skillBonus(state, 'perception')
}

export function savingThrowBonus(state: CharacterState, ability: Ability): number {
  const mod = effectiveAbilityMod(state, ability)
  const prof = state.savingThrowProficiency[ability] ? effectiveProficiency(state) : 0
  return mod + prof
}

/**
 * True when the primary class has selected this skill id as a choice option.
 * Expertise options use skill ids; Fighting Style and maneuver ids do not overlap.
 */
function expertiseChoiceIsGranted(state: CharacterState, featureId: string): boolean {
  const classId = state.classes[0]?.classId
  if (!classId) return true
  const definition = engineDefinitionFor(classId, RULESET_2014_5E)
  if (!definition) return true
  return resolveFeaturesUnchecked(state, definition).some((feature) => feature.id === featureId)
}

export function hasSkillExpertise(state: CharacterState, skillId: string): boolean {
  const choices = state.classes[0]?.choices
  if (!choices) return false
  return Object.entries(choices).some(([featureId, selected]) => {
    if (!selected.includes(skillId)) return false
    if (!(/expertise/i.test(featureId) || /knowledge-blessings/i.test(featureId))) return false
    return expertiseChoiceIsGranted(state, featureId)
  })
}

export function skillBonus(state: CharacterState, skillId: string): number {
  const skill = SKILLS.find((s) => s.id === skillId)
  if (!skill) return 0
  const mod = effectiveAbilityMod(state, skill.ability)
  if (!state.skillProficiency[skillId]) return mod
  const prof = effectiveProficiency(state)
  return mod + (hasSkillExpertise(state, skillId) ? prof * 2 : prof)
}

/**
 * Medium armour Dexterity contribution: Dex modifier, maximum +2.
 * A negative Dexterity modifier applies; there is no floor at 0.
 */
export function breastplateDexContribution(dexMod: number): number {
  return Math.min(2, dexMod)
}

export function mediumArmorDexContribution(dexMod: number): number {
  return Math.min(2, dexMod)
}

function resolvedArmor(item: Equipment): { kind: ArmorKind; base: number } | null {
  if (item.armorKind && item.armorBase != null) return { kind: item.armorKind, base: item.armorBase }
  return inferArmorFromName(item.name)
}

export type UnarmouredDefenceBonus = {
  ability: Ability
  modifier: number
}

export function calculatedEquipmentAc(
  equipment: Equipment[],
  dexMod: number,
  unarmouredDefence: UnarmouredDefenceBonus[] = [],
  unarmouredBase = 10,
): {
  total: number
  breakdown: string[]
} {
  const breakdown: string[] = []
  const baseAc = Math.max(10, Math.floor(unarmouredBase) || 10)
  let total = baseAc + dexMod
  breakdown.push(`Unarmoured ${baseAc} ${formatMod(dexMod)}`)

  const armor = equipment.find((e) => e.category === 'armor' && e.equipped)
  const shield = equipment.find((e) => e.category === 'shield' && e.equipped)

  if (armor) {
    const resolved = resolvedArmor(armor)
    if (resolved) {
      let dexPart = 0
      let dexNote = 'heavy armour, no Dexterity'
      if (resolved.kind === 'light') {
        dexPart = dexMod
        dexNote = 'light armour, full Dexterity'
      } else if (resolved.kind === 'medium') {
        dexPart = mediumArmorDexContribution(dexMod)
        dexNote = 'medium armour, max +2'
      }
      total = resolved.base + dexPart + (armor.magicalBonus || 0)
      breakdown.length = 0
      breakdown.push(`${inventoryDisplayName(armor)} ${resolved.base}`)
      breakdown.push(`Dexterity ${formatMod(dexPart)} (${dexNote})`)
      if (armor.magicalBonus) {
        breakdown.push(`Enhancement ${formatMod(armor.magicalBonus)}`)
      }
    } else {
      total = 10 + dexMod + (armor.magicalBonus || 0)
      breakdown.push(`${inventoryDisplayName(armor)} (unrecognised armour) enhancement ${formatMod(armor.magicalBonus || 0)}`)
    }
  } else {
    for (const extra of unarmouredDefence) {
      if (extra.ability === 'dex') continue
      total += extra.modifier
      breakdown.push(`${ABILITY_LABELS[extra.ability]} ${formatMod(extra.modifier)} (Unarmoured Defence)`)
    }
  }

  if (shield) {
    const shieldBonus = 2 + (shield.magicalBonus || 0)
    total += shieldBonus
    breakdown.push(`Shield ${formatMod(shieldBonus)}`)
  }

  return { total, breakdown }
}

export function dwarfBaseSpeed(): number {
  return 25
}

export function baseSpeedForRace(race: string, ruleset: RulesetId = RULESET_2014_5E): number {
  if (ruleset !== RULESET_2014_5E) return 30
  const key = race.trim().toLowerCase()
  if (key === 'wood elf') return 35
  if (key.includes('dwarf') || key.includes('halfling') || key.includes('gnome')) return 25
  return 30
}

export function calculatedSpeed(state: CharacterState, ruleset: RulesetId = RULESET_2014_5E): number {
  const boots = state.equipment.find(
    (e) => e.equipped && e.name.toLowerCase().includes('striding'),
  )
  const racialBase = ruleset === RULESET_2014_5E && state.racialSpeedFeet != null
    ? state.racialSpeedFeet
    : baseSpeedForRace(state.identity.race, ruleset)
  const mobileBonus = ruleset === RULESET_2014_5E && (state.feats ?? []).some((feat) => feat.featId === 'mobile') ? 10 : 0
  const base = racialBase + mobileBonus
  if (boots) return Math.max(30, base)
  return base
}

export function effectiveSpeed(state: CharacterState, ruleset: RulesetId = RULESET_2014_5E): number {
  if (state.overrides.speed) return state.speed
  return calculatedSpeed(state, ruleset)
}

export function effectiveAc(state: CharacterState, unarmouredDefence: UnarmouredDefenceBonus[] = []): number {
  if (state.overrides.ac) return state.ac
  return calculatedEquipmentAc(state.equipment, effectiveAbilityMod(state, 'dex'), unarmouredDefence).total
}

export function concentrationSaveDc(damage: number): number {
  return Math.max(10, Math.floor(Math.max(0, damage) / 2))
}

export function attunedCount(equipment: Equipment[]): number {
  return equipment.filter((item) => item.attuned).length
}

/** 2014 cleric spell slots by class level. */
const CLERIC_SLOTS: Record<number, number[]> = {
  1: [2],
  2: [3],
  3: [4, 2],
  4: [4, 3],
  5: [4, 3, 2],
  6: [4, 3, 3],
  7: [4, 3, 3, 1],
  8: [4, 3, 3, 2],
  9: [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1],
  12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1],
  14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
}

export function clericSpellSlotsForLevel(level: number): SpellSlots {
  const lvl = Math.max(1, Math.min(20, Math.floor(level) || 1))
  const row = CLERIC_SLOTS[lvl] ?? CLERIC_SLOTS[5]
  const slots = emptySpellSlots()
  SPELL_SLOT_LEVELS.forEach((slotLevel, index) => {
    const max = row[index] ?? 0
    slots[slotLevel] = { max, used: 0 }
  })
  return slots
}

export function mergeSpellSlotMaxes(current: SpellSlots, nextMaxes: SpellSlots): SpellSlots {
  const merged = emptySpellSlots()
  for (const level of SPELL_SLOT_LEVELS) {
    const max = nextMaxes[level].max
    merged[level] = { max, used: Math.min(max, current[level]?.used ?? 0) }
  }
  return merged
}

export function channelDivinityMax(level: number): number {
  if (level >= 18) return 3
  if (level >= 6) return 2
  if (level >= 2) return 1
  return 0
}

export function wardingFlareMax(wisMod: number): number {
  return Math.max(1, wisMod)
}

export function clericCantripsKnown(level: number): number {
  if (level >= 10) return 5
  if (level >= 4) return 4
  return 3
}

export function destroyUndeadCr(level: number): string {
  if (level >= 17) return '4'
  if (level >= 14) return '3'
  if (level >= 11) return '2'
  if (level >= 8) return '1'
  if (level >= 5) return '1/2'
  return '—'
}

export function hasAsiAtLevel(level: number): boolean {
  return level === 4 || level === 8 || level === 12 || level === 16 || level === 19
}

export function hillDwarfHpOnLevelUp(conMod: number, rolled: number): number {
  return Math.max(1, rolled + conMod + 1)
}

export function averageClericHitDie(): number {
  return 5
}

/** Effective max HP. 2014 exhaustion 4+ halves maximum HP. 2024 exhaustion is not automated. */
export function effectiveMaxHp(state: CharacterState, ruleset: RulesetId): number {
  if (ruleset === RULESET_2014_5E && state.exhaustion >= 4) return Math.floor(state.maxHp / 2)
  return state.maxHp
}
