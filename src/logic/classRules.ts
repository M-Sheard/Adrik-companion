import {
  classDefinition,
  classDefinitionForName,
  classIdFromName,
  type ClassDefinition,
} from '../data/classCatalog.ts'
import type { Ability, RulesetId } from '../types.ts'

export type ArmorKind = 'light' | 'medium' | 'heavy'

export function classRulesFor(className: string, ruleset: RulesetId): ClassDefinition | null {
  return classDefinitionForName(className, ruleset)
}

export function classRulesById(classId: string, ruleset: RulesetId): ClassDefinition | null {
  return classDefinition(classId, ruleset)
}

export function spellcastingAbilityForClass(className: string, ruleset: RulesetId): Ability | null {
  return classDefinitionForName(className, ruleset)?.spellcasting?.ability ?? null
}

export function hitDieForClassName(className: string, ruleset: RulesetId): number {
  return classDefinitionForName(className, ruleset)?.hitDie ?? 8
}

export function isPreparedCasterClass(className: string, ruleset: RulesetId): boolean {
  return classDefinitionForName(className, ruleset)?.spellcasting?.preparedStyle === 'prepared'
}

export function cantripsKnownForClass(className: string, level: number, ruleset: RulesetId): number | null {
  const id = classIdFromName(className, ruleset)
  if (!id) return null
  if (ruleset !== 'dnd-5e-2014') return null
  const row = CANTRIPS_AT_2014[id]
  if (!row) return null
  const lvl = Math.max(1, Math.min(20, Math.floor(level) || 1))
  if (lvl >= 10) return row[2]
  if (lvl >= 4) return row[1]
  return row[0]
}

/**
 * Live cantrip progression for a class name + ruleset.
 * `supported` with limit 0 is a real no-cantrip class (2014 Paladin, Fighter).
 * `unsupported` means this ruleset has no cantrip table for that class — not a
 * silent 2014 fallback and not a numeric sentinel.
 */
export type CantripProgression =
  | { kind: 'supported'; limit: number }
  | { kind: 'unsupported' }

export function cantripProgressionForClass(
  className: string,
  level: number,
  ruleset: RulesetId,
): CantripProgression {
  const known = cantripsKnownForClass(className, level, ruleset)
  if (known != null) return { kind: 'supported', limit: known }
  if (classDefinitionForName(className, ruleset)) return { kind: 'supported', limit: 0 }
  return { kind: 'unsupported' }
}

const CANTRIPS_AT_2014: Record<string, [number, number, number]> = {
  cleric: [3, 4, 5],
  wizard: [3, 4, 5],
  druid: [2, 3, 4],
  bard: [2, 3, 4],
  sorcerer: [4, 5, 6],
  warlock: [2, 3, 4],
}

/** Named 2014 armour. First match wins; more specific names must come first. */
const NAMED_ARMOUR: { match: string; kind: ArmorKind; base: number }[] = [
  { match: 'half plate', kind: 'medium', base: 15 },
  { match: 'chain mail', kind: 'heavy', base: 16 },
  { match: 'ring mail', kind: 'heavy', base: 14 },
  { match: 'chain shirt', kind: 'medium', base: 13 },
  { match: 'studded leather', kind: 'light', base: 12 },
  { match: 'scale mail', kind: 'medium', base: 14 },
  { match: 'breastplate', kind: 'medium', base: 14 },
  { match: 'dragonguard', kind: 'medium', base: 14 },
  { match: 'splint', kind: 'heavy', base: 17 },
  { match: 'plate', kind: 'heavy', base: 18 },
  { match: 'hide', kind: 'medium', base: 12 },
  { match: 'padded', kind: 'light', base: 11 },
  { match: 'leather', kind: 'light', base: 11 },
]

export function inferArmorFromName(name: string): { kind: ArmorKind; base: number } | null {
  const key = name.trim().toLowerCase()
  if (!key) return null
  return NAMED_ARMOUR.find((row) => key.includes(row.match)) ?? null
}
