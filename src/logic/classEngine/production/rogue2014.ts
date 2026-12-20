/**
 * Production 2014 PHB Rogue + Thief, Assassin, and Arcane Trickster.
 *
 * Sneak Attack dice are displayed, not rolled. Arcane Trickster spellcasting is
 * tracked; the app does not resolve combat spells.
 */

import { RULESET_2014_5E, SKILLS } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { ARCANE_TRICKSTER_2014, ASSASSIN_2014 } from './remainingSubclasses2014.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const ROGUE_STROKE_OF_LUCK_ID = 'rogue-stroke-of-luck' as const

export const SNEAK_ATTACK_DICE_BY_MIN_LEVEL: Record<number, string> = {
  1: '1d6',
  3: '2d6',
  5: '3d6',
  7: '4d6',
  9: '5d6',
  11: '6d6',
  13: '7d6',
  15: '8d6',
  17: '9d6',
  19: '10d6',
}

export const ROGUE_EXPERTISE_PICK_BY_MIN_LEVEL: Record<number, number> = {
  1: 2,
  6: 4,
}

/** 2014 PHB Rogue class-skill list. Choose four. */
export const ROGUE_CLASS_SKILL_IDS = [
  'acrobatics',
  'athletics',
  'deception',
  'insight',
  'intimidation',
  'investigation',
  'perception',
  'performance',
  'persuasion',
  'sleight-of-hand',
  'stealth',
] as const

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

export function sneakAttackDiceAt(classLevel: number): string | null {
  return valueAtMinLevel(SNEAK_ATTACK_DICE_BY_MIN_LEVEL, classLevel)
}

export function rogueExpertisePickAt(classLevel: number): number {
  return valueAtMinLevel(ROGUE_EXPERTISE_PICK_BY_MIN_LEVEL, classLevel) ?? 0
}

const CLASS_SKILL_OPTIONS: ChoiceOption[] = ROGUE_CLASS_SKILL_IDS.map((id) => {
  const skill = SKILLS.find((row) => row.id === id)
  return {
    id,
    name: skill?.name ?? id,
    description: `Class skill. Counts toward the four Rogue skill proficiencies.`,
    grantsSkillProficiency: true,
  }
})

const EXPERTISE_OPTIONS: ChoiceOption[] = [
  ...SKILLS.map((skill) => ({
    id: skill.id,
    name: skill.name,
    description: `Double your proficiency bonus for ${skill.name} checks. Requires proficiency in this skill.`,
    requires: [{ kind: 'skill-proficiency' as const, skillId: skill.id }],
  })),
  {
    id: 'thieves-tools',
    name: 'Thieves’ tools',
    description:
      'Double your proficiency bonus for checks you make with thieves’ tools. Requires proficiency with thieves’ tools.',
    requires: [{ kind: 'tool-proficiency' as const, toolId: 'thieves-tools' }],
  },
]

const ROGUE_FEATURES: FeatureDefinition[] = [
  {
    id: 'rogue-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Light armour, simple weapons, hand crossbows, longswords, rapiers, shortswords, and thieves’ tools. Saving throws: Dexterity and Intelligence. Choose four class skills from the Rogue list.',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light'] } },
      {
        mechanicId: 'grant-proficiency',
        params: {
          proficiencies: [
            'simple-weapons',
            'hand-crossbows',
            'longswords',
            'rapiers',
            'shortswords',
            'thieves-tools',
            'dexterity-saving-throws',
            'intelligence-saving-throws',
          ],
        },
      },
    ],
  },
  {
    id: 'rogue-class-skills',
    name: 'Class skills',
    level: 1,
    source: 'class',
    grant: 'choice',
    description:
      'Choose four skills from Acrobatics, Athletics, Deception, Insight, Intimidation, Investigation, Perception, Performance, Persuasion, Sleight of Hand, and Stealth. Existing skill proficiencies from other sources are kept.',
    choice: {
      id: 'class-skills',
      prompt: 'Choose class skills',
      pick: 4,
      deferrable: false,
      options: CLASS_SKILL_OPTIONS,
    },
  },
  {
    id: 'rogue-expertise',
    name: 'Expertise',
    level: 1,
    source: 'class',
    grant: 'choice',
    description:
      'Choose two of your skill proficiencies, or one skill proficiency and thieves’ tools. Your proficiency bonus is doubled for any ability check you make that uses either of the chosen proficiencies. Choose two more at 6th level.',
    choice: {
      id: 'expertise',
      prompt: 'Choose Expertise',
      pick: 2,
      pickByMinLevel: ROGUE_EXPERTISE_PICK_BY_MIN_LEVEL,
      deferrable: false,
      options: EXPERTISE_OPTIONS,
    },
  },
  {
    id: 'rogue-sneak-attack',
    name: 'Sneak Attack',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Once per turn, you can deal extra damage to one creature you hit with an attack if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it, that enemy is not incapacitated, and you do not have disadvantage. The attack must use a finesse or a ranged weapon. The extra damage is 1d6 at 1st level, and it increases as you gain Rogue levels. The app shows the current dice; it does not roll the attack.',
    mechanics: [{ mechanicId: 'sneak-attack-dice', params: { diceByLevel: SNEAK_ATTACK_DICE_BY_MIN_LEVEL } }],
  },
  {
    id: 'rogue-thieves-cant',
    name: 'Thieves’ Cant',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'You know thieves’ cant, a secret mix of dialect, jargon, and code. You can hide messages in seemingly ordinary conversation. It takes four times longer to convey a message this way. You also understand a set of secret signs and symbols.',
  },
  {
    id: 'rogue-cunning-action',
    name: 'Cunning Action',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description: 'You can take a bonus action on each of your turns in combat to Dash, Disengage, or Hide.',
  },
  {
    id: 'rogue-roguish-archetype',
    name: 'Roguish Archetype',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose a Roguish Archetype: Thief, Assassin, or Arcane Trickster.',
  },
  {
    id: 'rogue-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'rogue-uncanny-dodge',
    name: 'Uncanny Dodge',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description:
      'When an attacker that you can see hits you with an attack, you can use your reaction to halve the attack’s damage against you.',
  },
  {
    id: 'rogue-expertise-6',
    name: 'Expertise',
    level: 6,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'rogue-expertise',
    description: 'Choose two more of your proficiencies (skills or thieves’ tools) to gain Expertise.',
  },
  {
    id: 'rogue-evasion',
    name: 'Evasion',
    level: 7,
    source: 'class',
    grant: 'automatic',
    description:
      'When you are subjected to an effect that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed and only half damage if you fail.',
  },
  {
    id: 'rogue-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'rogue-asi-10',
    name: 'Ability Score Improvement',
    level: 10,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'rogue-reliable-talent',
    name: 'Reliable Talent',
    level: 11,
    source: 'class',
    grant: 'automatic',
    description:
      'Whenever you make an ability check that lets you add your proficiency bonus, you can treat a d20 roll of 9 or lower as a 10. The dice roller does not apply this automatically.',
  },
  {
    id: 'rogue-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'rogue-blindsense',
    name: 'Blindsense',
    level: 14,
    source: 'class',
    grant: 'automatic',
    description:
      'If you are able to hear, you are aware of the location of any hidden or invisible creature within 10 feet of you.',
  },
  {
    id: 'rogue-slippery-mind',
    name: 'Slippery Mind',
    level: 15,
    source: 'class',
    grant: 'automatic',
    description:
      'You gain proficiency in Wisdom saving throws. The Character and Combat tabs include this grant without rewriting your independent ticks.',
    mechanics: [{ mechanicId: 'grant-proficiency', params: { proficiencies: ['wisdom-saving-throws'] } }],
  },
  {
    id: 'rogue-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'rogue-elusive',
    name: 'Elusive',
    level: 18,
    source: 'class',
    grant: 'automatic',
    description: 'No attack roll has advantage against you while you are not incapacitated.',
  },
  {
    id: 'rogue-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'rogue-stroke-of-luck',
    name: 'Stroke of Luck',
    level: 20,
    source: 'class',
    grant: 'automatic',
    resourceIds: [ROGUE_STROKE_OF_LUCK_ID],
    description:
      'If your attack misses a target within range, you can turn the miss into a hit. Alternatively, if you fail an ability check, you can treat the d20 roll as a 20. Once you use this, you cannot use it again until you finish a short or long rest.',
  },
]

const THIEF_FEATURES: FeatureDefinition[] = [
  {
    id: 'rogue-thief-fast-hands',
    name: 'Fast Hands',
    level: 3,
    source: 'subclass',
    subclassId: 'rogue-thief',
    grant: 'automatic',
    description:
      'You can use the bonus action granted by Cunning Action to make a Dexterity (Sleight of Hand) check, use your thieves’ tools to disarm a trap or open a lock, or take the Use an Object action.',
  },
  {
    id: 'rogue-thief-second-story-work',
    name: 'Second-Story Work',
    level: 3,
    source: 'subclass',
    subclassId: 'rogue-thief',
    grant: 'automatic',
    description:
      'Climbing no longer costs you extra movement. When you make a running jump, the distance you cover increases by a number of feet equal to your Dexterity modifier.',
  },
  {
    id: 'rogue-thief-supreme-sneak',
    name: 'Supreme Sneak',
    level: 9,
    source: 'subclass',
    subclassId: 'rogue-thief',
    grant: 'automatic',
    description: 'You have advantage on a Dexterity (Stealth) check if you move no more than half your speed on the same turn.',
  },
  {
    id: 'rogue-thief-use-magic-device',
    name: 'Use Magic Device',
    level: 13,
    source: 'subclass',
    subclassId: 'rogue-thief',
    grant: 'automatic',
    description:
      'You ignore all class, race, and level requirements on the use of magic items.',
  },
  {
    id: 'rogue-thief-thiefs-reflexes',
    name: 'Thief’s Reflexes',
    level: 17,
    source: 'subclass',
    subclassId: 'rogue-thief',
    grant: 'automatic',
    description:
      'You can take two turns during the first round of any combat. You take your first turn at your normal initiative and your second turn at your initiative minus 10. You cannot use this feature when you are surprised.',
  },
]

export const THIEF_2014: SubclassEngineDefinition = {
  id: 'rogue-thief',
  classId: 'rogue',
  name: 'Thief',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: THIEF_FEATURES,
  resources: [],
}

const ROGUE_RESOURCES: ResourceDefinition[] = [
  {
    id: ROGUE_STROKE_OF_LUCK_ID,
    name: 'Stroke of Luck',
    minLevel: 20,
    grantedByFeatureId: 'rogue-stroke-of-luck',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'fixed', value: 1 },
  },
]

export const ROGUE_2014: ClassEngineDefinition = {
  id: 'rogue',
  name: 'Rogue',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['dex', 'int'],
  subclassLevel: 3,
  subclassChoicePrompt: 'Choose a Roguish Archetype',
  implemented: true,
  origin: 'production',
  spellcasting: null,
  resources: ROGUE_RESOURCES,
  features: ROGUE_FEATURES,
  subclasses: [
    THIEF_2014,
    ASSASSIN_2014,
    ARCANE_TRICKSTER_2014,
  ],
  progression: completeProgression([
    {
      level: 1,
      featureIds: [
        'rogue-proficiencies',
        'rogue-class-skills',
        'rogue-expertise',
        'rogue-sneak-attack',
        'rogue-thieves-cant',
      ],
    },
    { level: 2, featureIds: ['rogue-cunning-action'] },
    { level: 3, featureIds: ['rogue-roguish-archetype'], cantripsKnown: 2, spellsKnown: 3 },
    { level: 4, featureIds: ['rogue-asi-4'], events: ['asi'], spellsKnown: 4 },
    { level: 5, featureIds: ['rogue-uncanny-dodge'] },
    { level: 6, featureIds: ['rogue-expertise-6'] },
    { level: 7, featureIds: ['rogue-evasion'], spellsKnown: 5 },
    { level: 8, featureIds: ['rogue-asi-8'], events: ['asi'], spellsKnown: 6 },
    { level: 10, featureIds: ['rogue-asi-10'], events: ['asi'], cantripsKnown: 3, spellsKnown: 7 },
    { level: 11, featureIds: ['rogue-reliable-talent'], spellsKnown: 8 },
    { level: 12, featureIds: ['rogue-asi-12'], events: ['asi'] },
    { level: 13, spellsKnown: 9 },
    { level: 14, featureIds: ['rogue-blindsense'], spellsKnown: 10 },
    { level: 15, featureIds: ['rogue-slippery-mind'] },
    { level: 16, featureIds: ['rogue-asi-16'], events: ['asi'], spellsKnown: 11 },
    { level: 18, featureIds: ['rogue-elusive'] },
    { level: 19, featureIds: ['rogue-asi-19'], events: ['asi'], cantripsKnown: 3, spellsKnown: 12 },
    { level: 20, featureIds: ['rogue-stroke-of-luck'], spellsKnown: 13 },
  ]),
  notes:
    'Production 2014 Rogue. Thief, Assassin, and Arcane Trickster are implemented. Arcane Trickster uses the third-caster table and a wizard known list. Expertise doubles proficiency on the Character tab for selected skills. Sneak Attack dice are displayed.',
}
