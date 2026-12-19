import {
  domainSpellIdsForLevel,
  isDomainSpellId,
  resolveSpell,
} from '../data/spellLibrary.ts'
import type { CharacterState, RulesetId } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'
import { preparedSpellLimit } from './calculations.ts'
import { cantripProgressionForClass, type CantripProgression } from './classRules.ts'
import { isLightDomain } from './identity.ts'

/** Light Domain always-prepared spells. The same ids are ordinary spells for every other class. */
export function lightDomainSpellLocked(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): boolean {
  return isLightDomain(state, ruleset) && isDomainSpellId(spellId)
}

export function ordinaryPreparedIds(
  state: CharacterState,
  ruleset: RulesetId = RULESET_2014_5E,
): string[] {
  return (state.preparedSpellIds ?? []).filter((id) => {
    const spell = resolveSpell(state, id)
    if (!spell || spell.level <= 0) return false
    return !lightDomainSpellLocked(state, ruleset, id)
  })
}

export function preparedCount(state: CharacterState, ruleset: RulesetId = RULESET_2014_5E): number {
  return ordinaryPreparedIds(state, ruleset).length
}

export function cantripCount(state: CharacterState): number {
  return (state.knownCantripIds ?? []).filter((id) => {
    const spell = resolveSpell(state, id)
    return spell?.level === 0
  }).length
}

export type { CantripProgression }

export function cantripProgression(state: CharacterState, ruleset: RulesetId): CantripProgression {
  return cantripProgressionForClass(state.identity.className, state.identity.level, ruleset)
}

/** Numeric cap for display. Unsupported progression is 0, never a fail-open sentinel. */
export function cantripLimit(state: CharacterState, ruleset: RulesetId): number {
  const progression = cantripProgression(state, ruleset)
  return progression.kind === 'supported' ? progression.limit : 0
}

export type PrepareResult =
  | { ok: true; preparedSpellIds: string[] }
  | { ok: false; reason: string; preparedSpellIds: string[] }

export function togglePrepared(state: CharacterState, spellId: string, ruleset: RulesetId): PrepareResult {
  const spell = resolveSpell(state, spellId)
  const current = ordinaryPreparedIds(state, ruleset)
  if (!spell) {
    return { ok: false, reason: 'That spell is not in the library.', preparedSpellIds: current }
  }
  if (spell.level === 0) {
    return { ok: false, reason: 'Cantrips are chosen separately and do not use preparation slots.', preparedSpellIds: current }
  }
  if (lightDomainSpellLocked(state, ruleset, spellId)) {
    return { ok: false, reason: 'Light Domain spells are always prepared and do not use these slots.', preparedSpellIds: current }
  }
  if (current.includes(spellId)) {
    return { ok: true, preparedSpellIds: current.filter((id) => id !== spellId) }
  }
  const limit = preparedSpellLimit(state, ruleset)
  if (current.length >= limit) {
    return {
      ok: false,
      reason: `${state.identity.name} can prepare ${limit} spells (level + spellcasting modifier). Deselect one first. Domain spells do not count.`,
      preparedSpellIds: current,
    }
  }
  return { ok: true, preparedSpellIds: [...current, spellId] }
}

export type CantripResult =
  | { ok: true; knownCantripIds: string[] }
  | { ok: false; reason: string; knownCantripIds: string[] }

export function toggleCantrip(state: CharacterState, spellId: string, ruleset: RulesetId): CantripResult {
  const spell = resolveSpell(state, spellId)
  const current = [...(state.knownCantripIds ?? [])]
  if (!spell || spell.level !== 0) {
    return { ok: false, reason: 'Only cantrips can be chosen here.', knownCantripIds: current }
  }
  if (current.includes(spellId)) {
    return { ok: true, knownCantripIds: current.filter((id) => id !== spellId) }
  }
  const progression = cantripProgression(state, ruleset)
  if (progression.kind === 'unsupported') {
    return {
      ok: false,
      reason: `Cantrip progression is not available for this ${state.identity.className || 'character'} (${ruleset}). Cantrips cannot be added.`,
      knownCantripIds: current,
    }
  }
  if (current.length >= progression.limit) {
    return {
      ok: false,
      reason: `A level ${state.identity.level} ${state.identity.className || 'character'} knows ${progression.limit} cantrips. Deselect one to choose another.`,
      knownCantripIds: current,
    }
  }
  return { ok: true, knownCantripIds: [...current, spellId] }
}

export function domainSpells(state: CharacterState, ruleset: RulesetId) {
  if (!isLightDomain(state, ruleset)) return []
  return domainSpellIdsForLevel(state.identity.level)
    .map((id) => resolveSpell(state, id))
    .filter((spell): spell is NonNullable<typeof spell> => Boolean(spell))
}
