/**
 * Production 2014 PHB Paladin + Oath of Devotion for the class engine.
 *
 * Oath of the Ancients and Oath of Vengeance can be stored. They grant no
 * automated features. Divine Smite damage, aura effects, and Channel Divinity
 * combat resolution are displayed, not executed.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { paladinFightingStyles2014 } from './fightingStyles2014.ts'
import type {
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const PALADIN_DIVINE_SENSE_ID = 'paladin-divine-sense' as const
export const PALADIN_LAY_ON_HANDS_ID = 'paladin-lay-on-hands' as const
export const PALADIN_CHANNEL_DIVINITY_ID = 'paladin-channel-divinity' as const
export const PALADIN_CLEANSING_TOUCH_ID = 'paladin-cleansing-touch' as const
export const PALADIN_HOLY_NIMBUS_ID = 'paladin-devotion-holy-nimbus' as const

export const DEVOTION_OATH_UNLOCKS: { id: string; minLevel: number }[] = [
  { id: 'protection-from-evil-and-good', minLevel: 3 },
  { id: 'sanctuary', minLevel: 3 },
  { id: 'lesser-restoration', minLevel: 5 },
  { id: 'zone-of-truth', minLevel: 5 },
  { id: 'beacon-of-hope', minLevel: 9 },
  { id: 'dispel-magic', minLevel: 9 },
  { id: 'freedom-of-movement', minLevel: 13 },
  { id: 'guardian-of-faith', minLevel: 13 },
  { id: 'commune', minLevel: 17 },
  { id: 'flame-strike', minLevel: 17 },
]

export function paladinLayOnHandsAt(classLevel: number): number {
  return Math.max(0, Math.floor(classLevel) || 0) * 5
}

export function paladinDivineSenseAt(chaMod: number): number {
  return Math.max(0, 1 + chaMod)
}

function unimplementedOath(id: string, name: string): SubclassEngineDefinition {
  return {
    id,
    classId: 'paladin',
    name,
    ruleset: RULESET_2014_5E,
    implemented: false,
    features: [],
    resources: [],
  }
}

const PALADIN_FEATURES: FeatureDefinition[] = [
  {
    id: 'paladin-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'All armour, shields, simple weapons, and martial weapons. Saving throws: Wisdom and Charisma. Skills remain on the character sheet (choose two from Athletics, Insight, Intimidation, Medicine, Persuasion, and Religion).',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light', 'medium', 'heavy'] } },
      { mechanicId: 'grant-proficiency', params: { proficiencies: ['shields', 'simple-weapons', 'martial-weapons'] } },
    ],
  },
  {
    id: 'paladin-divine-sense',
    name: 'Divine Sense',
    level: 1,
    source: 'class',
    grant: 'automatic',
    resourceIds: [PALADIN_DIVINE_SENSE_ID],
    description:
      'Action. Until the end of your next turn, you know the location of any celestial, fiend, or undead within 60 feet of you that is not behind total cover. You know the type of any being whose presence you sense, but not its identity. You also detect any consecrated or desecrated place or object in the same radius. You can use this a number of times equal to 1 + your Charisma modifier. All uses return when you finish a long rest.',
  },
  {
    id: 'paladin-lay-on-hands',
    name: 'Lay on Hands',
    level: 1,
    source: 'class',
    grant: 'automatic',
    resourceIds: [PALADIN_LAY_ON_HANDS_ID],
    description:
      'Your blessed touch can heal wounds. You have a pool of healing power that replenishes when you finish a long rest. With that pool you can restore a total number of hit points equal to your Paladin level × 5. As an action, you touch a creature and draw power from the pool to restore a number of hit points to that creature, up to the maximum remaining in your pool. Alternatively, you can expend 5 hit points from your pool to cure the target of one disease or neutralize one poison affecting it. This feature has no effect on undead and constructs. Spend points here; apply the healing on the Combat tab.',
  },
  {
    id: 'paladin-fighting-style',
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
      options: paladinFightingStyles2014(),
    },
  },
  {
    id: 'paladin-spellcasting',
    name: 'Spellcasting',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'Charisma is your spellcasting ability. You prepare Paladin spells from the paladin list among levels for which you have slots. The number prepared is your Charisma modifier + half your Paladin level, rounded down (minimum 1). You can replace the entire prepared list when you finish a long rest. Paladins have no cantrips. Rituals are not part of this class.',
  },
  {
    id: 'paladin-divine-smite',
    name: 'Divine Smite',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'When you hit a creature with a melee weapon attack, you can expend one Paladin spell slot to deal radiant damage to the target, in addition to the weapon’s damage. The extra damage is 2d8 for a 1st-level slot, plus 1d8 for each slot level higher than 1st, to a maximum of 5d8. The damage increases by 1d8 if the target is an undead or a fiend, to a maximum of 6d8. Spend the slot on Combat or Spells; the app does not roll the smite.',
  },
  {
    id: 'paladin-divine-health',
    name: 'Divine Health',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description: 'The divine magic flowing through you makes you immune to disease. The app does not clear conditions.',
  },
  {
    id: 'paladin-sacred-oath',
    name: 'Sacred Oath',
    level: 3,
    source: 'class',
    grant: 'automatic',
    description:
      'You swear the oath that binds you as a paladin. Oath of Devotion is automated in this production definition; other PHB oaths can be stored but grant no engine features yet.',
  },
  {
    id: 'paladin-channel-divinity',
    name: 'Channel Divinity',
    level: 3,
    source: 'class',
    grant: 'automatic',
    resourceIds: [PALADIN_CHANNEL_DIVINITY_ID],
    description:
      'Your oath lets you channel divine energy to fuel magical effects. You have one use, which returns when you finish a short or long rest. Paladin Channel Divinity does not gain extra uses at higher levels. Devotion options are Sacred Weapon and Turn the Unholy.',
  },
  {
    id: 'paladin-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'paladin-extra-attack',
    name: 'Extra Attack',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description: 'You can attack twice, instead of once, whenever you take the Attack action on your turn.',
    mechanics: [{ mechanicId: 'extra-attack' }],
  },
  {
    id: 'paladin-aura-of-protection',
    name: 'Aura of Protection',
    level: 6,
    source: 'class',
    grant: 'automatic',
    description:
      'Whenever you or a friendly creature within 10 feet of you must make a saving throw, the creature gains a bonus equal to your Charisma modifier (minimum of +1). You must be conscious to grant this bonus. At 18th level the aura’s range becomes 30 feet. Add the bonus at the table; the app does not apply it automatically.',
  },
  {
    id: 'paladin-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'paladin-aura-of-courage',
    name: 'Aura of Courage',
    level: 10,
    source: 'class',
    grant: 'automatic',
    description:
      'You and friendly creatures within 10 feet of you can’t be frightened while you are conscious. At 18th level the aura’s range becomes 30 feet. The app does not clear conditions.',
  },
  {
    id: 'paladin-improved-divine-smite',
    name: 'Improved Divine Smite',
    level: 11,
    source: 'class',
    grant: 'automatic',
    description:
      'Whenever you hit a creature with a melee weapon, the creature takes an extra 1d8 radiant damage. If you also use Divine Smite with an attack, you add this damage to the extra damage of your Divine Smite. The app does not add this damage automatically.',
  },
  {
    id: 'paladin-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'paladin-cleansing-touch',
    name: 'Cleansing Touch',
    level: 14,
    source: 'class',
    grant: 'automatic',
    resourceIds: [PALADIN_CLEANSING_TOUCH_ID],
    description:
      'Action. End one spell on yourself or on one willing creature that you touch. You can use this a number of times equal to your Charisma modifier (minimum of once). You regain all expended uses when you finish a long rest. The app does not remove spells for you.',
  },
  {
    id: 'paladin-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'paladin-aura-improvements',
    name: 'Aura improvements',
    level: 18,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'paladin-aura-of-protection',
    description: 'The range of your Aura of Protection becomes 30 feet.',
  },
  {
    id: 'paladin-aura-courage-18',
    name: 'Aura of Courage',
    level: 18,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'paladin-aura-of-courage',
    description: 'The range of your Aura of Courage becomes 30 feet.',
  },
  {
    id: 'paladin-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
]

const DEVOTION_FEATURES: FeatureDefinition[] = [
  {
    id: 'paladin-devotion-oath-spells',
    name: 'Oath Spells',
    level: 3,
    source: 'subclass',
    subclassId: 'paladin-devotion',
    grant: 'automatic',
    description:
      'Protection from Evil and Good and Sanctuary (3rd), Lesser Restoration and Zone of Truth (5th), Beacon of Hope and Dispel Magic (9th), Freedom of Movement and Guardian of Faith (13th), Commune and Flame Strike (17th) are always prepared and do not count against your prepared-spell limit.',
    alwaysPreparedSpells: DEVOTION_OATH_UNLOCKS.map((row) => ({
      spellId: row.id,
      minClassLevel: row.minLevel,
    })),
  },
  {
    id: 'paladin-devotion-channel-sacred-weapon',
    name: 'Channel Divinity: Sacred Weapon',
    level: 3,
    source: 'subclass',
    subclassId: 'paladin-devotion',
    grant: 'automatic',
    description:
      'Action. Imbue one weapon you hold with positive energy for 1 minute. You add your Charisma modifier to attack rolls made with that weapon (minimum of +1). The weapon also emits bright light in a 20-foot radius and dim light 20 feet beyond that. If the weapon is not already magical, it becomes magical for the duration. You can end this effect on your turn as part of any other action. If you are no longer holding or carrying this weapon, or if you fall unconscious, this effect ends. Spending Channel Divinity is separate from opening this description.',
  },
  {
    id: 'paladin-devotion-channel-turn-the-unholy',
    name: 'Channel Divinity: Turn the Unholy',
    level: 3,
    source: 'subclass',
    subclassId: 'paladin-devotion',
    grant: 'automatic',
    description:
      'Action. Each fiend or undead that can see or hear you within 30 feet of you must make a Wisdom saving throw. If the creature fails, it is turned for 1 minute or until it takes damage. A turned creature must spend its turns trying to move as far away from you as it can, can’t willingly move to a space within 30 feet of you, and can’t take reactions. Spending Channel Divinity is separate from opening this description.',
  },
  {
    id: 'paladin-devotion-aura-of-devotion',
    name: 'Aura of Devotion',
    level: 7,
    source: 'subclass',
    subclassId: 'paladin-devotion',
    grant: 'automatic',
    description:
      'You and friendly creatures within 10 feet of you can’t be charmed while you are conscious. At 18th level the aura’s range becomes 30 feet. The app does not clear conditions.',
  },
  {
    id: 'paladin-devotion-aura-18',
    name: 'Aura of Devotion',
    level: 18,
    source: 'subclass',
    subclassId: 'paladin-devotion',
    grant: 'improvement',
    improvesFeatureId: 'paladin-devotion-aura-of-devotion',
    description: 'The range of your Aura of Devotion becomes 30 feet.',
  },
  {
    id: 'paladin-devotion-purity-of-spirit',
    name: 'Purity of Spirit',
    level: 15,
    source: 'subclass',
    subclassId: 'paladin-devotion',
    grant: 'automatic',
    description: 'You are always under the effects of a protection from evil and good spell.',
  },
  {
    id: 'paladin-devotion-holy-nimbus',
    name: 'Holy Nimbus',
    level: 20,
    source: 'subclass',
    subclassId: 'paladin-devotion',
    grant: 'automatic',
    resourceIds: [PALADIN_HOLY_NIMBUS_ID],
    description:
      'Action. For 1 minute, bright sunlight shines from you in a 30-foot radius, and dim light shines 30 feet beyond that. Whenever an enemy creature starts its turn in the bright light, the creature takes 10 radiant damage. In addition, for the duration, you have advantage on saving throws against spells cast by fiends or undead. Once you use this feature, you can’t use it again until you finish a long rest. The app does not apply the damage or advantage.',
  },
]

const DEVOTION_RESOURCES: ResourceDefinition[] = [
  {
    id: PALADIN_HOLY_NIMBUS_ID,
    name: 'Holy Nimbus',
    minLevel: 20,
    subclassId: 'paladin-devotion',
    grantedByFeatureId: 'paladin-devotion-holy-nimbus',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'fixed', value: 1 },
  },
]

export const DEVOTION_2014: SubclassEngineDefinition = {
  id: 'paladin-devotion',
  classId: 'paladin',
  name: 'Oath of Devotion',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: DEVOTION_FEATURES,
  resources: DEVOTION_RESOURCES,
}

const PALADIN_RESOURCES: ResourceDefinition[] = [
  {
    id: PALADIN_DIVINE_SENSE_ID,
    name: 'Divine Sense',
    minLevel: 1,
    grantedByFeatureId: 'paladin-divine-sense',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'ability-mod', ability: 'cha', bonus: 1, min: 0 },
  },
  {
    id: PALADIN_LAY_ON_HANDS_ID,
    name: 'Lay on Hands',
    minLevel: 1,
    grantedByFeatureId: 'paladin-lay-on-hands',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'class-level-times', multiplier: 5 },
    presentation: 'pool',
  },
  {
    id: PALADIN_CHANNEL_DIVINITY_ID,
    name: 'Channel Divinity',
    minLevel: 3,
    grantedByFeatureId: 'paladin-channel-divinity',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'fixed', value: 1 },
  },
  {
    id: PALADIN_CLEANSING_TOUCH_ID,
    name: 'Cleansing Touch',
    minLevel: 14,
    grantedByFeatureId: 'paladin-cleansing-touch',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'ability-mod', ability: 'cha', min: 1 },
  },
]

export const PALADIN_2014: ClassEngineDefinition = {
  id: 'paladin',
  name: 'Paladin',
  ruleset: RULESET_2014_5E,
  hitDie: 10,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 3,
  subclassChoicePrompt: 'Choose a Sacred Oath',
  implemented: true,
  origin: 'production',
  spellcasting: {
    ability: 'cha',
    slotProgression: 'half',
    slotTableId: 'half-caster-2014',
    collection: { kind: 'class-list' },
    preparation: {
      kind: 'ability-plus-level',
      ability: 'cha',
      level: { kind: 'class-level-halved', round: 'down' },
      minimum: 1,
    },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'paladin',
    cantrips: 'none',
    ritual: 'none',
  },
  resources: PALADIN_RESOURCES,
  features: PALADIN_FEATURES,
  subclasses: [
    DEVOTION_2014,
    unimplementedOath('paladin-ancients', 'Oath of the Ancients'),
    unimplementedOath('paladin-vengeance', 'Oath of Vengeance'),
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['paladin-proficiencies', 'paladin-divine-sense', 'paladin-lay-on-hands'] },
    { level: 2, featureIds: ['paladin-fighting-style', 'paladin-spellcasting', 'paladin-divine-smite'] },
    { level: 3, featureIds: ['paladin-divine-health', 'paladin-sacred-oath', 'paladin-channel-divinity'] },
    { level: 4, featureIds: ['paladin-asi-4'], events: ['asi'] },
    { level: 5, featureIds: ['paladin-extra-attack'] },
    { level: 6, featureIds: ['paladin-aura-of-protection'] },
    { level: 8, featureIds: ['paladin-asi-8'], events: ['asi'] },
    { level: 10, featureIds: ['paladin-aura-of-courage'] },
    { level: 11, featureIds: ['paladin-improved-divine-smite'] },
    { level: 12, featureIds: ['paladin-asi-12'], events: ['asi'] },
    { level: 14, featureIds: ['paladin-cleansing-touch'] },
    { level: 16, featureIds: ['paladin-asi-16'], events: ['asi'] },
    { level: 18, featureIds: ['paladin-aura-improvements', 'paladin-aura-courage-18'] },
    { level: 19, featureIds: ['paladin-asi-19'], events: ['asi'] },
  ]),
  notes:
    'Production 2014 Paladin. Oath of Devotion is implemented. Ancients and Vengeance are named only. Half-caster slots from 2nd. 2014 preparation is replace-all after a long rest. Lay on Hands and Channel Divinity usage live in classResourceUsage.',
}
