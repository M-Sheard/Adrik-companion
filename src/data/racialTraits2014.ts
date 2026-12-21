/**
 * 2014 PHB racial choices and structured benefits.
 *
 * SRD entries retain CC BY 4.0 attribution. Drow uses original concise summaries;
 * non-automated table-side effects remain clearly recorded as manual traits.
 * Unsupported and homebrew races receive no invented bonuses.
 */
import { RULESET_2014_5E } from '../types.ts'
import { EQUIPMENT_CATALOG_LICENSE, EQUIPMENT_CATALOG_SOURCE } from './equipmentCatalog.ts'

export type RaceChoicePool2014 =
  | 'languages'
  | 'skills'
  | 'dwarf-tools'
  | 'wizard-cantrips'
  | 'dragon-ancestry'
  | 'half-elf-abilities'
  | 'variant-human-abilities'
  | 'feats'

export type RaceChoice2014 = {
  id: string
  label: string
  count: number
  pool: RaceChoicePool2014
}

export type RaceTraitDefinition2014 = {
  id: string
  name: string
  ruleset: typeof RULESET_2014_5E
  source: string
  license: string
  abilityBonuses: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>>
  choices: RaceChoice2014[]
  languages: string[]
  skillProficiencies: string[]
  toolProficiencies: string[]
  featureIds: string[]
  speed: number
  darkvisionFeet: number
}

const source = EQUIPMENT_CATALOG_SOURCE
const license = EQUIPMENT_CATALOG_LICENSE
const phbSource = "Player's Handbook (2014)"
const phbLicense = 'Original short summary; no verbatim PHB text reproduced'
const languages = (fixed: string[]) => fixed

export const RACE_CHOICE_OPTIONS_2014: Record<Exclude<RaceChoicePool2014, 'wizard-cantrips' | 'half-elf-abilities' | 'variant-human-abilities' | 'feats'>, string[]> = {
  languages: [
    'abyssal', 'celestial', 'common', 'deep-speech', 'draconic', 'dwarvish', 'elvish',
    'giant', 'gnomish', 'goblin', 'halfling', 'infernal', 'orc', 'primordial',
    'sylvan', 'undercommon',
  ],
  skills: [
    'acrobatics', 'animal-handling', 'arcana', 'athletics', 'deception', 'history',
    'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception',
    'performance', 'persuasion', 'religion', 'sleight-of-hand', 'stealth', 'survival',
  ],
  'dwarf-tools': ['smiths-tools', 'brewers-supplies', 'masons-tools'],
  'dragon-ancestry': ['black', 'blue', 'brass', 'bronze', 'copper', 'gold', 'green', 'red', 'silver', 'white'],
}

const COMMON_CHOICES: RaceChoice2014[] = []
const elfLanguages = ['common', 'elvish']

export const RACE_TRAITS_2014: RaceTraitDefinition2014[] = [
  {
    id: 'hill-dwarf', name: 'Hill Dwarf', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { con: 2, wis: 1 }, choices: [{ id: 'dwarf-tool', label: 'Choose one artisan tool proficiency', count: 1, pool: 'dwarf-tools' }],
    languages: languages(['common', 'dwarvish']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['darkvision-60', 'dwarven-resilience', 'dwarven-combat-training', 'stonecunning', 'dwarven-toughness'],
    speed: 25, darkvisionFeet: 60,
  },
  {
    id: 'mountain-dwarf', name: 'Mountain Dwarf', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { con: 2, str: 2 }, choices: [{ id: 'dwarf-tool', label: 'Choose one artisan tool proficiency', count: 1, pool: 'dwarf-tools' }],
    languages: languages(['common', 'dwarvish']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['darkvision-60', 'dwarven-resilience', 'dwarven-combat-training', 'stonecunning', 'dwarven-armor-training'],
    speed: 25, darkvisionFeet: 60,
  },
  {
    id: 'high-elf', name: 'High Elf', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { dex: 2, int: 1 },
    choices: [
      { id: 'extra-language', label: 'Choose one additional language', count: 1, pool: 'languages' },
      { id: 'wizard-cantrip', label: 'Choose one Wizard cantrip', count: 1, pool: 'wizard-cantrips' },
    ],
    languages: languages(elfLanguages), skillProficiencies: ['perception'], toolProficiencies: [],
    featureIds: ['darkvision-60', 'keen-senses', 'fey-ancestry', 'trance', 'elf-weapon-training'],
    speed: 30, darkvisionFeet: 60,
  },
  {
    id: 'wood-elf', name: 'Wood Elf', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { dex: 2, wis: 1 }, choices: COMMON_CHOICES,
    languages: languages(elfLanguages), skillProficiencies: ['perception'], toolProficiencies: [],
    featureIds: ['darkvision-60', 'keen-senses', 'fey-ancestry', 'trance', 'elf-weapon-training', 'fleet-of-foot', 'mask-of-the-wild'],
    speed: 35, darkvisionFeet: 60,
  },
  {
    id: 'dark-elf', name: 'Dark Elf (Drow)', ruleset: RULESET_2014_5E, source: phbSource, license: phbLicense,
    abilityBonuses: { dex: 2, cha: 1 }, choices: COMMON_CHOICES,
    languages: languages(elfLanguages), skillProficiencies: ['perception'], toolProficiencies: [],
    featureIds: ['darkvision-120', 'keen-senses', 'fey-ancestry', 'trance', 'drow-weapon-training', 'sunlight-sensitivity', 'drow-magic'],
    speed: 30, darkvisionFeet: 120,
  },
  {
    id: 'lightfoot-halfling', name: 'Lightfoot Halfling', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { dex: 2, cha: 1 }, choices: COMMON_CHOICES,
    languages: languages(['common', 'halfling']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['lucky', 'brave', 'halfling-nimbleness', 'naturally-stealthy'],
    speed: 25, darkvisionFeet: 0,
  },
  {
    id: 'stout-halfling', name: 'Stout Halfling', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { dex: 2, con: 1 }, choices: COMMON_CHOICES,
    languages: languages(['common', 'halfling']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['lucky', 'brave', 'halfling-nimbleness', 'stout-resilience'],
    speed: 25, darkvisionFeet: 0,
  },
  {
    id: 'human', name: 'Human', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    choices: [{ id: 'extra-language', label: 'Choose one additional language', count: 1, pool: 'languages' }],
    languages: languages(['common']), skillProficiencies: [], toolProficiencies: [],
    featureIds: [], speed: 30, darkvisionFeet: 0,
  },
  {
    id: 'variant-human', name: 'Variant Human', ruleset: RULESET_2014_5E, source: phbSource, license: phbLicense,
    abilityBonuses: {},
    choices: [
      { id: 'ability-increases', label: 'Choose two different abilities to increase by 1', count: 2, pool: 'variant-human-abilities' },
      { id: 'skill-proficiency', label: 'Choose one skill proficiency', count: 1, pool: 'skills' },
      { id: 'extra-language', label: 'Choose one additional language', count: 1, pool: 'languages' },
      { id: 'bonus-feat', label: 'Choose one feat', count: 1, pool: 'feats' },
    ],
    languages: languages(['common']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['variant-human-feat'], speed: 30, darkvisionFeet: 0,
  },
  {
    id: 'dragonborn', name: 'Dragonborn', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { str: 2, cha: 1 },
    choices: [{ id: 'draconic-ancestry', label: 'Choose your draconic ancestry', count: 1, pool: 'dragon-ancestry' }],
    languages: languages(['common', 'draconic']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['draconic-ancestry', 'breath-weapon', 'damage-resistance'],
    speed: 30, darkvisionFeet: 0,
  },
  {
    id: 'forest-gnome', name: 'Forest Gnome', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { int: 2, dex: 1 }, choices: COMMON_CHOICES,
    languages: languages(['common', 'gnomish']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['darkvision-60', 'gnome-cunning', 'natural-illusionist', 'speak-with-small-beasts'],
    speed: 25, darkvisionFeet: 60,
  },
  {
    id: 'rock-gnome', name: 'Rock Gnome', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { int: 2, con: 1 }, choices: COMMON_CHOICES,
    languages: languages(['common', 'gnomish']), skillProficiencies: [], toolProficiencies: ['tinkers-tools'],
    featureIds: ['darkvision-60', 'gnome-cunning', 'artificers-lore', 'tinker'],
    speed: 25, darkvisionFeet: 60,
  },
  {
    id: 'half-elf', name: 'Half-Elf', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { cha: 2 },
    choices: [
      { id: 'ability-increases', label: 'Choose two different abilities to increase by 1', count: 2, pool: 'half-elf-abilities' },
      { id: 'skill-versatility', label: 'Choose two skill proficiencies', count: 2, pool: 'skills' },
      { id: 'extra-language', label: 'Choose one additional language', count: 1, pool: 'languages' },
    ],
    languages: languages(['common', 'elvish']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['darkvision-60', 'fey-ancestry', 'skill-versatility'],
    speed: 30, darkvisionFeet: 60,
  },
  {
    id: 'half-orc', name: 'Half-Orc', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { str: 2, con: 1 }, choices: COMMON_CHOICES,
    languages: languages(['common', 'orc']), skillProficiencies: ['intimidation'], toolProficiencies: [],
    featureIds: ['darkvision-60', 'menacing', 'relentless-endurance', 'savage-attacks'],
    speed: 30, darkvisionFeet: 60,
  },
  {
    id: 'tiefling', name: 'Tiefling', ruleset: RULESET_2014_5E, source, license,
    abilityBonuses: { cha: 2, int: 1 }, choices: COMMON_CHOICES,
    languages: languages(['common', 'infernal']), skillProficiencies: [], toolProficiencies: [],
    featureIds: ['darkvision-60', 'hellish-resistance', 'infernal-legacy'],
    speed: 30, darkvisionFeet: 60,
  },
]

export const RACE_TRAITS_2014_SRD = RACE_TRAITS_2014.filter((race) => race.license === 'CC BY 4.0')

export function racialTraitDefinition2014(id: string): RaceTraitDefinition2014 | null {
  const key = id.trim().toLowerCase()
  return RACE_TRAITS_2014.find((race) => race.id === key) ?? null
}
