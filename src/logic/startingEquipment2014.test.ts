import { describe, expect, it } from 'vitest'
import { CLASS_STARTING_EQUIPMENT_2014_SRD, classStartingEquipmentRequirements2014 } from '../data/startingEquipment2014.ts'
import { RULESET_2014_5E } from '../types.ts'
import { classStartingWealthFormula, materializeClassStartingEquipment, resolveClassStartingEquipment, startingItemPool2014 } from './startingEquipment2014.ts'

const id = (slug: string) => `srd51-2014-${slug}`

const selections: Record<string, Record<string, { optionId: string; itemSelections?: Record<string, string[]> }>> = {
  barbarian: { 'main-weapon': { optionId: 'greataxe' }, 'second-weapon': { optionId: 'handaxe' } },
  bard: { weapon: { optionId: 'rapier' }, pack: { optionId: 'diplomats-pack' }, instrument: { optionId: 'lute' } },
  cleric: {
    weapon: { optionId: 'mace' }, armor: { optionId: 'scale-mail' },
    'ranged-weapon': { optionId: 'crossbow' }, pack: { optionId: 'priests-pack' },
    'holy-symbol': { optionId: 'holy-symbol', itemSelections: { 'holy-symbol': [id('holy-symbol-emblem')] } },
  },
  druid: {
    'weapon-one': { optionId: 'wooden-shield' }, 'weapon-two': { optionId: 'scimitar' },
    'druidic-focus': { optionId: 'druidic-focus', itemSelections: { focus: [id('druidic-focus-sprig-of-mistletoe')] } },
  },
  fighter: {
    armor: { optionId: 'chain-mail' },
    'weapon-package': { optionId: 'weapon-shield', itemSelections: { 'martial-weapon': [id('longsword')] } },
    'ranged-package': { optionId: 'crossbow' }, pack: { optionId: 'explorers-pack' },
  },
  monk: { weapon: { optionId: 'shortsword' }, pack: { optionId: 'explorers-pack' } },
  paladin: {
    'weapon-package': { optionId: 'weapon-shield', itemSelections: { 'martial-weapon': [id('longsword')] } },
    'additional-weapon': { optionId: 'javelin' }, pack: { optionId: 'priests-pack' },
    'holy-symbol': { optionId: 'holy-symbol', itemSelections: { 'holy-symbol': [id('holy-symbol-emblem')] } },
  },
  ranger: { armor: { optionId: 'scale-mail' }, weapons: { optionId: 'shortsword' }, pack: { optionId: 'explorers-pack' } },
  rogue: { 'weapon-one': { optionId: 'rapier' }, 'weapon-two': { optionId: 'shortbow' }, pack: { optionId: 'burglars-pack' } },
  sorcerer: {
    weapon: { optionId: 'crossbow' }, 'spell-components': { optionId: 'component-pouch' },
    pack: { optionId: 'explorers-pack' },
  },
  warlock: {
    weapon: { optionId: 'crossbow' }, 'spell-components': { optionId: 'component-pouch' },
    pack: { optionId: 'scholars-pack' },
    'additional-simple-weapon': { optionId: 'simple-weapon', itemSelections: { 'additional-weapon': [id('club')] } },
  },
  wizard: {
    weapon: { optionId: 'quarterstaff' }, 'spell-components': { optionId: 'component-pouch' },
    pack: { optionId: 'scholars-pack' },
  },
}

describe('2014 SRD class starting equipment', () => {
  it('defines a distinct package and wealth formula for all twelve 2014 classes', () => {
    expect(CLASS_STARTING_EQUIPMENT_2014_SRD.map((entry) => entry.classId)).toEqual([
      'barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk',
      'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard',
    ])
    expect(CLASS_STARTING_EQUIPMENT_2014_SRD.every((entry) =>
      entry.ruleset === RULESET_2014_5E && entry.source === 'SRD 5.1' && entry.license === 'CC BY 4.0',
    )).toBe(true)
  })

  it('resolves every class equipment package to catalogue entries', () => {
    for (const definition of CLASS_STARTING_EQUIPMENT_2014_SRD) {
      const result = resolveClassStartingEquipment({
        classId: definition.classId,
        mode: 'equipment',
        choices: selections[definition.classId],
        eligibleRequirements: ['heavy-armor-proficiency', 'warhammer-proficiency'],
      })
      expect(result.ok, definition.classId).toBe(true)
      if (result.ok) {
        expect(result.items.length, definition.classId).toBeGreaterThan(0)
        expect(result.items.every((item) => item.entry.ruleset === RULESET_2014_5E), definition.classId).toBe(true)
        expect(result.wealth).toBeNull()
      }
    }
  })

  it('requires every choice and refuses items outside the selected pool', () => {
    expect(resolveClassStartingEquipment({ classId: 'wizard', mode: 'equipment' }).ok).toBe(false)
    const invalid = resolveClassStartingEquipment({
      classId: 'barbarian',
      mode: 'equipment',
      choices: {
        'main-weapon': { optionId: 'martial-melee', itemSelections: { 'main-weapon': [id('shortbow')] } },
        'second-weapon': { optionId: 'handaxe' },
      },
    })
    expect(invalid.ok).toBe(false)
  })

  it('includes the Paladin starting holy symbol', () => {
    const paladin = CLASS_STARTING_EQUIPMENT_2014_SRD.find((entry) => entry.classId === 'paladin')!
    expect(paladin.choices.some((choice) => choice.id === 'holy-symbol')).toBe(true)
    const result = resolveClassStartingEquipment({
      classId: 'paladin',
      mode: 'equipment',
      choices: selections.paladin,
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.items.some((item) => item.entry.name === 'Holy symbol, emblem')).toBe(true)
  })

  it('recognises the correct 2014 cleric domain equipment proficiencies', () => {
    expect(classStartingEquipmentRequirements2014('cleric', 'Life Domain')).toEqual(['heavy-armor-proficiency'])
    expect(classStartingEquipmentRequirements2014('cleric', 'Nature Domain')).toEqual(['heavy-armor-proficiency'])
    expect(classStartingEquipmentRequirements2014('cleric', 'Tempest Domain')).toEqual(['heavy-armor-proficiency', 'warhammer-proficiency'])
    expect(classStartingEquipmentRequirements2014('cleric', 'War Domain')).toEqual(['heavy-armor-proficiency', 'warhammer-proficiency'])
    expect(classStartingEquipmentRequirements2014('cleric', 'Life Domain', ['dwarven-combat-training'])).toEqual([
      'heavy-armor-proficiency', 'warhammer-proficiency',
    ])
    expect(classStartingEquipmentRequirements2014('cleric', 'Light Domain', [], ['heavily-armored'])).toEqual([
      'heavy-armor-proficiency',
    ])
    expect(classStartingEquipmentRequirements2014('fighter', 'Battle Master')).toEqual([])
  })

  it('records the Druid starting shield as wooden in inventory', () => {
    const result = materializeClassStartingEquipment({
      classId: 'druid', mode: 'equipment', choices: selections.druid,
    }, 'new-druid')
    expect('errors' in result).toBe(false)
    if (!('errors' in result)) {
      expect(result.equipment.find((item) => item.category === 'shield')?.notes).toContain('Wooden shield')
    }
  })

  it('labels the Druid starting shield as wooden', () => {
    const druid = CLASS_STARTING_EQUIPMENT_2014_SRD.find((entry) => entry.classId === 'druid')
    expect(druid?.choices.find((choice) => choice.id === 'weapon-one')?.label).toContain('wooden shield')
  })

  it('gates restricted cleric equipment on the appropriate proficiency', () => {
    const choices = {
      weapon: { optionId: 'warhammer' },
      armor: { optionId: 'chain-mail' },
      'ranged-weapon': { optionId: 'crossbow' },
      pack: { optionId: 'priests-pack' },
      'holy-symbol': { optionId: 'holy-symbol', itemSelections: { 'holy-symbol': [id('holy-symbol-emblem')] } },
    }
    const blocked = resolveClassStartingEquipment({ classId: 'cleric', mode: 'equipment', choices })
    expect(blocked.ok).toBe(false)
    const allowed = resolveClassStartingEquipment({
      classId: 'cleric', mode: 'equipment', choices,
      eligibleRequirements: ['warhammer-proficiency', 'heavy-armor-proficiency'],
    })
    expect(allowed.ok).toBe(true)
  })

  it('keeps the class wealth alternative separate from equipment and background gear', () => {
    const result = resolveClassStartingEquipment({ classId: 'monk', mode: 'wealth' })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.items).toEqual([])
      expect(result.wealth).toEqual({ diceCount: 5, diceSides: 4, multiplier: 1 })
    }
    expect(classStartingWealthFormula('wizard')).toBe('4d4 × 10 gp')
  })

  it('materializes selected class equipment as inventory records', () => {
    const result = materializeClassStartingEquipment({
      classId: 'wizard',
      mode: 'equipment',
      choices: selections.wizard,
    }, 'new-wizard')
    expect('errors' in result).toBe(false)
    if (!('errors' in result)) {
      expect(result.equipment.some((item) => item.name === 'Spellbook')).toBe(true)
      expect(result.equipment.every((item) => item.inventoryOrigin === 'catalog' && item.catalogId)).toBe(true)
      expect(result.equipment[0]?.id).toBe('new-wizard-1')
      expect(result.wealth).toBeNull()
    }
  })

  it('builds equipment pools from the 2014 catalogue only', () => {
    expect(startingItemPool2014('martial-melee-weapons').every((entry) =>
      entry.weaponTraining === 'martial' && entry.weaponRange === 'melee',
    )).toBe(true)
    expect(startingItemPool2014('arcane-foci').every((entry) => entry.name.startsWith('Arcane focus,'))).toBe(true)
  })
})
