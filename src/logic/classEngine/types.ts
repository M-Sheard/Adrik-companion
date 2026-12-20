import type { Ability, CharacterState, RulesetId } from '../../types.ts'
import type { CantripProgression } from '../classRules.ts'

export type { CantripProgression }

/**
 * Class-engine definition types (Milestone 2.4B).
 * These are not stored on CharacterState. Production catalog rows in
 * `classCatalog.ts` remain the Milestone 2 stubs until a later fill.
 */

/**
 * Active character for engine operations. `ruleset` is the authoritative
 * CharacterRecord.ruleset — never stored on CharacterState, never taken
 * from the class definition.
 */
export type EngineSubject = {
  state: CharacterState
  ruleset: RulesetId
}

export type SlotProgression = 'full' | 'half' | 'third' | 'pact' | 'none'

/** Where ordinary spells may be drawn from. Independent of preparation count. */
export type SpellCollection =
  | { kind: 'class-list' }
  | { kind: 'known' }
  | { kind: 'spellbook' }
  | { kind: 'none' }

export type LevelContribution =
  | { kind: 'class-level' }
  | { kind: 'class-level-halved'; round: 'down' }

/**
 * How many ordinary spells may be prepared. Independent of collection and of
 * slot progression. Known-spell count is not a preparation rule.
 */
export type PreparationLimit =
  | {
      kind: 'ability-plus-level'
      /** Defaults to SpellcastingDefinition.ability when omitted. */
      ability?: Ability
      level: LevelContribution
      minimum: number
    }
  | { kind: 'table' }
  | { kind: 'none' }

/**
 * Replacement of spells already on the prepared list. Does not decide whether
 * the class prepares. Known-list replacement is `KnownListChange`.
 */
export type PreparationChange =
  | { kind: 'none' }
  | {
      kind: 'replace'
      trigger: 'long-rest' | 'class-level'
      quantity: 'all' | 1
    }

/**
 * Replacement of spells on a known list when gaining a class level.
 * Independent of PreparationChange. Prepared casters leave this as `none`.
 */
export type KnownListChange =
  | { kind: 'none' }
  | {
      kind: 'replace'
      trigger: 'class-level'
      quantity: 1
    }

export type FeatureGrantKind = 'automatic' | 'choice' | 'improvement'
export type ProgressionEventKind = 'asi' | 'feat' | 'epic-boon'
export type RechargeAmount = 'all' | 'one' | 'none' | number
export type FeatureSource = 'class' | 'subclass' | 'choice'

export type ResourceRechargePolicy = {
  short: RechargeAmount
  long: RechargeAmount
  dawn?: RechargeAmount
}

export type ResourceMaxSpec =
  | { kind: 'fixed'; value: number }
  | { kind: 'ability-mod'; ability: Ability; min?: number; bonus?: number }
  | { kind: 'proficiency' }
  | { kind: 'class-level' }
  | { kind: 'class-level-times'; multiplier: number }
  | { kind: 'class-level-times-plus-ability'; multiplier: number; ability: Ability }
  | { kind: 'table'; column: string }
  | { kind: 'unlimited' }

export type ResourcePresentation = 'pips' | 'pool'

export type ResourceDefinition = {
  id: string
  name: string
  recharge: ResourceRechargePolicy
  max: ResourceMaxSpec
  /** Class level at which the resource appears. Default 1. */
  minLevel?: number
  /** Last class level at which this definition applies. Inclusive. */
  maxLevel?: number
  /** Only present when this subclass is selected. */
  subclassId?: string
  /** Only present once this feature is granted. */
  grantedByFeatureId?: string
  /** Pool resources (Lay on Hands) use a remaining/max control, not one pip per point. */
  presentation?: ResourcePresentation
  /**
   * When set, this resource restores expended spell slots and is only usable
   * while CharacterState.slotRecoveryWindow matches. Land uses during-short-rest;
   * Wizard uses after-short-rest. They must not share a window.
   */
  slotRecoveryWindow?: 'during-short-rest' | 'after-short-rest'
}

export type MechanicRef = {
  mechanicId: string
  params?: Record<string, unknown>
}

export type ChoiceRequirement =
  | { kind: 'class-level'; min: number }
  | { kind: 'feature'; featureId: string }
  | { kind: 'choice'; featureId: string; optionId: string }
  | { kind: 'skill-proficiency'; skillId: string }
  | { kind: 'tool-proficiency'; toolId: string }
  /** Option id must already be in CharacterState.spellbookIds. */
  | { kind: 'in-spellbook'; spellId: string }
  /** The character must know this cantrip (ordinary or granted). */
  | { kind: 'known-cantrip'; spellId: string }

export type ChoicePrerequisiteStatus = 'none' | 'ready' | 'awaiting-choice' | 'unsatisfied'

export type ChoicePrerequisite = {
  status: ChoicePrerequisiteStatus
  /** Other choice feature ids that can legitimately satisfy unmet requirements. */
  sourceFeatureIds: string[]
  message: string
}

export type ChoiceOption = {
  id: string
  name: string
  /** Display text for Features. Architecture fixtures may omit it. */
  description?: string
  mechanics?: MechanicRef[]
  grantsFeatureIds?: string[]
  resourceIds?: string[]
  requires?: ChoiceRequirement[]
  /**
   * When selected, `id` is a skill id this choice grants. Used for class-skill
   * lists. Does not grant Expertise.
   */
  grantsSkillProficiency?: boolean
  /** When selected, `id` is a tool or instrument proficiency this choice grants. */
  grantsToolProficiency?: boolean
  /** When selected with a skill id, proficiency bonus is doubled (Knowledge Domain). */
  grantsExpertise?: boolean
  alwaysPreparedSpells?: { spellId: string; minClassLevel: number }[]
  grantedCantrips?: { spellId: string; minClassLevel: number }[]
}

export type ChoiceDefinition = {
  id: string
  prompt: string
  /** Required count when `pickByMinLevel` is absent, and the floor when it is present. */
  pick: number
  /**
   * Highest entry whose key is at most current class level wins.
   * Used when a choice grows (Expertise, Battle Master maneuvers).
   */
  pickByMinLevel?: Record<number, number>
  /** When true, applyLevelUp may proceed with no selection. */
  deferrable: boolean
  options: ChoiceOption[]
  /**
   * Option ids already selected on these features are removed from eligible
   * options (Champion additional Fighting Style).
   */
  excludeSelectedFromFeatureIds?: string[]
  /**
   * Append eligible spellbook spells of this level, including custom spells.
   * Used for Spell Mastery and Signature Spells.
   */
  includeSpellbookSpellsOfLevel?: number
  /** When set, selected options of that level are always prepared. */
  alwaysPreparedSelectedSpells?: boolean
  /**
   * Completed selections may be replaced when this flag on CharacterState is true.
   * Transmuter's Stone uses `transmuterStoneChangeOpen`.
   */
  replaceableWhen?: 'always' | 'transmuter-stone'
}

export type FeatureDefinition = {
  id: string
  name: string
  level: number
  source: 'class' | 'subclass'
  subclassId?: string
  grant: FeatureGrantKind
  improvesFeatureId?: string
  grantsFeatureIds?: string[]
  choice?: ChoiceDefinition
  resourceIds?: string[]
  alwaysPreparedSpells?: { spellId: string; minClassLevel: number }[]
  /** Cantrips granted by the feature that do not use the class cantrip table. */
  grantedCantrips?: { spellId: string; minClassLevel: number }[]
  /** Spells added to this caster’s selectable list (expanded patron lists). */
  extraListSpells?: { spellId: string; minClassLevel: number }[]
  mechanics?: MechanicRef[]
  /** Display text for Features. Architecture fixtures may omit it. */
  description?: string
}

export type SpellcastingDefinition = {
  ability: Ability
  slotProgression: SlotProgression
  /** Ordinary 1–9 slot registry id. Required for full | half | third. */
  slotTableId?: string
  /** Pact Magic registry id. Required for pact. */
  pactTableId?: string
  collection: SpellCollection
  preparation: PreparationLimit
  preparationChange: PreparationChange
  /** Defaults to `{ kind: 'none' }`. */
  knownChange?: KnownListChange
  listId: string
  cantrips: 'table' | 'none'
  ritual: 'prepared' | 'book' | 'known' | 'none'
  replaceCantripOnLevelUp?: boolean
  /**
   * Eldritch Knight / Arcane Trickster: most new known spells must be from
   * these schools except at the listed class levels (8, 14, 20).
   * `unrestrictedQuota` is the 3rd-level any-school allowance (1).
   */
  knownSchoolRestriction?: {
    schools: string[]
    unrestrictedAtClassLevels: number[]
    unrestrictedQuota?: number
  }
}

export type ClassLevelRow = {
  level: number
  featureIds: string[]
  events?: ProgressionEventKind[]
  cantripsKnown?: number
  preparedSpells?: number
  spellsKnown?: number
  /**
   * Forbidden leftover. Slot maxes come from the slot registry, not rows.
   * Presence fails engineReadiness.
   */
  spellSlots?: number[]
  /** Forbidden leftover. Pact maxes come from the pact registry. */
  pactSlotLevel?: number
  pactSlotCount?: number
  resourceValues?: Record<string, number>
}

export type SubclassEngineDefinition = {
  id: string
  classId: string
  name: string
  ruleset: RulesetId
  /**
   * Production subclasses set this. `false` means the subclass can be stored
   * but grants no automated features. Fixtures may omit it.
   */
  implemented?: boolean
  features: FeatureDefinition[]
  resources: ResourceDefinition[]
  /**
   * When present, this subclass supplies spellcasting the class otherwise
   * lacks (Eldritch Knight, Arcane Trickster). Does not replace a class-level
   * SpellcastingDefinition.
   */
  spellcasting?: SpellcastingDefinition
}

export type ClassEngineDefinition = {
  id: string
  name: string
  ruleset: RulesetId
  hitDie: number
  savingThrows: Ability[]
  subclassLevel: number
  /** Prompt for the engine subclass choice. Defaults to “Choose a subclass”. */
  subclassChoicePrompt?: string
  /**
   * True only when this definition is complete enough for engine preview/apply.
   * Architecture fixtures set this. Production catalog stubs must not.
   */
  implemented: boolean
  /** Distinguishes test fixtures from live catalog content. */
  origin: 'production' | 'architecture-fixture'
  progression: ClassLevelRow[]
  features: FeatureDefinition[]
  resources: ResourceDefinition[]
  spellcasting: SpellcastingDefinition | null
  subclasses: SubclassEngineDefinition[]
  notes?: string
}

export const SUBCLASS_CHOICE_ID = 'subclass' as const

export type ChoiceStatusKind = 'available' | 'required-pending' | 'completed' | 'invalid'

export type ChoiceStatus = {
  featureId: string
  choiceId: string
  prompt: string
  pick: number
  deferrable: boolean
  selected: string[]
  eligibleOptionIds: string[]
  allOptionIds: string[]
  /** Option labels for Features UI. Subclass choices include stored-only names. */
  options: { id: string; name: string; description: string }[]
  kind: ChoiceStatusKind
  reasons: string[]
  prerequisite: ChoicePrerequisite
}

export type ResolvedFeature = {
  id: string
  name: string
  level: number
  source: FeatureSource
  subclassId?: string
  grant: FeatureGrantKind
  improvesFeatureId?: string
  mechanics: MechanicRef[]
  alwaysPreparedSpells: { spellId: string; minClassLevel: number }[]
  grantedCantrips: { spellId: string; minClassLevel: number }[]
  extraListSpells: { spellId: string; minClassLevel: number }[]
  description: string
}

export type MechanicInspection = {
  mechanicId: string
  ok: boolean
  registered: boolean
  reason?: string
}

export type ClassResourceView = {
  id: string
  name: string
  max: number
  used: number
  remaining: number
  recharge: ResourceRechargePolicy
  /** True when usage lives on CharacterState.channelDivinity / wardingFlare. */
  legacyDedicated: boolean
  /**
   * True when the resource has no numerical pool (Barbarian Rage at 20).
   * `max` is 0; the UI must not invent a large pip count.
   */
  unlimited?: boolean
  presentation?: ResourcePresentation
  slotRecoveryWindow?: 'during-short-rest' | 'after-short-rest'
}

export type SpellcastingSnapshot = {
  ability: Ability
  slotProgression: SlotProgression
  collection: SpellCollection
  preparation: PreparationLimit
  preparationChange: PreparationChange
  knownChange: KnownListChange
  listId: string
  cantrips: 'table' | 'none'
  cantripsKnown: number | null
  preparedSpells: number | null
  spellsKnown: number | null
  spellSlots: number[] | null
  pactSlots: { slotLevel: number; count: number } | null
  ritual: SpellcastingDefinition['ritual']
  replaceCantripOnLevelUp: boolean
}

export type SpellcastingViewKind = 'none' | 'caster'

export type SpellcastingViewNone = {
  kind: 'none'
  /** Cantrips granted by a non-caster feature/subclass (e.g. Way of Shadow). Does not imply Spellcasting. */
  grantedCantripIds?: string[]
}

export type SpellcastingViewCaster = {
  kind: 'caster'
  ability: Ability
  slotProgression: SlotProgression
  collection: SpellCollection
  preparation: PreparationLimit
  preparationChange: PreparationChange
  knownChange: KnownListChange
  listId: string
  ritual: SpellcastingDefinition['ritual']
  replaceCantripOnLevelUp: boolean
  replaceKnownSpellOnLevelUp: boolean
  cantrips: 'table' | 'none'
  saveDc: number
  spellAttack: number
  /**
   * Discriminated cantrip cap. `supported` + 0 is a real no-cantrip class or
   * table-zero row. `unsupported` is a missing table, not a silent zero.
   */
  cantripProgression: CantripProgression
  /** Supported limit, or 0 when unsupported (display only; read `cantripProgression`). */
  cantripLimit: number
  /** Null when the class has no prepare step. */
  preparedLimit: number | null
  /** Null when collection is not `known`. */
  spellsKnownLimit: number | null
  /**
   * Ordinary class-list known-spell cap. Null when collection is not `known`.
   * Magical Secrets that count toward the class table are subtracted here.
   */
  ordinaryKnownLimit: number | null
  ordinaryPreparedCount: number
  ordinaryPreparedIds: string[]
  ordinaryKnownIds: string[]
  ordinaryKnownCount: number
  magicalSecretsIds: string[]
  /** Sum of granted Magical Secrets picks. 0 when the feature is absent. */
  magicalSecretsLimit: number
  knownCantripIds: string[]
  /** Cantrips granted by features; they do not use the class cantrip table. */
  grantedCantripIds: string[]
  /** Length-9 ordinary slot maximums, or null for pact / none. */
  slotMaxes: number[] | null
  pact: { slotLevel: number; count: number } | null
  alwaysPreparedIds: string[]
  /** Expanded list / patron spells selectable as ordinary known spells. */
  extraListSpellIds: string[]
  /** Over-cap lists, leftover prepared ids on a known caster, etc. */
  issues: string[]
}

export type SpellcastingView = SpellcastingViewNone | SpellcastingViewCaster

export type SpellcastingDelta = {
  cantripsKnown: { from: number | null; to: number | null } | null
  preparedSpells: { from: number | null; to: number | null } | null
  spellsKnown: { from: number | null; to: number | null } | null
  spellSlots: { from: number[] | null; to: number[] | null } | null
  pactSlots: {
    from: { slotLevel: number; count: number } | null
    to: { slotLevel: number; count: number } | null
  } | null
}

export type ResourceMaxDelta = {
  id: string
  name: string
  fromMax: number
  toMax: number
  fromUnlimited?: boolean
  toUnlimited?: boolean
}

export type EngineProgressionPreview = {
  from: number
  to: number
  hitDie: number
  hitDiceMax: number
  featuresGained: ResolvedFeature[]
  subclassFeaturesGained: ResolvedFeature[]
  choices: ChoiceStatus[]
  /** Unresolved required choices at the current class level. These block apply. */
  requiredPendingChoices: ChoiceStatus[]
  /**
   * Required choices that appear at the destination level. Informational only —
   * they do not block reaching that level (subclass at 3, growing pick tables).
   */
  upcomingRequiredChoices: ChoiceStatus[]
  invalidChoices: ChoiceStatus[]
  resourceChanges: ResourceMaxDelta[]
  spellcasting: SpellcastingDelta | null
  events: ProgressionEventKind[]
  hpAverage: number
  hpFormula: string
}

export type EngineProgressionApply = {
  hpGained: number
  asiNotes: string
  improvement?: import('../abilityImprovements2014.ts').AbilityImprovementSelection
  notes: string
  date: string
}

export type EngineApplyResult =
  | { ok: true; state: CharacterState }
  | { ok: false; errors: string[] }
