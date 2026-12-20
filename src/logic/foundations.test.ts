import { describe, expect, it } from 'vitest'
import { createBlankCharacter, parseAbilityScore } from '../data/defaults.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { levelConflict, setCharacterLevel } from './classAutomation.ts'
import { calculatedSpellSaveDc, effectiveProficiency } from './calculations.ts'
import { baseSpeedForRace } from './calculations.ts'
import { createCharacter, duplicateCharacter, emptyLibrary } from './characterLibrary.ts'
import { DEFAULT_NEW_CHARACTER_RULESET } from './ruleset.ts'
import { migrateCharacter, parseCharacter } from './validate.ts'

describe('ability scores at creation', () => {
  it('accepts scores from 1 to 30 and rejects empty or illegal values', () => {
    expect(parseAbilityScore('')).toBeNull()
    expect(parseAbilityScore('10')).toBe(10)
    expect(parseAbilityScore('1')).toBe(1)
    expect(parseAbilityScore('30')).toBe(30)
    expect(parseAbilityScore('0')).toBeNull()
    expect(parseAbilityScore('31')).toBeNull()
    expect(parseAbilityScore('12.5')).toBeNull()
  })

  it('uses entered scores for the sheet, hit points, and spell save DC', () => {
    const sheet = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'cleric',
      subclassId: 'cleric-light',
      abilities: { str: 8, dex: 14, con: 16, int: 10, wis: 18, cha: 12 },
    })
    expect(sheet.abilities).toEqual({ str: 8, dex: 14, con: 16, int: 10, wis: 18, cha: 12 })
    expect(sheet.maxHp).toBe(11)
    expect(calculatedSpellSaveDc(sheet, RULESET_2014_5E)).toBe(14)
  })
})

describe('level synchronisation', () => {
  it('keeps sheet level, class level, proficiency, and spell slots together', () => {
    const cleric = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'cleric',
      subclassId: 'cleric-light',
    })
    const next = setCharacterLevel(cleric, RULESET_2014_5E, 5)
    expect(next.identity.level).toBe(5)
    expect(next.classes[0]?.levels).toBe(5)
    expect(effectiveProficiency(next)).toBe(3)
    expect(next.spellSlots[1].max).toBe(4)
    expect(next.spellSlots[3].max).toBe(2)
    expect(next.maxHp).toBe(cleric.maxHp)
    expect(next.progression.history).toEqual([])
  })

  it('does not rewrite a conflicting saved record on load', () => {
    const cleric = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'cleric',
      subclassId: 'cleric-light',
    })
    cleric.identity.level = 5
    const errors: string[] = []
    const parsed = parseCharacter(cleric, errors, RULESET_2014_5E)
    expect(parsed?.identity.level).toBe(5)
    expect(parsed?.classes[0]?.levels).toBe(3)
    expect(levelConflict(parsed!)).toEqual({ sheetLevel: 5, classLevel: 3 })
    const migrated = migrateCharacter(parsed!, RULESET_2014_5E)
    expect(migrated.identity.level).toBe(5)
    expect(migrated.classes[0]?.levels).toBe(3)
  })
})

describe('ruleset isolation', () => {
  it('uses 2014 when no character is open', () => {
    expect(DEFAULT_NEW_CHARACTER_RULESET).toBe(RULESET_2014_5E)
  })

  it('keeps a saved 2024 ruleset through create, duplicate, and restore parsing', () => {
    const created = createCharacter(emptyLibrary(), {
      name: 'Ilyra',
      race: 'Elf',
      className: 'Wizard',
      subclass: '',
      level: 2,
      ruleset: RULESET_2024_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const id = created.library.characters[0]!.id
    const copy = duplicateCharacter(created.library, id)
    expect(copy.ok).toBe(true)
    if (!copy.ok) return
    expect(copy.library.characters.every((row) => row.ruleset === RULESET_2024_5E)).toBe(true)
    expect(baseSpeedForRace('Wood Elf', RULESET_2024_5E)).toBe(30)
  })
})
