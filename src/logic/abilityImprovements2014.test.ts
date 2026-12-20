import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E } from '../types.ts'
import { applyAbilityImprovement, validateAbilityImprovement } from './abilityImprovements2014.ts'

function character() {
  const state = createBlankCharacter({
    name: 'Test',
    race: 'Human',
    className: 'Fighter',
    subclass: '',
    level: 4,
    ruleset: RULESET_2014_5E,
    classId: 'fighter',
  })
  return {
    ...state,
    abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
    baseAbilityScores: { str: 15, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
    racialAbilityBonuses: { str: 1 },
    progression: {
      ...state.progression,
      history: [{ level: 4, date: '2026-12-20', hpGained: 6, notes: '', asi: '', features: '' }],
    },
  }
}

describe('2014 ability improvements', () => {
  it('applies +2 to one ability and updates the pre-racial base score', () => {
    const result = applyAbilityImprovement(character(), { kind: 'increase', increases: { str: 2 } }, 4)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.baseAbilityScores?.str).toBe(17)
    expect(result.state.abilities.str).toBe(18)
    expect(result.state.progression.history[0]?.improvement).toEqual({
      kind: 'increase',
      increases: { str: 2 },
    })
  })

  it('derives the pre-racial base safely for legacy records missing baseAbilityScores', () => {
    const legacy = {
      ...character(),
      baseAbilityScores: undefined,
      abilities: { ...character().abilities, str: 16 },
      racialAbilityBonuses: { str: 1 },
    }
    const result = applyAbilityImprovement(legacy, { kind: 'increase', increases: { str: 2 } }, 4)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.baseAbilityScores?.str).toBe(17)
    expect(result.state.abilities.str).toBe(18)
  })

  it('applies +1 to two different abilities', () => {
    const result = applyAbilityImprovement(character(), { kind: 'increase', increases: { dex: 1, con: 1 } }, 4)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.abilities.dex).toBe(15)
    expect(result.state.abilities.con).toBe(15)
  })

  it('rejects malformed increases and scores above 20', () => {
    expect(validateAbilityImprovement(character(), { kind: 'increase', increases: { dex: 2, con: 1 } })).toHaveLength(1)
    const nearCap = { ...character(), abilities: { ...character().abilities, dex: 19 }, baseAbilityScores: { ...character().baseAbilityScores, dex: 19 } }
    expect(validateAbilityImprovement(nearCap, { kind: 'increase', increases: { dex: 2 } })).toContain('DEX would exceed the maximum ability score of 20.')
  })

  it('records a feat and applies the feat ability increase', () => {
    const result = applyAbilityImprovement(character(), { kind: 'feat', featId: 'athlete', abilityIncrease: 'dex' }, 4)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.abilities.dex).toBe(15)
    expect(result.state.feats).toEqual([
      { featId: 'athlete', name: 'Athlete', level: 4, abilityIncrease: 'dex', source: 'SRD 5.1', license: 'CC BY 4.0' },
    ])
    expect(result.state.progression.history[0]?.improvement).toEqual({
      kind: 'feat',
      featId: 'athlete',
      abilityIncrease: 'dex',
    })
  })

  it('enforces feat prerequisites and prevents duplicate feat records', () => {
    const state = { ...character(), abilities: { ...character().abilities, dex: 12 } }
    expect(validateAbilityImprovement(state, { kind: 'feat', featId: 'defensive-duelist' })).toContain(
      'Defensive Duelist requires DEX 13.',
    )
    const confirmed = { kind: 'feat' as const, featId: 'war-caster', prerequisitesConfirmed: true }
    expect(validateAbilityImprovement(state, confirmed)).toEqual([])
    const alreadyTaken = { ...state, feats: [{ featId: 'athlete', name: 'Athlete', level: 4 }] }
    expect(validateAbilityImprovement(alreadyTaken, { kind: 'feat', featId: 'athlete', abilityIncrease: 'dex' })).toContain(
      'Athlete is already recorded; this feat cannot be selected again here.',
    )
  })

  it('applies and records the Actor feat from the 2014 PHB', () => {
    const result = applyAbilityImprovement(character(), { kind: 'feat', featId: 'actor', abilityIncrease: 'cha' }, 4)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.abilities.cha).toBe(11)
    expect(result.state.feats?.[0]).toMatchObject({
      featId: 'actor',
      source: "Player's Handbook (2014)",
      abilityIncrease: 'cha',
    })
  })

  it('requires feat-specific option details to be recorded', () => {
    const state = character()
    expect(validateAbilityImprovement(state, { kind: 'feat', featId: 'magic-initiate' })).toContain(
      'Magic Initiate: Record the chosen class, two cantrips and one 1st-level spell.',
    )
    expect(validateAbilityImprovement(state, {
      kind: 'feat',
      featId: 'magic-initiate',
      notes: 'Wizard: Fire Bolt, Mage Hand; Shield.',
    })).toEqual([])
    const applied = applyAbilityImprovement(state, {
      kind: 'feat',
      featId: 'magic-initiate',
      notes: 'Wizard: Fire Bolt, Mage Hand; Shield.',
    }, 4)
    expect(applied.ok).toBe(true)
    if (applied.ok) expect(applied.state.feats?.[0]?.notes).toContain('Fire Bolt')
  })

  it('requires the ability choice for feats that grant +1 and enforces the cap', () => {
    expect(validateAbilityImprovement(character(), { kind: 'feat', featId: 'athlete' })).toContain(
      "Choose an ability for Athlete's +1 increase.",
    )
    const atCap = { ...character(), abilities: { ...character().abilities, dex: 20 }, baseAbilityScores: { ...character().baseAbilityScores, dex: 20 } }
    expect(validateAbilityImprovement(atCap, { kind: 'feat', featId: 'athlete', abilityIncrease: 'dex' })).toContain(
      'DEX would exceed the maximum ability score of 20.',
    )
  })
})
