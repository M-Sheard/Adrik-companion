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
import type { ClassEngineDefinition, EngineSubject, FeatureDefinition, ResourceDefinition } from './types.ts'

const FULL_CASTER_SLOTS: Record<number, number[]> = {
  1: [2],
  2: [3],
  3: [4, 2],
  5: [4, 3, 2],
  9: [4, 3, 3, 3, 1],
  11: [4, 3, 3, 3, 2, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
}

function slotOverrides() {
  return Object.entries(FULL_CASTER_SLOTS).map(([level, spellSlots]) => ({
    level: Number(level),
    spellSlots,
  }))
}

function slotsAt(level: number): { spellSlots: number[] } {
  const spellSlots = FULL_CASTER_SLOTS[level]
  return { spellSlots: spellSlots ?? [] }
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
    prepared: 'table',
    listId: 'cleric',
    slotTableId: 'fixture-full',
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
    { level: 1, featureIds: ['fx-cleric-spellcasting', 'fx-cleric-divine-order'], cantripsKnown: 3, preparedSpells: 4, ...slotsAt(1) },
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
    ...slotOverrides(),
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
    prepared: 'mod-plus-level',
    listId: 'cleric',
    cantrips: 'table',
    ritual: 'prepared',
  },
  subclasses: FIXTURE_CLERIC.subclasses.map((row) => ({ ...row, ruleset: RULESET_2014_5E })),
  progression: completeProgression([
    { level: 1, featureIds: ['fx-cleric-spellcasting'], cantripsKnown: 3 },
    { level: 4, events: ['asi'] },
    { level: 8, events: ['asi'] },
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
    prepared: 'spellbook',
    listId: 'wizard',
    slotTableId: 'fixture-full',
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
    { level: 1, featureIds: ['fx-wizard-spellcasting', 'fx-wizard-recovery'], cantripsKnown: 3, ...slotsAt(1) },
    { level: 4, events: ['asi'], cantripsKnown: 4 },
    { level: 8, events: ['asi'] },
    { level: 10, cantripsKnown: 5 },
    { level: 12, events: ['asi'] },
    { level: 16, events: ['asi'] },
    { level: 19, events: ['asi'] },
    ...slotOverrides(),
  ]),
  notes: 'Architecture fixture. Prepared model is spellbook, not a Cleric prepared table.',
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
    prepared: 'pact',
    listId: 'warlock',
    pactTableId: 'fixture-pact',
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
    { level: 1, featureIds: ['fx-warlock-pact-magic'], cantripsKnown: 2, pactSlotCount: 1, pactSlotLevel: 1 },
    { level: 2, featureIds: ['fx-warlock-invocations'], pactSlotCount: 2, pactSlotLevel: 1 },
    { level: 3, pactSlotCount: 2, pactSlotLevel: 2 },
    { level: 5, pactSlotCount: 2, pactSlotLevel: 3 },
    { level: 9, pactSlotCount: 2, pactSlotLevel: 5 },
    { level: 11, pactSlotCount: 3, pactSlotLevel: 5 },
    { level: 17, pactSlotCount: 4, pactSlotLevel: 5 },
    { level: 4, events: ['asi'] },
    { level: 8, events: ['asi'] },
    { level: 12, events: ['asi'] },
    { level: 16, events: ['asi'] },
    { level: 19, events: ['asi'] },
  ]),
  notes: 'Architecture fixture. Pact Magic uses pactSlotLevel/Count, not spellSlots 1–9.',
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
  FIXTURE_BARBARIAN,
  FIXTURE_ROGUE,
  FIXTURE_WIZARD,
  FIXTURE_WARLOCK,
  FIXTURE_FIGHTER,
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
