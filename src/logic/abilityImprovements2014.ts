import type { Ability, AbilityImprovementSelection, CharacterState } from '../types.ts'
export type { AbilityImprovementSelection } from '../types.ts'
import { ABILITIES } from '../types.ts'
import { featDefinition2014 } from '../data/feats2014.ts'

export type AbilityImprovementResult =
  | { ok: true; state: CharacterState }
  | { ok: false; errors: string[] }

function baseScoresFor(state: CharacterState): Record<Ability, number> {
  if (state.baseAbilityScores) return { ...state.baseAbilityScores }
  return Object.fromEntries(ABILITIES.map((ability) => [
    ability,
    state.abilities[ability] - (state.racialAbilityBonuses?.[ability] ?? 0),
  ])) as Record<Ability, number>
}

export function validateAbilityImprovement(
  state: CharacterState,
  selection: AbilityImprovementSelection | undefined,
): string[] {
  if (!selection) return ['Choose an Ability Score Improvement or a feat before confirming this level.']
  const base = baseScoresFor(state)
  const racial = state.racialAbilityBonuses ?? {}
  const errors: string[] = []

  if (selection.kind === 'increase') {
    const entries = Object.entries(selection.increases) as [Ability, number][]
    const total = entries.reduce((sum, [, amount]) => sum + amount, 0)
    if (!entries.length || entries.some(([ability, amount]) => !ABILITIES.includes(ability) || ![1, 2].includes(amount)) || total !== 2) {
      return ['An ability improvement must be +2 to one ability or +1 to each of two abilities.']
    }
    for (const [ability, amount] of entries) {
      if (base[ability] + (racial[ability] ?? 0) + amount > 20) {
        errors.push(`${ability.toUpperCase()} would exceed the maximum ability score of 20.`)
      }
    }
    return errors
  }

  const definition = featDefinition2014(selection.featId)
  if (!definition) return ['Choose a valid feat from the supported 2014 SRD catalogue.']
  if ((state.feats ?? []).some((item) => item.featId === definition.id)) {
    errors.push(`${definition.name} is already recorded; this feat cannot be selected again here.`)
  }
  for (const [ability, minimum] of Object.entries(definition.abilityMinimum ?? {}) as [Ability, number][]) {
    if (state.abilities[ability] < minimum) {
      errors.push(`${definition.name} requires ${ability.toUpperCase()} ${minimum}.`)
    }
  }
  if (definition.abilityAnyMinimum && !definition.abilityAnyMinimum.abilities.some((ability) => state.abilities[ability] >= definition.abilityAnyMinimum!.minimum)) {
    errors.push(`${definition.name} requires ${definition.abilityAnyMinimum.abilities.map((ability) => ability.toUpperCase()).join(' or ')} ${definition.abilityAnyMinimum.minimum}.`)
  }
  if (definition.manualChoicesRequired && !selection.notes?.trim()) {
    errors.push(`${definition.name}: ${definition.manualChoicesRequired}`)
  }
  if (definition.manualPrerequisiteConfirmation && selection.prerequisitesConfirmed !== true) {
    errors.push(`Confirm that you meet this feat's prerequisite: ${definition.prerequisite}.`)
  }
  if (definition.abilityIncrease) {
    const ability = selection.abilityIncrease
    if (!ability || (definition.abilityIncrease.abilities !== 'any' && !definition.abilityIncrease.abilities.includes(ability))) {
      errors.push(`Choose an ability for ${definition.name}'s +1 increase.`)
    } else if (base[ability] + (racial[ability] ?? 0) + 1 > 20) {
      errors.push(`${ability.toUpperCase()} would exceed the maximum ability score of 20.`)
    }
  } else if (selection.abilityIncrease) {
    errors.push(`${definition.name} does not grant an ability score increase.`)
  }
  return errors
}

export function applyAbilityImprovement(
  state: CharacterState,
  selection: AbilityImprovementSelection | undefined,
  level: number,
): AbilityImprovementResult {
  const errors = validateAbilityImprovement(state, selection)
  if (errors.length || !selection) return { ok: false, errors }
  const increases: Partial<Record<Ability, number>> = {}
  let feats = state.feats ?? []
  let improvement: NonNullable<CharacterState['progression']['history'][number]['improvement']>

  if (selection.kind === 'increase') {
    Object.assign(increases, selection.increases)
    improvement = { kind: 'increase', increases: { ...selection.increases } }
  } else {
    const definition = featDefinition2014(selection.featId)!
    if (selection.abilityIncrease) increases[selection.abilityIncrease] = 1
    const featRecord = {
      featId: definition.id,
      name: definition.name,
      level,
      origin: 'asi' as const,
      ...(selection.abilityIncrease ? { abilityIncrease: selection.abilityIncrease } : {}),
      ...(definition.prerequisite ? { prerequisite: definition.prerequisite } : {}),
      ...(definition.source ? { source: definition.source } : {}),
      ...(definition.license ? { license: definition.license } : {}),
      ...(selection.notes?.trim() ? { notes: selection.notes.trim() } : {}),
    }
    feats = [...feats, featRecord]
    improvement = {
      kind: 'feat',
      featId: definition.id,
      ...(selection.abilityIncrease ? { abilityIncrease: selection.abilityIncrease } : {}),
    }
  }

  const baseAbilityScores = baseScoresFor(state)
  for (const ability of ABILITIES) baseAbilityScores[ability] += increases[ability] ?? 0
  const abilities = { ...baseAbilityScores }
  for (const ability of ABILITIES) abilities[ability] += state.racialAbilityBonuses?.[ability] ?? 0
  const history = [...state.progression.history]
  const existingIndex = history.findIndex((record) => record.level === level)
  if (existingIndex >= 0) {
    history[existingIndex] = { ...history[existingIndex]!, improvement }
  } else {
    history.push({
      level,
      date: new Date().toISOString(),
      hpGained: 0,
      notes: 'Applied during character creation',
      asi: selection.kind === 'increase' ? 'Ability Score Improvement' : 'Feat',
      features: '',
      improvement,
    })
    history.sort((a, b) => a.level - b.level)
  }
  let nextState: CharacterState = {
    ...state,
    abilities,
    baseAbilityScores,
    feats,
    progression: { ...state.progression, history },
  }
  if (selection.kind === 'feat' && selection.featId === 'tough') {
    const hpBonus = nextState.identity.level * 2
    const maxHp = nextState.maxHp + hpBonus
    nextState = {
      ...nextState,
      maxHp,
      currentHp: Math.min(maxHp, nextState.currentHp + hpBonus),
      progression: {
        ...nextState.progression,
        history: nextState.progression.history.map((record) => ({
          ...record,
          hpGained: record.hpGained + 2,
        })),
      },
    }
  }
  return { ok: true, state: nextState }
}


export function abilityImprovementLevels2014(classId: string, characterLevel: number): number[] {
  if (!classId || classId === 'custom') return []
  const levels = [4, 8, 12, 16, 19]
  if (classId === 'fighter') levels.push(6, 14)
  if (classId === 'rogue') levels.push(10)
  return levels.filter((level) => level <= characterLevel).sort((a, b) => a - b)
}

export function applyStartingAbilityImprovements(
  state: CharacterState,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const classId = state.classes[0]?.classId ?? ''
  const levels = abilityImprovementLevels2014(classId, state.identity.level)
  let next = state
  const errors: string[] = []
  for (const level of levels) {
    const selection = next.startingImprovementSelections?.[String(level)]
    if (!selection) {
      errors.push(`Level ${level}: choose an Ability Score Improvement or feat.`)
      continue
    }
    const result = applyAbilityImprovement(next, selection, level)
    if (!result.ok) errors.push(...result.errors.map((error) => `Level ${level}: ${error}`))
    else next = result.state
  }
  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    state: { ...next, startingImprovementSelections: {} },
  }
}
