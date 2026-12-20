/**
 * Production 2014 PHB Monk + Open Hand, Shadow, and Four Elements.
 *
 * Ki techniques, Stunning Strike, Open Hand combat options, and Quivering Palm
 * are displayed, not resolved automatically. Four Elements disciplines are
 * chosen; the app does not resolve their combat effects.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { FOUR_ELEMENTS_2014, SHADOW_2014 } from './remainingSubclasses2014.ts'
import { classSkillFeature } from './skillChoices.ts'
import { PHB_ARTISAN_TOOLS, PHB_MUSICAL_INSTRUMENTS, withToolGrant } from './phbChoices2014.ts'
import { valueAtMinLevel } from '../tables.ts'
import type {
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const MONK_CLASS_SKILL_IDS = [
  'acrobatics',
  'athletics',
  'history',
  'insight',
  'religion',
  'stealth',
] as const

export const MONK_KI_ID = 'ki' as const
export const MONK_WHOLENESS_ID = 'monk-open-hand-wholeness' as const

export const MONK_MARTIAL_ARTS_DIE_BY_MIN_LEVEL: Record<number, string> = {
  1: 'd4',
  5: 'd6',
  11: 'd8',
  17: 'd10',
}

export const MONK_UNARMOURED_MOVEMENT_BY_MIN_LEVEL: Record<number, number> = {
  2: 10,
  6: 15,
  10: 20,
  14: 25,
  18: 30,
}

export function monkMartialArtsDieAt(classLevel: number): string | null {
  return valueAtMinLevel(MONK_MARTIAL_ARTS_DIE_BY_MIN_LEVEL, classLevel)
}

export function monkUnarmouredMovementAt(classLevel: number): number {
  return valueAtMinLevel(MONK_UNARMOURED_MOVEMENT_BY_MIN_LEVEL, classLevel) ?? 0
}

export function monkKiMaximumAt(classLevel: number): number {
  return classLevel >= 2 ? classLevel : 0
}

const MONK_FEATURES: FeatureDefinition[] = [
  {
    id: 'monk-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Simple weapons and shortswords. Saving throws: Strength and Dexterity. Skills are chosen below. You also have proficiency with one type of artisan’s tools or one musical instrument of your choice.',
    mechanics: [
      { mechanicId: 'grant-proficiency', params: { proficiencies: ['simple-weapons', 'shortswords', 'strength-saving-throws', 'dexterity-saving-throws'] } },
    ],
  },
  classSkillFeature('monk-class-skills', 2, MONK_CLASS_SKILL_IDS, 'Choose two Monk skills'),
  {
    id: 'monk-tools',
    name: 'Artisan’s tools or musical instrument',
    level: 1,
    source: 'class',
    grant: 'choice',
    description: 'You gain proficiency with one type of artisan’s tools or one musical instrument of your choice.',
    choice: {
      id: 'monk-tools',
      prompt: 'Choose artisan’s tools or a musical instrument',
      pick: 1,
      deferrable: false,
      options: withToolGrant([...PHB_ARTISAN_TOOLS, ...PHB_MUSICAL_INSTRUMENTS]),
    },
  },
  {
    id: 'monk-unarmoured-defence',
    name: 'Unarmoured Defence',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'While you are wearing no armour and not wielding a shield, your AC equals 10 + Dexterity modifier + Wisdom modifier. Calculated AC uses this when no armour is equipped and no shield is equipped. A confirmed AC override on the Character tab still wins.',
    mechanics: [
      { mechanicId: 'unarmoured-defence', params: { abilities: ['dex', 'wis'], withShield: false } },
    ],
  },
  {
    id: 'monk-martial-arts',
    name: 'Martial Arts',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'While you are unarmed or wielding only Monk weapons (shortswords and simple melee weapons that are not two-handed or heavy) and you are not wearing armour or wielding a shield: you can use Dexterity instead of Strength for attack and damage rolls; you can use your Martial Arts die in place of the normal damage; and when you use the Attack action with an unarmed strike or a Monk weapon, you can make one unarmed strike as a bonus action. The die starts as a d4 and grows with Monk level. The app does not roll these attacks.',
    mechanics: [{ mechanicId: 'martial-arts-die', params: { dieByMinLevel: MONK_MARTIAL_ARTS_DIE_BY_MIN_LEVEL } }],
  },
  {
    id: 'monk-ki',
    name: 'Ki',
    level: 2,
    source: 'class',
    grant: 'automatic',
    resourceIds: [MONK_KI_ID],
    description:
      'You have a pool of ki points equal to your Monk level. You regain all expended ki when you finish a short or long rest. Spend ki here when you use a technique; the app does not apply the combat effects.',
  },
  {
    id: 'monk-flurry-of-blows',
    name: 'Flurry of Blows',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'Immediately after you take the Attack action on your turn, you can spend 1 ki point to make two unarmed strikes as a bonus action. Spend Ki above. The app does not make the strikes.',
  },
  {
    id: 'monk-patient-defense',
    name: 'Patient Defense',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description: 'You can spend 1 ki point to take the Dodge action as a bonus action on your turn. Spend Ki above.',
  },
  {
    id: 'monk-step-of-the-wind',
    name: 'Step of the Wind',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'You can spend 1 ki point to take the Disengage or Dash action as a bonus action on your turn, and your jump distance is doubled for the turn. Spend Ki above.',
  },
  {
    id: 'monk-unarmoured-movement',
    name: 'Unarmoured Movement',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'Your speed increases while you are not wearing armour and not using a shield. The bonus starts at +10 feet and grows with Monk level. Add this on the Character tab if you use it; the app does not change Speed automatically.',
    mechanics: [
      { mechanicId: 'unarmoured-movement', params: { speedBonusByMinLevel: MONK_UNARMOURED_MOVEMENT_BY_MIN_LEVEL } },
    ],
  },
  {
    id: 'monk-monastic-tradition',
    name: 'Monastic Tradition',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose a Monastic Tradition: Way of the Open Hand, Way of Shadow, or Way of the Four Elements.',
  },
  {
    id: 'monk-deflect-missiles',
    name: 'Deflect Missiles',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'You can use your reaction to deflect or catch a missile when you are hit by a ranged weapon attack. The damage is reduced by 1d10 + your Dexterity modifier + your Monk level. If you reduce it to 0 and have a free hand, you can spend 1 ki to make a ranged attack with the weapon or ammunition as part of the same reaction. Spend Ki above if you throw it back. The app does not reduce damage.',
  },
  {
    id: 'monk-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'monk-slow-fall',
    name: 'Slow Fall',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description:
      'You can use your reaction when you fall to reduce any falling damage by an amount equal to five times your Monk level. The app does not reduce the damage.',
  },
  {
    id: 'monk-extra-attack',
    name: 'Extra Attack',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description: 'You can attack twice, instead of once, whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack', params: { attacks: 2 } }],
  },
  {
    id: 'monk-stunning-strike',
    name: 'Stunning Strike',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description:
      'When you hit another creature with a melee weapon attack, you can spend 1 ki point to attempt a stunning strike. The target must succeed on a Constitution saving throw (DC 8 + proficiency bonus + your Wisdom modifier) or be stunned until the end of your next turn. Spend Ki above. The app does not roll the save or apply stunned.',
  },
  {
    id: 'monk-ki-empowered-strikes',
    name: 'Ki-Empowered Strikes',
    level: 6,
    source: 'class',
    grant: 'automatic',
    description: 'Your unarmed strikes count as magical for the purpose of overcoming resistance and immunity to nonmagical attacks and damage.',
  },
  {
    id: 'monk-evasion',
    name: 'Evasion',
    level: 7,
    source: 'class',
    grant: 'automatic',
    description:
      'When you are subjected to an effect that allows a Dexterity saving throw to take only half damage, you take no damage on a success and only half damage on a failure, provided you are not incapacitated. The app does not change incoming damage.',
  },
  {
    id: 'monk-stillness-of-mind',
    name: 'Stillness of Mind',
    level: 7,
    source: 'class',
    grant: 'automatic',
    description:
      'You can use your action to end one effect on yourself that is causing you to be charmed or frightened. The app does not clear conditions.',
  },
  {
    id: 'monk-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'monk-unarmoured-movement-9',
    name: 'Unarmoured Movement',
    level: 9,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'monk-unarmoured-movement',
    description:
      'You can move along vertical surfaces and across liquids without falling during the move, while you are not wearing armour and not using a shield.',
  },
  {
    id: 'monk-purity-of-body',
    name: 'Purity of Body',
    level: 10,
    source: 'class',
    grant: 'automatic',
    description: 'You are immune to disease and poison. The app does not apply immunities.',
  },
  {
    id: 'monk-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'monk-tongue-of-the-sun-and-moon',
    name: 'Tongue of the Sun and Moon',
    level: 13,
    source: 'class',
    grant: 'automatic',
    description: 'You can understand all spoken languages. Any creature that can understand a language can understand what you say.',
  },
  {
    id: 'monk-diamond-soul',
    name: 'Diamond Soul',
    level: 14,
    source: 'class',
    grant: 'automatic',
    description:
      'You gain proficiency in all saving throws. The Character and Combat tabs include those grants without rewriting your independent ticks. Whenever you make a saving throw and fail, spend 1 ki on Features to reroll it and use the new roll. The app does not watch the failed roll.',
    mechanics: [
      {
        mechanicId: 'grant-proficiency',
        params: {
          proficiencies: [
            'strength-saving-throws',
            'dexterity-saving-throws',
            'constitution-saving-throws',
            'intelligence-saving-throws',
            'wisdom-saving-throws',
            'charisma-saving-throws',
          ],
        },
      },
    ],
  },
  {
    id: 'monk-timeless-body',
    name: 'Timeless Body',
    level: 15,
    source: 'class',
    grant: 'automatic',
    description:
      'You no longer age in the usual way. You cannot be aged magically. You need no food or water, although you can still eat and drink.',
  },
  {
    id: 'monk-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'monk-empty-body',
    name: 'Empty Body',
    level: 18,
    source: 'class',
    grant: 'automatic',
    description:
      'You can spend 4 ki points to become invisible for 1 minute. During that time you also have resistance to all damage but force damage. You can spend 8 ki points to cast astral projection, without needing material components, targeting only yourself. Spend Ki above. The app does not apply invisibility, resistance, or astral projection.',
  },
  {
    id: 'monk-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'monk-perfect-self',
    name: 'Perfect Self',
    level: 20,
    source: 'class',
    grant: 'automatic',
    description:
      'When you roll for initiative and have no ki points remaining, you regain 4 ki points. Restore them on Features if this happens; the app does not restore them automatically.',
  },
]

const OPEN_HAND_FEATURES: FeatureDefinition[] = [
  {
    id: 'monk-open-hand-technique',
    name: 'Open Hand Technique',
    level: 3,
    source: 'subclass',
    subclassId: 'monk-open-hand',
    grant: 'automatic',
    description:
      'Whenever you hit a creature with one of the attacks granted by Flurry of Blows, you can impose one of the following effects. The app does not resolve these combat effects; choose one at the table and announce it.\n\n• Knock prone: the target must succeed on a Dexterity saving throw or be knocked prone.\n• Push: the target must succeed on a Strength saving throw or be pushed up to 15 feet away from you.\n• No reactions: the target cannot take reactions until the end of your next turn.\n\nThe save DC is 8 + your proficiency bonus + your Wisdom modifier.',
  },
  {
    id: 'monk-open-hand-wholeness',
    name: 'Wholeness of Body',
    level: 6,
    source: 'subclass',
    subclassId: 'monk-open-hand',
    grant: 'automatic',
    resourceIds: [MONK_WHOLENESS_ID],
    description:
      'Action. You regain hit points equal to three times your Monk level. You must finish a long rest before you can use this feature again. Spend the use here; apply the healing on the Combat tab. The app does not change hit points for you.',
  },
  {
    id: 'monk-open-hand-tranquility',
    name: 'Tranquility',
    level: 11,
    source: 'subclass',
    subclassId: 'monk-open-hand',
    grant: 'automatic',
    description:
      'At the end of a long rest, you gain the effect of a sanctuary spell (save DC 8 + proficiency bonus + your Wisdom modifier) that lasts until the start of your next long rest. The effect ends early if you make an attack or cast a spell that affects an enemy. The app does not apply sanctuary.',
  },
  {
    id: 'monk-open-hand-quivering-palm',
    name: 'Quivering Palm',
    level: 17,
    source: 'subclass',
    subclassId: 'monk-open-hand',
    grant: 'automatic',
    description:
      'When you hit a creature with an unarmed strike, you can spend 3 ki points to start these vibrations, which last a number of days equal to your Monk level. When you use this, you can end the vibrations harmlessly (no action). Or, while they last, you can use your action to set them off: the creature must make a Constitution saving throw (DC 8 + proficiency bonus + your Wisdom modifier). On a failed save it is reduced to 0 hit points; on a success it takes 10d10 necrotic damage. You can have only one creature under this effect at a time. Spend Ki above. The app does not apply the damage or drop the creature to 0.',
  },
]

const OPEN_HAND_RESOURCES: ResourceDefinition[] = [
  {
    id: MONK_WHOLENESS_ID,
    name: 'Wholeness of Body',
    minLevel: 6,
    subclassId: 'monk-open-hand',
    grantedByFeatureId: 'monk-open-hand-wholeness',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'fixed', value: 1 },
  },
]

export const OPEN_HAND_2014: SubclassEngineDefinition = {
  id: 'monk-open-hand',
  classId: 'monk',
  name: 'Way of the Open Hand',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: OPEN_HAND_FEATURES,
  resources: OPEN_HAND_RESOURCES,
}

const MONK_RESOURCES: ResourceDefinition[] = [
  {
    id: MONK_KI_ID,
    name: 'Ki',
    minLevel: 2,
    grantedByFeatureId: 'monk-ki',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'class-level' },
  },
]

export const MONK_2014: ClassEngineDefinition = {
  id: 'monk',
  name: 'Monk',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['str', 'dex'],
  subclassLevel: 3,
  subclassChoicePrompt: 'Choose a Monastic Tradition',
  implemented: true,
  origin: 'production',
  spellcasting: null,
  resources: MONK_RESOURCES,
  features: MONK_FEATURES,
  subclasses: [
    OPEN_HAND_2014,
    SHADOW_2014,
    FOUR_ELEMENTS_2014,
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['monk-proficiencies', 'monk-class-skills', 'monk-tools', 'monk-unarmoured-defence', 'monk-martial-arts'] },
    {
      level: 2,
      featureIds: [
        'monk-ki',
        'monk-flurry-of-blows',
        'monk-patient-defense',
        'monk-step-of-the-wind',
        'monk-unarmoured-movement',
      ],
    },
    { level: 3, featureIds: ['monk-monastic-tradition', 'monk-deflect-missiles'] },
    { level: 4, featureIds: ['monk-asi-4', 'monk-slow-fall'], events: ['asi'] },
    { level: 5, featureIds: ['monk-extra-attack', 'monk-stunning-strike'] },
    { level: 6, featureIds: ['monk-ki-empowered-strikes'] },
    { level: 7, featureIds: ['monk-evasion', 'monk-stillness-of-mind'] },
    { level: 8, featureIds: ['monk-asi-8'], events: ['asi'] },
    { level: 9, featureIds: ['monk-unarmoured-movement-9'] },
    { level: 10, featureIds: ['monk-purity-of-body'] },
    { level: 12, featureIds: ['monk-asi-12'], events: ['asi'] },
    { level: 13, featureIds: ['monk-tongue-of-the-sun-and-moon'] },
    { level: 14, featureIds: ['monk-diamond-soul'] },
    { level: 15, featureIds: ['monk-timeless-body'] },
    { level: 16, featureIds: ['monk-asi-16'], events: ['asi'] },
    { level: 18, featureIds: ['monk-empty-body'] },
    { level: 19, featureIds: ['monk-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['monk-perfect-self'] },
  ]),
  notes:
    'Production 2014 Monk. Way of the Open Hand, Way of Shadow, and Way of the Four Elements are implemented. Ki equals Monk level and returns on a short rest. Diamond Soul grants all saving throws and spends 1 ki to reroll a failed save. Open Hand Technique options are described, not auto-resolved. Unarmoured Defence is a shared AC calculation.',
}
