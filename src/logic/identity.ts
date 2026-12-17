import { classDefinition, classIdFromName, subclassIdFromName } from '../data/classCatalog.ts'
import type { Ability, CharacterState, ClassLevel, RulesetId } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'
import { classRulesById, classRulesFor, hitDieForClassName, spellcastingAbilityForClass } from './classRules.ts'

export function classLevelsFromIdentity(
  className: string,
  subclass: string,
  level: number,
  ruleset: RulesetId,
): ClassLevel[] {
  const classId = classIdFromName(className, ruleset)
  if (!classId) return []
  const subclassId = subclassIdFromName(classId, subclass, ruleset)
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

/** True only when this ruleset’s catalog defines Cleric and the sheet is one. */
export function isCleric(state: CharacterState, ruleset: RulesetId): boolean {
  if (!classDefinition('cleric', ruleset)) return false
  if (state.classes.some((row) => row.classId === 'cleric')) return true
  if (ruleset !== RULESET_2014_5E) return false
  return state.identity.className.toLowerCase().includes('cleric')
}

export function isLightDomain(state: CharacterState, ruleset: RulesetId): boolean {
  if (!isCleric(state, ruleset)) return false
  if (state.classes.some((row) => row.classId === 'cleric' && row.subclassId === 'cleric-light')) {
    return true
  }
  if (ruleset !== RULESET_2014_5E) return false
  return state.identity.subclass.toLowerCase().includes('light')
}

export function isSpellcaster(state: CharacterState, ruleset: RulesetId): boolean {
  if (spellcastingAbility(state, ruleset)) return true
  return Object.values(state.spellSlots).some((row) => row.max > 0)
}

export function spellcastingAbility(state: CharacterState, ruleset: RulesetId): Ability | null {
  if (state.spellcastingAbilityOverride) return state.spellcastingAbilityOverride
  const primary = primaryClassLevel(state)
  if (primary) {
    const fromCatalog = classRulesById(primary.classId, ruleset)?.spellcasting?.ability ?? null
    if (fromCatalog) return fromCatalog
  }
  return spellcastingAbilityForClass(state.identity.className, ruleset)
}

/** Hit die from this ruleset’s catalog. Unknown classes use a d8. */
export function hitDieForClass(className: string, ruleset: RulesetId): number {
  return hitDieForClassName(className, ruleset)
}

export function classIdFor(state: CharacterState, ruleset: RulesetId): string | null {
  return primaryClassLevel(state)?.classId ?? classRulesFor(state.identity.className, ruleset)?.id ?? null
}
