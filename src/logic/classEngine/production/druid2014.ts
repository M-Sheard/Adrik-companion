/**
 * Production 2014 PHB Druid + Circle of the Land and Circle of the Moon.
 *
 * Wild Shape tracks uses and CR/movement limits as text. The app does not
 * validate or manage individual beast forms. Moon extra uses and elemental
 * forms are player-facing on the creature tracker.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { DRUID_NATURAL_RECOVERY_ID } from '../slotRecovery.ts'
import { MOON_2014 } from './remainingSubclasses2014.ts'
import { classSkillFeature } from './skillChoices.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const DRUID_CLASS_SKILL_IDS = [
  'arcana',
  'animal-handling',
  'insight',
  'medicine',
  'nature',
  'perception',
  'religion',
  'survival',
] as const

export const DRUID_WILD_SHAPE_ID = 'druid-wild-shape' as const
export { DRUID_NATURAL_RECOVERY_ID }

export const WILD_SHAPE_CR_BY_MIN_LEVEL: Record<number, string> = {
  2: '1/4',
  4: '1/2',
  8: '1',
}

export function wildShapeCrAt(classLevel: number): string | null {
  return wildShapeLimitsAt(classLevel)?.cr ?? null
}

export type WildShapeLimits = {
  cr: string
  swimming: boolean
  flying: boolean
}

export function wildShapeLimitsAt(classLevel: number): WildShapeLimits | null {
  const level = Math.max(0, Math.floor(classLevel) || 0)
  if (level < 2) return null
  if (level >= 8) return { cr: '1', swimming: true, flying: true }
  if (level >= 4) return { cr: '1/2', swimming: true, flying: false }
  return { cr: '1/4', swimming: false, flying: false }
}

export const DRUID_WEAPON_PROFICIENCIES = [
  'clubs',
  'daggers',
  'darts',
  'javelins',
  'maces',
  'quarterstaffs',
  'scimitars',
  'sickles',
  'slings',
  'spears',
] as const

export function naturalRecoveryBudgetAt(classLevel: number): number {
  return Math.max(0, Math.ceil(Math.max(0, Math.floor(classLevel) || 0) / 2))
}

const DRUID_CANTRIPS: ChoiceOption[] = [
  { id: 'druidcraft', name: 'Druidcraft', grantedCantrips: [{ spellId: 'druidcraft', minClassLevel: 2 }] },
  { id: 'guidance', name: 'Guidance', grantedCantrips: [{ spellId: 'guidance', minClassLevel: 2 }] },
  { id: 'mending', name: 'Mending', grantedCantrips: [{ spellId: 'mending', minClassLevel: 2 }] },
  { id: 'poison-spray', name: 'Poison Spray', grantedCantrips: [{ spellId: 'poison-spray', minClassLevel: 2 }] },
  { id: 'produce-flame', name: 'Produce Flame', grantedCantrips: [{ spellId: 'produce-flame', minClassLevel: 2 }] },
  { id: 'resistance', name: 'Resistance', grantedCantrips: [{ spellId: 'resistance', minClassLevel: 2 }] },
  { id: 'shillelagh', name: 'Shillelagh', grantedCantrips: [{ spellId: 'shillelagh', minClassLevel: 2 }] },
  { id: 'thorn-whip', name: 'Thorn Whip', grantedCantrips: [{ spellId: 'thorn-whip', minClassLevel: 2 }] },
]

function landCircle(
  id: string,
  name: string,
  spells: { id: string; minLevel: number }[],
): ChoiceOption {
  return {
    id,
    name,
    description: spells.map((row) => row.id.replace(/-/g, ' ')).join(', '),
    alwaysPreparedSpells: spells.map((row) => ({ spellId: row.id, minClassLevel: row.minLevel })),
  }
}

const LAND_CIRCLES: ChoiceOption[] = [
  landCircle('arctic', 'Arctic', [
    { id: 'hold-person', minLevel: 3 },
    { id: 'spike-growth', minLevel: 3 },
    { id: 'sleet-storm', minLevel: 5 },
    { id: 'slow', minLevel: 5 },
    { id: 'freedom-of-movement', minLevel: 7 },
    { id: 'ice-storm', minLevel: 7 },
    { id: 'cone-of-cold', minLevel: 9 },
    { id: 'commune-with-nature', minLevel: 9 },
  ]),
  landCircle('coast', 'Coast', [
    { id: 'mirror-image', minLevel: 3 },
    { id: 'misty-step', minLevel: 3 },
    { id: 'water-breathing', minLevel: 5 },
    { id: 'water-walk', minLevel: 5 },
    { id: 'control-water', minLevel: 7 },
    { id: 'freedom-of-movement', minLevel: 7 },
    { id: 'conjure-elemental', minLevel: 9 },
    { id: 'scrying', minLevel: 9 },
  ]),
  landCircle('desert', 'Desert', [
    { id: 'blur', minLevel: 3 },
    { id: 'silence', minLevel: 3 },
    { id: 'create-food-and-water', minLevel: 5 },
    { id: 'protection-from-energy', minLevel: 5 },
    { id: 'blight', minLevel: 7 },
    { id: 'hallucinatory-terrain', minLevel: 7 },
    { id: 'insect-plague', minLevel: 9 },
    { id: 'wall-of-stone', minLevel: 9 },
  ]),
  landCircle('forest', 'Forest', [
    { id: 'barkskin', minLevel: 3 },
    { id: 'spider-climb', minLevel: 3 },
    { id: 'call-lightning', minLevel: 5 },
    { id: 'plant-growth', minLevel: 5 },
    { id: 'divination', minLevel: 7 },
    { id: 'freedom-of-movement', minLevel: 7 },
    { id: 'commune-with-nature', minLevel: 9 },
    { id: 'tree-stride', minLevel: 9 },
  ]),
  landCircle('grassland', 'Grassland', [
    { id: 'invisibility', minLevel: 3 },
    { id: 'pass-without-trace', minLevel: 3 },
    { id: 'daylight', minLevel: 5 },
    { id: 'haste', minLevel: 5 },
    { id: 'divination', minLevel: 7 },
    { id: 'freedom-of-movement', minLevel: 7 },
    { id: 'dream', minLevel: 9 },
    { id: 'insect-plague', minLevel: 9 },
  ]),
  landCircle('mountain', 'Mountain', [
    { id: 'spider-climb', minLevel: 3 },
    { id: 'spike-growth', minLevel: 3 },
    { id: 'lightning-bolt', minLevel: 5 },
    { id: 'meld-into-stone', minLevel: 5 },
    { id: 'stone-shape', minLevel: 7 },
    { id: 'stoneskin', minLevel: 7 },
    { id: 'passwall', minLevel: 9 },
    { id: 'wall-of-stone', minLevel: 9 },
  ]),
  landCircle('swamp', 'Swamp', [
    { id: 'darkness', minLevel: 3 },
    { id: 'acid-arrow', minLevel: 3 },
    { id: 'water-walk', minLevel: 5 },
    { id: 'stinking-cloud', minLevel: 5 },
    { id: 'freedom-of-movement', minLevel: 7 },
    { id: 'locate-creature', minLevel: 7 },
    { id: 'insect-plague', minLevel: 9 },
    { id: 'scrying', minLevel: 9 },
  ]),
  landCircle('underdark', 'Underdark', [
    { id: 'spider-climb', minLevel: 3 },
    { id: 'web', minLevel: 3 },
    { id: 'gaseous-form', minLevel: 5 },
    { id: 'stinking-cloud', minLevel: 5 },
    { id: 'greater-invisibility', minLevel: 7 },
    { id: 'stone-shape', minLevel: 7 },
    { id: 'cloudkill', minLevel: 9 },
    { id: 'insect-plague', minLevel: 9 },
  ]),
]


const DRUID_FEATURES: FeatureDefinition[] = [
  {
    id: 'druid-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Light and medium armour (nonmetal), shields (nonmetal), clubs, daggers, darts, javelins, maces, quarterstaffs, scimitars, sickles, slings, and spears. Saving throws: Intelligence and Wisdom. Skills are chosen below.',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light', 'medium'] } },
      {
        mechanicId: 'grant-proficiency',
        params: { proficiencies: ['shields', ...DRUID_WEAPON_PROFICIENCIES, 'intelligence-saving-throws', 'wisdom-saving-throws'] },
      },
    ],
  },
  classSkillFeature('druid-class-skills', 2, DRUID_CLASS_SKILL_IDS, 'Choose two Druid skills'),
  {
    id: 'druid-druidic',
    name: 'Druidic',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'You know Druidic, the secret language of druids. You can leave hidden messages and automatically spot such messages left by other druids. Anyone without this feature must succeed on a DC 15 Wisdom (Perception) check to notice a message.',
  },
  {
    id: 'druid-spellcasting',
    name: 'Spellcasting',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Wisdom is your spellcasting ability. Prepare a number of druid spells equal to your Wisdom modifier + Druid level (minimum 1), choosing from the druid list among levels for which you have slots. You can replace the entire prepared list when you finish a long rest. You can cast a druid spell as a ritual if it has the ritual tag and you have it prepared. Cantrips are known separately and are not prepared. 2014 has no general cantrip replacement; additional cantrips come only from the Druid table.',
  },
  {
    id: 'druid-wild-shape',
    name: 'Wild Shape',
    level: 2,
    source: 'class',
    grant: 'automatic',
    resourceIds: [DRUID_WILD_SHAPE_ID],
    description:
      'Action. Assume the form of a beast you have seen. You can use this twice, then must finish a short or long rest. You can stay in a beast form for a number of hours equal to half your Druid level (rounded down). At 2nd level the form can be CR 1/4 or lower; swimming and flying speeds are prohibited. At 4th level CR 1/2; swimming speeds are permitted, flying speeds remain prohibited. At 8th level CR 1; flying speeds are permitted. The app tracks uses and these limits as text. It does not validate or manage individual beast forms.',
    mechanics: [{ mechanicId: 'wild-shape', params: { crByMinLevel: WILD_SHAPE_CR_BY_MIN_LEVEL } }],
  },
  {
    id: 'druid-druid-circle',
    name: 'Druid Circle',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose a circle: Circle of the Land or Circle of the Moon.',
  },
  {
    id: 'druid-wild-shape-4',
    name: 'Wild Shape',
    level: 4,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'druid-wild-shape',
    description:
      'You can transform into a beast of CR 1/2 or lower. Swimming speeds are permitted. Flying speeds remain prohibited.',
  },
  {
    id: 'druid-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'druid-wild-shape-8',
    name: 'Wild Shape',
    level: 8,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'druid-wild-shape',
    description: 'You can transform into a beast of CR 1 or lower. Flying speeds are permitted.',
  },
  {
    id: 'druid-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'druid-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'druid-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'druid-timeless-body',
    name: 'Timeless Body',
    level: 18,
    source: 'class',
    grant: 'automatic',
    description:
      'The primal magic that you wield causes you to age more slowly. For every 10 years that pass, your body ages only 1 year.',
  },
  {
    id: 'druid-beast-spells',
    name: 'Beast Spells',
    level: 18,
    source: 'class',
    grant: 'automatic',
    description:
      'You can cast many of your druid spells in any shape you assume using Wild Shape. You can perform the somatic and verbal components of a druid spell while in a beast shape, but you aren’t able to provide material components.',
  },
  {
    id: 'druid-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'druid-archdruid',
    name: 'Archdruid',
    level: 20,
    source: 'class',
    grant: 'automatic',
    description:
      'You can use Wild Shape an unlimited number of times. Additionally, you can ignore the verbal and somatic components of your druid spells, as well as any material components that lack a cost and aren’t consumed by a spell. You gain this benefit in both your normal shape and your beast shape from Wild Shape.',
  },
]

const LAND_FEATURES: FeatureDefinition[] = [
  {
    id: 'druid-land-bonus-cantrip',
    name: 'Bonus Cantrip',
    level: 2,
    source: 'subclass',
    subclassId: 'druid-land',
    grant: 'choice',
    description: 'You learn one additional druid cantrip of your choice. It does not count against the number of druid cantrips you know.',
    choice: {
      id: 'bonus-cantrip',
      prompt: 'Choose a bonus Druid cantrip',
      pick: 1,
      deferrable: false,
      options: DRUID_CANTRIPS,
    },
  },
  {
    id: 'druid-land-natural-recovery',
    name: 'Natural Recovery',
    level: 2,
    source: 'subclass',
    subclassId: 'druid-land',
    grant: 'automatic',
    resourceIds: [DRUID_NATURAL_RECOVERY_ID],
    description:
      'During a short rest, before that rest finishes, you choose expended spell slots to recover. The spell slots can have a combined level that is equal to or less than half your Druid level (rounded up), and none of the slots can be 6th level or higher. You can’t use this feature again until you finish a long rest. Open a short rest on this tab to recover slots; the control is not available after the rest has finished.',
  },
  {
    id: 'druid-land-circle-spells',
    name: 'Circle Spells',
    level: 2,
    source: 'subclass',
    subclassId: 'druid-land',
    grant: 'choice',
    description:
      'Choose the land where you became a druid. Circle spells of 2nd level and higher are always prepared once you can cast spells of that level, and they do not count against the number of spells you can prepare.',
    choice: {
      id: 'land-circle',
      prompt: 'Choose your land',
      pick: 1,
      deferrable: false,
      options: LAND_CIRCLES,
    },
  },
  {
    id: 'druid-land-lands-stride',
    name: "Land's Stride",
    level: 6,
    source: 'subclass',
    subclassId: 'druid-land',
    grant: 'automatic',
    description:
      'Moving through nonmagical difficult terrain costs you no extra movement. You can also pass through nonmagical plants without being slowed by them and without taking damage from them if they have thorns, spines, or a similar hazard. In addition, you have advantage on saving throws against plants that are magically created or manipulated to impede movement, such as those created by the entangle spell.',
  },
  {
    id: 'druid-land-natures-ward',
    name: "Nature's Ward",
    level: 10,
    source: 'subclass',
    subclassId: 'druid-land',
    grant: 'automatic',
    description: 'You can’t be charmed or frightened by elementals or fey, and you are immune to poison and disease. The app does not clear conditions.',
  },
  {
    id: 'druid-land-natures-sanctuary',
    name: "Nature's Sanctuary",
    level: 14,
    source: 'subclass',
    subclassId: 'druid-land',
    grant: 'automatic',
    description:
      'When a beast or plant creature attacks you, that creature must make a Wisdom saving throw against your druid spell save DC. On a failed save, the creature must choose a different target, or the attack automatically misses. On a successful save, the creature is immune to this effect for 24 hours. The creature is aware of this effect before it makes its attack against you. The app does not roll this save.',
  },
]

const LAND_RESOURCES: ResourceDefinition[] = [
  {
    id: DRUID_NATURAL_RECOVERY_ID,
    name: 'Natural Recovery',
    minLevel: 2,
    subclassId: 'druid-land',
    grantedByFeatureId: 'druid-land-natural-recovery',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'fixed', value: 1 },
    slotRecoveryWindow: 'during-short-rest',
  },
]

export const CIRCLE_OF_THE_LAND_2014: SubclassEngineDefinition = {
  id: 'druid-land',
  classId: 'druid',
  name: 'Circle of the Land',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: LAND_FEATURES,
  resources: LAND_RESOURCES,
}

const DRUID_RESOURCES: ResourceDefinition[] = [
  {
    id: DRUID_WILD_SHAPE_ID,
    name: 'Wild Shape',
    minLevel: 2,
    maxLevel: 19,
    grantedByFeatureId: 'druid-wild-shape',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'fixed', value: 2 },
  },
  {
    id: DRUID_WILD_SHAPE_ID,
    name: 'Wild Shape',
    minLevel: 20,
    grantedByFeatureId: 'druid-wild-shape',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'unlimited' },
  },
]

export const DRUID_2014: ClassEngineDefinition = {
  id: 'druid',
  name: 'Druid',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['int', 'wis'],
  subclassLevel: 2,
  subclassChoicePrompt: 'Choose a Druid Circle',
  implemented: true,
  origin: 'production',
  spellcasting: {
    ability: 'wis',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'class-list' },
    preparation: {
      kind: 'ability-plus-level',
      ability: 'wis',
      level: { kind: 'class-level' },
      minimum: 1,
    },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'druid',
    cantrips: 'table',
    ritual: 'prepared',
    replaceCantripOnLevelUp: false,
  },
  resources: DRUID_RESOURCES,
  features: DRUID_FEATURES,
  subclasses: [CIRCLE_OF_THE_LAND_2014, MOON_2014],
  progression: completeProgression([
    {
      level: 1,
      featureIds: ['druid-proficiencies', 'druid-class-skills', 'druid-druidic', 'druid-spellcasting'],
      cantripsKnown: 2,
    },
    { level: 2, featureIds: ['druid-wild-shape', 'druid-druid-circle'] },
    { level: 4, featureIds: ['druid-asi-4', 'druid-wild-shape-4'], events: ['asi'], cantripsKnown: 3 },
    { level: 8, featureIds: ['druid-asi-8', 'druid-wild-shape-8'], events: ['asi'] },
    { level: 10, cantripsKnown: 4 },
    { level: 12, featureIds: ['druid-asi-12'], events: ['asi'] },
    { level: 16, featureIds: ['druid-asi-16'], events: ['asi'] },
    { level: 18, featureIds: ['druid-timeless-body', 'druid-beast-spells'] },
    { level: 19, featureIds: ['druid-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['druid-archdruid'] },
  ]),
  notes:
    'Production 2014 Druid. Circle of the Land and Circle of the Moon are implemented. Wild Shape uses are unlimited at 20. Natural Recovery restores expended slots within the PHB combined-level budget. Moon Circle Forms use a separate CR table from Land.',
}
