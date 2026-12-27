import type { Ability } from '../types.ts'

export type AbilityScoreMethod2014 = 'standard-array' | 'point-buy' | 'rolled' | 'manual'

export const STANDARD_ARRAY_2014 = [15, 14, 13, 12, 10, 8] as const

/** Reassigns a standard-array score by swapping the displaced ability's previous score. */
export function reassignStandardArrayScore2014(
  scores: Record<Ability, string>,
  ability: Ability,
  selectedScore: string,
): Record<Ability, string> {
  const displacedAbility = (Object.keys(scores) as Ability[]).find(
    (candidate) => candidate !== ability && scores[candidate] === selectedScore,
  )
  if (!displacedAbility) return { ...scores, [ability]: selectedScore }
  return {
    ...scores,
    [ability]: selectedScore,
    [displacedAbility]: scores[ability],
  }
}
const POINT_BUY_COSTS: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 }

export function pointBuyTotal2014(scores: Record<Ability, number>): number {
  return (Object.values(scores) as number[]).reduce((total, score) => total + (POINT_BUY_COSTS[score] ?? 1000), 0)
}

export type PointBuyScoreUpdate2014 =
  | { ok: true; scores: Record<Ability, string>; spent: number }
  | { ok: false; scores: Record<Ability, string>; error: string }

/** Applies one point-buy selection without losing the other five assigned scores. */
export function updatePointBuyScore2014(
  scores: Record<Ability, string>,
  ability: Ability,
  selectedScore: string,
): PointBuyScoreUpdate2014 {
  const parsed = Object.fromEntries(
    (Object.keys(scores) as Ability[]).map((key) => [key, Number(scores[key])]),
  ) as Record<Ability, number>
  const selected = Number(selectedScore)
  if (
    !Number.isInteger(selected) ||
    selected < 8 ||
    selected > 15 ||
    Object.values(parsed).some((score) => !Number.isInteger(score) || score < 8 || score > 15)
  ) {
    return { ok: false, scores, error: 'Point-buy scores must be whole numbers between 8 and 15.' }
  }

  const nextScores = { ...scores, [ability]: String(selected) }
  const spent = pointBuyTotal2014(
    Object.fromEntries(
      (Object.keys(nextScores) as Ability[]).map((key) => [key, Number(nextScores[key])]),
    ) as Record<Ability, number>,
  )
  if (spent > 27) {
    return { ok: false, scores, error: 'That allocation would exceed the 27-point budget.' }
  }
  return { ok: true, scores: nextScores, spent }
}

export function validateAbilityScores2014(
  scores: Record<Ability, number>,
  method: AbilityScoreMethod2014,
): string[] {
  const values = Object.values(scores)
  if (values.length !== 6 || values.some((score) => !Number.isInteger(score))) return ['Enter six whole-number ability scores.']
  if (method === 'standard-array') {
    const actual = [...values].sort((a, b) => b - a)
    return actual.every((score, index) => score === STANDARD_ARRAY_2014[index])
      ? []
      : ['Standard array must use 15, 14, 13, 12, 10 and 8 exactly once each.']
  }
  if (method === 'point-buy') {
    if (values.some((score) => score < 8 || score > 15)) return ['Point-buy scores must be between 8 and 15.']
    if (pointBuyTotal2014(scores) > 27) return ['Point buy cannot exceed 27 points.']
    return []
  }
  if (method === 'rolled') {
    return values.every((score) => score >= 3 && score <= 18) ? [] : ['Rolled ability scores must each be between 3 and 18.']
  }
  return values.every((score) => score >= 1 && score <= 30) ? [] : ['Manual ability scores must be between 1 and 30.']
}
