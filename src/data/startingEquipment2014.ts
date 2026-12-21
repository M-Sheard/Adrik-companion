/**
 * 2014 SRD 5.1 class starting-equipment packages.
 *
 * Equipment choices are represented as data, not pre-awarded inventory.
 * The character builder must resolve every required choice before materialising
 * inventory. The optional starting-wealth alternative is kept separate from
 * background equipment.
 */
import { RULESET_2014_5E } from '../types.ts'
import { EQUIPMENT_CATALOG_LICENSE, EQUIPMENT_CATALOG_SOURCE } from './equipmentCatalog.ts'

export type StartingItemPool2014 =
  | 'simple-weapons'
  | 'simple-melee-weapons'
  | 'martial-weapons'
  | 'martial-melee-weapons'
  | 'musical-instruments'
  | 'arcane-foci'
  | 'druidic-foci'
  | 'holy-symbols'

export type StartingItemChoice2014 = {
  id: string
  label: string
  pool: StartingItemPool2014
  count: number
}

export type StartingEquipmentOption2014 = {
  id: string
  label: string
  fixedItems: { itemName: string; quantity: number }[]
  itemChoices?: StartingItemChoice2014[]
  requires?: string
}

export type StartingEquipmentGroup2014 = {
  id: string
  label: string
  options: StartingEquipmentOption2014[]
}

export type ClassStartingEquipment2014 = {
  classId: string
  className: string
  ruleset: typeof RULESET_2014_5E
  source: string
  license: string
  fixedItems: { itemName: string; quantity: number }[]
  choices: StartingEquipmentGroup2014[]
  wealth: { diceCount: number; diceSides: number; multiplier: number }
}

const source = EQUIPMENT_CATALOG_SOURCE
const license = EQUIPMENT_CATALOG_LICENSE
const item = (itemName: string, quantity = 1) => ({ itemName, quantity })
const fixed = (itemName: string, quantity = 1): StartingEquipmentOption2014 => ({
  id: itemName.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-'),
  label: itemName,
  fixedItems: [item(itemName, quantity)],
})
const choose = (id: string, label: string, pool: StartingItemPool2014, count = 1): StartingItemChoice2014 => ({
  id, label, pool, count,
})
const option = (
  id: string,
  label: string,
  fixedItems: { itemName: string; quantity: number }[] = [],
  itemChoices: StartingItemChoice2014[] = [],
  requires?: string,
): StartingEquipmentOption2014 => ({
  id, label, fixedItems, ...(itemChoices.length ? { itemChoices } : {}), ...(requires ? { requires } : {}),
})
const group = (id: string, label: string, options: StartingEquipmentOption2014[]): StartingEquipmentGroup2014 => ({
  id, label, options,
})
const cls = (
  classId: string,
  className: string,
  fixedItems: { itemName: string; quantity: number }[],
  choices: StartingEquipmentGroup2014[],
  diceCount: number,
  diceSides: number,
  multiplier: number,
): ClassStartingEquipment2014 => ({
  classId, className, ruleset: RULESET_2014_5E, source, license, fixedItems, choices,
  wealth: { diceCount, diceSides, multiplier },
})

export const CLASS_STARTING_EQUIPMENT_2014_SRD: ClassStartingEquipment2014[] = [
  cls('barbarian', 'Barbarian', [item('Explorer’s pack'), item('Javelin', 4)], [
    group('main-weapon', 'Choose your main weapon', [
      fixed('Greataxe'),
      option('martial-melee', 'Choose one martial melee weapon', [], [choose('main-weapon', 'Martial melee weapon', 'martial-melee-weapons')]),
    ]),
    group('second-weapon', 'Choose your additional weapon', [
      fixed('Handaxe', 2),
      option('simple-weapon', 'Choose one simple weapon', [], [choose('second-weapon', 'Simple weapon', 'simple-weapons')]),
    ]),
  ], 2, 4, 10),
  cls('bard', 'Bard', [item('Leather'), item('Dagger')], [
    group('weapon', 'Choose a weapon', [
      fixed('Rapier'), fixed('Longsword'),
      option('simple-weapon', 'Choose one simple weapon', [], [choose('weapon', 'Simple weapon', 'simple-weapons')]),
    ]),
    group('pack', 'Choose a pack', [fixed('Diplomat’s pack'), fixed('Entertainer’s pack')]),
    group('instrument', 'Choose a musical instrument', [
      fixed('Lute'),
      option('any-instrument', 'Choose one musical instrument', [], [choose('instrument', 'Musical instrument', 'musical-instruments')]),
    ]),
  ], 5, 4, 10),
  cls('cleric', 'Cleric', [item('Shield')], [
    group('weapon', 'Choose a weapon', [
      fixed('Mace'),
      option('warhammer', 'Warhammer (requires proficiency)', [item('Warhammer')], [], 'warhammer-proficiency'),
    ]),
    group('armor', 'Choose armour', [
      fixed('Scale mail'), fixed('Leather'),
      option('chain-mail', 'Chain mail (requires heavy armour proficiency)', [item('Chain mail')], [], 'heavy-armor-proficiency'),
    ]),
    group('ranged-weapon', 'Choose a ranged or simple weapon', [
      option('crossbow', 'Light crossbow and 20 bolts', [item('Crossbow, light'), item('Crossbow bolts (20)')]),
      option('simple-weapon', 'Choose one simple weapon', [], [choose('ranged-weapon', 'Simple weapon', 'simple-weapons')]),
    ]),
    group('pack', 'Choose a pack', [fixed('Priest’s pack'), fixed('Explorer’s pack')]),
    group('holy-symbol', 'Choose a holy symbol', [option('holy-symbol', 'Choose a holy symbol', [], [choose('holy-symbol', 'Holy symbol', 'holy-symbols')])]),
  ], 5, 4, 10),
  cls('druid', 'Druid', [item('Leather'), item('Explorer’s pack')], [
    group('weapon-one', 'Choose a wooden shield or weapon', [
      option('wooden-shield', 'Wooden shield', [item('Shield')]),
      option('simple-weapon', 'Choose one simple weapon', [], [choose('weapon-one', 'Simple weapon', 'simple-weapons')]),
    ]),
    group('weapon-two', 'Choose a melee weapon', [
      fixed('Scimitar'),
      option('simple-melee', 'Choose one simple melee weapon', [], [choose('weapon-two', 'Simple melee weapon', 'simple-melee-weapons')]),
    ]),
    group('druidic-focus', 'Choose a druidic focus', [option('druidic-focus', 'Choose a druidic focus', [], [choose('focus', 'Druidic focus', 'druidic-foci')])]),
  ], 2, 4, 10),
  cls('fighter', 'Fighter', [], [
    group('armor', 'Choose armour and ranged equipment', [
      option('chain-mail', 'Chain mail', [item('Chain mail')]),
      option('leather-longbow', 'Leather armour, longbow and 20 arrows', [item('Leather'), item('Longbow'), item('Arrows (20)')]),
    ]),
    group('weapon-package', 'Choose your weapon package', [
      option('weapon-shield', 'One martial weapon and a shield', [item('Shield')], [choose('martial-weapon', 'Martial weapon', 'martial-weapons')]),
      option('two-weapons', 'Choose two martial weapons', [], [choose('martial-weapons', 'Martial weapons', 'martial-weapons', 2)]),
    ]),
    group('ranged-package', 'Choose additional ranged equipment', [
      option('crossbow', 'Light crossbow and 20 bolts', [item('Crossbow, light'), item('Crossbow bolts (20)')]),
      option('handaxes', 'Two handaxes', [item('Handaxe', 2)]),
    ]),
    group('pack', 'Choose a pack', [fixed('Dungeoneer’s pack'), fixed('Explorer’s pack')]),
  ], 5, 4, 10),
  cls('monk', 'Monk', [item('Dart', 10)], [
    group('weapon', 'Choose a weapon', [
      fixed('Shortsword'),
      option('simple-weapon', 'Choose one simple weapon', [], [choose('weapon', 'Simple weapon', 'simple-weapons')]),
    ]),
    group('pack', 'Choose a pack', [fixed('Dungeoneer’s pack'), fixed('Explorer’s pack')]),
  ], 5, 4, 1),
  cls('paladin', 'Paladin', [item('Chain mail')], [
    group('weapon-package', 'Choose your weapon package', [
      option('weapon-shield', 'One martial weapon and a shield', [item('Shield')], [choose('martial-weapon', 'Martial weapon', 'martial-weapons')]),
      option('two-weapons', 'Choose two martial weapons', [], [choose('martial-weapons', 'Martial weapons', 'martial-weapons', 2)]),
    ]),
    group('additional-weapon', 'Choose additional weaponry', [
      fixed('Javelin', 5),
      option('simple-melee', 'Choose one simple melee weapon', [], [choose('additional-weapon', 'Simple melee weapon', 'simple-melee-weapons')]),
    ]),
    group('pack', 'Choose a pack', [fixed('Priest’s pack'), fixed('Explorer’s pack')]),
    group('holy-symbol', 'Choose a holy symbol', [option('holy-symbol', 'Choose a holy symbol', [], [choose('holy-symbol', 'Holy symbol', 'holy-symbols')])]),
  ], 5, 4, 10),
  cls('ranger', 'Ranger', [item('Longbow'), item('Arrows (20)')], [
    group('armor', 'Choose armour', [fixed('Scale mail'), fixed('Leather')]),
    group('weapons', 'Choose two weapons', [
      fixed('Shortsword', 2),
      option('simple-melee', 'Choose two simple melee weapons', [], [choose('weapons', 'Simple melee weapons', 'simple-melee-weapons', 2)]),
    ]),
    group('pack', 'Choose a pack', [fixed('Dungeoneer’s pack'), fixed('Explorer’s pack')]),
  ], 5, 4, 10),
  cls('rogue', 'Rogue', [item('Leather'), item('Dagger', 2), item('Thieves’ tools')], [
    group('weapon-one', 'Choose a weapon', [fixed('Rapier'), fixed('Shortsword')]),
    group('weapon-two', 'Choose additional weaponry', [
      option('shortbow', 'Shortbow and 20 arrows', [item('Shortbow'), item('Arrows (20)')]),
      fixed('Shortsword'),
    ]),
    group('pack', 'Choose a pack', [fixed('Burglar’s pack'), fixed('Dungeoneer’s pack'), fixed('Explorer’s pack')]),
  ], 4, 4, 10),
  cls('sorcerer', 'Sorcerer', [item('Dagger', 2)], [
    group('weapon', 'Choose a weapon', [
      option('crossbow', 'Light crossbow and 20 bolts', [item('Crossbow, light'), item('Crossbow bolts (20)')]),
      option('simple-weapon', 'Choose one simple weapon', [], [choose('weapon', 'Simple weapon', 'simple-weapons')]),
    ]),
    group('spell-components', 'Choose spell components', [
      fixed('Component pouch'),
      option('arcane-focus', 'Choose an arcane focus', [], [choose('focus', 'Arcane focus', 'arcane-foci')]),
    ]),
    group('pack', 'Choose a pack', [fixed('Dungeoneer’s pack'), fixed('Explorer’s pack')]),
  ], 3, 4, 10),
  cls('warlock', 'Warlock', [item('Leather'), item('Dagger', 2)], [
    group('weapon', 'Choose a weapon', [
      option('crossbow', 'Light crossbow and 20 bolts', [item('Crossbow, light'), item('Crossbow bolts (20)')]),
      option('simple-weapon', 'Choose one simple weapon', [], [choose('weapon', 'Simple weapon', 'simple-weapons')]),
    ]),
    group('spell-components', 'Choose spell components', [
      fixed('Component pouch'),
      option('arcane-focus', 'Choose an arcane focus', [], [choose('focus', 'Arcane focus', 'arcane-foci')]),
    ]),
    group('pack', 'Choose a pack', [fixed('Scholar’s pack'), fixed('Dungeoneer’s pack')]),
    group('additional-simple-weapon', 'Choose one additional simple weapon', [
      option('simple-weapon', 'Choose one simple weapon', [], [choose('additional-weapon', 'Simple weapon', 'simple-weapons')]),
    ]),
  ], 4, 4, 10),
  cls('wizard', 'Wizard', [item('Spellbook')], [
    group('weapon', 'Choose a weapon', [fixed('Quarterstaff'), fixed('Dagger')]),
    group('spell-components', 'Choose spell components', [
      fixed('Component pouch'),
      option('arcane-focus', 'Choose an arcane focus', [], [choose('focus', 'Arcane focus', 'arcane-foci')]),
    ]),
    group('pack', 'Choose a pack', [fixed('Scholar’s pack'), fixed('Explorer’s pack')]),
  ], 4, 4, 10),
]

export function classStartingEquipment2014(classId: string): ClassStartingEquipment2014 | null {
  const key = classId.trim().toLowerCase()
  return CLASS_STARTING_EQUIPMENT_2014_SRD.find((definition) => definition.classId === key) ?? null
}

/** Class/subclass proficiencies that unlock restricted 2014 cleric starting equipment. */
export function classStartingEquipmentRequirements2014(
  classId: string,
  subclass: string,
  racialFeatureIds: string[] = [],
  featIds: string[] = [],
): string[] {
  if (classId.trim().toLowerCase() !== 'cleric') return []
  const domain = subclass.trim().toLowerCase()
  const requirements: string[] = []
  if (
    ['life', 'nature', 'tempest', 'war'].some((name) => domain.includes(name)) ||
    featIds.includes('heavily-armored')
  ) requirements.push('heavy-armor-proficiency')
  if (['tempest', 'war'].some((name) => domain.includes(name)) || racialFeatureIds.includes('dwarven-combat-training')) {
    requirements.push('warhammer-proficiency')
  }
  return requirements
}
