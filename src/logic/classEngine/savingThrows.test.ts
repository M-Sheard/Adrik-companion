import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../../data/defaults.ts'
import { ABILITIES, RULESET_2014_5E, RULESET_2024_5E, type Ability } from '../../types.ts'
import {
  characterSavingThrowBonus,
  characterSavingThrowProficient,
  resolveClassAutomation,
} from '../classAutomation.ts'
import { engineDefinitionFor } from './index.ts'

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

function character(classId: string, level = 1) {
  return createBlankCharacter({
    name: 'Test',
    race: 'Human',
    className: classId,
    subclass: '',
    level,
    ruleset: RULESET_2014_5E,
    classId,
  })
}

describe('2014 class saving throw calculations', () => {
  it('uses the production class definition for both starting saving throw proficiencies', () => {
    for (const [classId, expected] of Object.entries(CLASS_SAVES)) {
      const state = character(classId)
      expect(resolveClassAutomation(state, RULESET_2014_5E).kind, classId).toBe('engine')
      for (const ability of ABILITIES) {
        const proficient = expected.includes(ability)
        expect(characterSavingThrowProficient(state, RULESET_2014_5E, ability), `${classId} ${ability}`).toBe(proficient)
        expect(characterSavingThrowBonus(state, RULESET_2014_5E, ability), `${classId} bonus ${ability}`).toBe(proficient ? 2 : 0)
      }
    }
  })

  it('adds Rogue Slippery Mind at level 15', () => {
    const state = character('rogue', 15)
    expect(characterSavingThrowProficient(state, RULESET_2014_5E, 'wis')).toBe(true)
    expect(characterSavingThrowBonus(state, RULESET_2014_5E, 'wis')).toBe(5)
  })

  it('adds all six saving throw proficiencies to a Monk at level 14', () => {
    const state = character('monk', 14)
    for (const ability of ABILITIES) {
      expect(characterSavingThrowProficient(state, RULESET_2014_5E, ability)).toBe(true)
      expect(characterSavingThrowBonus(state, RULESET_2014_5E, ability)).toBe(5)
    }
  })

  it('combines manual ticks with class grants without double-counting proficiency', () => {
    const state = character('fighter')
    state.savingThrowProficiency.wis = true
    expect(characterSavingThrowProficient(state, RULESET_2014_5E, 'wis')).toBe(true)
    expect(characterSavingThrowBonus(state, RULESET_2014_5E, 'wis')).toBe(2)
    expect(characterSavingThrowBonus(state, RULESET_2014_5E, 'str')).toBe(2)
    expect(state.savingThrowProficiency.wis).toBe(true)
  })

  it('does not select a 2014 engine for a 2024 class', () => {
    expect(engineDefinitionFor('fighter', RULESET_2024_5E)).toBeNull()
  })
})
