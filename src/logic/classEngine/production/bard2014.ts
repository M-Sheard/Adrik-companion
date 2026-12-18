/**
 * Production 2014 PHB Bard + College of Valor and College of Lore.
 *
 * Bardic Inspiration uses and die size are tracked. Magical Secrets are chosen
 * from any class list. The app does not add inspiration dice to rolls or
 * resolve Combat Inspiration, Countercharm, or Battle Magic in combat.
 */

import { RULESET_2014_5E, SKILLS } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { LORE_2014 } from './remainingSubclasses2014.ts'
import { classSkillFeature } from './skillChoices.ts'
import { PHB_MUSICAL_INSTRUMENTS, withToolGrant } from './phbChoices2014.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const BARD_CLASS_SKILL_IDS = SKILLS.map((row) => row.id)

export const BARD_BARDIC_INSPIRATION_ID = 'bard-bardic-inspiration' as const

export const BARD_SPELLS_KNOWN_BY_LEVEL: Record<number, number> = {
  1: 4,
  2: 5,
  3: 6,
  4: 7,
  5: 8,
  6: 9,
  7: 10,
  8: 11,
  9: 12,
  10: 14,
  11: 15,
  12: 15,
  13: 16,
  14: 18,
  15: 19,
  16: 19,
  17: 20,
  18: 22,
  19: 22,
  20: 22,
}

export const BARD_CANTRIPS_KNOWN_BY_LEVEL: Record<number, number> = {
  1: 2,
  4: 3,
  10: 4,
}

export const BARDIC_INSPIRATION_DIE_BY_MIN_LEVEL: Record<number, string> = {
  1: 'd6',
  5: 'd8',
  10: 'd10',
  15: 'd12',
}

export const SONG_OF_REST_DIE_BY_MIN_LEVEL: Record<number, string> = {
  2: 'd6',
  9: 'd8',
  13: 'd10',
  17: 'd12',
}

export const BARD_EXPERTISE_PICK_BY_MIN_LEVEL: Record<number, number> = {
  3: 2,
  10: 4,
}

export const BARD_MAGICAL_SECRETS_BY_MIN_LEVEL: Record<number, number> = {
  10: 2,
  14: 4,
  20: 6,
}

export function bardSpellsKnownAt(classLevel: number): number {
  const level = Math.max(1, Math.min(20, Math.floor(classLevel) || 1))
  return BARD_SPELLS_KNOWN_BY_LEVEL[level] ?? 0
}

export function bardCantripsKnownAt(classLevel: number): number {
  if (classLevel >= 10) return 4
  if (classLevel >= 4) return 3
  if (classLevel >= 1) return 2
  return 0
}

export function bardicInspirationDieAt(classLevel: number): string | null {
  if (classLevel >= 15) return 'd12'
  if (classLevel >= 10) return 'd10'
  if (classLevel >= 5) return 'd8'
  if (classLevel >= 1) return 'd6'
  return null
}

export function songOfRestDieAt(classLevel: number): string | null {
  if (classLevel >= 17) return 'd12'
  if (classLevel >= 13) return 'd10'
  if (classLevel >= 9) return 'd8'
  if (classLevel >= 2) return 'd6'
  return null
}

export function bardExpertisePickAt(classLevel: number): number {
  if (classLevel >= 10) return 4
  if (classLevel >= 3) return 2
  return 0
}

export function bardMagicalSecretsAt(classLevel: number): number {
  if (classLevel >= 20) return 6
  if (classLevel >= 14) return 4
  if (classLevel >= 10) return 2
  return 0
}

const EXPERTISE_OPTIONS: ChoiceOption[] = SKILLS.map((skill) => ({
  id: skill.id,
  name: skill.name,
  description: `Double your proficiency bonus for ${skill.name} checks. Tick this skill on the Character tab first.`,
  requires: [{ kind: 'skill-proficiency' as const, skillId: skill.id }],
}))

const BARD_FEATURES: FeatureDefinition[] = [
  {
    id: 'bard-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Light armour, simple weapons, hand crossbows, longswords, rapiers, and shortswords. Saving throws: Dexterity and Charisma. Skills are chosen below (any three).',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light'] } },
      {
        mechanicId: 'grant-proficiency',
        params: {
          proficiencies: ['simple-weapons', 'hand-crossbows', 'longswords', 'rapiers', 'shortswords'],
        },
      },
    ],
  },
  classSkillFeature('bard-class-skills', 3, BARD_CLASS_SKILL_IDS, 'Choose any three skills'),
  {
    id: 'bard-instruments',
    name: 'Musical instruments',
    level: 1,
    source: 'class',
    grant: 'choice',
    description: 'You have proficiency with three musical instruments of your choice.',
    choice: {
      id: 'musical-instruments',
      prompt: 'Choose three musical instruments',
      pick: 3,
      deferrable: false,
      options: withToolGrant(PHB_MUSICAL_INSTRUMENTS),
    },
  },
  {
    id: 'bard-spellcasting',
    name: 'Spellcasting',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Charisma is your spellcasting ability. You know bard cantrips and bard spells as shown on the Bard table, chosen from the bard list among levels for which you have slots. You can cast a bard spell you know as a ritual if it has the ritual tag. When you gain a Bard level you may replace one bard spell you know with another from the bard list. 2014 has no general cantrip replacement; additional cantrips come only from the Bard table.',
  },
  {
    id: 'bard-bardic-inspiration',
    name: 'Bardic Inspiration',
    level: 1,
    source: 'class',
    grant: 'automatic',
    resourceIds: [BARD_BARDIC_INSPIRATION_ID],
    description:
      'Bonus action. Choose one creature other than yourself within 60 feet of you who can hear you. That creature gains one Bardic Inspiration die. Once within the next 10 minutes, the creature can roll the die and add the number rolled to one ability check, attack roll, or saving throw it makes. The creature can wait until after it rolls the d20 before deciding to use the Bardic Inspiration die, but must decide before the GM says whether the roll succeeds or fails. A creature can have only one Bardic Inspiration die at a time. You can use this a number of times equal to your Charisma modifier (minimum of once). You regain all expended uses when you finish a long rest, or a short rest from 5th level (Font of Inspiration). The die begins as a d6 and grows at 5th, 10th, and 15th.',
    mechanics: [
      { mechanicId: 'bardic-inspiration-die', params: { dieByMinLevel: BARDIC_INSPIRATION_DIE_BY_MIN_LEVEL } },
    ],
  },
  {
    id: 'bard-jack-of-all-trades',
    name: 'Jack of All Trades',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'You can add half your proficiency bonus, rounded down, to any ability check you make that doesn’t already include your proficiency bonus. The Character tab shows this on untrained skills.',
    mechanics: [{ mechanicId: 'skill-check-bonus', params: { when: 'not-proficient', amount: 'half-proficiency' } }],
  },
  {
    id: 'bard-song-of-rest',
    name: 'Song of Rest',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'You can use soothing music or oration to help revitalize your wounded allies during a short rest. If you or any friendly creatures who can hear your performance regain hit points at the end of the short rest by spending one or more Hit Dice, each of those creatures regains an extra 1d6 hit points. The extra die becomes a d8 at 9th, a d10 at 13th, and a d12 at 17th. The app does not add the hit points.',
    mechanics: [{ mechanicId: 'song-of-rest-die', params: { dieByMinLevel: SONG_OF_REST_DIE_BY_MIN_LEVEL } }],
  },
  {
    id: 'bard-expertise',
    name: 'Expertise',
    level: 3,
    source: 'class',
    grant: 'choice',
    description:
      'Choose two of your skill proficiencies. Your proficiency bonus is doubled for any ability check you make that uses either of the chosen proficiencies. Choose two more at 10th level. Tick the skills on the Character tab so they are eligible.',
    choice: {
      id: 'expertise',
      prompt: 'Choose Expertise',
      pick: 2,
      pickByMinLevel: BARD_EXPERTISE_PICK_BY_MIN_LEVEL,
      deferrable: false,
      options: EXPERTISE_OPTIONS,
    },
  },
  {
    id: 'bard-college',
    name: 'Bard College',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'You delve into the advanced techniques of a bard college. Choose College of Valor or College of Lore.',
  },
  {
    id: 'bard-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'bard-font-of-inspiration',
    name: 'Font of Inspiration',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description:
      'You regain all of your expended uses of Bardic Inspiration when you finish a short or long rest.',
  },
  {
    id: 'bard-countercharm',
    name: 'Countercharm',
    level: 6,
    source: 'class',
    grant: 'automatic',
    description:
      'Action. Until the end of your next turn, you and any friendly creatures within 30 feet of you have advantage on saving throws against being frightened or charmed. A creature must be able to hear you to gain this benefit. The performance ends early if you are incapacitated or silenced or if you voluntarily end it (no action required). The app does not apply the advantage.',
  },
  {
    id: 'bard-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'bard-magical-secrets-10',
    name: 'Magical Secrets',
    level: 10,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose two spells from any class, including this one. A spell you choose must be of a level you can cast, as shown on the Bard table, or a cantrip. The chosen spells count as bard spells for you and are included in the number in the Spells Known column of the Bard table. You learn two additional Magical Secrets at 14th level and again at 20th level. The 20th-level pair is additional known spells (the class table does not increase at 20th).',
    mechanics: [{ mechanicId: 'magical-secrets', params: { count: 2, countsTowardKnownTable: true } }],
  },
  {
    id: 'bard-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'bard-magical-secrets-14',
    name: 'Magical Secrets',
    level: 14,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'bard-magical-secrets-10',
    description: 'You learn two additional spells from any class. They count as bard spells for you.',
    mechanics: [{ mechanicId: 'magical-secrets', params: { count: 2, countsTowardKnownTable: true } }],
  },
  {
    id: 'bard-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'bard-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'bard-magical-secrets-20',
    name: 'Magical Secrets',
    level: 20,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'bard-magical-secrets-10',
    description:
      'You learn two additional spells from any class. The Bard table does not increase at 20th, so these two spells are additional known spells as the feature text states.',
    mechanics: [{ mechanicId: 'magical-secrets', params: { count: 2, countsTowardKnownTable: false } }],
  },
  {
    id: 'bard-superior-inspiration',
    name: 'Superior Inspiration',
    level: 20,
    source: 'class',
    grant: 'automatic',
    description:
      'When you roll initiative and have no uses of Bardic Inspiration left, you regain one use. Restore a use on Combat or Features if this happens; the app does not watch initiative.',
  },
]

const VALOR_FEATURES: FeatureDefinition[] = [
  {
    id: 'bard-valor-bonus-proficiencies',
    name: 'Bonus Proficiencies',
    level: 3,
    source: 'subclass',
    subclassId: 'bard-valor',
    grant: 'automatic',
    description: 'You gain proficiency with medium armour, shields, and martial weapons.',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['medium'] } },
      { mechanicId: 'grant-proficiency', params: { proficiencies: ['shields', 'martial-weapons'] } },
    ],
  },
  {
    id: 'bard-valor-combat-inspiration',
    name: 'Combat Inspiration',
    level: 3,
    source: 'subclass',
    subclassId: 'bard-valor',
    grant: 'automatic',
    description:
      'A creature that has a Bardic Inspiration die from you can roll that die and add the number rolled to a weapon damage roll it just made. Alternatively, when an attack roll is made against the creature, it can use its reaction to roll the Bardic Inspiration die and add the number rolled to its AC against that attack, after seeing the roll but before knowing whether it hits or misses. The app does not add the die.',
  },
  {
    id: 'bard-valor-extra-attack',
    name: 'Extra Attack',
    level: 6,
    source: 'subclass',
    subclassId: 'bard-valor',
    grant: 'automatic',
    description: 'You can attack twice, instead of once, whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack' }],
  },
  {
    id: 'bard-valor-battle-magic',
    name: 'Battle Magic',
    level: 14,
    source: 'subclass',
    subclassId: 'bard-valor',
    grant: 'automatic',
    description:
      'When you use your action to cast a bard spell, you can make one weapon attack as a bonus action. The app does not make the attack.',
  },
]

export const VALOR_2014: SubclassEngineDefinition = {
  id: 'bard-valor',
  classId: 'bard',
  name: 'College of Valor',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: VALOR_FEATURES,
  resources: [],
}

const BARD_RESOURCES: ResourceDefinition[] = [
  {
    id: BARD_BARDIC_INSPIRATION_ID,
    name: 'Bardic Inspiration',
    minLevel: 1,
    maxLevel: 4,
    grantedByFeatureId: 'bard-bardic-inspiration',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'ability-mod', ability: 'cha', min: 1 },
  },
  {
    id: BARD_BARDIC_INSPIRATION_ID,
    name: 'Bardic Inspiration',
    minLevel: 5,
    grantedByFeatureId: 'bard-bardic-inspiration',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'ability-mod', ability: 'cha', min: 1 },
  },
]

export const BARD_2014: ClassEngineDefinition = {
  id: 'bard',
  name: 'Bard',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['dex', 'cha'],
  subclassLevel: 3,
  subclassChoicePrompt: 'Choose a Bard College',
  implemented: true,
  origin: 'production',
  spellcasting: {
    ability: 'cha',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    knownChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'bard',
    cantrips: 'table',
    ritual: 'known',
    replaceCantripOnLevelUp: false,
  },
  resources: BARD_RESOURCES,
  features: BARD_FEATURES,
  subclasses: [LORE_2014, VALOR_2014],
  progression: completeProgression([
    { level: 1, featureIds: ['bard-proficiencies', 'bard-class-skills', 'bard-instruments', 'bard-spellcasting', 'bard-bardic-inspiration'], cantripsKnown: 2, spellsKnown: 4 },
    { level: 2, featureIds: ['bard-jack-of-all-trades', 'bard-song-of-rest'], spellsKnown: 5 },
    { level: 3, featureIds: ['bard-expertise', 'bard-college'], spellsKnown: 6 },
    { level: 4, featureIds: ['bard-asi-4'], events: ['asi'], cantripsKnown: 3, spellsKnown: 7 },
    { level: 5, featureIds: ['bard-font-of-inspiration'], spellsKnown: 8 },
    { level: 6, featureIds: ['bard-countercharm'], spellsKnown: 9 },
    { level: 7, spellsKnown: 10 },
    { level: 8, featureIds: ['bard-asi-8'], events: ['asi'], spellsKnown: 11 },
    { level: 9, spellsKnown: 12 },
    { level: 10, featureIds: ['bard-magical-secrets-10'], cantripsKnown: 4, spellsKnown: 14 },
    { level: 11, spellsKnown: 15 },
    { level: 12, featureIds: ['bard-asi-12'], events: ['asi'] },
    { level: 13, spellsKnown: 16 },
    { level: 14, featureIds: ['bard-magical-secrets-14'], spellsKnown: 18 },
    { level: 15, spellsKnown: 19 },
    { level: 16, featureIds: ['bard-asi-16'], events: ['asi'] },
    { level: 17, spellsKnown: 20 },
    { level: 18, spellsKnown: 22 },
    { level: 19, featureIds: ['bard-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['bard-magical-secrets-20', 'bard-superior-inspiration'] },
  ]),
  notes:
    'Production 2014 Bard. College of Valor is implemented. College of Lore is named only. Known full caster. Magical Secrets at 10/14/20 from any class list. Font of Inspiration flips Bardic Inspiration recharge at 5th.',
}
