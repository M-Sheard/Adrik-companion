import { describe, expect, it } from 'vitest'
import { RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { CUSTOM_RACE_ID, raceCatalog, raceDefinition } from './raceCatalog.ts'

describe('race catalog', () => {
  it('lists 2014 PHB races including Hill Dwarf and not 2024 species', () => {
    const names = raceCatalog(RULESET_2014_5E).map((row) => row.name)
    expect(names).toContain('Hill Dwarf')
    expect(names).toContain('Human')
    expect(names).toContain('Variant Human')
    expect(names).toContain('High Elf')
    expect(names).not.toContain('Aasimar')
    expect(names).not.toContain('Goliath')
    expect(raceDefinition('hill-dwarf', RULESET_2014_5E)?.name).toBe('Hill Dwarf')
    expect(raceDefinition('hill-dwarf', RULESET_2024_5E)).toBeNull()
  })

  it('lists 2024 species without inventing 2014 subraces', () => {
    const names = raceCatalog(RULESET_2024_5E).map((row) => row.name)
    expect(names).toEqual([
      'Aasimar',
      'Dragonborn',
      'Dwarf',
      'Elf',
      'Gnome',
      'Goliath',
      'Halfling',
      'Human',
      'Orc',
      'Tiefling',
    ])
    expect(names).not.toContain('Hill Dwarf')
    expect(names).not.toContain('Half-Elf')
    expect(raceDefinition(CUSTOM_RACE_ID, RULESET_2024_5E)).toBeNull()
  })

  it('does not map misspelled names to a catalog id', () => {
    expect(raceDefinition('humman', RULESET_2014_5E)).toBeNull()
    expect(raceDefinition('Hill Dwarf', RULESET_2014_5E)).toBeNull()
    expect(raceDefinition('human', RULESET_2014_5E)?.name).toBe('Human')
  })
})
