/**
 * Production 2014 PHB Fighter + Battle Master for the class engine.
 *
 * Champion and Eldritch Knight can be stored. They grant no automated features.
 * Combat rolls, Second Wind healing, and maneuver effects are displayed, not executed.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const FIGHTER_SECOND_WIND_ID = 'fighter-second-wind' as const
export const FIGHTER_ACTION_SURGE_ID = 'fighter-action-surge' as const
export const FIGHTER_INDOMITABLE_ID = 'fighter-indomitable' as const
export const FIGHTER_BM_SUPERIORITY_DICE_ID = 'fighter-bm-superiority-dice' as const

export const FIGHTER_ACTION_SURGE_BY_MIN_LEVEL: Record<number, number> = {
  2: 1,
  17: 2,
}

export const FIGHTER_INDOMITABLE_BY_MIN_LEVEL: Record<number, number> = {
  9: 1,
  13: 2,
  17: 3,
}

export const FIGHTER_BM_SUPERIORITY_DICE_BY_MIN_LEVEL: Record<number, number> = {
  3: 4,
  7: 5,
  15: 6,
}

export const FIGHTER_BM_MANEUVER_PICK_BY_MIN_LEVEL: Record<number, number> = {
  3: 3,
  7: 5,
  10: 7,
  15: 9,
}

export const SUPERIORITY_DIE_BY_MIN_LEVEL: Record<number, string> = {
  3: 'd8',
  10: 'd10',
  18: 'd12',
}

function valueAtMinLevel<T>(table: Record<number, T>, level: number): T | null {
  let value: T | null = null
  const keys = Object.keys(table)
    .map(Number)
    .filter((key) => Number.isFinite(key))
    .sort((a, b) => a - b)
  for (const key of keys) {
    if (level >= key) value = table[key] ?? value
  }
  return value
}

export function fighterActionSurgeUsesAt(classLevel: number): number {
  return valueAtMinLevel(FIGHTER_ACTION_SURGE_BY_MIN_LEVEL, classLevel) ?? 0
}

export function fighterIndomitableUsesAt(classLevel: number): number {
  return valueAtMinLevel(FIGHTER_INDOMITABLE_BY_MIN_LEVEL, classLevel) ?? 0
}

export function battleMasterSuperiorityDiceAt(classLevel: number): number {
  return valueAtMinLevel(FIGHTER_BM_SUPERIORITY_DICE_BY_MIN_LEVEL, classLevel) ?? 0
}

export function battleMasterManeuverCountAt(classLevel: number): number {
  return valueAtMinLevel(FIGHTER_BM_MANEUVER_PICK_BY_MIN_LEVEL, classLevel) ?? 0
}

export function superiorityDieAt(classLevel: number): string | null {
  return valueAtMinLevel(SUPERIORITY_DIE_BY_MIN_LEVEL, classLevel)
}

const FIGHTING_STYLES: ChoiceOption[] = [
  {
    id: 'archery',
    name: 'Archery',
    description: 'You gain a +2 bonus to attack rolls you make with ranged weapons.',
  },
  {
    id: 'defense',
    name: 'Defense',
    description: 'While you are wearing armor, you gain a +1 bonus to AC. Add this on the Character tab if you use it.',
  },
  {
    id: 'dueling',
    name: 'Dueling',
    description:
      'When you are wielding a melee weapon in one hand and no other weapons, you gain a +2 bonus to damage rolls with that weapon.',
  },
  {
    id: 'great-weapon-fighting',
    name: 'Great Weapon Fighting',
    description:
      'When you roll a 1 or 2 on a damage die for an attack you make with a melee weapon you are wielding with two hands, you can reroll the die and must use the new roll. The weapon must have the two-handed or versatile property.',
  },
  {
    id: 'protection',
    name: 'Protection',
    description:
      'When a creature you can see attacks a target other than you that is within 5 feet of you, you can use your reaction to impose disadvantage on the attack roll. You must be wielding a shield.',
  },
  {
    id: 'two-weapon-fighting',
    name: 'Two-Weapon Fighting',
    description: 'When you engage in two-weapon fighting, you can add your ability modifier to the damage of the second attack.',
  },
]

export const BATTLE_MASTER_MANEUVERS: ChoiceOption[] = [
  {
    id: 'commanders-strike',
    name: "Commander's Strike",
    description:
      'When you take the Attack action, forgo one attack and use a bonus action to direct a friendly creature to strike. It uses its reaction to make one weapon attack, adding the superiority die to the damage.',
  },
  {
    id: 'disarming-attack',
    name: 'Disarming Attack',
    description:
      'When you hit with a weapon attack, add the superiority die to the damage. The target must make a Strength save or drop one item of your choice that it is holding.',
  },
  {
    id: 'distracting-strike',
    name: 'Distracting Strike',
    description:
      'When you hit with a weapon attack, add the superiority die to the damage. The next attack against the target by a creature other than you has advantage if it is made before the start of your next turn.',
  },
  {
    id: 'evasive-footwork',
    name: 'Evasive Footwork',
    description: 'When you move, expend a die and add it to your AC until you stop moving.',
  },
  {
    id: 'feinting-attack',
    name: 'Feinting Attack',
    description:
      'Bonus action: choose one creature within 5 feet. You have advantage on your next attack against it this turn. If that attack hits, add the superiority die to the damage.',
  },
  {
    id: 'goading-attack',
    name: 'Goading Attack',
    description:
      'When you hit with a weapon attack, add the superiority die to the damage. The target must make a Wisdom save or have disadvantage on attack rolls against creatures other than you until the end of your next turn.',
  },
  {
    id: 'lunging-attack',
    name: 'Lunging Attack',
    description: 'When you make a melee weapon attack, increase your reach by 5 feet. If you hit, add the superiority die to the damage.',
  },
  {
    id: 'maneuvering-attack',
    name: 'Maneuvering Attack',
    description:
      'When you hit with a weapon attack, add the superiority die to the damage. One willing creature of your choice can use its reaction to move up to half its speed without opportunity attacks from the target.',
  },
  {
    id: 'menacing-attack',
    name: 'Menacing Attack',
    description:
      'When you hit with a weapon attack, add the superiority die to the damage. The target must make a Wisdom save or be frightened of you until the end of your next turn.',
  },
  {
    id: 'parry',
    name: 'Parry',
    description:
      'When another creature damages you with a melee attack, use your reaction to reduce the damage by the superiority die plus your Dexterity modifier.',
  },
  {
    id: 'precision-attack',
    name: 'Precision Attack',
    description: 'When you make a weapon attack roll, add the superiority die to the roll. You can do this after you see the roll but before you know whether it hits.',
  },
  {
    id: 'pushing-attack',
    name: 'Pushing Attack',
    description:
      'When you hit with a weapon attack, add the superiority die to the damage. If the target is Large or smaller, it must make a Strength save or be pushed up to 15 feet away.',
  },
  {
    id: 'rally',
    name: 'Rally',
    description: 'Bonus action: choose a friendly creature. It gains temporary hit points equal to the superiority die plus your Charisma modifier.',
  },
  {
    id: 'riposte',
    name: 'Riposte',
    description:
      'When a creature misses you with a melee attack, use your reaction to make a melee weapon attack against it. If you hit, add the superiority die to the damage.',
  },
  {
    id: 'sweeping-attack',
    name: 'Sweeping Attack',
    description:
      'When you hit a creature with a melee weapon attack, choose another creature within 5 feet of the first and within your reach. If the original attack roll would hit the second creature, it takes damage equal to the superiority die. The damage is of the same type as the original attack.',
  },
  {
    id: 'trip-attack',
    name: 'Trip Attack',
    description:
      'When you hit with a weapon attack, add the superiority die to the damage. If the target is Large or smaller, it must make a Strength save or be knocked prone.',
  },
]

const ARTISAN_TOOLS: ChoiceOption[] = [
  { id: 'alchemists-supplies', name: "Alchemist's supplies" },
  { id: 'brewers-supplies', name: "Brewer's supplies" },
  { id: 'calligraphers-supplies', name: "Calligrapher's supplies" },
  { id: 'carpenters-tools', name: "Carpenter's tools" },
  { id: 'cartographers-tools', name: "Cartographer's tools" },
  { id: 'cobblers-tools', name: "Cobbler's tools" },
  { id: 'cooks-utensils', name: "Cook's utensils" },
  { id: 'glassblowers-tools', name: "Glassblower's tools" },
  { id: 'jewelers-tools', name: "Jeweler's tools" },
  { id: 'leatherworkers-tools', name: "Leatherworker's tools" },
  { id: 'masons-tools', name: "Mason's tools" },
  { id: 'painters-supplies', name: "Painter's supplies" },
  { id: 'potters-tools', name: "Potter's tools" },
  { id: 'smiths-tools', name: "Smith's tools" },
  { id: 'tinkerers-tools', name: "Tinkerer's tools" },
  { id: 'weavers-tools', name: "Weaver's tools" },
  { id: 'woodcarvers-tools', name: "Woodcarver's tools" },
]

function unimplementedMartialArchetype(id: string, name: string): SubclassEngineDefinition {
  return {
    id,
    classId: 'fighter',
    name,
    ruleset: RULESET_2014_5E,
    implemented: false,
    features: [],
    resources: [],
  }
}

const FIGHTER_FEATURES: FeatureDefinition[] = [
  {
    id: 'fighter-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'All armour, shields, simple weapons, and martial weapons. Saving throws: Strength and Constitution. Skills remain on the character sheet (choose two from Acrobatics, Animal Handling, Athletics, History, Insight, Intimidation, Perception, and Survival).',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light', 'medium', 'heavy'] } },
      { mechanicId: 'grant-proficiency', params: { proficiencies: ['shields', 'simple-weapons', 'martial-weapons'] } },
    ],
  },
  {
    id: 'fighter-fighting-style',
    name: 'Fighting Style',
    level: 1,
    source: 'class',
    grant: 'choice',
    description:
      'Choose one Fighting Style. You cannot take the same Fighting Style more than once, even if you later get the option again. The sheet records the choice; attack and AC bonuses are not applied automatically.',
    choice: {
      id: 'fighting-style',
      prompt: 'Choose a Fighting Style',
      pick: 1,
      deferrable: false,
      options: FIGHTING_STYLES,
    },
  },
  {
    id: 'fighter-second-wind',
    name: 'Second Wind',
    level: 1,
    source: 'class',
    grant: 'automatic',
    resourceIds: [FIGHTER_SECOND_WIND_ID],
    description:
      'Bonus action. Regain hit points equal to 1d10 + your Fighter level. You must finish a short or long rest before you can use it again. Spend the use here; apply the healing on the Combat tab.',
  },
  {
    id: 'fighter-action-surge',
    name: 'Action Surge',
    level: 2,
    source: 'class',
    grant: 'automatic',
    resourceIds: [FIGHTER_ACTION_SURGE_ID],
    description:
      'On your turn, take one additional action. You can use this once, then you must finish a short or long rest. Starting at 17th level you can use it twice before a rest, but only once on the same turn.',
    mechanics: [{ mechanicId: 'action-surge' }],
  },
  {
    id: 'fighter-martial-archetype',
    name: 'Martial Archetype',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose a Martial Archetype. Battle Master is automated. Champion and Eldritch Knight can be stored but grant no engine features yet. Eldritch Knight spellcasting is not in this milestone.',
  },
  {
    id: 'fighter-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'fighter-extra-attack',
    name: 'Extra Attack',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description: 'You can attack twice, instead of once, whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack', params: { attacks: 2 } }],
  },
  {
    id: 'fighter-asi-6',
    name: 'Ability Score Improvement',
    level: 6,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'fighter-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'fighter-indomitable',
    name: 'Indomitable',
    level: 9,
    source: 'class',
    grant: 'automatic',
    resourceIds: [FIGHTER_INDOMITABLE_ID],
    description:
      'You can reroll a saving throw you fail. You must use the new roll. You can use this once, then you must finish a long rest. You gain a second use at 13th level and a third at 17th.',
  },
  {
    id: 'fighter-extra-attack-11',
    name: 'Extra Attack',
    level: 11,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'fighter-extra-attack',
    description: 'You can attack three times whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack', params: { attacks: 3 } }],
  },
  {
    id: 'fighter-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'fighter-indomitable-13',
    name: 'Indomitable',
    level: 13,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'fighter-indomitable',
    description: 'You can use Indomitable twice between long rests.',
  },
  {
    id: 'fighter-asi-14',
    name: 'Ability Score Improvement',
    level: 14,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'fighter-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'fighter-action-surge-17',
    name: 'Action Surge',
    level: 17,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'fighter-action-surge',
    description: 'You can use Action Surge twice before a rest, but only once on the same turn.',
  },
  {
    id: 'fighter-indomitable-17',
    name: 'Indomitable',
    level: 17,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'fighter-indomitable',
    description: 'You can use Indomitable three times between long rests.',
  },
  {
    id: 'fighter-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'fighter-extra-attack-20',
    name: 'Extra Attack',
    level: 20,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'fighter-extra-attack',
    description: 'You can attack four times whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack', params: { attacks: 4 } }],
  },
]

const BATTLE_MASTER_FEATURES: FeatureDefinition[] = [
  {
    id: 'fighter-bm-combat-superiority',
    name: 'Combat Superiority',
    level: 3,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'choice',
    resourceIds: [FIGHTER_BM_SUPERIORITY_DICE_ID],
    description:
      'You learn maneuvers and have superiority dice (d8) used to fuel them. Save DC is 8 + proficiency bonus + your Strength or Dexterity modifier (your choice). Dice return when you finish a short or long rest. You know 3 maneuvers at 3rd level, and 2 more at 7th, 10th, and 15th. When you learn new maneuvers you may replace one you already know. Die size becomes d10 at 10th and d12 at 18th. Maneuver effects are not rolled by the app.',
    choice: {
      id: 'maneuvers',
      prompt: 'Choose Battle Master maneuvers',
      pick: 3,
      pickByMinLevel: FIGHTER_BM_MANEUVER_PICK_BY_MIN_LEVEL,
      deferrable: false,
      options: BATTLE_MASTER_MANEUVERS,
    },
  },
  {
    id: 'fighter-bm-student-of-war',
    name: 'Student of War',
    level: 3,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'choice',
    description: 'You gain proficiency with one type of artisan’s tools of your choice. Record the tool on the Character tab if you use it.',
    choice: {
      id: 'artisan-tools',
      prompt: 'Choose artisan’s tools',
      pick: 1,
      deferrable: false,
      options: ARTISAN_TOOLS,
    },
  },
  {
    id: 'fighter-bm-know-your-enemy',
    name: 'Know Your Enemy',
    level: 7,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'automatic',
    description:
      'If you spend at least 1 minute observing or interacting with a creature outside combat, you learn whether it is your equal, superior, or inferior in two of: Strength, Dexterity, Constitution, Armour Class, current hit points, total class levels, or Fighter levels. The app does not compare these values for you.',
  },
  {
    id: 'fighter-bm-additional-maneuvers-7',
    name: 'Additional Maneuvers',
    level: 7,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'improvement',
    improvesFeatureId: 'fighter-bm-combat-superiority',
    description: 'You learn two additional maneuvers. You may replace one maneuver you know. You also gain another superiority die (5 total).',
  },
  {
    id: 'fighter-bm-improved-combat-superiority',
    name: 'Improved Combat Superiority',
    level: 10,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'improvement',
    improvesFeatureId: 'fighter-bm-combat-superiority',
    description: 'Your superiority dice are d10s. You learn two additional maneuvers and may replace one you know.',
  },
  {
    id: 'fighter-bm-relentless',
    name: 'Relentless',
    level: 15,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'automatic',
    description:
      'When you roll initiative and have no superiority dice remaining, you regain one. Restore that die here when it happens; the app does not watch initiative.',
  },
  {
    id: 'fighter-bm-additional-maneuvers-15',
    name: 'Additional Maneuvers',
    level: 15,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'improvement',
    improvesFeatureId: 'fighter-bm-combat-superiority',
    description: 'You learn two additional maneuvers. You may replace one maneuver you know. You also gain another superiority die (6 total).',
  },
  {
    id: 'fighter-bm-improved-combat-superiority-18',
    name: 'Improved Combat Superiority',
    level: 18,
    source: 'subclass',
    subclassId: 'fighter-battle-master',
    grant: 'improvement',
    improvesFeatureId: 'fighter-bm-combat-superiority',
    description: 'Your superiority dice are d12s.',
  },
]

const BATTLE_MASTER_RESOURCES: ResourceDefinition[] = [
  {
    id: FIGHTER_BM_SUPERIORITY_DICE_ID,
    name: 'Superiority Dice',
    minLevel: 3,
    subclassId: 'fighter-battle-master',
    grantedByFeatureId: 'fighter-bm-combat-superiority',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'table', column: FIGHTER_BM_SUPERIORITY_DICE_ID },
  },
]

export const BATTLE_MASTER_2014: SubclassEngineDefinition = {
  id: 'fighter-battle-master',
  classId: 'fighter',
  name: 'Battle Master',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: BATTLE_MASTER_FEATURES,
  resources: BATTLE_MASTER_RESOURCES,
}

const FIGHTER_RESOURCES: ResourceDefinition[] = [
  {
    id: FIGHTER_SECOND_WIND_ID,
    name: 'Second Wind',
    minLevel: 1,
    grantedByFeatureId: 'fighter-second-wind',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'fixed', value: 1 },
  },
  {
    id: FIGHTER_ACTION_SURGE_ID,
    name: 'Action Surge',
    minLevel: 2,
    grantedByFeatureId: 'fighter-action-surge',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'table', column: FIGHTER_ACTION_SURGE_ID },
  },
  {
    id: FIGHTER_INDOMITABLE_ID,
    name: 'Indomitable',
    minLevel: 9,
    grantedByFeatureId: 'fighter-indomitable',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'table', column: FIGHTER_INDOMITABLE_ID },
  },
]

export const FIGHTER_2014: ClassEngineDefinition = {
  id: 'fighter',
  name: 'Fighter',
  ruleset: RULESET_2014_5E,
  hitDie: 10,
  savingThrows: ['str', 'con'],
  subclassLevel: 3,
  subclassChoicePrompt: 'Choose a Martial Archetype',
  implemented: true,
  origin: 'production',
  spellcasting: null,
  resources: FIGHTER_RESOURCES,
  features: FIGHTER_FEATURES,
  subclasses: [
    unimplementedMartialArchetype('fighter-champion', 'Champion'),
    BATTLE_MASTER_2014,
    unimplementedMartialArchetype('fighter-eldritch-knight', 'Eldritch Knight'),
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['fighter-proficiencies', 'fighter-fighting-style', 'fighter-second-wind'] },
    {
      level: 2,
      featureIds: ['fighter-action-surge'],
      resourceValues: { [FIGHTER_ACTION_SURGE_ID]: 1 },
    },
    {
      level: 3,
      featureIds: ['fighter-martial-archetype'],
      resourceValues: { [FIGHTER_BM_SUPERIORITY_DICE_ID]: 4 },
    },
    { level: 4, featureIds: ['fighter-asi-4'], events: ['asi'] },
    { level: 5, featureIds: ['fighter-extra-attack'] },
    { level: 6, featureIds: ['fighter-asi-6'], events: ['asi'] },
    {
      level: 7,
      resourceValues: { [FIGHTER_BM_SUPERIORITY_DICE_ID]: 5 },
    },
    { level: 8, featureIds: ['fighter-asi-8'], events: ['asi'] },
    {
      level: 9,
      featureIds: ['fighter-indomitable'],
      resourceValues: { [FIGHTER_INDOMITABLE_ID]: 1 },
    },
    { level: 11, featureIds: ['fighter-extra-attack-11'] },
    { level: 12, featureIds: ['fighter-asi-12'], events: ['asi'] },
    {
      level: 13,
      featureIds: ['fighter-indomitable-13'],
      resourceValues: { [FIGHTER_INDOMITABLE_ID]: 2 },
    },
    { level: 14, featureIds: ['fighter-asi-14'], events: ['asi'] },
    {
      level: 15,
      resourceValues: { [FIGHTER_BM_SUPERIORITY_DICE_ID]: 6 },
    },
    { level: 16, featureIds: ['fighter-asi-16'], events: ['asi'] },
    {
      level: 17,
      featureIds: ['fighter-action-surge-17', 'fighter-indomitable-17'],
      resourceValues: { [FIGHTER_ACTION_SURGE_ID]: 2, [FIGHTER_INDOMITABLE_ID]: 3 },
    },
    { level: 19, featureIds: ['fighter-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['fighter-extra-attack-20'] },
  ]),
  notes:
    'Production 2014 Fighter. Battle Master is implemented. Champion and Eldritch Knight are named only. Second Wind healing, maneuver rolls, and Defense AC are displayed rather than applied automatically. Wired through resolveClassAutomation.',
}
