import { describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import { RULESET_2014_5E, type Equipment } from '../types.ts'
import { calculatedEquipmentAc } from './calculations.ts'
import { inferArmorFromName } from './classRules.ts'
import { parseCharacter } from './validate.ts'
import { characterWeaponAttacks, equippedArmourAndShields } from './weapons.ts'

function weapon(partial: Partial<Equipment> & Pick<Equipment, 'id' | 'name'>): Equipment {
  return {
    description: '',
    notes: '',
    equipped: true,
    magicalBonus: 0,
    category: 'weapon',
    armorKind: null,
    armorBase: null,
    damage: '1d8',
    damageType: 'slashing',
    attackBonusNote: '',
    quantity: 1,
    charges: 0,
    maxCharges: 0,
    attunementRequired: false,
    attuned: false,
    ...partial,
  }
}

describe('generic weapon attacks', () => {
  it('calculates the fixture mace from recorded properties, not its id', () => {
    const adrik = createDefaultAdrik()
    const attacks = characterWeaponAttacks(adrik, RULESET_2014_5E)
    expect(attacks).toHaveLength(1)
    expect(attacks[0]).toMatchObject({
      kind: 'ready',
      name: 'Lightbringer',
      attackBonus: 6,
      damage: '1d6',
      damageType: 'bludgeoning',
      damageBonus: 3,
      ability: 'str',
      proficient: true,
    })
  })

  it('uses any equipped weapon and ignores unequipped weapons', () => {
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
    fighter.equipment = [
      weapon({
        id: 'longsword-1',
        name: 'Longsword',
        weaponRange: 'melee',
        weaponFinesse: false,
        weaponTraining: 'martial',
        damage: '1d8',
        damageType: 'slashing',
      }),
      weapon({
        id: 'sheathed',
        name: 'Dagger',
        equipped: false,
        weaponRange: 'melee',
        weaponFinesse: true,
        weaponTraining: 'simple',
      }),
    ]
    const attacks = characterWeaponAttacks(fighter, RULESET_2014_5E)
    expect(attacks.map((row) => row.name)).toEqual(['Longsword'])
    expect(attacks[0]).toMatchObject({ kind: 'ready', attackBonus: 5, damageBonus: 3, proficient: true })
  })

  it('uses Dexterity for a ranged weapon and the higher score for finesse', () => {
    const rogue = createBlankCharacter({
      name: 'Sable',
      race: 'Human',
      className: 'Rogue',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'rogue',
    })
    rogue.abilities = { ...rogue.abilities, str: 8, dex: 16 }
    rogue.equipment = [
      weapon({
        id: 'bow',
        name: 'Shortbow',
        weaponRange: 'ranged',
        weaponFinesse: false,
        weaponTraining: 'simple',
        damage: '1d6',
        damageType: 'piercing',
      }),
      weapon({
        id: 'rapier',
        name: 'Rapier',
        weaponRange: 'melee',
        weaponFinesse: true,
        weaponTraining: 'martial',
        weaponProficiencyId: 'rapiers',
        magicalBonus: 1,
        damage: '1d8',
        damageType: 'piercing',
      }),
    ]
    const attacks = characterWeaponAttacks(rogue, RULESET_2014_5E)
    expect(attacks[0]).toMatchObject({ name: 'Shortbow', attackBonus: 5, ability: 'dex', proficient: true })
    expect(attacks[1]).toMatchObject({ name: 'Rapier', attackBonus: 6, damageBonus: 4, ability: 'dex', proficient: true })
  })

  it('does not add proficiency when the class is not proficient', () => {
    const wizard = createBlankCharacter({
      name: 'Nim',
      race: 'Human',
      className: 'Wizard',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'wizard',
    })
    wizard.abilities = { ...wizard.abilities, str: 10 }
    wizard.equipment = [
      weapon({
        id: 'axe',
        name: 'Greataxe',
        weaponRange: 'melee',
        weaponFinesse: false,
        weaponTraining: 'martial',
      }),
    ]
    expect(characterWeaponAttacks(wizard, RULESET_2014_5E)[0]).toMatchObject({
      kind: 'ready',
      attackBonus: 0,
      proficient: false,
    })
  })

  it('does not guess Strength when weapon properties are missing', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    fighter.equipment = [weapon({ id: 'mystery', name: 'Old blade', damage: '1d8' })]
    const attack = characterWeaponAttacks(fighter, RULESET_2014_5E)[0]
    expect(attack?.kind).toBe('limited')
    if (attack?.kind === 'limited') expect(attack.limitation).toMatch(/not recorded/)
  })

  it('keeps extra weapons and skips one that duplicates an equipped weapon name', () => {
    const fighter = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    fighter.equipment = [
      weapon({
        id: 'sword',
        name: 'Longsword',
        weaponRange: 'melee',
        weaponFinesse: false,
        weaponTraining: 'martial',
      }),
    ]
    fighter.extraWeapons = [
      { id: 'dup', name: 'Longsword', attackBonus: '+9', damage: '1d8', damageType: 'slashing', magicalBonus: 0, notes: '' },
      { id: 'hand', name: 'Handaxe', attackBonus: '+4', damage: '1d6', damageType: 'slashing', magicalBonus: 0, notes: '' },
    ]
    const attacks = characterWeaponAttacks(fighter, RULESET_2014_5E)
    expect(attacks.map((row) => row.name)).toEqual(['Longsword', 'Handaxe'])
    expect(attacks[1]).toMatchObject({ kind: 'ready', source: 'extra', attackBonus: 4 })
  })

  it('does not invent weapon properties when an older record is loaded', () => {
    const errors: string[] = []
    const parsed = parseCharacter(
      {
        identity: { name: 'Old', race: 'Human', className: 'Fighter', subclass: '', level: 1 },
        equipment: [
          {
            id: 'lightbringer',
            name: 'Lightbringer',
            category: 'weapon',
            equipped: true,
            magicalBonus: 1,
            damage: '1d6',
            damageType: 'bludgeoning',
          },
        ],
      },
      errors,
    )
    expect(parsed?.equipment[0]?.weaponRange ?? null).toBeNull()
    expect(parsed?.equipment[0]?.weaponTraining ?? null).toBeNull()
    expect(parsed?.equipment[0]?.magicalBonus).toBe(1)
  })
})

describe('armour and shields by category', () => {
  it('lists armour and shields from category, including unequipped pieces', () => {
    const adrik = createDefaultAdrik()
    const worn = equippedArmourAndShields(adrik.equipment)
    expect(worn.map((item) => item.category).sort()).toEqual(['armor', 'shield'])
    expect(worn.some((item) => item.id === 'lightbringer')).toBe(false)
  })

  it('does not treat the name Dragonguard as a special armour rule', () => {
    expect(inferArmorFromName('Dragonguard')).toBeNull()
    const ac = calculatedEquipmentAc(
      [
        {
          ...weapon({ id: 'named', name: 'Dragonguard' }),
          category: 'armor',
          armorKind: 'medium',
          armorBase: 14,
          magicalBonus: 1,
          damage: '',
          damageType: '',
        },
        {
          ...weapon({ id: 'guard', name: 'Round shield' }),
          category: 'shield',
          damage: '',
          damageType: '',
        },
      ],
      1,
    )
    expect(ac.total).toBe(14 + 1 + 1 + 2)
  })
})
