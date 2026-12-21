import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { previewCharacterProgression, applyCharacterProgression } from './classAutomation.ts'
import { baseSpeedForRace, calculatedSpeed, effectiveSpeed } from './calculations.ts'
import { adjustHitPointsForConstitutionChange, recalculateCreationHitPoints, startingHitPoints } from './hitPoints.ts'
import { parseCharacter } from './validate.ts'

describe('starting hit points', () => {
  it('applies the Tough feat to every level of a newly created character', () => {
    const state = createBlankCharacter({
      name: 'Tough Test',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    const prepared = {
      ...state,
      abilities: { ...state.abilities, con: 14 },
      feats: [{ featId: 'tough', name: 'Tough', level: 1, origin: 'race' as const }],
    }
    const result = recalculateCreationHitPoints(prepared, RULESET_2014_5E)
    expect(result.maxHp).toBe(startingHitPoints({
      level: 5, hitDie: 10, conMod: 2, race: 'Human', ruleset: RULESET_2014_5E,
    }) + 10)
    expect(result.progression.history.map((record) => record.hpGained)).toEqual([14, 10, 10, 10, 10])
  })

  it('creates a complete level-by-level HP history for a higher-level starting character', () => {
    const state = createBlankCharacter({
      name: 'History Test',
      race: 'Hill Dwarf',
      className: 'Fighter',
      subclass: '',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    const prepared = { ...state, abilities: { ...state.abilities, con: 14 } }
    const result = recalculateCreationHitPoints(prepared, RULESET_2014_5E)
    expect(result.progression.history.map((record) => record.level)).toEqual([1, 2, 3, 4, 5])
    expect(result.progression.history.map((record) => record.hpGained)).toEqual([13, 9, 9, 9, 9])
    expect(result.progression.history.reduce((total, record) => total + record.hpGained, 0)).toBe(result.maxHp)
    expect(result.progression.history[1]?.notes).toContain('average')
  })

  it('adjusts current and maximum HP when Constitution modifier changes', () => {
    const state = createBlankCharacter({
      name: 'Constitution Test',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 5,
    })
    const history = Array.from({ length: 5 }, (_, index) => ({
      level: index + 1, date: '', hpGained: 6, notes: '', asi: '', features: '',
    }))
    const injured = {
      ...state,
      abilities: { ...state.abilities, con: 14 },
      maxHp: 30,
      currentHp: 15,
      progression: { ...state.progression, history },
    }
    const increased = adjustHitPointsForConstitutionChange(injured, 14, 16)
    expect(increased.maxHp).toBe(35)
    expect(increased.currentHp).toBe(20)
    expect(increased.progression.history.map((record) => record.hpGained)).toEqual([7, 7, 7, 7, 7])
    const decreased = adjustHitPointsForConstitutionChange(increased, 16, 14)
    expect(decreased.maxHp).toBe(30)
    expect(decreased.currentHp).toBe(15)
    expect(decreased.progression.history.map((record) => record.hpGained)).toEqual([6, 6, 6, 6, 6])
    expect(adjustHitPointsForConstitutionChange(injured, 14, 15)).toBe(injured)
  })

  it('uses the hit-die maximum plus Constitution at level 1', () => {
    expect(
      startingHitPoints({ level: 1, hitDie: 12, conMod: 2, race: 'Human', ruleset: RULESET_2014_5E }),
    ).toBe(14)
    expect(
      startingHitPoints({ level: 1, hitDie: 6, conMod: 0, race: 'Human', ruleset: RULESET_2014_5E }),
    ).toBe(6)
    expect(
      startingHitPoints({ level: 1, hitDie: 8, conMod: -1, race: 'Human', ruleset: RULESET_2014_5E }),
    ).toBe(7)
  })

  it('adds the 2014 average and Constitution for each later level', () => {
    expect(
      startingHitPoints({ level: 3, hitDie: 10, conMod: 2, race: 'Human', ruleset: RULESET_2014_5E }),
    ).toBe(12 + 8 + 8)
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(fighter.hitDice.die).toBe(10)
    expect(fighter.maxHp).toBe(22)
    expect(fighter.currentHp).toBe(22)
  })

  it('adds Hill Dwarf toughness once per level at creation', () => {
    const cleric = createBlankCharacter({
      name: 'Mira',
      race: 'Hill Dwarf',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'cleric',
      subclassId: 'cleric-light',
    })
    expect(cleric.maxHp).toBe(9)
    const later = createBlankCharacter({
      name: 'Mira',
      race: 'Hill Dwarf',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'cleric',
      subclassId: 'cleric-light',
    })
    expect(later.maxHp).toBe(9 + 6 + 6)
  })

  it('recalculates new-character HP across all levels after a Constitution increase', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 4,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
      abilities: { str: 10, dex: 10, con: 15, int: 10, wis: 10, cha: 10 },
    })
    expect(fighter.maxHp).toBe(36)
    const improved = {
      ...fighter,
      abilities: { ...fighter.abilities, con: 18 },
    }
    const recalculated = recalculateCreationHitPoints(improved, RULESET_2014_5E)
    expect(recalculated.maxHp).toBe(44)
    expect(recalculated.currentHp).toBe(44)
    expect(recalculateCreationHitPoints(improved, RULESET_2024_5E)).toBe(improved)
  })

  it('applies Draconic Resilience at every Sorcerer level during creation', () => {
    const draconic = createBlankCharacter({
      name: 'Ilyra',
      race: 'Human',
      className: 'Sorcerer',
      subclass: 'Draconic Bloodline',
      level: 3,
      ruleset: RULESET_2014_5E,
      classId: 'sorcerer',
      subclassId: 'sorcerer-draconic',
    })
    expect(draconic.hitDice.die).toBe(6)
    expect(draconic.maxHp).toBe(17)
  })

  it('does not apply 2014 Draconic Resilience to a 2024 sheet', () => {
    expect(
      startingHitPoints({
        level: 3,
        hitDie: 6,
        conMod: 0,
        race: 'Human',
        ruleset: RULESET_2024_5E,
        subclassId: 'sorcerer-draconic',
      }),
    ).toBe(14)
  })

  it('does not apply 2014 Hill Dwarf hit points to a 2024 sheet', () => {
    const sheet = createBlankCharacter({
      name: 'Mira',
      race: 'Hill Dwarf',
      className: 'Cleric',
      subclass: '',
      level: 1,
      ruleset: RULESET_2024_5E,
    })
    expect(sheet.maxHp).toBe(sheet.hitDice.die)
  })

  it('adds Hill Dwarf toughness once on level-up and does not rewrite a saved total', () => {
    const cleric = createBlankCharacter({
      name: 'Mira',
      race: 'Hill Dwarf',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'cleric',
      subclassId: 'cleric-light',
    })
    cleric.classes = cleric.classes.map((row) => ({
      ...row,
      choices: { ...row.choices, 'cleric-class-skills': ['insight', 'religion'] },
    }))
    const preview = previewCharacterProgression(cleric, RULESET_2014_5E)
    expect(preview?.hpAverage).toBe(6)
    const applied = applyCharacterProgression(
      cleric,
      { hpGained: preview?.hpAverage ?? 0, asiNotes: '', notes: '', date: '2026-12-20' },
      RULESET_2014_5E,
    )
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    expect(applied.state.maxHp).toBe(15)

    const saved = createDefaultAdrik()
    const errors: string[] = []
    const parsed = parseCharacter(saved, errors, RULESET_2014_5E)
    expect(parsed?.maxHp).toBe(38)
    expect(parsed?.currentHp).toBe(38)
  })
})

describe('racial speed', () => {
  it('adds the 2014 Mobile feat speed bonus to racial speed', () => {
    const elf = createBlankCharacter({
      name: 'Mobile Elf',
      race: 'Wood Elf',
      className: 'Rogue',
      subclass: 'Thief',
      level: 4,
      ruleset: RULESET_2014_5E,
    })
    const mobile = {
      ...elf,
      racialSpeedFeet: 35,
      feats: [{ featId: 'mobile', name: 'Mobile', level: 4, origin: 'asi' as const }],
    }
    expect(calculatedSpeed(mobile, RULESET_2014_5E)).toBe(45)
    expect(calculatedSpeed(mobile, RULESET_2024_5E)).toBe(30)
  })


  it('uses 35 feet for a 2014 Wood Elf and keeps a saved override', () => {
    expect(baseSpeedForRace('Wood Elf', RULESET_2014_5E)).toBe(35)
    const elf = createBlankCharacter({
      name: 'Leth',
      race: 'Wood Elf',
      className: 'Ranger',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'ranger',
    })
    expect(calculatedSpeed(elf, RULESET_2014_5E)).toBe(35)
    elf.overrides.speed = true
    elf.speed = 40
    expect(calculatedSpeed(elf, RULESET_2014_5E)).toBe(35)
    expect(effectiveSpeed(elf, RULESET_2014_5E)).toBe(40)
  })

  it('uses the selected racial speed from the applied 2014 origin record', () => {
    const elf = createBlankCharacter({
      name: 'Leth',
      race: 'Wood Elf',
      className: 'Ranger',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'ranger',
    })
    elf.racialSpeedFeet = 35
    expect(calculatedSpeed(elf, RULESET_2014_5E)).toBe(35)
    elf.racialSpeedFeet = 25
    expect(calculatedSpeed(elf, RULESET_2014_5E)).toBe(25)
  })

  it('does not apply the 2014 Wood Elf speed to a 2024 character of that name', () => {
    expect(baseSpeedForRace('Wood Elf', RULESET_2024_5E)).toBe(30)
    expect(baseSpeedForRace('Hill Dwarf', RULESET_2024_5E)).toBe(30)
  })
})
