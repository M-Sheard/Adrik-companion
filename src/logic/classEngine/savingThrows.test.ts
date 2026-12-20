import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../data/defaults.ts'
import { RULESET_2014_5E, RULESET_2024_5E, type Ability } from '../../types.ts'
import { characterSavingThrowProficient, resolveClassAutomation } from '../classAutomation.ts'
import { engineDefinitionFor, resolveFeatures } from './index.ts'
import { grantedSavingThrowAbilities, isSavingThrowProficient, savingThrowBonusFromFeatures } from './savingThrows.ts'

const CLASS_SAVES: Record<string, Ability[]> = {
  barbarian: ['str', 'con'],
  bard: ['dex', 'cha'],
  cleric: ['wis', 'cha'],
  druid: ['int', 'wis'],
  fighter: ['str', 'con'],
  monk: ['str', 'dex'],
  paladin: ['wis', 'cha'],
  ranger: ['str', 'dex'],
  rogue: ['dex', 'int'],
  sorcerer: ['con', 'cha'],
  warlock: ['wis', 'cha'],
  wizard: ['int', 'wis'],
}

function featuresFor(classId: string, level = 1) {
  const state = createBlankCharacter({
    name: 'Test',
    race: 'Human',
    className: classId,
    subclass: '',
    level,
    ruleset: RULESET_2014_5E,
    classId,
  })
  const automation = resolveClassAutomation(state, RULESET_2014_5E)
  if (automation.kind !== 'engine') throw new Error(`No class engine for ${classId}`)
  const resolved = resolveFeatures({ state, ruleset: RULESET_2014_5E }, automation.definition)
  if (!resolved.ok) throw new Error(resolved.errors.join('; '))
  return { state, features: resolved.value }
}

describe('2014 class saving throw proficiencies', () => {
  it('grants the correct two saving throw proficiencies for all twelve classes', () => {
    for (const [classId, expected] of Object.entries(CLASS_SAVES)) {
      const { state, features } = featuresFor(classId)
      expect(grantedSavingThrowAbilities(features), classId).toEqual(expected)
      for (const ability of expected) {
        expect(isSavingThrowProficient(state, features, ability), `${classId} ${ability}`).toBe(true)
        expect(characterSavingThrowProficient(state, RULESET_2014_5E, ability), `${classId} integrated ${ability}`).toBe(true)
      }
    }
  })

  it('adds Rogue Slippery Mind at level 15 without replacing the original proficiencies', () => {
    const { features } = featuresFor('rogue', 15)
    expect(grantedSavingThrowAbilities(features)).toEqual(['dex', 'int', 'wis'])
  })

  it('grants all six saving throw proficiencies to a Monk at level 14', () => {
    const { state, features } = featuresFor('monk', 14)
    expect(grantedSavingThrowAbilities(features)).toEqual(['str', 'dex', 'con', 'int', 'wis', 'cha'])
    expect(state.savingThrowProficiency).toEqual({
      str: false, dex: false, con: false, int: false, wis: false, cha: false,
    })
  })

  it('combines engine grants with manual ticks without double-counting proficiency', () => {
    const { state, features } = featuresFor('fighter')
    state.savingThrowProficiency.wis = true
    expect(isSavingThrowProficient(state, features, 'wis')).toBe(true)
    expect(savingThrowBonusFromFeatures(state, features, 'wis')).toBe(2)
    expect(state.savingThrowProficiency.wis).toBe(true)
  })

  it('returns no engine definition for 2024 classes', () => {
    expect(engineDefinitionFor('fighter', RULESET_2024_5E)).toBeNull()
  })
})
