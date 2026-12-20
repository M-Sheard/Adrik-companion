import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E } from '../types.ts'
import { characterSavingThrowBonus, characterSavingThrowProficient } from './classAutomation.ts'
import { parseCharacter } from './validate.ts'

describe('class saving throw proficiency', () => {
  it('adds proficiency for class saves and leaves other saves at the ability modifier', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    fighter.abilities = { ...fighter.abilities, str: 16, dex: 14 }
    expect(characterSavingThrowProficient(fighter, RULESET_2014_5E, 'str')).toBe(true)
    expect(characterSavingThrowBonus(fighter, RULESET_2014_5E, 'str')).toBe(5)
    expect(characterSavingThrowProficient(fighter, RULESET_2014_5E, 'dex')).toBe(false)
    expect(characterSavingThrowBonus(fighter, RULESET_2014_5E, 'dex')).toBe(2)
  })

  it('uses the proficiency bonus for the character level without counting a tick twice', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 5,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    fighter.abilities = { ...fighter.abilities, con: 14 }
    fighter.savingThrowProficiency.con = true
    expect(characterSavingThrowBonus(fighter, RULESET_2014_5E, 'con')).toBe(5)
    fighter.identity.level = 9
    fighter.classes = fighter.classes.map((row, index) => (index === 0 ? { ...row, levels: 9 } : row))
    expect(characterSavingThrowBonus(fighter, RULESET_2014_5E, 'con')).toBe(6)
  })

  it('keeps a manual proficiency tick when the character is loaded', () => {
    const wizard = createBlankCharacter({
      name: 'Nim',
      race: 'Human',
      className: 'Wizard',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'wizard',
    })
    wizard.savingThrowProficiency.str = true
    const errors: string[] = []
    const parsed = parseCharacter(wizard, errors, RULESET_2014_5E)
    expect(parsed?.savingThrowProficiency.str).toBe(true)
    expect(parsed?.savingThrowProficiency.int).toBe(false)
    if (!parsed) return
    expect(characterSavingThrowProficient(parsed, RULESET_2014_5E, 'str')).toBe(true)
    expect(characterSavingThrowProficient(parsed, RULESET_2014_5E, 'int')).toBe(true)
    expect(characterSavingThrowBonus(parsed, RULESET_2014_5E, 'int')).toBe(2)
  })
})
