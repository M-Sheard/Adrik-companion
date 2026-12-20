/**
 * 2014 SRD 5.1 background foundations.
 *
 * Only backgrounds and benefits present in SRD 5.1 are included here.
 * This is a rules-data catalogue, not a complete PHB background list.
 * Non-SRD backgrounds can be added through the custom-background path.
 */
import { RULESET_2014_5E } from '../types.ts'
import { EQUIPMENT_CATALOG_LICENSE, EQUIPMENT_CATALOG_SOURCE } from './equipmentCatalog.ts'

export type BackgroundChoicePool = 'languages' | 'artisan-tools' | 'gaming-sets'
export type BackgroundChoice = {
  id: string
  label: string
  kind: 'language' | 'tool'
  count: number
  pool: BackgroundChoicePool
}

export type BackgroundEquipmentChoice = {
  id: string
  label: string
  options: { id: string; itemName: string }[]
}

export type BackgroundDefinition2014 = {
  id: string
  name: string
  ruleset: typeof RULESET_2014_5E
  source: string
  license: string
  skillProficiencies: string[]
  toolProficiencies: string[]
  choices: BackgroundChoice[]
  featureName: string
  featureSummary: string
  /** Equipment item names; resolved against the equipment catalogue at grant time. */
  equipment: { itemName: string; quantity: number }[]
  equipmentChoices: BackgroundEquipmentChoice[]
  equipmentNotes?: string
  startingGold: number
}

const source = EQUIPMENT_CATALOG_SOURCE
const license = EQUIPMENT_CATALOG_LICENSE

export const BACKGROUNDS_2014_SRD: BackgroundDefinition2014[] = [
  {
    id: 'acolyte',
    name: 'Acolyte',
    ruleset: RULESET_2014_5E,
    source,
    license,
    skillProficiencies: ['insight', 'religion'],
    toolProficiencies: [],
    choices: [{ id: 'languages', label: 'Choose two languages', kind: 'language', count: 2, pool: 'languages' }],
    featureName: 'Shelter of the Faithful',
    featureSummary: 'You can request shelter and basic support from temples and other members of your faith, subject to the feature’s limits.',
    equipment: [
      { itemName: 'Incense (stick)', quantity: 5 },
      { itemName: 'Vestments', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [
      {
        id: 'holy-symbol',
        label: 'Choose a holy symbol',
        options: [
          { id: 'holy-symbol-amulet', itemName: 'Holy symbol, amulet' },
          { id: 'holy-symbol-emblem', itemName: 'Holy symbol, emblem' },
          { id: 'holy-symbol-reliquary', itemName: 'Holy symbol, reliquary' },
        ],
      },
      {
        id: 'prayer-text',
        label: 'Choose a prayer book or prayer wheel',
        options: [
          { id: 'prayer-book', itemName: 'Prayer book' },
          { id: 'prayer-wheel', itemName: 'Prayer wheel' },
        ],
      },
    ],
    startingGold: 15,
  },
  {
    id: 'criminal',
    name: 'Criminal',
    ruleset: RULESET_2014_5E,
    source,
    license,
    skillProficiencies: ['deception', 'stealth'],
    toolProficiencies: ['thieves-tools'],
    choices: [{ id: 'gaming-set', label: 'Choose one gaming set', kind: 'tool', count: 1, pool: 'gaming-sets' }],
    featureName: 'Criminal Contact',
    featureSummary: 'You have a reliable, though not necessarily safe, contact among other criminals.',
    equipment: [
      { itemName: 'Crowbar', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [],
    equipmentNotes: 'The common clothes are dark and include a hood.',
    equipmentChoices: [{ id: 'gaming-set', label: 'Choose one gaming set', options: [{ id: 'dice-set', itemName: 'Dice set' }, { id: 'playing-card-set', itemName: 'Playing card set' }] }],
    startingGold: 15,
  },
  {
    id: 'folk-hero',
    name: 'Folk Hero',
    ruleset: RULESET_2014_5E,
    source,
    license,
    skillProficiencies: ['animal-handling', 'survival'],
    toolProficiencies: ['land-vehicles'],
    choices: [{ id: 'artisan-tools', label: 'Choose one type of artisan’s tools', kind: 'tool', count: 1, pool: 'artisan-tools' }],
    featureName: 'Rustic Hospitality',
    featureSummary: 'Common folk are inclined to shelter and assist you, while you avoid putting them at risk.',
    equipment: [
      { itemName: 'Shovel', quantity: 1 },
      { itemName: 'Pot, iron', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [{ id: 'artisan-tools', label: 'Choose one type of artisan’s tools', options: BACKGROUND_CHOICE_OPTIONS['artisan-tools'].map((id) => ({ id, itemName: id })) }],
    startingGold: 10,
  },
  {
    id: 'noble',
    name: 'Noble',
    ruleset: RULESET_2014_5E,
    source,
    license,
    skillProficiencies: ['history', 'persuasion'],
    toolProficiencies: [],
    choices: [{ id: 'gaming-set', label: 'Choose one gaming set', kind: 'tool', count: 1, pool: 'gaming-sets' }],
    featureName: 'Position of Privilege',
    featureSummary: 'People are generally aware of your noble standing and may offer appropriate access and consideration.',
    equipment: [
      { itemName: 'Clothes, fine', quantity: 1 },
      { itemName: 'Signet ring', quantity: 1 },
      { itemName: 'Scroll of pedigree', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [{ id: 'gaming-set', label: 'Choose one gaming set', options: [{ id: 'dice-set', itemName: 'Dice set' }, { id: 'playing-card-set', itemName: 'Playing card set' }] }],
    startingGold: 25,
  },
  {
    id: 'sage',
    name: 'Sage',
    ruleset: RULESET_2014_5E,
    source,
    license,
    skillProficiencies: ['arcana', 'history'],
    toolProficiencies: [],
    choices: [{ id: 'languages', label: 'Choose two languages', kind: 'language', count: 2, pool: 'languages' }],
    featureName: 'Researcher',
    featureSummary: 'You usually know where to seek information, or how to obtain it, when you do not know an answer.',
    equipment: [
      { itemName: 'Ink (1 ounce bottle)', quantity: 1 },
      { itemName: 'Ink pen', quantity: 1 },
      { itemName: 'Small knife', quantity: 1 },
      { itemName: 'Letter from a dead colleague', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [],
    startingGold: 10,
  },
  {
    id: 'soldier',
    name: 'Soldier',
    ruleset: RULESET_2014_5E,
    source,
    license,
    skillProficiencies: ['athletics', 'intimidation'],
    toolProficiencies: ['land-vehicles'],
    choices: [{ id: 'gaming-set', label: 'Choose one gaming set', kind: 'tool', count: 1, pool: 'gaming-sets' }],
    featureName: 'Military Rank',
    featureSummary: 'Former military comrades recognise your rank and may offer limited assistance or access.',
    equipment: [
      { itemName: 'Insignia of rank', quantity: 1 },
      { itemName: 'Military trophy', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [{ id: 'gaming-set', label: 'Choose one gaming set', options: [{ id: 'dice-set', itemName: 'Dice set' }, { id: 'playing-card-set', itemName: 'Playing card set' }] }],
    startingGold: 10,
  },
]

export const BACKGROUND_CHOICE_OPTIONS: Record<BackgroundChoicePool, string[]> = {
  languages: [],
  'artisan-tools': [
    'alchemists-supplies', 'brewers-supplies', 'calligraphers-supplies', 'carpenters-tools',
    'cartographers-tools', 'cobblers-tools', 'cooks-utensils', 'glassblowers-tools',
    'jewelers-tools', 'leatherworkers-tools', 'masons-tools', 'painters-supplies',
    'potters-tools', 'smiths-tools', 'tinkers-tools', 'weavers-tools', 'woodcarvers-tools',
  ],
  'gaming-sets': ['dice-set', 'playing-card-set'],
}

export function backgroundCatalog2014(): BackgroundDefinition2014[] {
  return [...BACKGROUNDS_2014_SRD]
}

export function backgroundDefinition2014(id: string): BackgroundDefinition2014 | null {
  const key = id.trim().toLowerCase()
  return BACKGROUNDS_2014_SRD.find((background) => background.id === key) ?? null
}
