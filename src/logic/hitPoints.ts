/**
 * 2014 hit-point totals for newly created characters.
 * Saved max HP is not rewritten on load.
 */

import type { CharacterState, RulesetId } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'

export function averageHitDie(hitDie: number): number {
  const die = Math.max(1, Math.floor(hitDie) || 1)
  return Math.floor(die / 2) + 1
}

export function is2014HillDwarf(race: string, ruleset: RulesetId): boolean {
  return ruleset === RULESET_2014_5E && race.trim().toLowerCase() === 'hill dwarf'
}

export function is2014DraconicBloodline(subclassId: string | null | undefined, ruleset: RulesetId): boolean {
  return ruleset === RULESET_2014_5E && subclassId === 'sorcerer-draconic'
}

function hitPointsForLevel(
  hitDieGain: number,
  conMod: number,
  hillDwarf: boolean,
  draconicBloodline: boolean,
): number {
  return Math.max(1, hitDieGain + conMod) + (hillDwarf ? 1 : 0) + (draconicBloodline ? 1 : 0)
}

/**
 * Apply the retroactive hit-point change when Constitution's modifier changes.
 * Current HP moves by the same amount as the maximum, preserving damage taken.
 */
export function adjustHitPointsForConstitutionChange(
  state: CharacterState,
  previousConstitution: number,
  nextConstitution: number,
): CharacterState {
  const previousModifier = abilityModifierForHitPoints(previousConstitution)
  const nextModifier = abilityModifierForHitPoints(nextConstitution)
  const adjustment = (nextModifier - previousModifier) * state.identity.level
  if (adjustment === 0) return state
  const maxHp = Math.max(1, state.maxHp + adjustment)
  return {
    ...state,
    maxHp,
    currentHp: Math.max(0, Math.min(maxHp, state.currentHp + adjustment)),
    progression: {
      ...state.progression,
      history: state.progression.history.map((record) => ({
        ...record,
        hpGained: Math.max(1, record.hpGained + (nextModifier - previousModifier)),
      })),
    },
  }
}

/** Recalculate HP and level-by-level history for a newly created character. */
export function recalculateCreationHitPoints(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (ruleset !== RULESET_2014_5E) return state
  const level = Math.max(1, Math.min(20, Math.floor(state.identity.level) || 1))
  const hasTough = (state.feats ?? []).some((feat) => feat.featId === 'tough')
  const maxHp = startingHitPoints({
    level,
    hitDie: state.hitDice.die,
    conMod: abilityModifierForHitPoints(state.abilities.con),
    race: state.identity.race,
    ruleset,
    subclassId: state.classes[0]?.subclassId,
  }) + (hasTough ? level * 2 : 0)
  const historyByLevel = new Map(state.progression.history.map((record) => [record.level, record]))
  const history = Array.from({ length: level }, (_, index) => {
    const currentLevel = index + 1
    const existing = historyByLevel.get(currentLevel)
    const hpGained = hitPointsForLevel(
      currentLevel === 1 ? state.hitDice.die : averageHitDie(state.hitDice.die),
      abilityModifierForHitPoints(state.abilities.con),
      is2014HillDwarf(state.identity.race, ruleset),
      is2014DraconicBloodline(state.classes[0]?.subclassId, ruleset),
    ) + (hasTough ? 2 : 0)
    return existing
      ? { ...existing, hpGained }
      : {
          level: currentLevel,
          date: '',
          hpGained,
          notes: currentLevel === 1
            ? 'Starting hit points use the class hit-die maximum.'
            : 'Starting hit points use the 2014 rounded-up average; the original roll and date were not recorded.',
          asi: '',
          features: '',
        }
  })
  return {
    ...state,
    maxHp,
    currentHp: maxHp,
    progression: { ...state.progression, history },
  }
}

function abilityModifierForHitPoints(score: number): number {
  return Math.floor((score - 10) / 2)
}

/** Level 1 uses the hit-die maximum. Later levels use the 2014 rounded-up average. */
export function startingHitPoints(input: {
  level: number
  hitDie: number
  conMod: number
  race: string
  ruleset: RulesetId
  subclassId?: string | null
}): number {
  const level = Math.max(1, Math.min(20, Math.floor(input.level) || 1))
  const hill = is2014HillDwarf(input.race, input.ruleset)
  const draconic = is2014DraconicBloodline(input.subclassId, input.ruleset)
  let total = hitPointsForLevel(input.hitDie, input.conMod, hill, draconic)
  const average = averageHitDie(input.hitDie)
  for (let next = 2; next <= level; next += 1) {
    total += hitPointsForLevel(average, input.conMod, hill, draconic)
  }
  return total
}

export function levelUpHitPointGain(input: {
  hitDie: number
  conMod: number
  race: string
  ruleset: RulesetId
  subclassId?: string | null
  rolled?: number
}): number {
  const dieGain = input.rolled ?? averageHitDie(input.hitDie)
  return hitPointsForLevel(
    dieGain,
    input.conMod,
    is2014HillDwarf(input.race, input.ruleset),
    is2014DraconicBloodline(input.subclassId, input.ruleset),
  )
}
