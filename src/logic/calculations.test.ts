import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import { RULESET_2014_5E } from '../types.ts'
import {
  abilityModifier,
  breastplateDexContribution,
  calculatedEquipmentAc,
  calculatedSpellAttack,
  calculatedSpellSaveDc,
  clericSpellSlotsForLevel,
  formatMod,
  preparedSpellCount,
  preparedSpellLimit,
  proficiencyBonus,
} from './calculations.ts'

describe('ability modifiers', () => {
  it('uses 2014 5e rounding', () => {
    expect(abilityModifier(1)).toBe(-5)
    expect(abilityModifier(8)).toBe(-1)
    expect(abilityModifier(10)).toBe(0)
    expect(abilityModifier(14)).toBe(2)
    expect(abilityModifier(15)).toBe(2)
    expect(abilityModifier(18)).toBe(4)
  })
})

describe('proficiency bonus', () => {
  it('is +3 at level 5', () => {
    expect(proficiencyBonus(5)).toBe(3)
  })
  it('follows 2014 bands', () => {
    expect(proficiencyBonus(1)).toBe(2)
    expect(proficiencyBonus(4)).toBe(2)
    expect(proficiencyBonus(9)).toBe(4)
  })
})

describe('Adrik derived combat math', () => {
  const adrik = createDefaultAdrik()

  it('spell save DC is 15', () => {
    expect(calculatedSpellSaveDc(adrik, RULESET_2014_5E)).toBe(15)
  })

  it('spell attack is +7', () => {
    expect(calculatedSpellAttack(adrik, RULESET_2014_5E)).toBe(7)
    expect(formatMod(calculatedSpellAttack(adrik, RULESET_2014_5E))).toBe('+7')
  })

  it('can prepare nine cleric spells at Wis 18 level 5', () => {
    expect(preparedSpellLimit(adrik, RULESET_2014_5E)).toBe(9)
  })

  it('starts with no prepared cleric spells selected', () => {
    expect(preparedSpellCount(adrik)).toBe(0)
  })

  it('equipment AC totals 16 while confirmed AC stays 18', () => {
    const dexMod = abilityModifier(adrik.abilities.dex)
    expect(dexMod).toBe(-1)
    expect(breastplateDexContribution(dexMod)).toBe(-1)
    const { total } = calculatedEquipmentAc(adrik.equipment, dexMod)
    expect(total).toBe(16)
    expect(adrik.ac).toBe(18)
    expect(adrik.overrides.ac).toBe(true)
  })
})

describe('armour table', () => {
  it('applies light, medium, heavy and shield bonuses', () => {
    const leather = [
      {
        id: 'l',
        name: 'Leather',
        description: '',
        notes: '',
        equipped: true,
        magicalBonus: 0,
        category: 'armor' as const,
        armorKind: 'light' as const,
        armorBase: 11,
        damage: '',
        damageType: '',
        attackBonusNote: '',
        quantity: 1,
        charges: 0,
        maxCharges: 0,
        attunementRequired: false,
        attuned: false,
      },
    ]
    expect(calculatedEquipmentAc(leather, 3).total).toBe(14)
    const plate = [
      {
        ...leather[0]!,
        id: 'p',
        name: 'Plate',
        armorKind: 'heavy' as const,
        armorBase: 18,
      },
    ]
    expect(calculatedEquipmentAc(plate, 3).total).toBe(18)
    const plateShield = [
      ...plate,
      {
        ...leather[0]!,
        id: 's',
        name: 'Shield',
        category: 'shield' as const,
        armorKind: null,
        armorBase: null,
        magicalBonus: 1,
      },
    ]
    expect(calculatedEquipmentAc(plateShield, 3).total).toBe(21)
  })

  it('adds Unarmoured Defence extras only when no armour is worn', () => {
    const extras = [{ ability: 'con' as const, modifier: 3 }]
    expect(calculatedEquipmentAc([], 2, extras).total).toBe(15)
    const leather = [
      {
        id: 'l',
        name: 'Leather',
        description: '',
        notes: '',
        equipped: true,
        magicalBonus: 0,
        category: 'armor' as const,
        armorKind: 'light' as const,
        armorBase: 11,
        damage: '',
        damageType: '',
        attackBonusNote: '',
        quantity: 1,
        charges: 0,
        maxCharges: 0,
        attunementRequired: false,
        attuned: false,
      },
    ]
    expect(calculatedEquipmentAc(leather, 2, extras).total).toBe(13)
    const shield = [
      {
        ...leather[0]!,
        id: 's',
        name: 'Shield',
        category: 'shield' as const,
        armorKind: null,
        armorBase: null,
      },
    ]
    expect(calculatedEquipmentAc(shield, 2, extras).total).toBe(17)
  })
})

describe('cleric spell slot progression', () => {
  it('level 5 is 4/3/2', () => {
    const slots = clericSpellSlotsForLevel(5)
    expect(slots[1].max).toBe(4)
    expect(slots[2].max).toBe(3)
    expect(slots[3].max).toBe(2)
    expect(slots[4].max).toBe(0)
  })

  it('level 7 gains a 4th-level slot', () => {
    expect(clericSpellSlotsForLevel(7)[4].max).toBe(1)
  })
})
