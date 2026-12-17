import { RULESET_2014_5E } from '../../types.ts'
import { primaryClassLevel } from './definition.ts'
import type { ClassEngineDefinition, EngineSubject } from './types.ts'

export type EngineGate = { ok: true } | { ok: false; errors: string[] }

/**
 * Public-boundary check: primary class id and CharacterRecord.ruleset must
 * match the definition. Does not infer ruleset from the definition.
 */
export function matchEngineSubject(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
): EngineGate {
  const errors: string[] = []
  const primary = primaryClassLevel(subject.state)
  if (!primary) {
    return { ok: false, errors: ['Character has no primary class for the class engine.'] }
  }
  if (primary.classId !== definition.id) {
    errors.push(`Character class "${primary.classId}" does not match definition "${definition.id}".`)
  }
  if (subject.ruleset !== definition.ruleset) {
    errors.push(`Character ruleset "${subject.ruleset}" does not match definition "${definition.ruleset}".`)
  }
  return errors.length ? { ok: false, errors } : { ok: true }
}

export function withEngineSubject<T>(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  run: () => T,
): { ok: true; value: T } | { ok: false; errors: string[] } {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  return { ok: true, value: run() }
}

/**
 * Null-definition resource route: 2014 Cleric dedicated fields only.
 * 2024 sheets and non-Clerics cannot spend or list those fields this way.
 */
export function matchLegacyClericResources(subject: EngineSubject): EngineGate {
  if (subject.ruleset !== RULESET_2014_5E) {
    return {
      ok: false,
      errors: ['Legacy Cleric resources require ruleset dnd-5e-2014.'],
    }
  }
  const primary = primaryClassLevel(subject.state)
  if (!primary) {
    return { ok: false, errors: ['Character has no primary class for the class engine.'] }
  }
  if (primary.classId !== 'cleric') {
    return {
      ok: false,
      errors: [`Legacy Cleric resources are not available for class "${primary.classId}".`],
    }
  }
  return { ok: true }
}
