import { describe, expect, it } from 'vitest'
import { abilityModifier2014, recommendedAbilities2014, rollAbilityScores2014 } from './abilityScoreGuidance2014.ts'

describe('2014 ability score guidance', () => {
  it('provides class guidance without assigning scores automatically', () => {
    expect(recommendedAbilities2014('Cleric')?.primary).toEqual(['wis', 'con', 'str'])
    expect(recommendedAbilities2014('Unknown class')).toBeNull()
  })

  it('calculates ability modifiers using floor rounding', () => {
    expect(abilityModifier2014(15)).toBe(2)
    expect(abilityModifier2014(9)).toBe(-1)
    expect(abilityModifier2014(8)).toBe(-1)
  })

  it('rolls six 4d6-drop-lowest scores in the valid 3–18 range', () => {
    const values = [0, 0.2, 0.4, 0.6]
    let index = 0
    const result = rollAbilityScores2014(() => values[index++ % values.length]!)
    expect(result).toHaveLength(6)
    expect(result.every((score) => score >= 3 && score <= 18)).toBe(true)
    expect(result).toEqual([9, 9, 9, 9, 9, 9])
  })
})
