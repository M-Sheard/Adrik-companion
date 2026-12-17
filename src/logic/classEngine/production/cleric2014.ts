/**
 * Production 2014 PHB Cleric + Light Domain for the class engine.
 *
 * Not wired to live UI. Resource ids are engine-owned and must not be the
 * dedicated live `channel-divinity` / `warding-flare` keys.
 */

import { LIGHT_DOMAIN_UNLOCKS } from '../../../data/spellLibrary.ts'
import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import type {
  ClassEngineDefinition,
  FeatureDefinition,
  ResourceDefinition,
  SubclassEngineDefinition,
} from '../types.ts'

export const CLERIC_CHANNEL_DIVINITY_ID = 'cleric-channel-divinity' as const
export const CLERIC_LIGHT_WARDING_FLARE_ID = 'cleric-light-warding-flare' as const

export const DESTROY_UNDEAD_CR_BY_MIN_LEVEL: Record<number, string> = {
  5: '1/2',
  8: '1',
  11: '2',
  14: '3',
  17: '4',
}

/** 2014 Destroy Undead CR at a Cleric level. Null before the feature exists. */
export function destroyUndeadCrAt(classLevel: number): string | null {
  const level = Math.max(0, Math.floor(classLevel) || 0)
  if (level >= 17) return '4'
  if (level >= 14) return '3'
  if (level >= 11) return '2'
  if (level >= 8) return '1'
  if (level >= 5) return '1/2'
  return null
}

const PHB_2014_DOMAINS: { id: string; name: string }[] = [
  { id: 'cleric-knowledge', name: 'Knowledge Domain' },
  { id: 'cleric-life', name: 'Life Domain' },
  { id: 'cleric-light', name: 'Light Domain' },
  { id: 'cleric-nature', name: 'Nature Domain' },
  { id: 'cleric-tempest', name: 'Tempest Domain' },
  { id: 'cleric-trickery', name: 'Trickery Domain' },
  { id: 'cleric-war', name: 'War Domain' },
]

function unimplementedDomain(id: string, name: string): SubclassEngineDefinition {
  return {
    id,
    classId: 'cleric',
    name,
    ruleset: RULESET_2014_5E,
    implemented: false,
    features: [],
    resources: [],
  }
}

const CLERIC_FEATURES: FeatureDefinition[] = [
  {
    id: 'cleric-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Light and medium armour, shields, and simple weapons. Saving throws: Wisdom and Charisma. Skills remain on the character sheet (choose two from History, Insight, Medicine, Persuasion, and Religion).',
    mechanics: [
      { mechanicId: 'grant-armor-training', params: { kinds: ['light', 'medium'] } },
      { mechanicId: 'grant-proficiency', params: { proficiencies: ['shields', 'simple-weapons'] } },
    ],
  },
  {
    id: 'cleric-spellcasting',
    name: 'Spellcasting',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Wisdom is the spellcasting ability. Prepare a number of cleric spells equal to Wisdom modifier + Cleric level (minimum 1), choosing from the cleric list among levels for which you have slots. You can replace the entire prepared list when you finish a long rest. Rituals require the spell to be prepared. Cantrips are known separately and are not prepared. When you gain a Cleric level you may replace one ordinary known Cleric cantrip.',
  },
  {
    id: 'cleric-divine-domain',
    name: 'Divine Domain',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Choose a Divine Domain. Domain spells are always prepared and do not count against the prepared limit. Only Light Domain is automated in this production definition; other PHB domains can be stored but grant no engine features yet.',
  },
  {
    id: 'cleric-channel-divinity',
    name: 'Channel Divinity',
    level: 2,
    source: 'class',
    grant: 'automatic',
    resourceIds: [CLERIC_CHANNEL_DIVINITY_ID],
    description:
      'Channel divine energy. One use at 2nd level, two at 6th, three at 18th. All uses return when you finish a short or long rest. Options include Turn Undead and any Channel Divinity options from your domain.',
  },
  {
    id: 'cleric-turn-undead',
    name: 'Channel Divinity: Turn Undead',
    level: 2,
    source: 'class',
    grant: 'automatic',
    description:
      'Action. Each undead that can see or hear you within 30 feet must make a Wisdom saving throw. On a failure it is turned for 1 minute or until it takes damage. A turned creature must spend its turns trying to move as far away from you as it can, cannot willingly move to a space within 30 feet of you, and cannot take reactions.',
  },
  {
    id: 'cleric-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'cleric-destroy-undead',
    name: 'Destroy Undead',
    level: 5,
    source: 'class',
    grant: 'automatic',
    description:
      'When an undead fails its saving throw against Turn Undead, it is instantly destroyed if its challenge rating is at or below the threshold for your Cleric level (CR 1/2 at 5th, 1 at 8th, 2 at 11th, 3 at 14th, 4 at 17th).',
    mechanics: [{ mechanicId: 'destroy-undead', params: { crByMinLevel: DESTROY_UNDEAD_CR_BY_MIN_LEVEL } }],
  },
  {
    id: 'cleric-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'cleric-destroy-undead-8',
    name: 'Destroy Undead',
    level: 8,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'cleric-destroy-undead',
    description: 'Turned undead of CR 1 or lower are destroyed.',
  },
  {
    id: 'cleric-divine-intervention',
    name: 'Divine Intervention',
    level: 10,
    source: 'class',
    grant: 'automatic',
    description:
      'Action. Describe the assistance you seek. Roll percentile dice; if you roll a number equal to or lower than your Cleric level, your deity intervenes. On a success you cannot use this feature again for 7 days; otherwise you can use it again after a long rest. The engine records the chance; it does not roll.',
    mechanics: [{ mechanicId: 'divine-intervention', params: { mode: 'percent-class-level' } }],
  },
  {
    id: 'cleric-destroy-undead-11',
    name: 'Destroy Undead',
    level: 11,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'cleric-destroy-undead',
    description: 'Turned undead of CR 2 or lower are destroyed.',
  },
  {
    id: 'cleric-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'cleric-destroy-undead-14',
    name: 'Destroy Undead',
    level: 14,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'cleric-destroy-undead',
    description: 'Turned undead of CR 3 or lower are destroyed.',
  },
  {
    id: 'cleric-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'cleric-destroy-undead-17',
    name: 'Destroy Undead',
    level: 17,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'cleric-destroy-undead',
    description: 'Turned undead of CR 4 or lower are destroyed.',
  },
  {
    id: 'cleric-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'cleric-divine-intervention-20',
    name: 'Divine Intervention',
    level: 20,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'cleric-divine-intervention',
    description: 'Your call for intervention succeeds automatically. You cannot use this feature again for 7 days.',
    mechanics: [{ mechanicId: 'divine-intervention', params: { mode: 'automatic' } }],
  },
]

const LIGHT_FEATURES: FeatureDefinition[] = [
  {
    id: 'cleric-light-bonus-cantrip',
    name: 'Bonus Cantrip',
    level: 1,
    source: 'subclass',
    subclassId: 'cleric-light',
    grant: 'automatic',
    description: 'You know the light cantrip. It does not count against the number of cleric cantrips you know.',
    grantedCantrips: [{ spellId: 'light', minClassLevel: 1 }],
  },
  {
    id: 'cleric-light-domain-spells',
    name: 'Light Domain Spells',
    level: 1,
    source: 'subclass',
    subclassId: 'cleric-light',
    grant: 'automatic',
    description:
      'Burning Hands and Faerie Fire (1st), Flaming Sphere and Scorching Ray (3rd), Daylight and Fireball (5th), Guardian of Faith and Wall of Fire (7th), Flame Strike and Scrying (9th) are always prepared and do not count against your prepared-spell limit.',
    alwaysPreparedSpells: LIGHT_DOMAIN_UNLOCKS.map((row) => ({
      spellId: row.id,
      minClassLevel: row.minLevel,
    })),
  },
  {
    id: 'cleric-light-warding-flare',
    name: 'Warding Flare',
    level: 1,
    source: 'subclass',
    subclassId: 'cleric-light',
    grant: 'automatic',
    resourceIds: [CLERIC_LIGHT_WARDING_FLARE_ID],
    description:
      'Reaction. When you are attacked by a creature you can see within 30 feet, impose disadvantage on the attack roll. You can use this a number of times equal to your Wisdom modifier (minimum once). All uses return when you finish a long rest.',
  },
  {
    id: 'cleric-light-radiance',
    name: 'Channel Divinity: Radiance of the Dawn',
    level: 2,
    source: 'subclass',
    subclassId: 'cleric-light',
    grant: 'automatic',
    description:
      'Action. Magical darkness within 30 feet of you is dispelled. Each hostile creature within 30 feet must make a Constitution saving throw. It takes radiant damage equal to 2d10 + your Cleric level on a failed save, or half as much on a success. A creature with total cover is not affected. Spending Channel Divinity is separate from opening this description.',
  },
  {
    id: 'cleric-light-improved-flare',
    name: 'Improved Flare',
    level: 6,
    source: 'subclass',
    subclassId: 'cleric-light',
    grant: 'improvement',
    improvesFeatureId: 'cleric-light-warding-flare',
    description:
      'You can also use Warding Flare when a creature that you can see within 30 feet of you attacks a creature other than you.',
  },
  {
    id: 'cleric-light-potent-spellcasting',
    name: 'Potent Spellcasting',
    level: 8,
    source: 'subclass',
    subclassId: 'cleric-light',
    grant: 'automatic',
    description: 'Add your Wisdom modifier to the damage you deal with any cleric cantrip.',
    mechanics: [{ mechanicId: 'cantrip-damage-ability-mod', params: { ability: 'wis' } }],
  },
  {
    id: 'cleric-light-corona',
    name: 'Corona of Light',
    level: 17,
    source: 'subclass',
    subclassId: 'cleric-light',
    grant: 'automatic',
    description:
      'Action. Activate sunlight in a 60-foot radius (bright) plus 30 feet of dim light, lasting 1 minute or until you dismiss it (action). Enemies in the bright light have disadvantage on saving throws against spells that deal fire or radiant damage.',
  },
]

const LIGHT_RESOURCES: ResourceDefinition[] = [
  {
    id: CLERIC_LIGHT_WARDING_FLARE_ID,
    name: 'Warding Flare',
    minLevel: 1,
    subclassId: 'cleric-light',
    grantedByFeatureId: 'cleric-light-warding-flare',
    recharge: { short: 'none', long: 'all' },
    max: { kind: 'ability-mod', ability: 'wis', min: 1 },
  },
]

export const LIGHT_DOMAIN_2014: SubclassEngineDefinition = {
  id: 'cleric-light',
  classId: 'cleric',
  name: 'Light Domain',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: LIGHT_FEATURES,
  resources: LIGHT_RESOURCES,
}

const CLERIC_RESOURCES: ResourceDefinition[] = [
  {
    id: CLERIC_CHANNEL_DIVINITY_ID,
    name: 'Channel Divinity',
    minLevel: 2,
    grantedByFeatureId: 'cleric-channel-divinity',
    recharge: { short: 'all', long: 'all' },
    max: { kind: 'table', column: CLERIC_CHANNEL_DIVINITY_ID },
  },
]

export const CLERIC_2014: ClassEngineDefinition = {
  id: 'cleric',
  name: 'Cleric',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 1,
  subclassChoicePrompt: 'Choose a Divine Domain',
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
    listId: 'cleric',
    cantrips: 'table',
    ritual: 'prepared',
    replaceCantripOnLevelUp: true,
  },
  resources: CLERIC_RESOURCES,
  features: CLERIC_FEATURES,
  subclasses: PHB_2014_DOMAINS.map((row) =>
    row.id === 'cleric-light' ? LIGHT_DOMAIN_2014 : unimplementedDomain(row.id, row.name),
  ),
  progression: completeProgression([
    {
      level: 1,
      featureIds: ['cleric-proficiencies', 'cleric-spellcasting', 'cleric-divine-domain'],
      cantripsKnown: 3,
    },
    {
      level: 2,
      featureIds: ['cleric-channel-divinity', 'cleric-turn-undead'],
      resourceValues: { [CLERIC_CHANNEL_DIVINITY_ID]: 1 },
    },
    { level: 4, featureIds: ['cleric-asi-4'], events: ['asi'], cantripsKnown: 4 },
    { level: 5, featureIds: ['cleric-destroy-undead'] },
    {
      level: 6,
      featureIds: [],
      resourceValues: { [CLERIC_CHANNEL_DIVINITY_ID]: 2 },
    },
    { level: 8, featureIds: ['cleric-asi-8', 'cleric-destroy-undead-8'], events: ['asi'] },
    { level: 10, featureIds: ['cleric-divine-intervention'], cantripsKnown: 5 },
    { level: 11, featureIds: ['cleric-destroy-undead-11'] },
    { level: 12, featureIds: ['cleric-asi-12'], events: ['asi'] },
    { level: 14, featureIds: ['cleric-destroy-undead-14'] },
    { level: 16, featureIds: ['cleric-asi-16'], events: ['asi'] },
    { level: 17, featureIds: ['cleric-destroy-undead-17'] },
    { level: 18, resourceValues: { [CLERIC_CHANNEL_DIVINITY_ID]: 3 } },
    { level: 19, featureIds: ['cleric-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['cleric-divine-intervention-20'] },
  ]),
  notes:
    'Production 2014 Cleric. Light Domain is implemented. Other PHB domains are named only. Wired to live UI through resolveClassAutomation. Channel Divinity and Warding Flare usage live in classResourceUsage, not dedicated Adrik fields. Ordinary cantrips may be replaced one-for-one when gaining a Cleric level.',
}
