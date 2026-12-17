/**
 * Production 2014 PHB Barbarian + Path of the Berserker for the class engine.
 *
 * Totem Warrior can be stored. It grants no automated features.
 * Rage damage, Reckless Attack, Brutal Critical, Relentless Rage, and
 * Berserker combat effects are displayed, not executed.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { valueAtMinLevel } from '../tables.ts'
import type {
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const BARBARIAN_RAGE_ID = 'rage' as const

export const BARBARIAN_RAGE_USES_BY_MIN_LEVEL: Record<number, number> = {
  1: 2,
  3: 3,
  6: 4,
  12: 5,
  17: 6,
}

export const BARBARIAN_RAGE_DAMAGE_BY_MIN_LEVEL: Record<number, number> = {
  1: 2,
  9: 3,
  16: 4,
}

export const BARBARIAN_BRUTAL_CRITICAL_DICE_BY_MIN_LEVEL: Record<number, number> = {
  9: 1,
  13: 2,
  17: 3,
}

export function barbarianRageUsesAt(classLevel: number): number | 'unlimited' {
  if (classLevel >= 20) return 'unlimited'
  return valueAtMinLevel(BARBARIAN_RAGE_USES_BY_MIN_LEVEL, classLevel) ?? 0
}

export function barbarianRageDamageAt(classLevel: number): number {
  return valueAtMinLevel(BARBARIAN_RAGE_DAMAGE_BY_MIN_LEVEL, classLevel) ?? 0
}

export function barbarianBrutalCriticalDiceAt(classLevel: number): number {
  return valueAtMinLevel(BARBARIAN_BRUTAL_CRITICAL_DICE_BY_MIN_LEVEL, classLevel) ?? 0
}

function unimplementedPrimalPath(id: string, name: string): SubclassEngineDefinition {
  return {
    id,
    classId: 'barbarian',
    name,
    ruleset: RULESET_2014_5E,
    implemented: false,
    features: [],
    resources: [],
  }
}

const BARBARIAN_FEATURES: FeatureDefinition[] = [
  {
    id: 'barbarian-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Light and medium armour, shields, simple weapons, and martial weapons. Saving throws: Strength and Constitution. Skills remain on the character sheet (choose two from Animal Handling, Athletics, Intimidation, Nature, Perception, and Survival).',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light', 'medium'] } },
      {
        mechanicId: 'grant-proficiency',
        params: { proficiencies: ['shields', 'simple-weapons', 'martial-weapons'] },
      },
    ],
  },
  {
    id: 'barbarian-rage',
    name: 'Rage',
    level: 1,
    source: 'class',
    grant: 'automatic',
    resourceIds: [BARBARIAN_RAGE_ID],
    description:
      'Bonus action. While raging, you have advantage on Strength checks and Strength saving throws, deal extra Rage damage with Strength melee weapon attacks, and have resistance to bludgeoning, piercing, and slashing damage. You cannot cast or concentrate on spells. Rage lasts 1 minute, ending early if you are knocked unconscious or if your turn ends and you have not attacked a hostile creature or taken damage since your last turn. You can end it as a bonus action. Uses restore on a long rest. At 20th level you can rage as often as you want; the app shows Unlimited rather than a numbered pool. Spend a use here when you rage; the app does not apply resistance or the damage bonus automatically.',
    mechanics: [
      {
        mechanicId: 'rage-while-active',
        params: { damageByLevel: BARBARIAN_RAGE_DAMAGE_BY_MIN_LEVEL },
      },
    ],
  },
  {
    id: 'barbarian-unarmoured-defence',
    name: 'Unarmoured Defence',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'While you are not wearing armour, your AC equals 10 + Dexterity modifier + Constitution modifier. You can use a shield and still gain this benefit. Calculated AC uses this when no armour is equipped. A confirmed AC override on the Character tab still wins.',
    mechanics: [{ mechanicId: 'unarmoured-defence', params: { abilities: ['dex', 'con'] } }],
  },
  {
    id: 'barbarian-reckless-attack',
    name: 'Reckless Attack',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'When you make your first attack on your turn, you can attack recklessly. You have advantage on melee weapon attack rolls using Strength during this turn, and attack rolls against you have advantage until your next turn. The app does not apply these advantages.',
  },
  {
    id: 'barbarian-danger-sense',
    name: 'Danger Sense',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'You have advantage on Dexterity saving throws against effects you can see, such as traps and spells, provided you are not blinded, deafened, or incapacitated. The app does not apply this advantage.',
  },
  {
    id: 'barbarian-primal-path',
    name: 'Primal Path',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose a Primal Path. Path of the Berserker is automated. Path of the Totem Warrior can be stored but grants no engine features yet.',
  },
  {
    id: 'barbarian-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'barbarian-extra-attack',
    name: 'Extra Attack',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description: 'You can attack twice, instead of once, whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack', params: { attacks: 2 } }],
  },
  {
    id: 'barbarian-fast-movement',
    name: 'Fast Movement',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description:
      'Your speed increases by 10 feet while you are not wearing heavy armour. Add this on the Character tab if you use it; the app does not change Speed automatically.',
  },
  {
    id: 'barbarian-feral-instinct',
    name: 'Feral Instinct',
    level: 7,
    source: 'class',
    grant: 'automatic',
    description:
      'You have advantage on initiative rolls. If you are surprised at the start of combat and are not incapacitated, you can act normally on your first turn if you enter a Rage before doing anything else. The app does not apply initiative advantage.',
  },
  {
    id: 'barbarian-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'barbarian-brutal-critical',
    name: 'Brutal Critical',
    level: 9,
    source: 'class',
    grant: 'automatic',
    description:
      'You can roll one additional weapon damage die when determining the extra damage for a critical hit with a melee attack. This becomes two extra dice at 13th level and three at 17th. The app does not roll the extra dice.',
  },
  {
    id: 'barbarian-relentless-rage',
    name: 'Relentless Rage',
    level: 11,
    source: 'class',
    grant: 'automatic',
    description:
      'If you drop to 0 hit points while raging and do not die outright, you can make a DC 10 Constitution saving throw. On a success you drop to 1 hit point instead. Each time you use this after the first, the DC increases by 5. When you finish a short or long rest, the DC resets to 10. The app does not make this save or change your hit points.',
  },
  {
    id: 'barbarian-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'barbarian-brutal-critical-13',
    name: 'Brutal Critical',
    level: 13,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'barbarian-brutal-critical',
    description: 'You can roll two additional weapon damage dice on a melee critical hit.',
  },
  {
    id: 'barbarian-persistent-rage',
    name: 'Persistent Rage',
    level: 15,
    source: 'class',
    grant: 'automatic',
    description:
      'Your Rage is so fierce that it ends early only if you fall unconscious or if you choose to end it. The app does not track Rage duration.',
  },
  {
    id: 'barbarian-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'barbarian-brutal-critical-17',
    name: 'Brutal Critical',
    level: 17,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'barbarian-brutal-critical',
    description: 'You can roll three additional weapon damage dice on a melee critical hit.',
  },
  {
    id: 'barbarian-indomitable-might',
    name: 'Indomitable Might',
    level: 18,
    source: 'class',
    grant: 'automatic',
    description:
      'If your total for a Strength check is less than your Strength score, you can use that score in place of the total. The app does not substitute the score for you.',
  },
  {
    id: 'barbarian-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20. Record the change on the Character tab.',
  },
  {
    id: 'barbarian-primal-champion',
    name: 'Primal Champion',
    level: 20,
    source: 'class',
    grant: 'automatic',
    description:
      'Your Strength and Constitution scores increase by 4. Your maximum for those scores is now 24. Record the change on the Character tab; the app does not raise the scores for you. You can also rage as often as you like.',
  },
]

const BERSERKER_FEATURES: FeatureDefinition[] = [
  {
    id: 'barbarian-berserker-frenzy',
    name: 'Frenzy',
    level: 3,
    source: 'subclass',
    subclassId: 'barbarian-berserker',
    grant: 'automatic',
    description:
      'You can go into a frenzy when you Rage. If you do so, for the duration of your Rage you can make a single melee weapon attack as a bonus action on each of your turns after this one. When your Rage ends, you suffer one level of exhaustion. The app does not add the attack or apply exhaustion.',
  },
  {
    id: 'barbarian-berserker-mindless-rage',
    name: 'Mindless Rage',
    level: 6,
    source: 'subclass',
    subclassId: 'barbarian-berserker',
    grant: 'automatic',
    description:
      'You cannot be charmed or frightened while raging. If you are charmed or frightened when you enter your Rage, the effect is suspended until the Rage ends. The app does not clear conditions.',
  },
  {
    id: 'barbarian-berserker-intimidating-presence',
    name: 'Intimidating Presence',
    level: 10,
    source: 'subclass',
    subclassId: 'barbarian-berserker',
    grant: 'automatic',
    description:
      'Action. Choose one creature that you can see within 30 feet. If it can see or hear you, it must succeed on a Wisdom saving throw (DC 8 + proficiency bonus + your Charisma modifier) or be frightened of you until the end of your next turn. On subsequent turns you can use your action to extend the duration. The effect ends if the creature ends its turn out of line of sight or more than 60 feet away. If it succeeds, you cannot use this on that creature for 24 hours. The app does not roll the save or apply frightened.',
  },
  {
    id: 'barbarian-berserker-retaliation',
    name: 'Retaliation',
    level: 14,
    source: 'subclass',
    subclassId: 'barbarian-berserker',
    grant: 'automatic',
    description:
      'When you take damage from a creature that is within 5 feet of you, you can use your reaction to make a melee weapon attack against that creature. The app does not make this attack.',
  },
]

export const BERSERKER_2014: SubclassEngineDefinition = {
  id: 'barbarian-berserker',
  classId: 'barbarian',
  name: 'Path of the Berserker',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: BERSERKER_FEATURES,
  resources: [],
}

const BARBARIAN_RESOURCES: ResourceDefinition[] = [
  {
    id: BARBARIAN_RAGE_ID,
    name: 'Rage',
    minLevel: 1,
    maxLevel: 19,
    grantedByFeatureId: 'barbarian-rage',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'table', column: BARBARIAN_RAGE_ID },
  },
  {
    id: BARBARIAN_RAGE_ID,
    name: 'Rage',
    minLevel: 20,
    grantedByFeatureId: 'barbarian-rage',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'unlimited' },
  },
]

export const BARBARIAN_2014: ClassEngineDefinition = {
  id: 'barbarian',
  name: 'Barbarian',
  ruleset: RULESET_2014_5E,
  hitDie: 12,
  savingThrows: ['str', 'con'],
  subclassLevel: 3,
  subclassChoicePrompt: 'Choose a Primal Path',
  implemented: true,
  origin: 'production',
  spellcasting: null,
  resources: BARBARIAN_RESOURCES,
  features: BARBARIAN_FEATURES,
  subclasses: [BERSERKER_2014, unimplementedPrimalPath('barbarian-totem', 'Path of the Totem Warrior')],
  progression: completeProgression([
    { level: 1, featureIds: ['barbarian-proficiencies', 'barbarian-rage', 'barbarian-unarmoured-defence'], resourceValues: { [BARBARIAN_RAGE_ID]: 2 } },
    { level: 2, featureIds: ['barbarian-reckless-attack', 'barbarian-danger-sense'] },
    { level: 3, featureIds: ['barbarian-primal-path'], resourceValues: { [BARBARIAN_RAGE_ID]: 3 } },
    { level: 4, featureIds: ['barbarian-asi-4'], events: ['asi'] },
    { level: 5, featureIds: ['barbarian-extra-attack', 'barbarian-fast-movement'] },
    { level: 6, resourceValues: { [BARBARIAN_RAGE_ID]: 4 } },
    { level: 7, featureIds: ['barbarian-feral-instinct'] },
    { level: 8, featureIds: ['barbarian-asi-8'], events: ['asi'] },
    { level: 9, featureIds: ['barbarian-brutal-critical'] },
    { level: 11, featureIds: ['barbarian-relentless-rage'] },
    { level: 12, featureIds: ['barbarian-asi-12'], events: ['asi'], resourceValues: { [BARBARIAN_RAGE_ID]: 5 } },
    { level: 13, featureIds: ['barbarian-brutal-critical-13'] },
    { level: 15, featureIds: ['barbarian-persistent-rage'] },
    { level: 16, featureIds: ['barbarian-asi-16'], events: ['asi'] },
    { level: 17, featureIds: ['barbarian-brutal-critical-17'], resourceValues: { [BARBARIAN_RAGE_ID]: 6 } },
    { level: 18, featureIds: ['barbarian-indomitable-might'] },
    { level: 19, featureIds: ['barbarian-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['barbarian-primal-champion'] },
  ]),
  notes:
    'Production 2014 Barbarian. Path of the Berserker is implemented. Path of the Totem Warrior is named only. Rage uses are unlimited at 20th level, not a numbered pool. Unarmoured Defence is a shared AC calculation. Wired through resolveClassAutomation.',
}
