/**
 * Production 2014 PHB Ranger + Hunter and Beast Master.
 *
 * Favoured Enemy, terrain, Hunter choices, and the Beast Master companion
 * tracker are recorded. The app does not resolve attacks, Primeval Awareness
 * sensing, or combat effects.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { BEAST_MASTER_2014 } from './remainingSubclasses2014.ts'
import { rangerFightingStyles2014 } from './fightingStyles2014.ts'
import { classSkillFeature } from './skillChoices.ts'
import { PHB_HUMANOID_RACES, PHB_LANGUAGES } from './phbChoices2014.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const RANGER_CLASS_SKILL_IDS = [
  'animal-handling',
  'athletics',
  'insight',
  'investigation',
  'nature',
  'perception',
  'stealth',
  'survival',
] as const

export const RANGER_SPELLS_KNOWN_BY_LEVEL: Record<number, number> = {
  1: 0,
  2: 2,
  3: 3,
  4: 3,
  5: 4,
  6: 4,
  7: 5,
  8: 5,
  9: 6,
  10: 6,
  11: 7,
  12: 7,
  13: 8,
  14: 8,
  15: 9,
  16: 9,
  17: 10,
  18: 10,
  19: 11,
  20: 11,
}

export const RANGER_FAVORED_ENEMY_PICK_BY_MIN_LEVEL: Record<number, number> = {
  1: 1,
  6: 2,
  14: 3,
}

export const RANGER_NATURAL_EXPLORER_PICK_BY_MIN_LEVEL: Record<number, number> = {
  1: 1,
  6: 2,
  10: 3,
}

export function rangerSpellsKnownAt(classLevel: number): number {
  const level = Math.max(1, Math.min(20, Math.floor(classLevel) || 1))
  return RANGER_SPELLS_KNOWN_BY_LEVEL[level] ?? 0
}

export function rangerFavoredEnemyPickAt(classLevel: number): number {
  if (classLevel >= 14) return 3
  if (classLevel >= 6) return 2
  if (classLevel >= 1) return 1
  return 0
}

export function rangerNaturalExplorerPickAt(classLevel: number): number {
  if (classLevel >= 10) return 3
  if (classLevel >= 6) return 2
  if (classLevel >= 1) return 1
  return 0
}

const FAVORED_ENEMIES: ChoiceOption[] = [
  { id: 'aberrations', name: 'Aberrations', description: 'You have significant experience studying, tracking, hunting, and even talking to aberrations.' },
  { id: 'beasts', name: 'Beasts', description: 'You have significant experience studying, tracking, hunting, and even talking to beasts.' },
  { id: 'celestials', name: 'Celestials', description: 'You have significant experience studying, tracking, hunting, and even talking to celestials.' },
  { id: 'constructs', name: 'Constructs', description: 'You have significant experience studying, tracking, hunting, and even talking to constructs.' },
  { id: 'dragons', name: 'Dragons', description: 'You have significant experience studying, tracking, hunting, and even talking to dragons.' },
  { id: 'elementals', name: 'Elementals', description: 'You have significant experience studying, tracking, hunting, and even talking to elementals.' },
  { id: 'fey', name: 'Fey', description: 'You have significant experience studying, tracking, hunting, and even talking to fey.' },
  { id: 'fiends', name: 'Fiends', description: 'You have significant experience studying, tracking, hunting, and even talking to fiends.' },
  { id: 'giants', name: 'Giants', description: 'You have significant experience studying, tracking, hunting, and even talking to giants.' },
  { id: 'monstrosities', name: 'Monstrosities', description: 'You have significant experience studying, tracking, hunting, and even talking to monstrosities.' },
  { id: 'oozes', name: 'Oozes', description: 'You have significant experience studying, tracking, hunting, and even talking to oozes.' },
  { id: 'plants', name: 'Plants', description: 'You have significant experience studying, tracking, hunting, and even talking to plants.' },
  { id: 'undead', name: 'Undead', description: 'You have significant experience studying, tracking, hunting, and even talking to undead.' },
  {
    id: 'humanoids',
    name: 'Two humanoid races',
    description:
      'Choose two races of humanoid (such as gnolls and orcs) and record them on the Character tab. You have significant experience studying, tracking, hunting, and even talking to those races.',
    grantsFeatureIds: ['ranger-favored-humanoid-races'],
  },
]

const NATURAL_EXPLORER_TERRAINS: ChoiceOption[] = [
  { id: 'arctic', name: 'Arctic' },
  { id: 'coast', name: 'Coast' },
  { id: 'desert', name: 'Desert' },
  { id: 'forest', name: 'Forest' },
  { id: 'grassland', name: 'Grassland' },
  { id: 'mountain', name: 'Mountain' },
  { id: 'swamp', name: 'Swamp' },
  { id: 'underdark', name: 'Underdark' },
]

const RANGER_FEATURES: FeatureDefinition[] = [
  {
    id: 'ranger-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Light and medium armour, shields, simple weapons, and martial weapons. Saving throws: Strength and Dexterity. Skills are chosen below.',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light', 'medium'] } },
      { mechanicId: 'grant-proficiency', params: { proficiencies: ['shields', 'simple-weapons', 'martial-weapons', 'strength-saving-throws', 'dexterity-saving-throws'] } },
    ],
  },
  classSkillFeature('ranger-class-skills', 3, RANGER_CLASS_SKILL_IDS, 'Choose three Ranger skills'),
  {
    id: 'ranger-favored-enemy',
    name: 'Favored Enemy',
    level: 1,
    source: 'class',
    grant: 'choice',
    description:
      'Choose a type of favored enemy: aberrations, beasts, celestials, constructs, dragons, elementals, fey, fiends, giants, monstrosities, oozes, plants, or undead. Alternatively, you can select two races of humanoid. You have advantage on Wisdom (Survival) checks to track your favored enemies, and on Intelligence checks to recall information about them. You also learn one language of your choice that is spoken by your favored enemies, if they speak one at all. Choose one additional favored enemy, and an associated language, at 6th and 14th level. The app records the choice; it does not apply advantage.',
    choice: {
      id: 'favored-enemy',
      prompt: 'Choose Favored Enemy',
      pick: 1,
      pickByMinLevel: RANGER_FAVORED_ENEMY_PICK_BY_MIN_LEVEL,
      deferrable: false,
      options: FAVORED_ENEMIES,
    },
  },
  {
    id: 'ranger-favored-enemy-languages',
    name: 'Favored Enemy languages',
    level: 1,
    source: 'class',
    grant: 'choice',
    description: 'Learn one language spoken by your favored enemies, if they speak one. Choose an additional associated language at 6th and 14th level.',
    choice: {
      id: 'favored-enemy-languages',
      prompt: 'Choose languages spoken by your favored enemies',
      pick: 1,
      pickByMinLevel: RANGER_FAVORED_ENEMY_PICK_BY_MIN_LEVEL,
      deferrable: false,
      options: PHB_LANGUAGES,
    },
  },
  {
    id: 'ranger-favored-humanoid-races',
    name: 'Favored Enemy (two humanoid races)',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description: 'If you chose two races of humanoid as a favored enemy, record those two races here.',
    choice: {
      id: 'favored-humanoid-races',
      prompt: 'Choose two humanoid races',
      pick: 2,
      deferrable: false,
      options: PHB_HUMANOID_RACES.map((option) => ({
        ...option,
        requires: [{ kind: 'choice' as const, featureId: 'ranger-favored-enemy', optionId: 'humanoids' }],
      })),
    },
  },
  {
    id: 'ranger-natural-explorer',
    name: 'Natural Explorer',
    level: 1,
    source: 'class',
    grant: 'choice',
    description:
      'You are particularly familiar with one type of natural environment and are adept at traveling and surviving in such regions. Choose arctic, coast, desert, forest, grassland, mountain, swamp, or underdark. When you make an Intelligence or Wisdom check related to your favored terrain, your proficiency bonus is doubled if you are using a skill that you’re proficient in. While traveling for an hour or more in your favored terrain you gain the 2014 PHB travel benefits (difficult terrain, tracking, foraging, and remaining alert). Choose additional favored terrain types at 6th and 10th level. The app records the choice; it does not apply travel benefits.',
    choice: {
      id: 'natural-explorer',
      prompt: 'Choose Natural Explorer terrain',
      pick: 1,
      pickByMinLevel: RANGER_NATURAL_EXPLORER_PICK_BY_MIN_LEVEL,
      deferrable: false,
      options: NATURAL_EXPLORER_TERRAINS,
    },
  },
  {
    id: 'ranger-fighting-style',
    name: 'Fighting Style',
    level: 2,
    source: 'class',
    grant: 'choice',
    description:
      'Choose one Fighting Style. You cannot take the same Fighting Style more than once. The sheet records the choice; attack and AC bonuses are not applied automatically.',
    choice: {
      id: 'fighting-style',
      prompt: 'Choose a Fighting Style',
      pick: 1,
      deferrable: false,
      options: rangerFightingStyles2014(),
    },
  },
  {
    id: 'ranger-spellcasting',
    name: 'Spellcasting',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'Wisdom is your spellcasting ability. You know a limited list of ranger spells, shown on the Ranger table, chosen from the ranger list among levels for which you have slots. When you gain a Ranger level you may replace one ranger spell you know with another from the ranger list. Rangers have no cantrips and do not prepare spells.',
  },
  {
    id: 'ranger-primeval-awareness',
    name: 'Primeval Awareness',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'Action. Expend one Ranger spell slot to focus your awareness on the region around you. For 1 minute per level of the slot you expend, you can sense whether the following types of creatures are present within 1 mile of you (or up to 6 miles if you are in your favored terrain): aberrations, celestials, dragons, elementals, fey, fiends, and undead. This feature doesn’t reveal their location or number. Spend the slot on Combat or Spells; the app does not sense creatures.',
  },
  {
    id: 'ranger-archetype',
    name: 'Ranger Archetype',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'You choose an archetype that emulates the ideals and training of a ranger: Hunter or Beast Master.',
  },
  {
    id: 'ranger-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'ranger-extra-attack',
    name: 'Extra Attack',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description: 'You can attack twice, instead of once, whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack' }],
  },
  {
    id: 'ranger-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'ranger-lands-stride',
    name: "Land's Stride",
    level: 8,
    source: 'class',
    grant: 'automatic',
    description:
      'Moving through nonmagical difficult terrain costs you no extra movement. You can also pass through nonmagical plants without being slowed by them and without taking damage from them if they have thorns, spines, or a similar hazard. In addition, you have advantage on saving throws against plants that are magically created or manipulated to impede movement, such as those created by the entangle spell. The app does not apply movement or saves.',
  },
  {
    id: 'ranger-hide-in-plain-sight',
    name: 'Hide in Plain Sight',
    level: 10,
    source: 'class',
    grant: 'automatic',
    description:
      'You can spend 1 minute creating camouflage for yourself. You must have access to fresh mud, dirt, plants, soot, and other naturally occurring materials with which to create your camouflage. Once you are camouflaged in this way, you can try to hide by pressing yourself up against a solid surface, such as a tree or wall, that is at least as tall and wide as you are. You gain a +10 bonus to Dexterity (Stealth) checks as long as you remain there without moving or taking actions. If you move or take an action or a reaction, you must camouflage yourself again to gain this benefit. The app does not apply the bonus.',
  },
  {
    id: 'ranger-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'ranger-vanish',
    name: 'Vanish',
    level: 14,
    source: 'class',
    grant: 'automatic',
    description:
      'You can use the Hide action as a bonus action on your turn. Also, you can’t be tracked by nonmagical means, unless you choose to leave a trail.',
  },
  {
    id: 'ranger-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'ranger-feral-senses',
    name: 'Feral Senses',
    level: 18,
    source: 'class',
    grant: 'automatic',
    description:
      'You gain preternatural senses that help you fight creatures you can’t see. When you attack a creature you can’t see, your inability to see it doesn’t impose disadvantage on your attack rolls against it. You are also aware of the location of any invisible creature within 30 feet of you, provided that the creature isn’t hidden from you and you aren’t blinded or deafened. The app does not apply attack or awareness effects.',
  },
  {
    id: 'ranger-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'ranger-foe-slayer',
    name: 'Foe Slayer',
    level: 20,
    source: 'class',
    grant: 'automatic',
    description:
      'Once on each of your turns, you can add your Wisdom modifier to the attack roll or the damage roll of an attack you make against one of your favored enemies. You can choose to use this feature before or after the roll, but before any effects of the roll are applied. The app does not add the modifier.',
  },
]

const HUNTER_FEATURES: FeatureDefinition[] = [
  {
    id: 'ranger-hunter-prey',
    name: "Hunter's Prey",
    level: 3,
    source: 'subclass',
    subclassId: 'ranger-hunter',
    grant: 'choice',
    description: 'You gain one of the following features of your choice. The app records the choice; it does not roll damage or extra attacks.',
    choice: {
      id: 'hunters-prey',
      prompt: "Choose Hunter's Prey",
      pick: 1,
      deferrable: false,
      options: [
        {
          id: 'colossus-slayer',
          name: 'Colossus Slayer',
          description:
            'Your tenacity can wear down the most potent foes. When you hit a creature with a weapon attack, the creature takes an extra 1d8 damage if it’s below its hit point maximum. You can deal this extra damage only once per turn.',
        },
        {
          id: 'giant-killer',
          name: 'Giant Killer',
          description:
            'When a Large or larger creature within 5 feet of you hits or misses you with an attack, you can use your reaction to attack that creature immediately after its attack, provided that you can see the creature.',
        },
        {
          id: 'horde-breaker',
          name: 'Horde Breaker',
          description:
            'Once on each of your turns when you make a weapon attack, you can make another attack with the same weapon against a different creature that is within 5 feet of the original target and within range of your weapon.',
        },
      ],
    },
  },
  {
    id: 'ranger-hunter-defensive-tactics',
    name: 'Defensive Tactics',
    level: 7,
    source: 'subclass',
    subclassId: 'ranger-hunter',
    grant: 'choice',
    description: 'You gain one of the following features of your choice. The app records the choice; it does not apply AC or saves.',
    choice: {
      id: 'defensive-tactics',
      prompt: 'Choose Defensive Tactics',
      pick: 1,
      deferrable: false,
      options: [
        {
          id: 'escape-the-horde',
          name: 'Escape the Horde',
          description: 'Opportunity attacks against you are made with disadvantage.',
        },
        {
          id: 'multiattack-defense',
          name: 'Multiattack Defense',
          description:
            'When a creature hits you with an attack, you gain a +4 bonus to AC against all subsequent attacks made by that creature for the rest of the turn.',
        },
        {
          id: 'steel-will',
          name: 'Steel Will',
          description: 'You have advantage on saving throws against being frightened.',
        },
      ],
    },
  },
  {
    id: 'ranger-hunter-multiattack',
    name: 'Multiattack',
    level: 11,
    source: 'subclass',
    subclassId: 'ranger-hunter',
    grant: 'choice',
    description: 'You gain one of the following features of your choice. The app records the choice; it does not resolve the extra attacks.',
    choice: {
      id: 'multiattack',
      prompt: 'Choose Multiattack',
      pick: 1,
      deferrable: false,
      options: [
        {
          id: 'volley',
          name: 'Volley',
          description:
            'You can use your action to make a ranged attack against any number of creatures within 10 feet of a point you can see within your weapon’s range. You must have ammunition for each target, as normal, and you make a separate attack roll for each target.',
        },
        {
          id: 'whirlwind-attack',
          name: 'Whirlwind Attack',
          description:
            'You can use your action to make a melee attack against any number of creatures within 5 feet of you, with a separate attack roll for each target.',
        },
      ],
    },
  },
  {
    id: 'ranger-hunter-superior-defense',
    name: "Superior Hunter's Defense",
    level: 15,
    source: 'subclass',
    subclassId: 'ranger-hunter',
    grant: 'choice',
    description: 'You gain one of the following features of your choice. The app records the choice; it does not apply evasion or reactions.',
    choice: {
      id: 'superior-hunters-defense',
      prompt: "Choose Superior Hunter's Defense",
      pick: 1,
      deferrable: false,
      options: [
        {
          id: 'evasion',
          name: 'Evasion',
          description:
            'When you are subjected to an effect, such as a red dragon’s fiery breath or a lightning bolt spell, that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed on the saving throw, and only half damage if you fail.',
        },
        {
          id: 'stand-against-the-tide',
          name: 'Stand Against the Tide',
          description:
            'When a hostile creature misses you with a melee attack, you can use your reaction to force that creature to repeat the same attack against another creature (other than itself) of your choice.',
        },
        {
          id: 'uncanny-dodge',
          name: 'Uncanny Dodge',
          description:
            'When an attacker that you can see hits you with an attack, you can use your reaction to halve the attack’s damage against you.',
        },
      ],
    },
  },
]

export const HUNTER_2014: SubclassEngineDefinition = {
  id: 'ranger-hunter',
  classId: 'ranger',
  name: 'Hunter',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: HUNTER_FEATURES,
  resources: [],
}

export const RANGER_2014: ClassEngineDefinition = {
  id: 'ranger',
  name: 'Ranger',
  ruleset: RULESET_2014_5E,
  hitDie: 10,
  savingThrows: ['str', 'dex'],
  subclassLevel: 3,
  subclassChoicePrompt: 'Choose a Ranger Archetype',
  implemented: true,
  origin: 'production',
  spellcasting: {
    ability: 'wis',
    slotProgression: 'half',
    slotTableId: 'half-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    knownChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'ranger',
    cantrips: 'none',
    ritual: 'none',
  },
  resources: [] as ResourceDefinition[],
  features: RANGER_FEATURES,
  subclasses: [HUNTER_2014, BEAST_MASTER_2014],
  progression: completeProgression([
    { level: 1, featureIds: ['ranger-proficiencies', 'ranger-class-skills', 'ranger-favored-enemy', 'ranger-favored-enemy-languages', 'ranger-natural-explorer'], spellsKnown: 0 },
    { level: 2, featureIds: ['ranger-fighting-style', 'ranger-spellcasting'], spellsKnown: 2 },
    { level: 3, featureIds: ['ranger-primeval-awareness', 'ranger-archetype'], spellsKnown: 3 },
    { level: 4, featureIds: ['ranger-asi-4'], events: ['asi'] },
    { level: 5, featureIds: ['ranger-extra-attack'], spellsKnown: 4 },
    { level: 7, spellsKnown: 5 },
    { level: 8, featureIds: ['ranger-asi-8', 'ranger-lands-stride'], events: ['asi'] },
    { level: 9, spellsKnown: 6 },
    { level: 10, featureIds: ['ranger-hide-in-plain-sight'] },
    { level: 11, spellsKnown: 7 },
    { level: 12, featureIds: ['ranger-asi-12'], events: ['asi'] },
    { level: 13, spellsKnown: 8 },
    { level: 14, featureIds: ['ranger-vanish'] },
    { level: 15, spellsKnown: 9 },
    { level: 16, featureIds: ['ranger-asi-16'], events: ['asi'] },
    { level: 17, spellsKnown: 10 },
    { level: 18, featureIds: ['ranger-feral-senses'] },
    { level: 19, featureIds: ['ranger-asi-19'], events: ['asi'], spellsKnown: 11 },
    { level: 20, featureIds: ['ranger-foe-slayer'] },
  ]),
  notes:
    'Production 2014 Ranger. Hunter and Beast Master are implemented. Half-caster slots and known spells from 2nd. 2014 known-list replacement is one spell when gaining a Ranger level. Beast Master companions may have a fly speed.',
}
