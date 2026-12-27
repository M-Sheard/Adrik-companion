import { describe, expect, it } from 'vitest'
import { STANDARD_ARRAY_2014, pointBuyTotal2014, reassignStandardArrayScore2014, updatePointBuyScore2014, validateAbilityScores2014 } from './abilityScores2014.ts'

const scores = (values: number[]) => Object.fromEntries(
  ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((ability, index) => [ability, values[index]!]),
) as Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>

describe('2014 ability score generation', () => {
  it('validates the standard array without fixing its assignment to abilities', () => {
    expect(STANDARD_ARRAY_2014).toEqual([15, 14, 13, 12, 10, 8])
    expect(validateAbilityScores2014(scores([15, 14, 13, 12, 10, 8]), 'standard-array')).toEqual([])
    expect(validateAbilityScores2014(scores([15, 15, 13, 12, 10, 8]), 'standard-array')).toHaveLength(1)
  })

  it('swaps an already-assigned standard-array score into the displaced ability', () => {
    const initial = { str: '15', dex: '14', con: '13', int: '12', wis: '10', cha: '8' }
    const reassigned = reassignStandardArrayScore2014(initial, 'dex', '13')
    expect(reassigned).toEqual({ str: '15', dex: '13', con: '14', int: '12', wis: '10', cha: '8' })
    expect(validateAbilityScores2014(scores(Object.values(reassigned).map(Number)), 'standard-array')).toEqual([])
  })

  it('calculates the 27-point buy budget and enforces its score range', () => {
    expect(pointBuyTotal2014(scores([15, 15, 15, 8, 8, 8]))).toBe(27)
    expect(validateAbilityScores2014(scores([15, 15, 15, 8, 8, 8]), 'point-buy')).toEqual([])
    expect(validateAbilityScores2014(scores([15, 15, 15, 9, 8, 8]), 'point-buy')).toHaveLength(1)
    expect(validateAbilityScores2014(scores([7, 15, 8, 8, 8, 8]), 'point-buy')).toHaveLength(1)
  })


  it('updates Dexterity to 13 while preserving all pre-populated point-buy scores', () => {
    const initial = { str: '12', dex: '10', con: '11', int: '10', wis: '10', cha: '10' }
    const result = updatePointBuyScore2014(initial, 'dex', '13')
    expect(result).toEqual({
      ok: true,
      scores: { str: '12', dex: '13', con: '11', int: '10', wis: '10', cha: '10' },
      spent: 18,
    })
    expect(initial.dex).toBe('10')
  })

  it('rejects a point-buy change that would exceed 27 without altering the existing allocation', () => {
    const initial = { str: '15', dex: '15', con: '15', int: '8', wis: '8', cha: '8' }
    const result = updatePointBuyScore2014(initial, 'int', '9')
    expect(result.ok).toBe(false)
    expect(result.scores).toBe(initial)
    expect('error' in result ? result.error : '').toContain('27-point budget')
  })

  it('rejects incomplete or invalid point-buy state safely', () => {
    const initial = { str: '8', dex: '', con: '8', int: '8', wis: '8', cha: '8' }
    const result = updatePointBuyScore2014(initial, 'dex', '13')
    expect(result.ok).toBe(false)
    expect(result.scores).toBe(initial)
  })

  it('validates manually entered rolled scores within the 3–18 range', () => {
    expect(validateAbilityScores2014(scores([18, 16, 14, 12, 10, 3]), 'rolled')).toEqual([])
    expect(validateAbilityScores2014(scores([19, 16, 14, 12, 10, 3]), 'rolled')).toHaveLength(1)
  })

  it('keeps DM-approved manual scores available without imposing point-buy rules', () => {
    expect(validateAbilityScores2014(scores([20, 18, 16, 14, 12, 10]), 'manual')).toEqual([])
  })
})
