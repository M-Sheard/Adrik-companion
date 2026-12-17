/**
 * Architecture fixtures for Milestone 2.4B.
 *
 * These are NOT production class catalog content. They are not registered in
 * `classCatalog.ts`. They exist so tests can prove the engine represents
 * different class systems without inventing live 2024/2014 implementations.
 *
 * Do not mark production catalog rows implemented from these objects.
 */

import { createBlankCharacter } from '../../data/defaults.ts'
import type { Ability, CharacterState } from '../../types.ts'
import { RULESET_2014_5E, RULESET_2024_5E } from '../../types.ts'
import { completeProgression } from './definition.ts'
import type {
  ClassEngineDefinition,
  ClassLevelRow,
  EngineSubject,
  FeatureDefinition,
  ResourceDefinition,
  SpellcastingDefinition,
} from './types.ts'

function architectureFixture(options: {
  id: string
  name: string
  ruleset: ClassEngineDefinition['ruleset']
  hitDie: number
  savingThrows: Ability[]
  subclassLevel: number
  spellcasting: SpellcastingDefinition | null
  features?: FeatureDefinition[]
  resources?: ResourceDefinition[]
  subclasses?: ClassEngineDefinition['subclasses']
  progression: Array<Partial<ClassLevelRow> & { level: number }>
  notes: string
}): ClassEngineDefinition {
  return {
    id: options.id,
    name: options.name,
    ruleset: options.ruleset,
    hitDie: options.hitDie,
    savingThrows: options.savingThrows,
    subclassLevel: options.subclassLevel,
    implemented: true,
    origin: 'architecture-fixture',
    spellcasting: options.spellcasting,
    features: options.features ?? [
      {
        id: `fx-${options.id}-spellcasting`,
        name: 'Spellcasting',
        level: 1,
        source: 'class',
        grant: 'automatic',
      },
    ],
    resources: options.resources ?? [],
    subclasses: options.subclasses ?? [],
    progression: completeProgression(options.progression),
    notes: options.notes,
  }
}

const CLERIC_FEATURES: FeatureDefinition[] = [
  {
    id: 'fx-cleric-spellcasting',
    name: 'Spellcasting',
    level: 1,
    source: 'class',
    grant: 'automatic',
  },
  {
    id: 'fx-cleric-divine-order',
    name: 'Divine Order',
    level: 1,
    source: 'class',
    grant: 'choice',
    choice: {
      id: 'divine-order',
      prompt: 'Choose a Divine Order',
      pick: 1,
      deferrable: false,
      options: [
        {
          id: 'protector',
          name: 'Protector',
          mechanics: [{ mechanicId: 'grant-armor-training', params: { kinds: ['heavy'] } }],
          grantsFeatureIds: ['fx-cleric-protector-training'],
        },
        {
          id: 'thaumaturge',
          name: 'Thaumaturge',
          mechanics: [{ mechanicId: 'skill-check-bonus', params: { skills: ['arcana', 'religion'] } }],
        },
      ],
    },
  },
  {
    id: 'fx-cleric-protector-training',
    name: 'Protector training',
    level: 1,
    source: 'class',
    grant: 'automatic',
    mechanics: [{ mechanicId: 'grant-proficiency', params: { proficiencies: ['martial-weapons'] } }],
  },
  {
    id: 'fx-cleric-channel',
    name: 'Channel (fixture)',
    level: 2,
    source: 'class',
    grant: 'automatic',
    resourceIds: ['fixture-channel'],
  },
  {
    id: 'fx-cleric-blessed-strikes',
    name: 'Blessed Strikes',
    level: 7,
    source: 'class',
    grant: 'choice',
    choice: {
      id: 'blessed-strikes',
      prompt: 'Choose Blessed Strikes',
      pick: 1,
      deferrable: false,
      options: [
        { id: 'divine-strike', name: 'Divine Strike' },
        { id: 'potent-spellcasting', name: 'Potent Spellcasting' },
      ],
    },
  },
  {
    id: 'fx-cleric-improved-blessed-strikes',
    name: 'Improved Blessed Strikes',
    level: 14,
    source: 'class',
    grant: 'improvement',
    improvesFeatureId: 'fx-cleric-blessed-strikes',
  },
  {
    id: 'fx-cleric-divine-intervention',
    name: 'Divine Intervention',
    level: 10,
    source: 'class',
    grant: 'automatic',
  },
]

const LIFE_FEATURES: FeatureDefinition[] = [
  {
    id: 'fx-life-disciple',
    name: 'Disciple of Life',
    level: 3,
    source: 'subclass',
    subclassId: 'fx-cleric-life',
    grant: 'automatic',
    alwaysPreparedSpells: [{ spellId: 'cure-wounds', minClassLevel: 3 }],
    mechanics: [{ mechanicId: 'heal-bonus-on-spell' }],
  },
  {
    id: 'fx-life-healer',
    name: 'Blessed Healer',
    level: 6,
    source: 'subclass',
    subclassId: 'fx-cleric-life',
    grant: 'automatic',
  },
  {
    id: 'fx-life-supreme',
    name: 'Supreme Healing',
    level: 17,
    source: 'subclass',
    subclassId: 'fx-cleric-life',
    grant: 'automatic',
  },
]

const CLERIC_RESOURCES: ResourceDefinition[] = [
  {
    id: 'fixture-channel',
    name: 'Fixture Channel',
    minLevel: 2,
    grantedByFeatureId: 'fx-cleric-channel',
    recharge: { short: 'one', long: 'all' },
    max: { kind: 'table', column: 'fixture-channel' },
  },
]

/** 2024-shaped Cleric architecture (subclass at 3, prepared table, Epic Boon at 19). Not SRD fill. */
export const FIXTURE_CLERIC: ClassEngineDefinition = {
  id: 'cleric',
  name: 'Cleric',
  ruleset: RULESET_2024_5E,
  hitDie: 8,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 3,
  implemented: true,
  origin: 'architecture-fixture',
  spellcasting: {
    ability: 'wis',
    slotProgression: 'full',
    slotTableId: 'full-caster-2024',
    collection: { kind: 'class-list' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'cleric',
    cantrips: 'table',
    ritual: 'prepared',
    replaceCantripOnLevelUp: true,
  },
  resources: CLERIC_RESOURCES,
  features: CLERIC_FEATURES,
  subclasses: [
    {
      id: 'fx-cleric-life',
      classId: 'cleric',
      name: 'Life Domain',
      ruleset: RULESET_2024_5E,
      features: LIFE_FEATURES,
      resources: [],
    },
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['fx-cleric-spellcasting', 'fx-cleric-divine-order'], cantripsKnown: 3, preparedSpells: 4 },
    { level: 2, featureIds: ['fx-cleric-channel'], preparedSpells: 5, resourceValues: { 'fixture-channel': 2 } },
    { level: 3, featureIds: [], preparedSpells: 6 },
    { level: 4, featureIds: [], events: ['asi'], cantripsKnown: 4, preparedSpells: 7 },
    { level: 5, featureIds: [], preparedSpells: 9 },
    { level: 6, featureIds: [], preparedSpells: 10, resourceValues: { 'fixture-channel': 3 } },
    { level: 7, featureIds: ['fx-cleric-blessed-strikes'], preparedSpells: 11 },
    { level: 8, featureIds: [], events: ['asi'], preparedSpells: 12 },
    { level: 10, featureIds: ['fx-cleric-divine-intervention'], cantripsKnown: 5, preparedSpells: 15 },
    { level: 12, featureIds: [], events: ['asi'] },
    { level: 14, featureIds: ['fx-cleric-improved-blessed-strikes'] },
    { level: 16, featureIds: [], events: ['asi'] },
    { level: 18, featureIds: [], resourceValues: { 'fixture-channel': 4 } },
    { level: 19, featureIds: [], events: ['epic-boon'] },
    { level: 20, featureIds: [] },
  ]),
  notes: 'Architecture fixture only. Not the 2024 SRD Cleric implementation.',
}

/** 2014-shaped Cleric: subclass at 1, ASI at 19. Used for ruleset isolation tests. */
export const FIXTURE_CLERIC_2014: ClassEngineDefinition = {
  ...FIXTURE_CLERIC,
  ruleset: RULESET_2014_5E,
  subclassLevel: 1,
  spellcasting: {
    ability: 'wis',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'class-list' },
    preparation: {
      kind: 'ability-plus-level',
      level: { kind: 'class-level' },
      minimum: 1,
    },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'cleric',
    cantrips: 'table',
    ritual: 'prepared',
  },
  subclasses: FIXTURE_CLERIC.subclasses.map((row) => ({ ...row, ruleset: RULESET_2014_5E })),
  progression: completeProgression([
    { level: 1, featureIds: ['fx-cleric-spellcasting'], cantripsKnown: 3 },
    { level: 4, events: ['asi'], cantripsKnown: 4 },
    { level: 8, events: ['asi'] },
    { level: 10, cantripsKnown: 5 },
    { level: 12, events: ['asi'] },
    { level: 16, events: ['asi'] },
    { level: 19, events: ['asi'] },
  ]),
  notes: 'Architecture fixture: 2014-shaped events. Not production 2014 Cleric automation.',
}

export const FIXTURE_BARBARIAN: ClassEngineDefinition = {
  id: 'barbarian',
  name: 'Barbarian',
  ruleset: RULESET_2014_5E,
  hitDie: 12,
  savingThrows: ['str', 'con'],
  subclassLevel: 3,
  implemented: true,
  origin: 'architecture-fixture',
  spellcasting: null,
  features: [
    {
      id: 'fx-barb-rage',
      name: 'Rage',
      level: 1,
      source: 'class',
      grant: 'automatic',
      resourceIds: ['rage'],
      mechanics: [{ mechanicId: 'rage-while-active', params: { damageByLevel: { 1: 2, 9: 3, 16: 4 } } }],
    },
    {
      id: 'fx-barb-unarmoured',
      name: 'Unarmoured Defence',
      level: 1,
      source: 'class',
      grant: 'automatic',
      mechanics: [{ mechanicId: 'unarmoured-defence', params: { abilities: ['dex', 'con'] } }],
    },
  ],
  resources: [
    {
      id: 'rage',
      name: 'Rage',
      minLevel: 1,
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'table', column: 'rage' },
    },
  ],
  subclasses: [
    {
      id: 'fx-barb-berserker',
      classId: 'barbarian',
      name: 'Path of the Berserker',
      ruleset: RULESET_2014_5E,
      features: [
        {
          id: 'fx-barb-frenzy',
          name: 'Frenzy',
          level: 3,
          source: 'subclass',
          subclassId: 'fx-barb-berserker',
          grant: 'automatic',
        },
      ],
      resources: [],
    },
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['fx-barb-rage', 'fx-barb-unarmoured'], resourceValues: { rage: 2 } },
    { level: 3, featureIds: [], resourceValues: { rage: 3 } },
    { level: 4, events: ['asi'] },
    { level: 5, featureIds: [], resourceValues: { rage: 3 } },
    { level: 6, resourceValues: { rage: 4 } },
    { level: 8, events: ['asi'] },
    { level: 12, events: ['asi'], resourceValues: { rage: 5 } },
    { level: 16, events: ['asi'] },
    { level: 17, resourceValues: { rage: 6 } },
    { level: 19, events: ['asi'] },
    { level: 20, resourceValues: { rage: 99 } },
  ]),
  notes: 'Architecture fixture. Rage uses a table; damage/resistance is a mechanic reference only.',
}

export const FIXTURE_ROGUE: ClassEngineDefinition = {
  id: 'rogue',
  name: 'Rogue',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['dex', 'int'],
  subclassLevel: 3,
  implemented: true,
  origin: 'architecture-fixture',
  spellcasting: null,
  features: [
    {
      id: 'fx-rogue-sneak',
      name: 'Sneak Attack',
      level: 1,
      source: 'class',
      grant: 'automatic',
      mechanics: [
        {
          mechanicId: 'sneak-attack-dice',
          params: { diceByLevel: { 1: '1d6', 3: '2d6', 5: '3d6', 7: '4d6' } },
        },
      ],
    },
    {
      id: 'fx-rogue-expertise',
      name: 'Expertise',
      level: 1,
      source: 'class',
      grant: 'choice',
      choice: {
        id: 'expertise',
        prompt: 'Choose Expertise skills',
        pick: 2,
        deferrable: false,
        options: [
          { id: 'stealth', name: 'Stealth' },
          { id: 'perception', name: 'Perception' },
          { id: 'acrobatics', name: 'Acrobatics' },
          { id: 'investigation', name: 'Investigation' },
        ],
      },
    },
    {
      id: 'fx-rogue-cunning',
      name: 'Cunning Action',
      level: 2,
      source: 'class',
      grant: 'automatic',
    },
  ],
  resources: [],
  subclasses: [
    {
      id: 'fx-rogue-thief',
      classId: 'rogue',
      name: 'Thief',
      ruleset: RULESET_2014_5E,
      features: [
        {
          id: 'fx-rogue-fast-hands',
          name: 'Fast Hands',
          level: 3,
          source: 'subclass',
          subclassId: 'fx-rogue-thief',
          grant: 'automatic',
        },
      ],
      resources: [],
    },
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['fx-rogue-sneak', 'fx-rogue-expertise'] },
    { level: 2, featureIds: ['fx-rogue-cunning'] },
    { level: 4, events: ['asi'] },
    { level: 8, events: ['asi'] },
    { level: 10, events: ['asi'] },
    { level: 12, events: ['asi'] },
    { level: 16, events: ['asi'] },
    { level: 19, events: ['asi'] },
  ]),
  notes: 'Architecture fixture. Sneak Attack is a mechanic table, not a resource.',
}

export const FIXTURE_WIZARD: ClassEngineDefinition = {
  id: 'wizard',
  name: 'Wizard',
  ruleset: RULESET_2014_5E,
  hitDie: 6,
  savingThrows: ['int', 'wis'],
  subclassLevel: 2,
  implemented: true,
  origin: 'architecture-fixture',
  spellcasting: {
    ability: 'int',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'spellbook' },
    preparation: {
      kind: 'ability-plus-level',
      level: { kind: 'class-level' },
      minimum: 1,
    },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'wizard',
    cantrips: 'table',
    ritual: 'book',
  },
  features: [
    {
      id: 'fx-wizard-spellcasting',
      name: 'Spellcasting',
      level: 1,
      source: 'class',
      grant: 'automatic',
    },
    {
      id: 'fx-wizard-recovery',
      name: 'Arcane Recovery',
      level: 1,
      source: 'class',
      grant: 'automatic',
      resourceIds: ['arcane-recovery'],
      mechanics: [{ mechanicId: 'arcane-recovery' }],
    },
  ],
  resources: [
    {
      id: 'arcane-recovery',
      name: 'Arcane Recovery',
      minLevel: 1,
      recharge: { short: 'none', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
  ],
  subclasses: [
    {
      id: 'fx-wizard-evocation',
      classId: 'wizard',
      name: 'School of Evocation',
      ruleset: RULESET_2014_5E,
      features: [
        {
          id: 'fx-wizard-sculpt',
          name: 'Sculpt Spells',
          level: 2,
          source: 'subclass',
          subclassId: 'fx-wizard-evocation',
          grant: 'automatic',
        },
      ],
      resources: [],
    },
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['fx-wizard-spellcasting', 'fx-wizard-recovery'], cantripsKnown: 3 },
    { level: 4, events: ['asi'], cantripsKnown: 4 },
    { level: 8, events: ['asi'] },
    { level: 10, cantripsKnown: 5 },
    { level: 12, events: ['asi'] },
    { level: 16, events: ['asi'] },
    { level: 19, events: ['asi'] },
  ]),
  notes: 'Architecture fixture. Collection is spellbook; cap is Int + class level, not a Cleric prepared table.',
}

export const FIXTURE_WARLOCK: ClassEngineDefinition = {
  id: 'warlock',
  name: 'Warlock',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 1,
  implemented: true,
  origin: 'architecture-fixture',
  spellcasting: {
    ability: 'cha',
    slotProgression: 'pact',
    pactTableId: 'pact-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    listId: 'warlock',
    cantrips: 'table',
    ritual: 'none',
  },
  features: [
    {
      id: 'fx-warlock-pact-magic',
      name: 'Pact Magic',
      level: 1,
      source: 'class',
      grant: 'automatic',
      mechanics: [{ mechanicId: 'pact-magic' }],
    },
    {
      id: 'fx-warlock-invocations',
      name: 'Eldritch Invocations',
      level: 2,
      source: 'class',
      grant: 'choice',
      choice: {
        id: 'invocations',
        prompt: 'Choose invocations',
        pick: 2,
        deferrable: false,
        options: [
          { id: 'agonizing-blast', name: 'Agonizing Blast' },
          { id: 'devils-sight', name: "Devil's Sight" },
          { id: 'lifedrinker', name: 'Lifedrinker', requires: [{ kind: 'class-level', min: 12 }] },
        ],
      },
    },
  ],
  resources: [],
  subclasses: [
    {
      id: 'fx-warlock-fiend',
      classId: 'warlock',
      name: 'The Fiend',
      ruleset: RULESET_2014_5E,
      features: [
        {
          id: 'fx-warlock-dark-ones',
          name: "Dark One's Blessing",
          level: 1,
          source: 'subclass',
          subclassId: 'fx-warlock-fiend',
          grant: 'automatic',
        },
      ],
      resources: [],
    },
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['fx-warlock-pact-magic'], cantripsKnown: 2, spellsKnown: 2 },
    { level: 2, featureIds: ['fx-warlock-invocations'], spellsKnown: 3 },
    { level: 3, spellsKnown: 4 },
    { level: 4, events: ['asi'], cantripsKnown: 3 },
    { level: 5, spellsKnown: 5 },
    { level: 8, events: ['asi'] },
    { level: 9, spellsKnown: 6 },
    { level: 10, cantripsKnown: 4 },
    { level: 11, spellsKnown: 7 },
    { level: 12, events: ['asi'] },
    { level: 16, events: ['asi'] },
    { level: 17, spellsKnown: 8 },
    { level: 19, events: ['asi'] },
  ]),
  notes: 'Architecture fixture. Pact Magic uses pact-2014, not spellSlots 1–9. Known-list replacement is not PreparationChange.',
}

export const FIXTURE_FIGHTER: ClassEngineDefinition = {
  id: 'fighter',
  name: 'Fighter',
  ruleset: RULESET_2014_5E,
  hitDie: 10,
  savingThrows: ['str', 'con'],
  subclassLevel: 3,
  implemented: true,
  origin: 'architecture-fixture',
  spellcasting: null,
  features: [
    {
      id: 'fx-fighter-style',
      name: 'Fighting Style',
      level: 1,
      source: 'class',
      grant: 'choice',
      choice: {
        id: 'fighting-style',
        prompt: 'Choose a Fighting Style',
        pick: 1,
        deferrable: false,
        options: [
          { id: 'archery', name: 'Archery' },
          { id: 'defence', name: 'Defence' },
          { id: 'great-weapon', name: 'Great Weapon Fighting' },
        ],
      },
    },
    {
      id: 'fx-fighter-second-wind',
      name: 'Second Wind',
      level: 1,
      source: 'class',
      grant: 'automatic',
      resourceIds: ['second-wind'],
    },
    {
      id: 'fx-fighter-action-surge',
      name: 'Action Surge',
      level: 2,
      source: 'class',
      grant: 'automatic',
      resourceIds: ['action-surge'],
      mechanics: [{ mechanicId: 'action-surge' }],
    },
    {
      id: 'fx-fighter-extra-attack',
      name: 'Extra Attack',
      level: 5,
      source: 'class',
      grant: 'automatic',
      mechanics: [{ mechanicId: 'extra-attack', params: { attacks: 2 } }],
    },
  ],
  resources: [
    {
      id: 'second-wind',
      name: 'Second Wind',
      minLevel: 1,
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'fixed', value: 1 },
    },
    {
      id: 'action-surge',
      name: 'Action Surge',
      minLevel: 2,
      recharge: { short: 'all', long: 'all' },
      max: { kind: 'table', column: 'action-surge' },
    },
  ],
  subclasses: [
    {
      id: 'fx-fighter-champion',
      classId: 'fighter',
      name: 'Champion',
      ruleset: RULESET_2014_5E,
      features: [
        {
          id: 'fx-fighter-improved-crit',
          name: 'Improved Critical',
          level: 3,
          source: 'subclass',
          subclassId: 'fx-fighter-champion',
          grant: 'automatic',
        },
      ],
      resources: [],
    },
  ],
  progression: completeProgression([
    { level: 1, featureIds: ['fx-fighter-style', 'fx-fighter-second-wind'] },
    { level: 2, featureIds: ['fx-fighter-action-surge'], resourceValues: { 'action-surge': 1 } },
    { level: 4, events: ['asi'] },
    { level: 5, featureIds: ['fx-fighter-extra-attack'] },
    { level: 6, events: ['asi'] },
    { level: 8, events: ['asi'] },
    { level: 12, events: ['asi'] },
    { level: 14, events: ['asi'] },
    { level: 16, events: ['asi'] },
    { level: 17, resourceValues: { 'action-surge': 2 } },
    { level: 19, events: ['asi'] },
  ]),
  notes: 'Architecture fixture. Fighting Style is a required choice; Action Surge is a resource.',
}

const TABLE_PREPARED_2024_FULL = [
  { level: 1, preparedSpells: 4 },
  { level: 2, preparedSpells: 5 },
  { level: 3, preparedSpells: 6 },
  { level: 4, preparedSpells: 7 },
  { level: 5, preparedSpells: 9 },
  { level: 6, preparedSpells: 10 },
  { level: 7, preparedSpells: 11 },
  { level: 8, preparedSpells: 12 },
  { level: 9, preparedSpells: 14 },
  { level: 10, preparedSpells: 15 },
]

/** 2024 Wizard prepared column — deliberately not the Cleric column. */
const TABLE_PREPARED_2024_WIZARD = [
  { level: 1, preparedSpells: 4 },
  { level: 2, preparedSpells: 5 },
  { level: 3, preparedSpells: 6 },
  { level: 4, preparedSpells: 7 },
  { level: 5, preparedSpells: 8 },
  { level: 6, preparedSpells: 9 },
  { level: 7, preparedSpells: 10 },
  { level: 8, preparedSpells: 11 },
  { level: 9, preparedSpells: 12 },
  { level: 10, preparedSpells: 14 },
]

const TABLE_PREPARED_2024_HALF = [
  { level: 1, preparedSpells: 2 },
  { level: 2, preparedSpells: 3 },
  { level: 3, preparedSpells: 4 },
  { level: 4, preparedSpells: 5 },
  { level: 5, preparedSpells: 6 },
  { level: 6, preparedSpells: 6 },
  { level: 7, preparedSpells: 7 },
  { level: 8, preparedSpells: 7 },
  { level: 9, preparedSpells: 9 },
  { level: 10, preparedSpells: 9 },
]

export const FIXTURE_WIZARD_2024: ClassEngineDefinition = architectureFixture({
  id: 'wizard',
  name: 'Wizard',
  ruleset: RULESET_2024_5E,
  hitDie: 6,
  savingThrows: ['int', 'wis'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'int',
    slotProgression: 'full',
    slotTableId: 'full-caster-2024',
    collection: { kind: 'spellbook' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'wizard',
    cantrips: 'table',
    ritual: 'book',
    replaceCantripOnLevelUp: true,
  },
  progression: [
    { level: 1, featureIds: ['fx-wizard-spellcasting'], cantripsKnown: 3, preparedSpells: 4 },
    ...TABLE_PREPARED_2024_WIZARD.slice(1),
    { level: 4, cantripsKnown: 4 },
    { level: 10, cantripsKnown: 5 },
  ],
  notes: 'Architecture fixture. 2024 Wizard-shaped: spellbook collection, own prepared table, not Cleric math.',
})

export const FIXTURE_PALADIN_2014: ClassEngineDefinition = architectureFixture({
  id: 'paladin',
  name: 'Paladin',
  ruleset: RULESET_2014_5E,
  hitDie: 10,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'cha',
    slotProgression: 'half',
    slotTableId: 'half-caster-2014',
    collection: { kind: 'class-list' },
    preparation: {
      kind: 'ability-plus-level',
      level: { kind: 'class-level-halved', round: 'down' },
      minimum: 1,
    },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'paladin',
    cantrips: 'none',
    ritual: 'none',
  },
  progression: [{ level: 1, featureIds: ['fx-paladin-spellcasting'] }],
  notes: 'Architecture fixture. Half slots and halved preparation level are both declared. No cantrips.',
})

export const FIXTURE_PALADIN_2024: ClassEngineDefinition = architectureFixture({
  id: 'paladin',
  name: 'Paladin',
  ruleset: RULESET_2024_5E,
  hitDie: 10,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'cha',
    slotProgression: 'half',
    slotTableId: 'half-caster-2024',
    collection: { kind: 'class-list' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 1 },
    listId: 'paladin',
    cantrips: 'none',
    ritual: 'none',
  },
  progression: [
    { level: 1, featureIds: ['fx-paladin-spellcasting'], preparedSpells: 2 },
    ...TABLE_PREPARED_2024_HALF.slice(1),
  ],
  notes: 'Architecture fixture. 2024 Paladin-shaped: table cap, replace one after Long Rest.',
})

export const FIXTURE_RANGER_2014: ClassEngineDefinition = architectureFixture({
  id: 'ranger',
  name: 'Ranger',
  ruleset: RULESET_2014_5E,
  hitDie: 10,
  savingThrows: ['str', 'dex'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'wis',
    slotProgression: 'half',
    slotTableId: 'half-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    listId: 'ranger',
    cantrips: 'none',
    ritual: 'none',
  },
  progression: [
    { level: 1, featureIds: ['fx-ranger-spellcasting'] },
    { level: 2, spellsKnown: 2 },
    { level: 3, spellsKnown: 3 },
    { level: 5, spellsKnown: 4 },
    { level: 9, spellsKnown: 5 },
  ],
  notes: 'Architecture fixture. Same half-caster slot table as Paladin. Does not prepare. Known-list swap is not PreparationChange.',
})

export const FIXTURE_RANGER_2024: ClassEngineDefinition = architectureFixture({
  id: 'ranger',
  name: 'Ranger',
  ruleset: RULESET_2024_5E,
  hitDie: 10,
  savingThrows: ['str', 'dex'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'wis',
    slotProgression: 'half',
    slotTableId: 'half-caster-2024',
    collection: { kind: 'class-list' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 1 },
    listId: 'ranger',
    cantrips: 'none',
    ritual: 'none',
  },
  progression: [
    { level: 1, featureIds: ['fx-ranger-spellcasting'], preparedSpells: 2 },
    ...TABLE_PREPARED_2024_HALF.slice(1),
  ],
  notes: 'Architecture fixture. 2024 Ranger-shaped: class-list + table, not 2014 known.',
})

export const FIXTURE_BARD_2014: ClassEngineDefinition = architectureFixture({
  id: 'bard',
  name: 'Bard',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['dex', 'cha'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'cha',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    listId: 'bard',
    cantrips: 'table',
    ritual: 'none',
  },
  progression: [
    { level: 1, featureIds: ['fx-bard-spellcasting'], cantripsKnown: 2, spellsKnown: 4 },
    { level: 2, spellsKnown: 5 },
    { level: 4, cantripsKnown: 3, spellsKnown: 7 },
    { level: 5, spellsKnown: 8 },
    { level: 10, cantripsKnown: 4 },
  ],
  notes: 'Architecture fixture. 2014 Bard known list. preparationChange none is required because preparation is none.',
})

export const FIXTURE_BARD_2024: ClassEngineDefinition = architectureFixture({
  id: 'bard',
  name: 'Bard',
  ruleset: RULESET_2024_5E,
  hitDie: 8,
  savingThrows: ['dex', 'cha'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'cha',
    slotProgression: 'full',
    slotTableId: 'full-caster-2024',
    collection: { kind: 'class-list' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'bard',
    cantrips: 'table',
    ritual: 'none',
    replaceCantripOnLevelUp: true,
  },
  progression: [
    { level: 1, featureIds: ['fx-bard-spellcasting'], cantripsKnown: 2, preparedSpells: 4 },
    ...TABLE_PREPARED_2024_FULL.slice(1),
    { level: 4, cantripsKnown: 3 },
    { level: 10, cantripsKnown: 4 },
  ],
  notes: 'Architecture fixture. 2024 Bard-shaped: prepares from the class list, replaces one prepared spell on class level.',
})

export const FIXTURE_DRUID_2014: ClassEngineDefinition = architectureFixture({
  id: 'druid',
  name: 'Druid',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['int', 'wis'],
  subclassLevel: 2,
  spellcasting: {
    ability: 'wis',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'class-list' },
    preparation: {
      kind: 'ability-plus-level',
      level: { kind: 'class-level' },
      minimum: 1,
    },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'druid',
    cantrips: 'table',
    ritual: 'prepared',
  },
  progression: [
    { level: 1, featureIds: ['fx-druid-spellcasting'], cantripsKnown: 2 },
    { level: 4, cantripsKnown: 3 },
    { level: 10, cantripsKnown: 4 },
  ],
  notes: 'Architecture fixture. 2014 Druid prepared caster. No Light Domain unlocks.',
})

export const FIXTURE_SORCERER_2014: ClassEngineDefinition = architectureFixture({
  id: 'sorcerer',
  name: 'Sorcerer',
  ruleset: RULESET_2014_5E,
  hitDie: 6,
  savingThrows: ['con', 'cha'],
  subclassLevel: 1,
  spellcasting: {
    ability: 'cha',
    slotProgression: 'full',
    slotTableId: 'full-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    listId: 'sorcerer',
    cantrips: 'table',
    ritual: 'none',
  },
  progression: [
    { level: 1, featureIds: ['fx-sorcerer-spellcasting'], cantripsKnown: 4, spellsKnown: 2 },
    { level: 2, spellsKnown: 3 },
    { level: 3, spellsKnown: 4 },
    { level: 4, cantripsKnown: 5 },
    { level: 10, cantripsKnown: 6 },
  ],
  notes: 'Architecture fixture. 2014 Sorcerer known list.',
})

export const FIXTURE_SORCERER_2024: ClassEngineDefinition = architectureFixture({
  id: 'sorcerer',
  name: 'Sorcerer',
  ruleset: RULESET_2024_5E,
  hitDie: 6,
  savingThrows: ['con', 'cha'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'cha',
    slotProgression: 'full',
    slotTableId: 'full-caster-2024',
    collection: { kind: 'class-list' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'sorcerer',
    cantrips: 'table',
    ritual: 'none',
    replaceCantripOnLevelUp: true,
  },
  progression: [
    { level: 1, featureIds: ['fx-sorcerer-spellcasting'], cantripsKnown: 4, preparedSpells: 4 },
    ...TABLE_PREPARED_2024_FULL.slice(1),
    { level: 4, cantripsKnown: 5 },
    { level: 10, cantripsKnown: 6 },
  ],
  notes: 'Architecture fixture. 2024 Sorcerer-shaped: class-list + table, replace one on class level.',
})

export const FIXTURE_WARLOCK_2024: ClassEngineDefinition = architectureFixture({
  id: 'warlock',
  name: 'Warlock',
  ruleset: RULESET_2024_5E,
  hitDie: 8,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'cha',
    slotProgression: 'pact',
    pactTableId: 'pact-2024',
    collection: { kind: 'class-list' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'class-level', quantity: 1 },
    listId: 'warlock',
    cantrips: 'table',
    ritual: 'none',
    replaceCantripOnLevelUp: true,
  },
  progression: [
    { level: 1, featureIds: ['fx-warlock-spellcasting'], cantripsKnown: 2, preparedSpells: 4 },
    ...TABLE_PREPARED_2024_FULL.slice(1),
    { level: 4, cantripsKnown: 3 },
    { level: 10, cantripsKnown: 4 },
  ],
  notes: 'Architecture fixture. 2024 Warlock-shaped: prepares from a list; pact slots stay off spellSlots 1–9.',
})

/** Class-level third-caster shell. Not Eldritch Knight production content. */
export const FIXTURE_THIRD_CASTER: ClassEngineDefinition = architectureFixture({
  id: 'eldritch-knight-shaped',
  name: 'Eldritch Knight shaped',
  ruleset: RULESET_2014_5E,
  hitDie: 10,
  savingThrows: ['str', 'con'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'int',
    slotProgression: 'third',
    slotTableId: 'third-caster-2014',
    collection: { kind: 'known' },
    preparation: { kind: 'none' },
    preparationChange: { kind: 'none' },
    listId: 'wizard',
    cantrips: 'table',
    ritual: 'none',
  },
  progression: [
    { level: 1, featureIds: ['fx-eldritch-knight-shaped-spellcasting'], cantripsKnown: 0 },
    { level: 3, cantripsKnown: 2, spellsKnown: 3 },
    { level: 4, cantripsKnown: 3 },
    { level: 7, spellsKnown: 4 },
    { level: 10, spellsKnown: 5 },
  ],
  notes: 'Architecture fixture. Third-caster slot table at class level. Not subclass overlay and not EK fill.',
})

/**
 * Implemented on paper, but the slot table id is missing. Readiness must fail
 * rather than grant unlimited slots or cantrips.
 */
export const FIXTURE_UNSUPPORTED_SPELLCASTING: ClassEngineDefinition = architectureFixture({
  id: 'unsupported-caster',
  name: 'Unsupported caster',
  ruleset: RULESET_2024_5E,
  hitDie: 8,
  savingThrows: ['wis', 'cha'],
  subclassLevel: 3,
  spellcasting: {
    ability: 'wis',
    slotProgression: 'full',
    collection: { kind: 'class-list' },
    preparation: { kind: 'table' },
    preparationChange: { kind: 'replace', trigger: 'long-rest', quantity: 'all' },
    listId: 'cleric',
    cantrips: 'table',
    ritual: 'none',
  },
  progression: [
    { level: 1, featureIds: ['fx-unsupported-caster-spellcasting'], cantripsKnown: 3, preparedSpells: 4 },
  ],
  notes: 'Architecture fixture. Missing slotTableId — engineReadiness must fail.',
})

/** Partially filled definition: must not be treated as implemented. */
export const FIXTURE_UNIMPLEMENTED: ClassEngineDefinition = {
  id: 'monk',
  name: 'Monk',
  ruleset: RULESET_2014_5E,
  hitDie: 8,
  savingThrows: ['str', 'dex'],
  subclassLevel: 3,
  implemented: false,
  origin: 'architecture-fixture',
  spellcasting: null,
  features: [],
  resources: [],
  subclasses: [],
  progression: completeProgression([]),
  notes: 'Not implemented — engine must refuse automation.',
}

export const ALL_ARCHITECTURE_FIXTURES: ClassEngineDefinition[] = [
  FIXTURE_CLERIC,
  FIXTURE_CLERIC_2014,
  FIXTURE_BARBARIAN,
  FIXTURE_ROGUE,
  FIXTURE_WIZARD,
  FIXTURE_WIZARD_2024,
  FIXTURE_WARLOCK,
  FIXTURE_WARLOCK_2024,
  FIXTURE_FIGHTER,
  FIXTURE_PALADIN_2014,
  FIXTURE_PALADIN_2024,
  FIXTURE_RANGER_2014,
  FIXTURE_RANGER_2024,
  FIXTURE_BARD_2014,
  FIXTURE_BARD_2024,
  FIXTURE_DRUID_2014,
  FIXTURE_SORCERER_2014,
  FIXTURE_SORCERER_2024,
  FIXTURE_THIRD_CASTER,
]

export function sheetForFixture(
  definition: ClassEngineDefinition,
  options: {
    level: number
    subclassId?: string | null
    choices?: Record<string, string[]>
    abilities?: Partial<Record<Ability, number>>
    name?: string
  },
): CharacterState {
  const level = Math.max(1, Math.min(20, options.level))
  const state = createBlankCharacter({
    name: options.name ?? `Fixture ${definition.name}`,
    race: 'Human',
    className: definition.name,
    subclass: '',
    level,
    ruleset: definition.ruleset,
  })
  state.classes = [
    {
      classId: definition.id,
      subclassId: options.subclassId ?? null,
      levels: level,
      choices: options.choices ?? {},
    },
  ]
  if (options.abilities) {
    state.abilities = { ...state.abilities, ...options.abilities }
  }
  state.hitDice = { die: definition.hitDie, max: level, used: 0 }
  return state
}

/** Test helper when the sheet was built for this definition. Production callers pass CharacterRecord.ruleset. */
export function asSubject(state: CharacterState, definition: ClassEngineDefinition): EngineSubject {
  return { state, ruleset: definition.ruleset }
}
