/**
 * Production 2014 PHB Sorcerer, Draconic Bloodline, and Wild Magic.
 *
 * Font of Magic converts points and slots. Metamagic is a required growing
 * choice. Combat rolls and Wild Magic Surge table results stay player-facing.
 */

import { RULESET_2014_5E } from '../../../types.ts'
import { completeProgression } from '../definition.ts'
import { SORCERER_SORCERY_POINTS_ID } from '../sorcererFont.ts'
import type {
  ChoiceOption,
  ClassEngineDefinition,
  FeatureDefinition,
  SubclassEngineDefinition,
} from '../types.ts'
import { skillChoiceOptions } from './skillChoices.ts'

export { SORCERER_SORCERY_POINTS_ID }

export const SORCERER_TIDES_ID = 'sorcerer-tides-of-chaos' as const
export const SORCERER_WILD_SURGE_ID = 'sorcerer-wild-surge' as const

export const SORCERER_CLASS_SKILL_IDS = [
  'arcana',
  'deception',
  'insight',
  'intimidation',
  'persuasion',
  'religion',
] as const

export const SORCERER_SPELLS_KNOWN_BY_LEVEL: Record<number, number> = {
  1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 10: 11,
  11: 12, 12: 12, 13: 13, 14: 13, 15: 14, 16: 14, 17: 15, 18: 15, 19: 15, 20: 15,
}

const METAMAGIC: ChoiceOption[] = [
  { id: 'careful', name: 'Careful Spell', description: 'Spend 1 sorcery point. Choose creatures up to your Charisma modifier (minimum 1). They automatically succeed on the save.' },
  { id: 'distant', name: 'Distant Spell', description: 'Spend 1 sorcery point. Double the range, or make a touch spell 30 feet.' },
  { id: 'empowered', name: 'Empowered Spell', description: 'Spend 1 sorcery point. Reroll a number of damage dice up to your Charisma modifier (minimum 1). You must use the new rolls. Can be combined with other Metamagic.' },
  { id: 'extended', name: 'Extended Spell', description: 'Spend 1 sorcery point. Double duration, to a maximum of 24 hours.' },
  { id: 'heightened', name: 'Heightened Spell', description: 'Spend 3 sorcery points. One target has disadvantage on its first save against the spell.' },
  { id: 'quickened', name: 'Quickened Spell', description: 'Spend 2 sorcery points. Cast a 1-action spell as a bonus action.' },
  { id: 'subtle', name: 'Subtle Spell', description: 'Spend 1 sorcery point. Cast without somatic or verbal components.' },
  { id: 'twinned', name: 'Twinned Spell', description: 'Spend sorcery points equal to the spell’s level (1 for cantrips). A spell that can target only one creature targets a second.' },
]

const DRAGON_ANCESTORS: ChoiceOption[] = [
  { id: 'black', name: 'Black (acid)' },
  { id: 'blue', name: 'Blue (lightning)' },
  { id: 'brass', name: 'Brass (fire)' },
  { id: 'bronze', name: 'Bronze (lightning)' },
  { id: 'copper', name: 'Copper (acid)' },
  { id: 'gold', name: 'Gold (fire)' },
  { id: 'green', name: 'Green (poison)' },
  { id: 'red', name: 'Red (fire)' },
  { id: 'silver', name: 'Silver (cold)' },
  { id: 'white', name: 'White (cold)' },
]

const SORCERER_FEATURES: FeatureDefinition[] = [
  {
    id: 'sorcerer-proficiencies',
    name: 'Proficiencies',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description: 'Daggers, darts, slings, quarterstaffs, light crossbows. Saving throws: Constitution and Charisma. No armour.',
    mechanics: [{ mechanicId: 'grant-proficiency', params: { proficiencies: ['daggers', 'darts', 'slings', 'quarterstaffs', 'light-crossbows', 'constitution-saving-throws', 'charisma-saving-throws'] } }],
  },
  {
    id: 'sorcerer-class-skills',
    name: 'Skills',
    level: 1,
    source: 'class',
    grant: 'choice',
    description: 'Choose two skills from Arcana, Deception, Insight, Intimidation, Persuasion, and Religion.',
    choice: {
      id: 'class-skills',
      prompt: 'Choose two Sorcerer skills',
      pick: 2,
      deferrable: false,
      options: skillChoiceOptions(SORCERER_CLASS_SKILL_IDS, 'two Sorcerer skill proficiencies'),
    },
  },
  {
    id: 'sorcerer-spellcasting',
    name: 'Spellcasting',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description:
      'Charisma is your spellcasting ability. You know sorcerer spells from the sorcerer list. You may replace one known sorcerer spell of 1st level or higher when you gain a Sorcerer level. Cantrips are known separately. 2014 has no general cantrip replacement; additional cantrips come only from the Sorcerer table. Rituals are not part of this class.',
  },
  {
    id: 'sorcerer-origin',
    name: 'Sorcerous Origin',
    level: 1,
    source: 'class',
    grant: 'automatic',
    description: 'Choose a Sorcerous Origin at 1st level.',
  },
  {
    id: 'sorcerer-font',
    name: 'Font of Magic',
    level: 2,
    source: 'class',
    grant: 'automatic',
    resourceIds: [SORCERER_SORCERY_POINTS_ID],
    description:
      'You have sorcery points equal to your Sorcerer level. Convert a 1st–5th-level slot into that many points, or spend 2/3/5/6/7 points to create an additional 1st–5th-level slot as a bonus action. Created slots sit beside the class table, vanish after a long rest, and can be converted back into points up to your Sorcery Point maximum. Flexible Casting is tracked; it does not cast the spell.',
  },
  {
    id: 'sorcerer-metamagic',
    name: 'Metamagic',
    level: 3,
    source: 'class',
    grant: 'choice',
    description: 'Choose two Metamagic options. You learn a third at 10th and a fourth at 17th. You can use one option on a spell unless the option says otherwise. Spend sorcery points here; apply the effect at the table.',
    choice: {
      id: 'metamagic',
      prompt: 'Choose Metamagic options',
      pick: 2,
      pickByMinLevel: { 3: 2, 10: 3, 17: 4 },
      deferrable: false,
      options: METAMAGIC,
    },
  },
  {
    id: 'sorcerer-asi-4',
    name: 'Ability Score Improvement',
    level: 4,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'sorcerer-asi-8',
    name: 'Ability Score Improvement',
    level: 8,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'sorcerer-asi-12',
    name: 'Ability Score Improvement',
    level: 12,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'sorcerer-asi-16',
    name: 'Ability Score Improvement',
    level: 16,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'sorcerer-asi-19',
    name: 'Ability Score Improvement',
    level: 19,
    source: 'class',
    grant: 'automatic',
    description: 'Increase one ability score by 2, or two ability scores by 1, to a maximum of 20.',
  },
  {
    id: 'sorcerer-sorcerous-restoration',
    name: 'Sorcerous Restoration',
    level: 20,
    source: 'class',
    grant: 'automatic',
    description: 'When you finish a short rest, you regain 4 expended sorcery points. Short Rest restores up to 4 spent points automatically.',
  },
]

export const DRACONIC_2014: SubclassEngineDefinition = {
  id: 'sorcerer-draconic',
  classId: 'sorcerer',
  name: 'Draconic Bloodline',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    {
      id: 'sorcerer-draconic-ancestor',
      name: 'Dragon Ancestor',
      level: 1,
      source: 'subclass',
      subclassId: 'sorcerer-draconic',
      grant: 'choice',
      description: 'Choose one type of dragon as your ancestor. You can speak, read, and write Draconic, and you have double proficiency on Charisma checks related to dragons. Record the language on the sheet.',
      choice: {
        id: 'dragon-ancestor',
        prompt: 'Choose your Dragon Ancestor',
        pick: 1,
        deferrable: false,
        options: DRAGON_ANCESTORS,
      },
    },
    {
      id: 'sorcerer-draconic-resilience',
      name: 'Draconic Resilience',
      level: 1,
      source: 'subclass',
      subclassId: 'sorcerer-draconic',
      grant: 'automatic',
      description:
        'Your hit point maximum increases by 1, and it increases by 1 again whenever you gain a Sorcerer level. When you are not wearing armour, your AC equals 13 + Dexterity modifier. Apply the HP and AC on the Character tab; the engine does not overwrite a manual AC override.',
      mechanics: [{ mechanicId: 'unarmoured-defence', params: { base: 13, ability: 'dex' } }],
    },
    {
      id: 'sorcerer-draconic-affinity',
      name: 'Elemental Affinity',
      level: 6,
      source: 'subclass',
      subclassId: 'sorcerer-draconic',
      grant: 'automatic',
      description:
        'When you cast a spell that deals damage of the type associated with your dragon ancestor, add your Charisma modifier to one damage roll. At the same time you can spend 1 sorcery point to gain resistance to that damage type for 1 hour. Add the damage at the table; spend the point here.',
    },
    {
      id: 'sorcerer-draconic-wings',
      name: 'Dragon Wings',
      level: 14,
      source: 'subclass',
      subclassId: 'sorcerer-draconic',
      grant: 'automatic',
      description: 'Bonus action. Sprout or dismiss dragon wings, giving a flying speed equal to your current speed unless you are wearing armour that is not made to accommodate them.',
    },
    {
      id: 'sorcerer-draconic-presence',
      name: 'Draconic Presence',
      level: 18,
      source: 'subclass',
      subclassId: 'sorcerer-draconic',
      grant: 'automatic',
      description:
        'Action, 5 sorcery points. Aura of awe or fear in a 60-foot radius for 1 minute (concentration). Each hostile creature that starts its turn there must succeed on a Wisdom save or be charmed (awe) or frightened (fear) until the aura ends. A success makes it immune for 24 hours. Spend the points here; resolve saves at the table.',
    },
  ],
  resources: [],
}

export const WILD_MAGIC_2014: SubclassEngineDefinition = {
  id: 'sorcerer-wild',
  classId: 'sorcerer',
  name: 'Wild Magic',
  ruleset: RULESET_2014_5E,
  implemented: true,
  features: [
    {
      id: 'sorcerer-wild-surge',
      name: 'Wild Magic Surge',
      level: 1,
      source: 'subclass',
      subclassId: 'sorcerer-wild',
      grant: 'automatic',
      resourceIds: [SORCERER_WILD_SURGE_ID],
      description:
        'Once per turn after you cast a sorcerer spell of 1st level or higher, the DM can have you roll a d20. On a 1, roll on the Wild Magic Surge table. This control records that a surge was rolled this turn. The table result is resolved at the table; the app does not roll it.',
    },
    {
      id: 'sorcerer-tides',
      name: 'Tides of Chaos',
      level: 1,
      source: 'subclass',
      subclassId: 'sorcerer-wild',
      grant: 'automatic',
      resourceIds: [SORCERER_TIDES_ID],
      description:
        'You can give yourself advantage on one attack roll, ability check, or saving throw. You regain the use when you finish a long rest. Immediately after you cast a sorcerer spell of 1st level or higher while this is expended, the DM can have you roll on the Wild Magic Surge table; you then regain Tides of Chaos. Restore the use here when the DM triggers that surge.',
    },
    {
      id: 'sorcerer-bend-luck',
      name: 'Bend Luck',
      level: 6,
      source: 'subclass',
      subclassId: 'sorcerer-wild',
      grant: 'automatic',
      description:
        'Reaction, 2 sorcery points, when a creature you can see makes an attack, check, or save. Roll 1d4 and add or subtract it from the number. Spend the points here; apply the 1d4 at the table.',
    },
    {
      id: 'sorcerer-controlled-chaos',
      name: 'Controlled Chaos',
      level: 14,
      source: 'subclass',
      subclassId: 'sorcerer-wild',
      grant: 'automatic',
      description: 'Whenever you roll on the Wild Magic Surge table, you roll twice and use either number.',
    },
    {
      id: 'sorcerer-spell-bombardment',
      name: 'Spell Bombardment',
      level: 18,
      source: 'subclass',
      subclassId: 'sorcerer-wild',
      grant: 'automatic',
      description:
        'Once per turn when you roll damage for a spell and roll the maximum on a die, you can roll an extra die of the same type and add it. Apply at the table.',
    },
  ],
  resources: [
    {
      id: SORCERER_TIDES_ID,
      name: 'Tides of Chaos',
      minLevel: 1,
      subclassId: 'sorcerer-wild',
      grantedByFeatureId: 'sorcerer-tides',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
    {
      id: SORCERER_WILD_SURGE_ID,
      name: 'Wild Magic Surge rolled this turn',
      minLevel: 1,
      subclassId: 'sorcerer-wild',
      grantedByFeatureId: 'sorcerer-wild-surge',
      recharge: { short: 'none', long: 'none' },
      max: { kind: 'fixed', value: 1 },
    },
  ],
}

export const SORCERER_2014: ClassEngineDefinition = {
  id: 'sorcerer',
  name: 'Sorcerer',
  ruleset: RULESET_2014_5E,
  hitDie: 6,
  savingThrows: ['con', 'cha'],
  subclassLevel: 1,
  subclassChoicePrompt: 'Choose a Sorcerous Origin',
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
    listId: 'sorcerer',
    cantrips: 'table',
    ritual: 'none',
    replaceCantripOnLevelUp: false,
  },
  resources: [
    {
      id: SORCERER_SORCERY_POINTS_ID,
      name: 'Sorcery Points',
      minLevel: 2,
      maxLevel: 19,
      grantedByFeatureId: 'sorcerer-font',
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'class-level' },
      presentation: 'pool',
    },
    {
      id: SORCERER_SORCERY_POINTS_ID,
      name: 'Sorcery Points',
      minLevel: 20,
      grantedByFeatureId: 'sorcerer-font',
      recharge: { short: 4, long: 'all' },
      max: { kind: 'class-level' },
      presentation: 'pool',
    },
  ],
  features: SORCERER_FEATURES,
  subclasses: [DRACONIC_2014, WILD_MAGIC_2014],
  progression: completeProgression([
    { level: 1, featureIds: ['sorcerer-proficiencies', 'sorcerer-class-skills', 'sorcerer-spellcasting', 'sorcerer-origin'], cantripsKnown: 4, spellsKnown: 2 },
    { level: 2, featureIds: ['sorcerer-font'], spellsKnown: 3 },
    { level: 3, featureIds: ['sorcerer-metamagic'], spellsKnown: 4 },
    { level: 4, featureIds: ['sorcerer-asi-4'], events: ['asi'], cantripsKnown: 5, spellsKnown: 5 },
    { level: 5, spellsKnown: 6 },
    { level: 6, spellsKnown: 7 },
    { level: 7, spellsKnown: 8 },
    { level: 8, featureIds: ['sorcerer-asi-8'], events: ['asi'], spellsKnown: 9 },
    { level: 9, spellsKnown: 10 },
    { level: 10, cantripsKnown: 6, spellsKnown: 11 },
    { level: 11, spellsKnown: 12 },
    { level: 12, featureIds: ['sorcerer-asi-12'], events: ['asi'] },
    { level: 13, spellsKnown: 13 },
    { level: 14, spellsKnown: 13 },
    { level: 15, spellsKnown: 14 },
    { level: 16, featureIds: ['sorcerer-asi-16'], events: ['asi'] },
    { level: 17, spellsKnown: 15 },
    { level: 18, spellsKnown: 15 },
    { level: 19, featureIds: ['sorcerer-asi-19'], events: ['asi'] },
    { level: 20, featureIds: ['sorcerer-sorcerous-restoration'] },
  ]),
  notes:
    'Production 2014 Sorcerer. Known full caster. Font of Magic converts points and slots. Draconic Bloodline and Wild Magic are implemented. Wild Magic Surge table results stay on the table.',
}
