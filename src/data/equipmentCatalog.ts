/**
 * 2014 equipment catalogue.
 *
 * Every entry was checked against the official SRD 5.1 equipment tables
 * (Creative Commons edition, https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf).
 * Names, costs, weights, and mechanical properties come from those tables.
 * Short descriptions are condensed mechanical notes from the SRD 5.1 text.
 * A small, separately labelled set of 2014 PHB background-only personal items is also
 * represented by names and original short summaries; no PHB rules text is reproduced.
 *
 * Source and licence are declared once here and copied onto every entry.
 * See docs/EQUIPMENT-CATALOGUE.md.
 */

import type { ArmorKind, EquipmentCategory, RulesetId, WeaponRange, WeaponTraining } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'

export const EQUIPMENT_CATALOG_SOURCE = 'SRD 5.1'
export const EQUIPMENT_CATALOG_LICENSE = 'CC BY 4.0'
export const EQUIPMENT_CATALOG_ATTRIBUTION =
  'This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.'

export type CatalogCategory =
  | 'weapon'
  | 'armor'
  | 'shield'
  | 'adventuring-gear'
  | 'tool'
  | 'pack'
  | 'mount'
  | 'vehicle'
  | 'trade-good'

export type CatalogCostCurrency = 'cp' | 'sp' | 'gp'

export type EquipmentCatalogEntry = {
  id: string
  name: string
  category: CatalogCategory
  ruleset: RulesetId
  source: string
  license: string
  inventoryCategory: EquipmentCategory
  description?: string
  weightLb?: number | null
  weightLabel?: string
  costAmount?: number
  costCurrency?: CatalogCostCurrency
  costLabel?: string
  properties?: string[]
  damage?: string
  damageType?: string
  weaponRange?: WeaponRange
  weaponFinesse?: boolean
  weaponTraining?: WeaponTraining
  weaponProficiencyId?: string
  armorKind?: ArmorKind
  armorBase?: number
  armorClassText?: string
  strengthRequirement?: number
  stealthDisadvantage?: boolean
  speed?: string
  carryingCapacity?: string
  charges?: number
}

type Draft = Omit<EquipmentCatalogEntry, 'id' | 'ruleset' | 'source' | 'license'>

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function entry(draft: Draft): EquipmentCatalogEntry {
  return {
    ...draft,
    id: `srd51-2014-${slug(draft.name)}`,
    ruleset: RULESET_2014_5E,
    source: EQUIPMENT_CATALOG_SOURCE,
    license: EQUIPMENT_CATALOG_LICENSE,
  }
}

function proficiencyId(name: string): string {
  const special: Record<string, string> = {
    'Crossbow, light': 'light-crossbows',
    'Crossbow, hand': 'hand-crossbows',
    'Crossbow, heavy': 'heavy-crossbows',
    'Light hammer': 'light-hammers',
    'War pick': 'war-picks',
    Quarterstaff: 'quarterstaffs',
  }
  if (special[name]) return special[name]
  const base = name.toLowerCase().replace(/['’]/g, '')
  return base.endsWith('s') ? base : `${base}s`
}

function weapon(
  name: string,
  training: WeaponTraining,
  range: WeaponRange,
  costAmount: number,
  costCurrency: CatalogCostCurrency,
  damage: string,
  damageType: string,
  weightLb: number | null,
  properties: string[],
  weightLabel?: string,
): EquipmentCatalogEntry {
  const finesse = properties.some((property) => property.toLowerCase().startsWith('finesse'))
  return entry({
    name,
    category: 'weapon',
    inventoryCategory: 'weapon',
    costAmount,
    costCurrency,
    weightLb,
    ...(weightLabel ? { weightLabel } : {}),
    damage,
    damageType,
    weaponRange: range,
    weaponFinesse: finesse,
    weaponTraining: training,
    weaponProficiencyId: proficiencyId(name),
    properties,
    description: properties.length
      ? `${training === 'simple' ? 'Simple' : 'Martial'} ${range} weapon. ${properties.join(', ')}.`
      : `${training === 'simple' ? 'Simple' : 'Martial'} ${range} weapon.`,
  })
}

function armor(
  name: string,
  kind: ArmorKind,
  base: number,
  costAmount: number,
  weightLb: number,
  armorClassText: string,
  stealthDisadvantage: boolean,
  strengthRequirement?: number,
): EquipmentCatalogEntry {
  return entry({
    name,
    category: 'armor',
    inventoryCategory: 'armor',
    costAmount,
    costCurrency: 'gp',
    weightLb,
    armorKind: kind,
    armorBase: base,
    armorClassText,
    stealthDisadvantage,
    ...(strengthRequirement ? { strengthRequirement } : {}),
    description: `${kind[0].toUpperCase()}${kind.slice(1)} armour. Armour Class ${armorClassText}.`,
  })
}

function gear(
  name: string,
  costAmount: number,
  costCurrency: CatalogCostCurrency,
  weightLb: number | null,
  inventoryCategory: EquipmentCategory = 'other',
  description?: string,
  weightLabel?: string,
  charges?: number,
): EquipmentCatalogEntry {
  return entry({
    name,
    category: 'adventuring-gear',
    inventoryCategory,
    costAmount,
    costCurrency,
    weightLb,
    ...(weightLabel ? { weightLabel } : {}),
    ...(description ? { description } : {}),
    ...(charges ? { charges } : {}),
  })
}

function backgroundGear(name: string, description: string): EquipmentCatalogEntry {
  return entry({
    name,
    category: 'adventuring-gear',
    inventoryCategory: 'other',
    costLabel: 'Background item',
    weightLb: null,
    description,
  })
}

function phbBackgroundGear(name: string, description: string): EquipmentCatalogEntry {
  const catalogEntry = entry({
    name,
    category: 'adventuring-gear',
    inventoryCategory: 'other',
    costLabel: 'Background item',
    weightLb: null,
    description,
  })
  return {
    ...catalogEntry,
    id: `phb2014-background-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    source: "Player's Handbook (2014)",
    license: 'Original short summary; no verbatim PHB text reproduced',
  }
}

function tool(
  name: string,
  costAmount: number,
  costCurrency: CatalogCostCurrency,
  weightLb: number | null,
  description?: string,
): EquipmentCatalogEntry {
  return entry({
    name,
    category: 'tool',
    inventoryCategory: 'other',
    costAmount,
    costCurrency,
    weightLb,
    ...(description ? { description } : {}),
  })
}

const WEAPONS: EquipmentCatalogEntry[] = [
  weapon('Club', 'simple', 'melee', 1, 'sp', '1d4', 'bludgeoning', 2, ['Light']),
  weapon('Dagger', 'simple', 'melee', 2, 'gp', '1d4', 'piercing', 1, ['Finesse', 'light', 'thrown (range 20/60)']),
  weapon('Greatclub', 'simple', 'melee', 2, 'sp', '1d8', 'bludgeoning', 10, ['Two-handed']),
  weapon('Handaxe', 'simple', 'melee', 5, 'gp', '1d6', 'slashing', 2, ['Light', 'thrown (range 20/60)']),
  weapon('Javelin', 'simple', 'melee', 5, 'sp', '1d6', 'piercing', 2, ['Thrown (range 30/120)']),
  weapon('Light hammer', 'simple', 'melee', 2, 'gp', '1d4', 'bludgeoning', 2, ['Light', 'thrown (range 20/60)']),
  weapon('Mace', 'simple', 'melee', 5, 'gp', '1d6', 'bludgeoning', 4, []),
  weapon('Quarterstaff', 'simple', 'melee', 2, 'sp', '1d6', 'bludgeoning', 4, ['Versatile (1d8)']),
  weapon('Sickle', 'simple', 'melee', 1, 'gp', '1d4', 'slashing', 2, ['Light']),
  weapon('Spear', 'simple', 'melee', 1, 'gp', '1d6', 'piercing', 3, ['Thrown (range 20/60)', 'versatile (1d8)']),
  weapon('Crossbow, light', 'simple', 'ranged', 25, 'gp', '1d8', 'piercing', 5, [
    'Ammunition (range 80/320)',
    'loading',
    'two-handed',
  ]),
  weapon('Dart', 'simple', 'ranged', 5, 'cp', '1d4', 'piercing', 0.25, ['Finesse', 'thrown (range 20/60)'], '1/4 lb.'),
  weapon('Shortbow', 'simple', 'ranged', 25, 'gp', '1d6', 'piercing', 2, ['Ammunition (range 80/320)', 'two-handed']),
  weapon('Sling', 'simple', 'ranged', 1, 'sp', '1d4', 'bludgeoning', null, ['Ammunition (range 30/120)']),
  weapon('Battleaxe', 'martial', 'melee', 10, 'gp', '1d8', 'slashing', 4, ['Versatile (1d10)']),
  weapon('Flail', 'martial', 'melee', 10, 'gp', '1d8', 'bludgeoning', 2, []),
  weapon('Glaive', 'martial', 'melee', 20, 'gp', '1d10', 'slashing', 6, ['Heavy', 'reach', 'two-handed']),
  weapon('Greataxe', 'martial', 'melee', 30, 'gp', '1d12', 'slashing', 7, ['Heavy', 'two-handed']),
  weapon('Greatsword', 'martial', 'melee', 50, 'gp', '2d6', 'slashing', 6, ['Heavy', 'two-handed']),
  weapon('Halberd', 'martial', 'melee', 20, 'gp', '1d10', 'slashing', 6, ['Heavy', 'reach', 'two-handed']),
  weapon('Lance', 'martial', 'melee', 10, 'gp', '1d12', 'piercing', 6, ['Reach', 'special']),
  weapon('Longsword', 'martial', 'melee', 15, 'gp', '1d8', 'slashing', 3, ['Versatile (1d10)']),
  weapon('Maul', 'martial', 'melee', 10, 'gp', '2d6', 'bludgeoning', 10, ['Heavy', 'two-handed']),
  weapon('Morningstar', 'martial', 'melee', 15, 'gp', '1d8', 'piercing', 4, []),
  weapon('Pike', 'martial', 'melee', 5, 'gp', '1d10', 'piercing', 18, ['Heavy', 'reach', 'two-handed']),
  weapon('Rapier', 'martial', 'melee', 25, 'gp', '1d8', 'piercing', 2, ['Finesse']),
  weapon('Scimitar', 'martial', 'melee', 25, 'gp', '1d6', 'slashing', 3, ['Finesse', 'light']),
  weapon('Shortsword', 'martial', 'melee', 10, 'gp', '1d6', 'piercing', 2, ['Finesse', 'light']),
  weapon('Trident', 'martial', 'melee', 5, 'gp', '1d6', 'piercing', 4, ['Thrown (range 20/60)', 'versatile (1d8)']),
  weapon('War pick', 'martial', 'melee', 5, 'gp', '1d8', 'piercing', 2, []),
  weapon('Warhammer', 'martial', 'melee', 15, 'gp', '1d8', 'bludgeoning', 2, ['Versatile (1d10)']),
  weapon('Whip', 'martial', 'melee', 2, 'gp', '1d4', 'slashing', 3, ['Finesse', 'reach']),
  weapon('Blowgun', 'martial', 'ranged', 10, 'gp', '1', 'piercing', 1, ['Ammunition (range 25/100)', 'loading']),
  weapon('Crossbow, hand', 'martial', 'ranged', 75, 'gp', '1d6', 'piercing', 3, [
    'Ammunition (range 30/120)',
    'light',
    'loading',
  ]),
  weapon('Crossbow, heavy', 'martial', 'ranged', 50, 'gp', '1d10', 'piercing', 18, [
    'Ammunition (range 100/400)',
    'heavy',
    'loading',
    'two-handed',
  ]),
  weapon('Longbow', 'martial', 'ranged', 50, 'gp', '1d8', 'piercing', 2, [
    'Ammunition (range 150/600)',
    'heavy',
    'two-handed',
  ]),
  weapon('Net', 'martial', 'ranged', 1, 'gp', '', '', 3, ['Special', 'thrown (range 5/15)']),
]

const ARMOR: EquipmentCatalogEntry[] = [
  armor('Padded', 'light', 11, 5, 8, '11 + Dex modifier', true),
  armor('Leather', 'light', 11, 10, 10, '11 + Dex modifier', false),
  armor('Studded leather', 'light', 12, 45, 13, '12 + Dex modifier', false),
  armor('Hide', 'medium', 12, 10, 12, '12 + Dex modifier (max 2)', false),
  armor('Chain shirt', 'medium', 13, 50, 20, '13 + Dex modifier (max 2)', false),
  armor('Scale mail', 'medium', 14, 50, 45, '14 + Dex modifier (max 2)', true),
  armor('Breastplate', 'medium', 14, 400, 20, '14 + Dex modifier (max 2)', false),
  armor('Half plate', 'medium', 15, 750, 40, '15 + Dex modifier (max 2)', true),
  armor('Ring mail', 'heavy', 14, 30, 40, '14', true),
  armor('Chain mail', 'heavy', 16, 75, 55, '16', true, 13),
  armor('Splint', 'heavy', 17, 200, 60, '17', true, 15),
  armor('Plate', 'heavy', 18, 1500, 65, '18', true, 15),
  entry({
    name: 'Shield',
    category: 'shield',
    inventoryCategory: 'shield',
    costAmount: 10,
    costCurrency: 'gp',
    weightLb: 6,
    armorClassText: '+2',
    stealthDisadvantage: false,
    description: 'Carried in one hand. A shield increases Armour Class by 2. Only one shield applies at a time.',
  }),
]

const GEAR: EquipmentCatalogEntry[] = [
  gear('Abacus', 2, 'gp', 2),
  gear('Acid (vial)', 25, 'gp', 1, 'consumable', 'Thrown or splashed as an improvised weapon. On a hit, the target takes 2d6 acid damage.'),
  gear('Alchemist’s fire (flask)', 50, 'gp', 1, 'consumable', 'Thrown as an improvised weapon. On a hit, the target takes 1d4 fire damage at the start of each of its turns until the flames are put out.'),
  gear('Arrows (20)', 1, 'gp', 1),
  gear('Blowgun needles (50)', 1, 'gp', 1),
  gear('Crossbow bolts (20)', 1, 'gp', 1.5, 'other', undefined, '1½ lb.'),
  gear('Sling bullets (20)', 4, 'cp', 1.5, 'other', undefined, '1½ lb.'),
  gear('Antitoxin (vial)', 50, 'gp', null, 'consumable', 'Drinking it gives advantage on saving throws against poison for 1 hour. No benefit to undead or constructs.'),
  gear('Arcane focus, crystal', 10, 'gp', 1, 'other', 'An arcane spellcasting focus.'),
  gear('Arcane focus, orb', 20, 'gp', 3, 'other', 'An arcane spellcasting focus.'),
  gear('Arcane focus, rod', 10, 'gp', 2, 'other', 'An arcane spellcasting focus.'),
  gear('Arcane focus, staff', 5, 'gp', 4, 'other', 'An arcane spellcasting focus.'),
  gear('Arcane focus, wand', 10, 'gp', 1, 'other', 'An arcane spellcasting focus.'),
  gear('Backpack', 2, 'gp', 5, 'other', 'Holds 1 cubic foot or 30 pounds of gear. A bedroll or rope can be strapped outside.'),
  gear('Ball bearings (bag of 1,000)', 1, 'gp', 2, 'other', 'Can cover a level 10-foot square. A creature moving across it must succeed on a DC 10 Dexterity save or fall prone.'),
  gear('Barrel', 2, 'gp', 70),
  gear('Basket', 4, 'sp', 2),
  gear('Bedroll', 1, 'gp', 7),
  gear('Bell', 1, 'gp', null),
  gear('Blanket', 5, 'sp', 3),
  gear('Block and tackle', 1, 'gp', 5, 'other', 'Hoists up to four times the weight you can normally lift.'),
  gear('Book', 25, 'gp', 5),
  gear('Bottle, glass', 2, 'gp', 2),
  gear('Bucket', 5, 'cp', 2),
  gear('Caltrops (bag of 20)', 1, 'gp', 2, 'other', 'Can cover a 5-foot square. A creature entering must succeed on a DC 15 Dexterity save or stop and take 1 piercing damage.'),
  gear('Candle', 1, 'cp', null, 'other', 'Burns for 1 hour. Bright light in a 5-foot radius and dim light for another 5 feet.'),
  gear('Case, crossbow bolt', 1, 'gp', 1, 'other', 'Holds up to 20 crossbow bolts.'),
  gear('Case, map or scroll', 1, 'gp', 1, 'other', 'Holds up to 10 rolled sheets of paper or 5 of parchment.'),
  gear('Chain (10 feet)', 5, 'gp', 10, 'other', 'Has 10 hit points. Bursting it requires a DC 20 Strength check.'),
  gear('Chalk (1 piece)', 1, 'cp', null),
  gear('Chest', 5, 'gp', 25),
  gear('Climber’s kit', 25, 'gp', 12, 'other', 'Includes pitons, boot tips, gloves, and a harness. Anchoring limits a fall or climb to 25 feet from the anchor.'),
  gear('Clothes, common', 5, 'sp', 3),
  gear('Clothes, costume', 5, 'gp', 4),
  gear('Clothes, fine', 15, 'gp', 6),
  gear('Clothes, traveler’s', 2, 'gp', 4),
  gear('Component pouch', 25, 'gp', 2, 'other', 'Holds material components for spells, except components that have a listed cost.'),
  gear('Crowbar', 2, 'gp', 5, 'other', 'Advantage on Strength checks where its leverage can be applied.'),
  gear('Druidic focus, sprig of mistletoe', 1, 'gp', null, 'other', 'A druidic spellcasting focus.'),
  gear('Druidic focus, totem', 1, 'gp', null, 'other', 'A druidic spellcasting focus.'),
  gear('Druidic focus, wooden staff', 5, 'gp', 4, 'other', 'A druidic spellcasting focus.'),
  gear('Druidic focus, yew wand', 10, 'gp', 1, 'other', 'A druidic spellcasting focus.'),
  gear('Fishing tackle', 1, 'gp', 4),
  gear('Flask or tankard', 2, 'cp', 1),
  gear('Grappling hook', 2, 'gp', 4),
  gear('Hammer', 1, 'gp', 3),
  gear('Hammer, sledge', 2, 'gp', 10),
  gear('Healer’s kit', 5, 'gp', 3, 'other', 'Has 10 uses. One use stabilizes a creature at 0 hit points.', undefined, 10),
  gear('Holy symbol, amulet', 5, 'gp', 1, 'other', 'A holy symbol that a cleric or paladin can use as a spellcasting focus.'),
  gear('Holy symbol, emblem', 5, 'gp', null, 'other', 'A holy symbol that a cleric or paladin can use as a spellcasting focus.'),
  gear('Holy symbol, reliquary', 5, 'gp', 2, 'other', 'A holy symbol that a cleric or paladin can use as a spellcasting focus.'),
  gear('Holy water (flask)', 25, 'gp', 1, 'consumable', 'Thrown or splashed as an improvised weapon. A fiend or undead takes 2d6 radiant damage on a hit.'),
  gear('Hourglass', 25, 'gp', 1),
  gear('Hunting trap', 5, 'gp', 25, 'other', 'A set trap deals 1d4 piercing damage and stops movement unless the creature succeeds on a DC 13 Dexterity save.'),
  gear('Incense (stick)', 1, 'gp', null),
  backgroundGear('Prayer book', 'A personal book of prayers used as an acolyte’s devotional item.'),
  backgroundGear('Prayer wheel', 'A personal prayer wheel used as an acolyte’s devotional item.'),
  backgroundGear('Vestments', 'Religious clothing worn as part of devotional service.'),
  backgroundGear('Small knife', 'A small utility knife carried as personal equipment.'),
  backgroundGear('Scroll of pedigree', 'A scroll recording a noble family lineage.'),
  backgroundGear('Letter from a dead colleague', 'A personal letter containing an unanswered question.'),
  backgroundGear('Insignia of rank', 'An insignia showing a former military rank.'),
  backgroundGear('Military trophy', 'A trophy kept from a military campaign.'),
  phbBackgroundGear('False identity papers', 'Documents and details supporting a fabricated identity.'),
  phbBackgroundGear('Stoppered bottles of coloured liquid', 'A collection of small sealed bottles containing coloured liquids.'),
  phbBackgroundGear('Weighted dice', 'A set of dice prepared for dishonest games.'),
  phbBackgroundGear('Marked cards', 'A deck of playing cards bearing identifying marks.'),
  phbBackgroundGear('Imitation signet ring', 'A ring bearing the insignia of an invented noble family.'),
  phbBackgroundGear('Lucky charm', 'A small personal keepsake carried by a sailor.'),
  phbBackgroundGear('Favor from an admirer', 'A small token or favour from someone who enjoyed a performance.'),
  phbBackgroundGear('Letter of introduction', 'A letter identifying the artisan and their guild standing.'),
  phbBackgroundGear('Winter blanket', 'A heavy blanket intended for cold-weather travel.'),
  phbBackgroundGear('Trophy', 'A keepsake taken from a notable wilderness encounter.'),
  phbBackgroundGear('Map of the city', 'A simple map of the city where the character grew up.'),
  phbBackgroundGear('Pet mouse', 'A small pet mouse.'),
  phbBackgroundGear('Token to remember parents', 'A small keepsake associated with the character’s parents.'),
  gear('Ink (1 ounce bottle)', 10, 'gp', null),
  gear('Ink pen', 2, 'cp', null),
  gear('Quill', 2, 'cp', null),
  gear('Jug or pitcher', 2, 'cp', 4),
  gear('Ladder (10-foot)', 1, 'sp', 25),
  gear('Lamp', 5, 'sp', 1, 'other', 'Burns for 6 hours on a flask of oil. Bright light in a 15-foot radius and dim light for another 30 feet.'),
  gear('Lantern, bullseye', 10, 'gp', 2, 'other', 'Burns for 6 hours on a flask of oil. Bright light in a 60-foot cone and dim light for another 60 feet.'),
  gear('Lantern, hooded', 5, 'gp', 2, 'other', 'Burns for 6 hours on a flask of oil. Bright light in a 30-foot radius and dim light for another 30 feet. The hood can lower the light.'),
  gear('Lock', 10, 'gp', 1, 'other', 'Comes with a key. Without the key, thieves’ tools can pick it with a DC 15 Dexterity check.'),
  gear('Magnifying glass', 100, 'gp', null, 'other', 'Advantage on checks to appraise or inspect a small or highly detailed item. Can start a fire in bright sunlight.'),
  gear('Manacles', 2, 'gp', 6, 'other', 'Bind a Small or Medium creature. Escape is DC 20 Dexterity, or DC 20 Strength to break them. They have 15 hit points.'),
  gear('Mess kit', 2, 'sp', 1),
  gear('Mirror, steel', 5, 'gp', 0.5, 'other', undefined, '1/2 lb.'),
  gear('Oil (flask)', 1, 'sp', 1, 'consumable', 'Can coat a creature or a 5-foot square. Burning oil deals fire damage as described in SRD 5.1.'),
  gear('Paper (one sheet)', 2, 'sp', null),
  gear('Parchment (one sheet)', 1, 'sp', null),
  gear('Perfume (vial)', 5, 'gp', null),
  gear('Pick, miner’s', 2, 'gp', 10),
  gear('Piton', 5, 'cp', 0.25, 'other', undefined, '1/4 lb.'),
  gear('Poison, basic (vial)', 100, 'gp', null, 'consumable', 'Coats one slashing or piercing weapon or up to three pieces of ammunition. A hit can deal 1d4 poison damage after a DC 10 Constitution save.'),
  gear('Pole (10-foot)', 5, 'cp', 7),
  gear('Pot, iron', 2, 'gp', 10),
  gear('Potion of healing', 50, 'gp', 0.5, 'consumable', 'Drinking it restores 2d4 + 2 hit points.', '1/2 lb.'),
  gear('Pouch', 5, 'sp', 1, 'other', 'Holds up to 20 sling bullets or 50 blowgun needles.'),
  gear('Quiver', 1, 'gp', 1, 'other', 'Holds up to 20 arrows.'),
  gear('Ram, portable', 4, 'gp', 35, 'other', '+4 on a Strength check to break down a door. A second character can help.'),
  gear('Rations (1 day)', 5, 'sp', 2, 'consumable'),
  gear('Robes', 1, 'gp', 4),
  gear('Rope, hempen (50 feet)', 1, 'gp', 10, 'other', 'Has 2 hit points and can be burst with a DC 17 Strength check.'),
  gear('Rope, silk (50 feet)', 10, 'gp', 5, 'other', 'Has 2 hit points and can be burst with a DC 17 Strength check.'),
  gear('Sack', 1, 'cp', 0.5, 'other', undefined, '1/2 lb.'),
  gear('Scale, merchant’s', 5, 'gp', 3, 'other', 'Measures the weight of small objects up to 2 pounds.'),
  gear('Sealing wax', 5, 'sp', null),
  gear('Shovel', 2, 'gp', 5),
  gear('Signal whistle', 5, 'cp', null),
  gear('Signet ring', 5, 'gp', null),
  gear('Soap', 2, 'cp', null),
  gear('Spellbook', 50, 'gp', 3, 'other', 'Leather-bound book with 100 blank vellum pages for recording spells.'),
  gear('Spikes, iron (10)', 1, 'gp', 5),
  gear('Spyglass', 1000, 'gp', 1, 'other', 'Objects viewed through it appear twice their size.'),
  gear('Tent, two-person', 2, 'gp', 20, 'other', 'Sleeps two.'),
  gear('Tinderbox', 5, 'sp', 1, 'other', 'Lights a torch as an action. Lighting another fire takes 1 minute.'),
  gear('Torch', 1, 'cp', 1, 'other', 'Burns for 1 hour. Bright light in a 20-foot radius and dim light for another 20 feet. A hit deals 1 fire damage.'),
  gear('Vial', 1, 'gp', null),
  gear('Waterskin', 2, 'sp', 5, 'other', 'Holds 4 pints. The listed weight is for a full waterskin.', '5 lb. (full)'),
  gear('Whetstone', 1, 'cp', 1),
]

const PACKS: EquipmentCatalogEntry[] = [
  entry({
    name: 'Burglar’s pack',
    category: 'pack',
    inventoryCategory: 'other',
    costAmount: 16,
    costCurrency: 'gp',
    description:
      'Backpack, bag of 1,000 ball bearings, 10 feet of string, bell, 5 candles, crowbar, hammer, 10 pitons, hooded lantern, 2 flasks of oil, 5 days of rations, tinderbox, waterskin, and 50 feet of hempen rope.',
  }),
  entry({
    name: 'Diplomat’s pack',
    category: 'pack',
    inventoryCategory: 'other',
    costAmount: 39,
    costCurrency: 'gp',
    description:
      'Chest, 2 map or scroll cases, fine clothes, ink, ink pen, lamp, 2 flasks of oil, 5 sheets of paper, perfume, sealing wax, and soap.',
  }),
  entry({
    name: 'Dungeoneer’s pack',
    category: 'pack',
    inventoryCategory: 'other',
    costAmount: 12,
    costCurrency: 'gp',
    description:
      'Backpack, crowbar, hammer, 10 pitons, 10 torches, tinderbox, 10 days of rations, waterskin, and 50 feet of hempen rope.',
  }),
  entry({
    name: 'Entertainer’s pack',
    category: 'pack',
    inventoryCategory: 'other',
    costAmount: 40,
    costCurrency: 'gp',
    description: 'Backpack, bedroll, 2 costumes, 5 candles, 5 days of rations, waterskin, and a disguise kit.',
  }),
  entry({
    name: 'Explorer’s pack',
    category: 'pack',
    inventoryCategory: 'other',
    costAmount: 10,
    costCurrency: 'gp',
    description:
      'Backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days of rations, waterskin, and 50 feet of hempen rope.',
  }),
  entry({
    name: 'Priest’s pack',
    category: 'pack',
    inventoryCategory: 'other',
    costAmount: 19,
    costCurrency: 'gp',
    description:
      'Backpack, blanket, 10 candles, tinderbox, alms box, 2 blocks of incense, censer, vestments, 2 days of rations, and a waterskin.',
  }),
  entry({
    name: 'Scholar’s pack',
    category: 'pack',
    inventoryCategory: 'other',
    costAmount: 40,
    costCurrency: 'gp',
    description: 'Backpack, book of lore, ink, ink pen, 10 sheets of parchment, a little bag of sand, and a small knife.',
  }),
]

const TOOLS: EquipmentCatalogEntry[] = [
  tool('Alchemist’s supplies', 50, 'gp', 8, 'Artisan’s tools.'),
  tool('Brewer’s supplies', 20, 'gp', 9, 'Artisan’s tools.'),
  tool('Calligrapher’s supplies', 10, 'gp', 5, 'Artisan’s tools.'),
  tool('Carpenter’s tools', 8, 'gp', 6, 'Artisan’s tools.'),
  tool('Cartographer’s tools', 15, 'gp', 6, 'Artisan’s tools.'),
  tool('Cobbler’s tools', 5, 'gp', 5, 'Artisan’s tools.'),
  tool('Cook’s utensils', 1, 'gp', 8, 'Artisan’s tools.'),
  tool('Glassblower’s tools', 30, 'gp', 5, 'Artisan’s tools.'),
  tool('Jeweler’s tools', 25, 'gp', 2, 'Artisan’s tools.'),
  tool('Leatherworker’s tools', 5, 'gp', 5, 'Artisan’s tools.'),
  tool('Mason’s tools', 10, 'gp', 8, 'Artisan’s tools.'),
  tool('Painter’s supplies', 10, 'gp', 5, 'Artisan’s tools.'),
  tool('Potter’s tools', 10, 'gp', 3, 'Artisan’s tools.'),
  tool('Smith’s tools', 20, 'gp', 8, 'Artisan’s tools.'),
  tool('Tinker’s tools', 50, 'gp', 10, 'Artisan’s tools.'),
  tool('Weaver’s tools', 1, 'gp', 5, 'Artisan’s tools.'),
  tool('Woodcarver’s tools', 1, 'gp', 5, 'Artisan’s tools.'),
  tool('Disguise kit', 25, 'gp', 3, 'Cosmetics, hair dye, and small props for changing appearance.'),
  tool('Forgery kit', 15, 'gp', 5, 'Supplies for forging physical documents.'),
  tool('Dice set', 1, 'sp', null, 'A gaming set.'),
  tool('Dragonchess set', 1, 'gp', null, 'A gaming set.'),
  tool('Playing card set', 5, 'sp', null, 'A gaming set.'),
  tool('Herbalism kit', 5, 'gp', 3, 'Used to identify or apply herbs.'),
  tool('Bagpipes', 30, 'gp', 6, 'Musical instrument.'),
  tool('Drum', 6, 'gp', 3, 'Musical instrument.'),
  tool('Dulcimer', 25, 'gp', 10, 'Musical instrument.'),
  tool('Flute', 2, 'gp', 1, 'Musical instrument.'),
  tool('Lute', 35, 'gp', 2, 'Musical instrument.'),
  tool('Lyre', 30, 'gp', 2, 'Musical instrument.'),
  tool('Horn', 3, 'gp', 2, 'Musical instrument.'),
  tool('Pan flute', 12, 'gp', 2, 'Musical instrument.'),
  tool('Shawm', 2, 'gp', 1, 'Musical instrument.'),
  tool('Viol', 30, 'gp', 1, 'Musical instrument.'),
  tool('Navigator’s tools', 25, 'gp', 2, 'Used to chart a course and follow navigation charts at sea.'),
  tool('Poisoner’s kit', 50, 'gp', 2, 'Used to craft or apply poisons.'),
  tool('Thieves’ tools', 25, 'gp', 1, 'Used to disarm traps and open locks.'),
]

function mount(name: string, costAmount: number, speed: string, carryingCapacity: string): EquipmentCatalogEntry {
  return entry({
    name,
    category: 'mount',
    inventoryCategory: 'other',
    costAmount,
    costCurrency: 'gp',
    speed,
    carryingCapacity,
    description: `Speed ${speed}. Carrying capacity ${carryingCapacity}.`,
  })
}

function vehicle(
  name: string,
  costAmount: number,
  weightLb: number | null,
  speed?: string,
): EquipmentCatalogEntry {
  return entry({
    name,
    category: 'vehicle',
    inventoryCategory: 'other',
    costAmount,
    costCurrency: 'gp',
    weightLb,
    ...(speed ? { speed, description: `Speed ${speed}.` } : {}),
  })
}

function trade(name: string, costAmount: number, costCurrency: CatalogCostCurrency, weightLb: number | null): EquipmentCatalogEntry {
  return entry({
    name,
    category: 'trade-good',
    inventoryCategory: 'treasure',
    costAmount,
    costCurrency,
    weightLb,
  })
}

const MOUNTS_AND_VEHICLES: EquipmentCatalogEntry[] = [
  mount('Camel', 50, '50 ft.', '480 lb.'),
  mount('Donkey or mule', 8, '40 ft.', '420 lb.'),
  mount('Elephant', 200, '40 ft.', '1,320 lb.'),
  mount('Horse, draft', 50, '40 ft.', '540 lb.'),
  mount('Horse, riding', 75, '60 ft.', '480 lb.'),
  mount('Mastiff', 25, '40 ft.', '195 lb.'),
  mount('Pony', 30, '40 ft.', '225 lb.'),
  mount('Warhorse', 400, '60 ft.', '540 lb.'),
  entry({
    name: 'Barding',
    category: 'mount',
    inventoryCategory: 'armor',
    costLabel: 'Four times the equivalent armour cost',
    weightLabel: 'Twice the equivalent armour weight',
    description: 'Armour for a mount. Any armour on the SRD armour table can be bought as barding.',
  }),
  entry({
    name: 'Bit and bridle',
    category: 'mount',
    inventoryCategory: 'other',
    costAmount: 2,
    costCurrency: 'gp',
    weightLb: 1,
  }),
  vehicle('Carriage', 100, 600),
  vehicle('Cart', 15, 200),
  vehicle('Chariot', 250, 100),
  entry({
    name: 'Feed (per day)',
    category: 'mount',
    inventoryCategory: 'consumable',
    costAmount: 5,
    costCurrency: 'cp',
    weightLb: 10,
  }),
  entry({ name: 'Saddle, exotic', category: 'mount', inventoryCategory: 'other', costAmount: 60, costCurrency: 'gp', weightLb: 40 }),
  entry({
    name: 'Saddle, military',
    category: 'mount',
    inventoryCategory: 'other',
    costAmount: 20,
    costCurrency: 'gp',
    weightLb: 30,
    description: 'Gives advantage on checks to remain mounted.',
  }),
  entry({ name: 'Saddle, pack', category: 'mount', inventoryCategory: 'other', costAmount: 5, costCurrency: 'gp', weightLb: 15 }),
  entry({ name: 'Saddle, riding', category: 'mount', inventoryCategory: 'other', costAmount: 10, costCurrency: 'gp', weightLb: 25 }),
  entry({ name: 'Saddlebags', category: 'mount', inventoryCategory: 'other', costAmount: 4, costCurrency: 'gp', weightLb: 8 }),
  vehicle('Sled', 20, 300),
  entry({
    name: 'Stabling (per day)',
    category: 'mount',
    inventoryCategory: 'other',
    costAmount: 5,
    costCurrency: 'sp',
    weightLb: null,
  }),
  vehicle('Wagon', 35, 400),
  vehicle('Galley', 30000, null, '4 mph'),
  vehicle('Keelboat', 3000, null, '1 mph'),
  vehicle('Longship', 10000, null, '3 mph'),
  entry({
    name: 'Rowboat',
    category: 'vehicle',
    inventoryCategory: 'other',
    costAmount: 50,
    costCurrency: 'gp',
    weightLb: 100,
    speed: '1½ mph',
    description: 'Speed 1½ mph. A rowboat weighs 100 pounds.',
  }),
  vehicle('Sailing ship', 10000, null, '2 mph'),
  vehicle('Warship', 25000, null, '2½ mph'),
]

const TRADE: EquipmentCatalogEntry[] = [
  trade('Wheat (1 lb.)', 1, 'cp', 1),
  trade('Flour (1 lb.)', 2, 'cp', 1),
  trade('Chicken', 2, 'cp', null),
  trade('Salt (1 lb.)', 5, 'cp', 1),
  trade('Iron (1 lb.)', 1, 'sp', 1),
  trade('Canvas (1 sq. yd.)', 1, 'sp', null),
  trade('Copper (1 lb.)', 5, 'sp', 1),
  trade('Cotton cloth (1 sq. yd.)', 5, 'sp', null),
  trade('Ginger (1 lb.)', 1, 'gp', 1),
  trade('Goat', 1, 'gp', null),
  trade('Cinnamon (1 lb.)', 2, 'gp', 1),
  trade('Pepper (1 lb.)', 2, 'gp', 1),
  trade('Sheep', 2, 'gp', null),
  trade('Cloves (1 lb.)', 3, 'gp', 1),
  trade('Pig', 3, 'gp', null),
  trade('Silver (1 lb.)', 5, 'gp', 1),
  trade('Linen (1 sq. yd.)', 5, 'gp', null),
  trade('Silk (1 sq. yd.)', 10, 'gp', null),
  trade('Cow', 10, 'gp', null),
  trade('Saffron (1 lb.)', 15, 'gp', 1),
  trade('Ox', 15, 'gp', null),
  trade('Gold (1 lb.)', 50, 'gp', 1),
  trade('Platinum (1 lb.)', 500, 'gp', 1),
]

/** Shipped catalogue. 2024 equipment is not included. */
export const EQUIPMENT_CATALOG: EquipmentCatalogEntry[] = [
  ...WEAPONS,
  ...ARMOR,
  ...GEAR,
  ...PACKS,
  ...TOOLS,
  ...MOUNTS_AND_VEHICLES,
  ...TRADE,
]

/** Names checked against the SRD 5.1 equipment tables. */
export const EQUIPMENT_CATALOG_NAMES = EQUIPMENT_CATALOG.map((item) => item.name)
