import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from './defaults.ts'
import { createDefaultAdrik } from './adrikFixture.ts'
import {
  CLASS_CATALOG_VERSION,
  classCatalog,
  classDefinition,
  classIdFromName,
  subclassDefinition,
} from './classCatalog.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { parseCharacter } from '../logic/validate.ts'
import { calculatedSpellAttack, calculatedSpellSaveDc, preparedSpellLimit } from '../logic/calculations.ts'

describe('class catalog (Milestone 2 shape for later 2024 / multiclass work)', () => {
  it('lists the twelve 2014 PHB classes and no 2024 classes yet', () => {
    expect(CLASS_CATALOG_VERSION).toBe(1)
    const ids = classCatalog(RULESET_2014_5E).map((entry) => entry.id)
    expect(ids).toEqual([
      'barbarian',
      'bard',
      'cleric',
      'druid',
      'fighter',
      'monk',
      'paladin',
      'ranger',
      'rogue',
      'sorcerer',
      'warlock',
      'wizard',
    ])
    expect(classCatalog(RULESET_2024_5E)).toEqual([])
  })

  it('keeps class definitions off the character record', () => {
    const adrik = createDefaultAdrik()
    expect(adrik.classes).toEqual([
      {
        classId: 'cleric',
        subclassId: 'cleric-light',
        levels: 5,
        choices: { 'cleric-class-skills': ['insight', 'religion'] },
      },
    ])
    expect(classDefinition('cleric', RULESET_2014_5E)?.hitDie).toBe(8)
    expect(subclassDefinition('cleric', 'cleric-light', RULESET_2014_5E)?.implemented).toBe(true)
    expect(subclassDefinition('cleric', 'cleric-life', RULESET_2014_5E)?.implemented).toBe(true)
  })

  it('can hold two class levels on one character without changing identity fields', () => {
    const fighter = createBlankCharacter({
      name: 'Multiclass later',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 3,
      ruleset: RULESET_2014_5E,
    })
    fighter.classes = [
      { classId: 'fighter', subclassId: 'fighter-champion', levels: 3, choices: {} },
      { classId: 'rogue', subclassId: 'rogue-thief', levels: 2, choices: {} },
    ]
    const errors: string[] = []
    const parsed = parseCharacter(JSON.parse(JSON.stringify(fighter)) as unknown, errors)
    expect(errors).toEqual([])
    expect(parsed?.classes).toHaveLength(2)
    expect(parsed?.classes[1]?.classId).toBe('rogue')
    expect(parsed?.identity.className).toBe('Fighter')
    expect(parsed?.identity.name).toBe('Multiclass later')
  })

  it('resolves free-text class names used on legacy sheets', () => {
    expect(classIdFromName('Cleric', RULESET_2014_5E)).toBe('cleric')
    expect(classIdFromName('Rogue', RULESET_2014_5E)).toBe('rogue')
    expect(classIdFromName('', RULESET_2014_5E)).toBeNull()
    expect(classIdFromName('Cleric', RULESET_2024_5E)).toBeNull()
  })

  it('uses Intelligence for a wizard and no spell DC for a fighter', () => {
    const wizard = createBlankCharacter({
      name: 'Ilyra',
      race: 'High Elf',
      className: 'Wizard',
      subclass: 'Evocation',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    wizard.abilities.int = 16
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: 'Champion',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    expect(calculatedSpellSaveDc(wizard, RULESET_2014_5E)).toBe(14)
    expect(calculatedSpellAttack(wizard, RULESET_2014_5E)).toBe(6)
    expect(preparedSpellLimit(wizard, RULESET_2014_5E)).toBe(8)
    expect(calculatedSpellSaveDc(fighter, RULESET_2014_5E)).toBe(0)
    expect(preparedSpellLimit(fighter, RULESET_2014_5E)).toBe(0)
    expect(calculatedSpellSaveDc(createDefaultAdrik(), RULESET_2014_5E)).toBe(15)
  })
})
