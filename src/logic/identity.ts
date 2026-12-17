import { classIdFromName, subclassIdFromName } from '../data/classCatalog.ts'
import type { Ability, CharacterState, ClassLevel } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'
import { classRulesById, classRulesFor, hitDieForClassName, spellcastingAbilityForClass } from './classRules.ts'

export function classLevelsFromIdentity(
  className: string,
  subclass: string,
  level: number,
): ClassLevel[] {
  const classId = classIdFromName(className)
  if (!classId) return []
  const subclassId = subclassIdFromName(classId, subclass, RULESET_2014_5E)
  return [
    {
      classId,
      subclassId,
      levels: Math.max(1, Math.min(20, Math.floor(level) || 1)),
      choices: {},
    },
  ]
}

export function primaryClassLevel(state: CharacterState): ClassLevel | null {
  return state.classes[0] ?? null
}

export function totalClassLevels(state: CharacterState): number {
  if (!state.classes.length) return state.identity.level
  return state.classes.reduce((sum, row) => sum + row.levels, 0)
}

export function isCleric(state: CharacterState): boolean {
  if (state.classes.some((row) => row.classId === 'cleric')) return true
  return state.identity.className.toLowerCase().includes('cleric')
}

export function isLightDomain(state: CharacterState): boolean {
  if (state.classes.some((row) => row.classId === 'cleric' && row.subclassId === 'cleric-light')) {
    return true
  }
  return isCleric(state) && state.identity.subclass.toLowerCase().includes('light')
}

export function isSpellcaster(state: CharacterState): boolean {
  if (spellcastingAbility(state)) return true
  return Object.values(state.spellSlots).some((row) => row.max > 0)
}

export function spellcastingAbility(state: CharacterState): Ability | null {
  if (state.spellcastingAbilityOverride) return state.spellcastingAbilityOverride
  const primary = primaryClassLevel(state)
  if (primary) {
    const fromCatalog = classRulesById(primary.classId)?.spellcasting?.ability ?? null
    if (fromCatalog) return fromCatalog
  }
  return spellcastingAbilityForClass(state.identity.className)
}

/** 2014 hit die by class name. Unknown classes use a d8. */
export function hitDieForClass(className: string): number {
  return hitDieForClassName(className)
}

export function classIdFor(state: CharacterState): string | null {
  return primaryClassLevel(state)?.classId ?? classRulesFor(state.identity.className)?.id ?? null
}
