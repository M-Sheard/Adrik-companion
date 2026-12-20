import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E } from '../types.ts'
import { markRacialSpellUsed, racialSpellUsesRemaining } from './racialSpellUses.ts'

function tiefling(level: number) {
  const state = createBlankCharacter({
    name: 'Tiefling',
    race: 'Tiefling',
    className: 'Warlock',
    subclass: '',
    level,
    ruleset: RULESET_2014_5E,
    classId: 'warlock',
  })
  return {
    ...state,
    racialSpellGrants: [
      { spellId: 'hellish-rebuke', spellLevel: 2, minimumLevel: 3, usesPerLongRest: 1 },
      { spellId: 'darkness', spellLevel: 2, minimumLevel: 5, usesPerLongRest: 1 },
    ],
  }
}

describe('racial spell usage', () => {
  it('enforces level gates and once-per-long-rest use', () => {
    const levelTwo = tiefling(2)
    expect(racialSpellUsesRemaining(levelTwo, 'hellish-rebuke')).toBe(0)
    expect(markRacialSpellUsed(levelTwo, 'hellish-rebuke').ok).toBe(false)

    const levelThree = tiefling(3)
    expect(racialSpellUsesRemaining(levelThree, 'hellish-rebuke')).toBe(1)
    const used = markRacialSpellUsed(levelThree, 'hellish-rebuke')
    expect(used.ok).toBe(true)
    if (!used.ok) return
    expect(racialSpellUsesRemaining(used.state, 'hellish-rebuke')).toBe(0)
    expect(markRacialSpellUsed(used.state, 'hellish-rebuke').ok).toBe(false)
  })

  it('tracks each racial spell independently', () => {
    const levelFive = tiefling(5)
    const used = markRacialSpellUsed(levelFive, 'hellish-rebuke')
    expect(used.ok).toBe(true)
    if (!used.ok) return
    expect(racialSpellUsesRemaining(used.state, 'darkness')).toBe(1)
  })
})
