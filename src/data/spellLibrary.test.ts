import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from './defaults.ts'
import {
  allLibrarySpells,
  emptyLibrarySpell,
  SRD_ALL_SPELLS,
  isSpellOnList,
  resolveSpell,
  SRD_CLERIC_SPELLS,
  PHB_2014_NON_SRD_SPELLS,
  PHB_2014_SPELL_NAMES,
  allClassListSpells,
  SRD_DRUID_SPELLS,
  SRD_PALADIN_SPELLS,
} from './spellLibrary.ts'
import { RULESET_2014_5E } from '../types.ts'

describe('class spell lists', () => {
  it('marks every bundled SRD record in backend metadata only', () => {
    expect(SRD_ALL_SPELLS.length).toBeGreaterThan(0)
    expect(SRD_ALL_SPELLS.every((spell) => spell.isSrd === true)).toBe(true)
    expect(emptyLibrarySpell({ id: 'custom-test', name: 'Custom Test' }).isSrd).toBe(false)
  })

  it('includes the five missing 2014 granted spells as non-SRD records', () => {
    expect(PHB_2014_NON_SRD_SPELLS).toHaveLength(57)
    expect(new Set(PHB_2014_NON_SRD_SPELLS.map((spell) => spell.name)).size).toBe(57)
    expect(PHB_2014_NON_SRD_SPELLS.every((spell) => spell.classLists && spell.classLists.length > 0)).toBe(true)
    expect(PHB_2014_NON_SRD_SPELLS.map((spell) => spell.id)).toEqual(expect.arrayContaining(['thorn-whip', 'ensnaring-strike', 'crusaders-mantle', 'destructive-wave', 'grasping-vine']))
    expect(PHB_2014_NON_SRD_SPELLS.every((spell) => spell.isSrd === false)).toBe(true)
    expect(isSpellOnList('druid', 'thorn-whip')).toBe(true)
    expect(isSpellOnList('druid', 'grasping-vine')).toBe(true)
    expect(isSpellOnList('ranger', 'ensnaring-strike')).toBe(true)
    expect(isSpellOnList('paladin', 'crusaders-mantle')).toBe(true)
    expect(isSpellOnList('paladin', 'destructive-wave')).toBe(true)
    expect(isSpellOnList('bard', 'dissonant-whispers')).toBe(true)
    expect(isSpellOnList('bard', 'phantasmal-force')).toBe(true)
    expect(isSpellOnList('sorcerer', 'phantasmal-force')).toBe(true)
    expect(isSpellOnList('wizard', 'phantasmal-force')).toBe(true)
    const classSpellNames = new Set(allClassListSpells().map((spell) => spell.name.toLowerCase()))
    expect(PHB_2014_SPELL_NAMES.every((name) => classSpellNames.has(name.toLowerCase()))).toBe(true)
  })

  it('preserves concentration and range metadata for the added PHB spells', () => {
    const concentrationSpells = [
      'Arcane Gate', 'Aura of Life', 'Aura of Purity', 'Aura of Vitality',
      'Banishing Smite', 'Beast Sense', "Bigby's Hand", 'Blinding Smite',
      'Circle of Power', 'Cloud of Daggers', 'Compelled Duel', 'Crown of Madness',
      "Crusader's Mantle", 'Elemental Weapon', 'Ensnaring Strike',
      "Evard's Black Tentacles", 'Grasping Vine', 'Hail of Thorns', 'Hex',
      'Hunger of Hadar', 'Lightning Arrow', "Mordenkainen's Sword",
      "Otiluke's Resilient Sphere", "Otto's Irresistible Dance", 'Searing Smite',
      'Staggering Smite', 'Swift Quiver', "Tasha's Hideous Laughter",
      'Thunderous Smite', 'Tsunami', 'Witch Bolt', 'Wrathful Smite',
    ]
    expect(PHB_2014_NON_SRD_SPELLS.filter((spell) => spell.concentration).map((spell) => spell.name).sort())
      .toEqual([...concentrationSpells].sort())
    expect(PHB_2014_NON_SRD_SPELLS.every((spell) => spell.range !== 'point')).toBe(true)
    expect(PHB_2014_NON_SRD_SPELLS.find((spell) => spell.name === "Mordenkainen's Private Sanctum")?.castingTime)
      .toBe('10 minutes')
    expect(PHB_2014_NON_SRD_SPELLS.find((spell) => spell.name === 'Conjure Volley')?.area)
      .toBe('40-foot-radius, 20-foot-high cylinder')
    expect(PHB_2014_NON_SRD_SPELLS.filter((spell) => spell.components.includes('M'))
      .every((spell) => spell.material.trim().length > 0 && !spell.material.includes('consult the licensed reference'))).toBe(true)
    expect(PHB_2014_NON_SRD_SPELLS.find((spell) => spell.name === 'Armor of Agathys')?.damageAtSlot['2']).toBe('10')
    expect(PHB_2014_NON_SRD_SPELLS.find((spell) => spell.name === 'Chromatic Orb')?.damageAtSlot['2']).toBe('4d8')
    expect(PHB_2014_NON_SRD_SPELLS.find((spell) => spell.name === "Melf's Acid Arrow")?.damageAtSlot['3']).toBe('5d4')
  })

  it('keeps Cleric, Paladin, and Druid lists distinct', () => {
    expect(isSpellOnList('cleric', 'sacred-flame')).toBe(true)
    expect(isSpellOnList('paladin', 'sacred-flame')).toBe(false)
    expect(isSpellOnList('druid', 'sacred-flame')).toBe(false)
    expect(isSpellOnList('paladin', 'branding-smite')).toBe(true)
    expect(isSpellOnList('cleric', 'branding-smite')).toBe(false)
    expect(isSpellOnList('druid', 'branding-smite')).toBe(false)
    expect(isSpellOnList('druid', 'entangle')).toBe(true)
    expect(isSpellOnList('cleric', 'entangle')).toBe(false)
    expect(isSpellOnList('paladin', 'entangle')).toBe(false)
    expect(isSpellOnList('ranger', 'hunters-mark')).toBe(true)
    expect(isSpellOnList('bard', 'hunters-mark')).toBe(false)
    expect(isSpellOnList('bard', 'vicious-mockery')).toBe(true)
    expect(isSpellOnList('ranger', 'vicious-mockery')).toBe(false)
    expect(isSpellOnList('wizard', 'fireball')).toBe(true)
    expect(isSpellOnList('sorcerer', 'fireball')).toBe(true)
    expect(isSpellOnList('bard', 'fireball')).toBe(false)
    expect(isSpellOnList('cleric', 'fireball')).toBe(false)
    expect(isSpellOnList('cleric', 'burning-hands')).toBe(false)
    expect(isSpellOnList('cleric', 'scorching-ray')).toBe(false)
    expect(isSpellOnList('cleric', 'daylight')).toBe(true)
    expect(isSpellOnList('cleric', 'guardian-of-faith')).toBe(true)
    expect(SRD_CLERIC_SPELLS.some((spell) => spell.id === 'branding-smite')).toBe(false)
    expect(SRD_PALADIN_SPELLS.some((spell) => spell.id === 'fireball')).toBe(false)
    expect(SRD_DRUID_SPELLS.some((spell) => spell.id === 'branding-smite')).toBe(false)
  })

  it('does not dump the Cleric SRD onto a Paladin or Druid picker', () => {
    const paladin = createBlankCharacter({
      name: 'Rowan',
      race: 'Human',
      className: 'Paladin',
      subclass: 'Oath of Devotion',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    const paladinPicker = allLibrarySpells(paladin, 'paladin')
    expect(paladinPicker.some((spell) => spell.id === 'bless')).toBe(true)
    expect(paladinPicker.some((spell) => spell.id === 'fireball')).toBe(false)
    expect(paladinPicker.some((spell) => spell.id === 'sacred-flame')).toBe(false)
    const druidPicker = allLibrarySpells(paladin, 'druid')
    expect(druidPicker.some((spell) => spell.id === 'entangle')).toBe(true)
    expect(druidPicker.some((spell) => spell.id === 'branding-smite')).toBe(false)
    const clericPicker = allLibrarySpells(paladin, 'cleric')
    expect(clericPicker.some((spell) => spell.id === 'sacred-flame')).toBe(true)
    expect(clericPicker.some((spell) => spell.id === 'branding-smite')).toBe(false)
  })

  it('still finds oath and circle grant spells for display', () => {
    const sheet = createBlankCharacter({
      name: 'Ash',
      race: 'Human',
      className: 'Druid',
      subclass: 'Circle of the Land',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    expect(resolveSpell(sheet, 'sanctuary')?.name).toBe('Sanctuary')
    expect(resolveSpell(sheet, 'misty-step')?.name).toBe('Misty Step')
    expect(resolveSpell(sheet, 'cone-of-cold')?.name).toBe('Cone of Cold')
  })

  it('keeps custom spells available on every class list', () => {
    const sheet = createBlankCharacter({
      name: 'Mira',
      race: 'Human',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    sheet.customLibrarySpells = [
      {
        id: 'homebrew-spark',
        name: 'Homebrew Spark',
        isSrd: false,
        level: 1,
        school: 'Evocation',
        castingTime: '1 action',
        range: '30 feet',
        components: ['V'],
        material: '',
        duration: 'Instantaneous',
        concentration: false,
        ritual: false,
        description: 'A custom spark.',
        higherLevel: '',
        damageType: '',
        attackType: '',
        savingThrow: '',
        saveEffect: '',
        area: '',
        healAtSlot: {},
        damageAtSlot: {},
        damageAtCharacterLevel: {},
      },
    ]
    expect(allLibrarySpells(sheet, 'paladin').some((spell) => spell.id === 'homebrew-spark')).toBe(true)
    expect(allLibrarySpells(sheet, 'cleric').some((spell) => spell.id === 'homebrew-spark')).toBe(true)
    expect(allLibrarySpells(sheet, null).map((spell) => spell.id)).toEqual(['homebrew-spark'])
  })
})
