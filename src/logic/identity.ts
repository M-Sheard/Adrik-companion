import { classDefinition, classIdFromName, subclassDefinition, subclassIdFromName } from '../data/classCatalog.ts'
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

/**
 * Resolve a new-character draft. When `classId` is a catalog id for this
 * ruleset, that id is authoritative — display names are not. Name-only drafts
 * keep the legacy free-text path so older tests and restores stay unchanged.
 */
export function resolveCreatedClass(params: {
  className: string
  subclass: string
  level: number
  ruleset: RulesetId
  classId?: string | null
  subclassId?: string | null
}): {
  className: string
  subclass: string
  hitDie: number
  classes: ClassLevel[]
} {
  const level = Math.max(1, Math.min(20, Math.floor(params.level) || 1))
  const requestedId = params.classId?.trim() ?? ''
  const catalog = requestedId ? classDefinition(requestedId, params.ruleset) : null

  if (catalog) {
    let subclassId: string | null = null
    if (level >= catalog.subclassLevel) {
      if (params.subclassId) {
        const sub = subclassDefinition(catalog.id, params.subclassId, params.ruleset)
        if (sub && sub.classId === catalog.id) subclassId = sub.id
      }
      if (!subclassId && params.subclass) {
        subclassId = subclassIdFromName(catalog.id, params.subclass, params.ruleset)
      }
    }
    const sub = subclassId ? subclassDefinition(catalog.id, subclassId, params.ruleset) : null
    return {
      className: catalog.name,
      subclass: sub?.name ?? '',
      hitDie: catalog.hitDie,
      classes: [{ classId: catalog.id, subclassId, levels: level, choices: {} }],
    }
  }

  const classes = classLevelsFromIdentity(params.className, params.subclass, level, params.ruleset)
  const namedClassId = classIdFromName(params.className, params.ruleset)
  const nameCatalog = namedClassId ? classDefinition(namedClassId, params.ruleset) : null
  if (nameCatalog && level < nameCatalog.subclassLevel && classes[0]?.subclassId) {
    return {
      className: params.className.trim(),
      subclass: '',
      hitDie: hitDieForClass(params.className, params.ruleset),
      classes: classes.map((row, index) => (index === 0 ? { ...row, subclassId: null } : row)),
    }
  }

  return {
    className: params.className.trim(),
    subclass: params.subclass.trim(),
    hitDie: hitDieForClass(params.className, params.ruleset),
    classes,
  }
}

export function classIdFor(state: CharacterState, ruleset: RulesetId): string | null {
  return primaryClassLevel(state)?.classId ?? classRulesFor(state.identity.className, ruleset)?.id ?? null
}
