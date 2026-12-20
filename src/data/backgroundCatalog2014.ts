/**
 * 2014 Player's Handbook background foundations.
 *
 * SRD entries retain CC BY 4.0 attribution. Other 2014 PHB entries contain
 * mechanical data and original short summaries only; no PHB text is reproduced.
 */
import { RULESET_2014_5E } from '../types.ts'
import { EQUIPMENT_CATALOG_LICENSE, EQUIPMENT_CATALOG_SOURCE } from './equipmentCatalog.ts'

export type BackgroundChoicePool = 'languages' | 'artisan-tools' | 'gaming-sets' | 'musical-instruments' | 'entertainer-tools'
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
const phbSource = "Player's Handbook (2014)"
const phbLicense = 'Original short summary; no verbatim PHB text reproduced'

const ARTISAN_TOOL_IDS = [
  'alchemists-supplies', 'brewers-supplies', 'calligraphers-supplies', 'carpenters-tools',
  'cartographers-tools', 'cobblers-tools', 'cooks-utensils', 'glassblowers-tools',
  'jewelers-tools', 'leatherworkers-tools', 'masons-tools', 'painters-supplies',
  'potters-tools', 'smiths-tools', 'tinkers-tools', 'weavers-tools', 'woodcarvers-tools',
]

export const BACKGROUNDS_2014: BackgroundDefinition2014[] = [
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
    equipmentNotes: 'The common clothes are dark and include a hood.',
    equipmentChoices: [],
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
    equipmentChoices: [{ id: 'artisan-tools', label: 'Choose one type of artisan’s tools', options: ARTISAN_TOOL_IDS.map((id) => ({ id, itemName: id })) }],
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
    equipmentChoices: [],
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
  {
    id: 'charlatan',
    name: 'Charlatan',
    ruleset: RULESET_2014_5E,
    source: phbSource,
    license: phbLicense,
    skillProficiencies: ['deception', 'sleight-of-hand'],
    toolProficiencies: ['disguise-kit', 'forgery-kit'],
    choices: [],
    featureName: 'False Identity',
    featureSummary: 'You maintain a second identity with supporting papers and established contacts who recognise it.',
    equipment: [
      { itemName: 'Disguise kit', quantity: 1 },
      { itemName: 'Clothes, fine', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentNotes: 'False identity papers are represented by the False Identity background feature.',
    equipmentChoices: [{
      id: 'con-tools',
      label: 'Choose one set of con tools',
      options: [
        { id: 'coloured-bottles', itemName: 'Stoppered bottles of coloured liquid' },
        { id: 'weighted-dice', itemName: 'Weighted dice' },
        { id: 'marked-cards', itemName: 'Marked cards' },
        { id: 'imitation-signet-ring', itemName: 'Imitation signet ring' },
      ],
    }],
    startingGold: 15,
  },
  {
    id: 'entertainer',
    name: 'Entertainer',
    ruleset: RULESET_2014_5E,
    source: phbSource,
    license: phbLicense,
    skillProficiencies: ['acrobatics', 'performance'],
    toolProficiencies: [],
    choices: [{ id: 'musical-instrument', label: 'Choose a disguise kit or one musical instrument', kind: 'tool', count: 1, pool: 'entertainer-tools' }],
    featureName: 'By Popular Demand',
    featureSummary: 'You can usually find a place to perform and receive modest support from an audience that appreciates your act.',
    equipment: [
      { itemName: 'Favor from an admirer', quantity: 1 },
      { itemName: 'Clothes, costume', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [{
      id: 'musical-instrument',
      label: 'Choose a disguise kit or one musical instrument',
      options: [
        { id: 'disguise-kit', itemName: 'Disguise kit' },
        ...['bagpipes', 'drum', 'dulcimer', 'flute', 'lute', 'lyre', 'horn', 'pan-flute', 'shawm', 'viol'].map((id) => ({ id, itemName: id })),
      ],
    }],
    startingGold: 15,
  },
  {
    id: 'guild-artisan',
    name: 'Guild Artisan',
    ruleset: RULESET_2014_5E,
    source: phbSource,
    license: phbLicense,
    skillProficiencies: ['insight', 'persuasion'],
    toolProficiencies: [],
    choices: [
      { id: 'artisan-tools', label: 'Choose one type of artisan’s tools', kind: 'tool', count: 1, pool: 'artisan-tools' },
      { id: 'language', label: 'Choose one language', kind: 'language', count: 1, pool: 'languages' },
    ],
    featureName: 'Guild Membership',
    featureSummary: 'Your guild can provide professional contacts and limited support, in exchange for its rules and dues.',
    equipment: [
      { itemName: 'Letter of introduction', quantity: 1 },
      { itemName: 'Clothes, traveler’s', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [{
      id: 'artisan-tools',
      label: 'Choose one type of artisan’s tools',
      options: ARTISAN_TOOL_IDS.map((id) => ({ id, itemName: id })),
    }],
    startingGold: 15,
  },
  {
    id: 'hermit',
    name: 'Hermit',
    ruleset: RULESET_2014_5E,
    source: phbSource,
    license: phbLicense,
    skillProficiencies: ['medicine', 'religion'],
    toolProficiencies: ['herbalism-kit'],
    choices: [],
    featureName: 'Discovery',
    featureSummary: 'Your solitary life led to an important discovery. Record what it was and how it affects your story.',
    equipment: [
      { itemName: 'Case, map or scroll', quantity: 1 },
      { itemName: 'Winter blanket', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Herbalism kit', quantity: 1 },
    ],
    equipmentChoices: [],
    startingGold: 5,
  },
  {
    id: 'outlander',
    name: 'Outlander',
    ruleset: RULESET_2014_5E,
    source: phbSource,
    license: phbLicense,
    skillProficiencies: ['athletics', 'survival'],
    toolProficiencies: [],
    choices: [
      { id: 'musical-instrument', label: 'Choose one musical instrument', kind: 'tool', count: 1, pool: 'musical-instruments' },
      { id: 'language', label: 'Choose one language', kind: 'language', count: 1, pool: 'languages' },
    ],
    featureName: 'Wanderer',
    featureSummary: 'You can recall general geography and settlements, and can find food and fresh water for yourself and others while travelling in the wild.',
    equipment: [
      { itemName: 'Quarterstaff', quantity: 1 },
      { itemName: 'Hunting trap', quantity: 1 },
      { itemName: 'Trophy', quantity: 1 },
      { itemName: 'Clothes, traveler’s', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [{
      id: 'musical-instrument',
      label: 'Choose one musical instrument',
      options: ['bagpipes', 'drum', 'dulcimer', 'flute', 'lute', 'lyre', 'horn', 'pan-flute', 'shawm', 'viol'].map((id) => ({ id, itemName: id })),
    }],
    startingGold: 10,
  },
  {
    id: 'sailor',
    name: 'Sailor',
    ruleset: RULESET_2014_5E,
    source: phbSource,
    license: phbLicense,
    skillProficiencies: ['athletics', 'perception'],
    toolProficiencies: ['navigator-tools', 'water-vehicles'],
    choices: [],
    featureName: 'Ship’s Passage',
    featureSummary: 'You can usually secure passage on a ship where the captain and crew are on good terms with you.',
    equipment: [
      { itemName: 'Club', quantity: 1 },
      { itemName: 'Rope, silk (50 feet)', quantity: 1 },
      { itemName: 'Lucky charm', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentNotes: 'The club represents the sailor’s belaying pin.',
    equipmentChoices: [],
    startingGold: 10,
  },
  {
    id: 'urchin',
    name: 'Urchin',
    ruleset: RULESET_2014_5E,
    source: phbSource,
    license: phbLicense,
    skillProficiencies: ['sleight-of-hand', 'stealth'],
    toolProficiencies: ['disguise-kit', 'thieves-tools'],
    choices: [],
    featureName: 'City Secrets',
    featureSummary: 'You know hidden routes through the city and can guide companions between places more quickly.',
    equipment: [
      { itemName: 'Small knife', quantity: 1 },
      { itemName: 'Map of the city', quantity: 1 },
      { itemName: 'Pet mouse', quantity: 1 },
      { itemName: 'Token to remember parents', quantity: 1 },
      { itemName: 'Clothes, common', quantity: 1 },
      { itemName: 'Pouch', quantity: 1 },
    ],
    equipmentChoices: [],
    startingGold: 10,
  },
]

export const BACKGROUNDS_2014_SRD = BACKGROUNDS_2014.filter((background) => background.license === 'CC BY 4.0')

export const BACKGROUND_CHOICE_OPTIONS: Record<BackgroundChoicePool, string[]> = {
  languages: [],
  'artisan-tools': [...ARTISAN_TOOL_IDS],
  'gaming-sets': ['dice-set', 'playing-card-set'],
  'musical-instruments': ['bagpipes', 'drum', 'dulcimer', 'flute', 'lute', 'lyre', 'horn', 'pan-flute', 'shawm', 'viol'],
  'entertainer-tools': ['disguise-kit', 'bagpipes', 'drum', 'dulcimer', 'flute', 'lute', 'lyre', 'horn', 'pan-flute', 'shawm', 'viol'],
}

export function backgroundCatalog2014(): BackgroundDefinition2014[] {
  return [...BACKGROUNDS_2014].sort((a, b) => a.name.localeCompare(b.name))
}

export function backgroundDefinition2014(id: string): BackgroundDefinition2014 | null {
  const key = id.trim().toLowerCase()
  return BACKGROUNDS_2014.find((background) => background.id === key) ?? null
}
