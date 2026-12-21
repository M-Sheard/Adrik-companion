export const DATA_VERSION = 3 as const
/** Application version recorded in library backups. Independent of DATA_VERSION. */
export const APP_VERSION = '1.2.0'

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const
export type Ability = (typeof ABILITIES)[number]

export type AbilityImprovementSelection =
  | { kind: 'increase'; increases: Partial<Record<Ability, number>> }
  | { kind: 'feat'; featId: string; abilityIncrease?: Ability; prerequisitesConfirmed?: boolean; notes?: string }

export const SPELL_SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const
export type SpellSlotLevel = (typeof SPELL_SLOT_LEVELS)[number]

export type SpellKind = 'cantrip' | 'prepared' | 'domain' | 'other'

export type SlotRecoveryWindow = 'during-short-rest' | 'after-short-rest'

export type CompanionKind = 'wild-shape' | 'beast-companion' | 'familiar' | 'undead-thrall' | 'other'

/** Rules route for a managed companion. Omitted on older tracker records. */
export type CompanionOrigin =
  | 'find-familiar'
  | 'pact-of-the-chain'
  | 'beast-master'
  | 'homebrew'
  | 'legacy'

export type FamiliarSpiritType = 'celestial' | 'fey' | 'fiend'

export type CompanionStatus = 'active' | 'dismissed' | 'dead' | 'absent'

export type CompanionAttack = {
  name: string
  attackBonus: number
  damage: string
  damageType: string
  notes: string
}

export type CompanionSpeeds = {
  walk: number
  fly: number
  swim: number
  climb: number
  burrow: number
}

export type CompanionAbilityScores = {
  str: number
  dex: number
  con: number
  int: number
  wis: number
  cha: number
}

/**
 * Homebrew-only configuration. Official familiar benefits are never implied
 * here; each benefit must be switched on explicitly.
 */
export type HomebrewCompanionConfig = {
  dmPermitted: boolean
  source: 'template' | 'custom'
  templateId: string
  telepathy: boolean
  sharedSenses: boolean
  resummon: boolean
  canAttack: boolean
  behaviour: string
}

/** Player-facing creature or form tracker. Combat is not resolved by the app. */
export type CompanionRecord = {
  id: string
  kind: CompanionKind
  name: string
  creatureType: string
  size: string
  cr: string
  maxHp: number
  currentHp: number
  ac: number
  speed: string
  notes: string
  origin?: CompanionOrigin
  formId?: string
  /** Library template this companion was copied from. The template itself is never edited. */
  templateId?: string
  description?: string
  appearance?: string
  portraitDataUrl?: string
  speeds?: CompanionSpeeds
  attacks?: CompanionAttack[]
  abilities?: string
  features?: string
  conditions?: string[]
  status?: CompanionStatus
  abilityScores?: CompanionAbilityScores
  proficientSaves?: Ability[]
  proficientSkills?: string[]
  /** Unmodified stat-block numbers. Beast Master derived values are computed from these. */
  baseAc?: number
  baseMaxHp?: number
  baseAttacks?: CompanionAttack[]
  spiritType?: FamiliarSpiritType
  lastCommand?: string
  homebrew?: HomebrewCompanionConfig
}

export const SHEET_SECTION_IDS = [
  'identity',
  'companions',
  'abilities',
  'saves',
  'skills',
  'progression',
  'currency',
  'resources',
  'equipment',
  'personality',
  'backstory',
  'notes',
] as const

export type SheetSectionId = (typeof SHEET_SECTION_IDS)[number]

export const LAYOUT_TAB_IDS = ['combat', 'spells', 'features', 'journal', 'character'] as const
export type LayoutTabId = (typeof LAYOUT_TAB_IDS)[number]

/** Presentation only. Never used to change statistics or rules. */
export type SheetLayout = {
  order: SheetSectionId[]
  hidden: SheetSectionId[]
}

/** One tab’s section order and visibility. Presentation only. */
export type TabLayout = {
  order: string[]
  hidden: string[]
}

export type CharacterTabLayouts = Partial<Record<LayoutTabId, TabLayout>>

export type Spell = {
  id: string
  name: string
  level: number
  kind: SpellKind
  description: string
  notes: string
  concentration: boolean | null
  ritual: boolean | null
  castingTime: string
  range: string
  duration: string
  prepared: boolean
  locked: boolean
}

export type LibrarySpell = {
  /** Backend-only provenance flag: true for SRD-licensed catalogue entries. */
  isSrd: boolean
  /** 2014 PHB class eligibility; backend catalogue metadata, not player-facing text. */
  classLists?: string[]
  id: string
  name: string
  level: number
  school: string
  castingTime: string
  range: string
  components: string[]
  material: string
  duration: string
  concentration: boolean
  ritual: boolean
  description: string
  higherLevel: string
  damageType: string
  attackType: string
  savingThrow: string
  saveEffect: string
  area: string
  healAtSlot: Record<string, string>
  damageAtSlot: Record<string, string>
  damageAtCharacterLevel: Record<string, string>
}

export type EquipmentCategory =
  | 'weapon'
  | 'armor'
  | 'shield'
  | 'wondrous'
  | 'consumable'
  | 'treasure'
  | 'other'

export type ArmorKind = 'light' | 'medium' | 'heavy'

/** Stored weapon reach. Null means the sheet does not record it. */
export type WeaponRange = 'melee' | 'ranged'

/** Stored weapon training. Null means the sheet does not record it. */
export type WeaponTraining = 'simple' | 'martial'

export type Equipment = {
  id: string
  name: string
  description: string
  notes: string
  equipped: boolean
  magicalBonus: number
  category: EquipmentCategory
  /** 2014 armour table. Null for non-armour. Inferred from name when missing. */
  armorKind: ArmorKind | null
  /** Armour class before Dexterity. Null for non-armour. */
  armorBase: number | null
  damage: string
  damageType: string
  attackBonusNote: string
  quantity: number
  charges: number
  maxCharges: number
  attunementRequired: boolean
  attuned: boolean
  /**
   * Optional weapon properties. Missing or null means unknown.
   * The sheet does not invent these on load.
   */
  weaponRange?: WeaponRange | null
  weaponFinesse?: boolean | null
  weaponTraining?: WeaponTraining | null
  /** Specific proficiency id such as `shortswords`, when the class grants one weapon. */
  weaponProficiencyId?: string | null
  /**
   * Catalogue identity copied onto this inventory row.
   * Missing means the row was not added from the catalogue.
   * Editing the row does not change the catalogue.
   */
  catalogId?: string | null
  catalogSource?: string | null
  catalogLicense?: string | null
  /** Copied catalogue weight in pounds, when the source lists one. */
  weightLb?: number | null
  weightLabel?: string | null
  costAmount?: number | null
  costCurrency?: 'cp' | 'sp' | 'ep' | 'gp' | 'pp' | null
  costLabel?: string | null
  /** `custom` marks a manually entered item. Older rows omit this field. */
  inventoryOrigin?: 'catalog' | 'custom' | null
}

export type ExtraWeapon = {
  id: string
  name: string
  attackBonus: string
  damage: string
  damageType: string
  magicalBonus: number
  notes: string
}

export type SpellSlots = Record<SpellSlotLevel, { max: number; used: number }>

export type Overrides = {
  ac: boolean
  speed: boolean
  initiative: boolean
  spellSaveDc: boolean
  spellAttack: boolean
  proficiency: boolean
  abilityMods: Partial<Record<Ability, boolean>>
}

export type Identity = {
  name: string
  race: string
  className: string
  subclass: string
  level: number
  deity: string
  campaign: string
  background: string
  alignment: string
  age: string
  height: string
  appearance: string
  personality: string
  ideals: string
  bonds: string
  flaws: string
  backstory: string
  notes: string
  motto: string
  belief: string
  concept: string
}

export type Concentration = {
  active: boolean
  spellId: string | null
  spellName: string
  notes: string
}

export type DeathSaves = {
  successes: number
  failures: number
  stable: boolean
}

export type ActionEconomy = {
  action: boolean
  bonusAction: boolean
  reaction: boolean
  movement: boolean
  objectInteraction: boolean
}

export type CombatEffect = {
  id: string
  name: string
  notes: string
  concentration: boolean
  remainingTurns: number | null
  expired: boolean
}

export type Currency = {
  cp: number
  sp: number
  ep: number
  gp: number
  pp: number
}

export type ResourceRecharge = 'short' | 'long' | 'dawn' | 'manual'

export type CustomResource = {
  id: string
  name: string
  max: number
  used: number
  recharge: ResourceRecharge
  notes: string
}

export type JournalSession = {
  id: string
  number: number
  date: string
  summary: string
  npcs: string
  locations: string
  quests: string
  discoveries: string
  loot: string
  mysteries: string
  developments: string
}

export type Journal = {
  storySoFar: string
  sessions: JournalSession[]
}

export type ProgressionMode = 'xp' | 'milestone'

export type LevelImprovementRecord =
  | { kind: 'increase'; increases: Partial<Record<Ability, number>> }
  | { kind: 'feat'; featId: string; abilityIncrease?: Ability }

export type RacialSpellGrant = { spellId: string; spellLevel: number; minimumLevel: number; usesPerLongRest: number }

export type CharacterFeatRecord = {
  featId: string
  name: string
  level: number
  abilityIncrease?: Ability
  prerequisite?: string
  source?: string
  license?: string
  notes?: string
  origin?: 'race' | 'asi' | 'manual'
}

export type LevelRecord = {
  level: number
  date: string
  hpGained: number
  notes: string
  asi: string
  features: string
  improvement?: LevelImprovementRecord
}

export type Progression = {
  mode: ProgressionMode
  xp: number
  milestoneNotes: string
  history: LevelRecord[]
}

/**
 * One class on a character. Several entries are multiclassing later.
 * Catalog ids, not display names. Presentation stays on identity.
 */
export type ClassLevel = {
  classId: string
  subclassId: string | null
  levels: number
  /** Feature-id → chosen option ids. Empty until that class needs choices. */
  choices: Record<string, string[]>
}

/** Player-authored homebrew race record. Descriptive only; it never grants mechanics automatically. */
export type CustomRaceProfile = {
  description: string
  abilityBonuses: string
  movement: string
  senses: string
  resistances: string
  proficiencies: string
  languages: string
  traits: string
}

export type CharacterState = {
  version: typeof DATA_VERSION
  identity: Identity
  abilities: Record<Ability, number>
  abilityModOverrides: Partial<Record<Ability, number>>
  maxHp: number
  currentHp: number
  tempHp: number
  ac: number
  speed: number
  initiativeOverride: number | null
  spellSaveDcOverride: number | null
  spellAttackOverride: number | null
  proficiencyOverride: number | null
  /** Explicit spellcasting ability. Null means derive from class. */
  spellcastingAbilityOverride: Ability | null
  overrides: Overrides
  savingThrowProficiency: Record<Ability, boolean>
  skillProficiency: Record<string, boolean>
  /**
   * Source ids that currently grant each skill. `independent` is a sheet tick
   * already present on the character; other ids are class-choice feature ids.
   * Omitted on older records; those ticks stay valid without reinterpretation.
   */
  skillProficiencySources?: Record<string, string[]>
  spells: Spell[]
  preparedSpellIds: string[]
  knownCantripIds: string[]
  /**
   * Ordinary known 1st-level-and-higher spells for known casters (Ranger, Bard).
   * Independent of preparedSpellIds. Omitted on prepared casters.
   */
  knownSpellIds?: string[]
  /**
   * Magical Secrets (and similar any-list grants). Independent of the class
   * known-spell list. Omitted when unused.
   */
  magicalSecretsIds?: string[]
  /**
   * Wizard found-then-inscribe staging list. Independent of spellbookIds.
   * Omitted on non-Wizards and older records.
   */
  wizardFoundSpellIds?: string[]
  /**
   * Wizard spellbook. Ordinary prepared spells come from this list.
   * Independent of knownSpellIds. Wizards never write knownSpellIds.
   * Omitted on non-Wizards and older records.
   */
  spellbookIds?: string[]
  /**
   * Open slot-recovery rest window. Discriminated so Land Natural Recovery
   * (during) and Wizard Arcane Recovery (after finishing) cannot both be
   * available at the same moment. Omitted when no window is open.
   */
  slotRecoveryWindow?: SlotRecoveryWindow
  /**
   * Sorcerer Flexible Casting slots created this rest cycle. These are
   * additional unused slots, independent of the class-table max. They vanish
   * when you finish a long rest. Omitted otherwise.
   */
  createdSpellSlots?: Partial<Record<SpellSlotLevel, number>>
  /**
   * Warlock Pact Magic remaining uses. Independent of spellSlots[1–9].
   * Omitted on non-Warlocks.
   */
  pactMagicUsage?: { max: number; used: number; slotLevel: number }
  /** Rituals from Book of Ancient Secrets. Independent of knownSpellIds. */
  bookOfAncientSecretsIds?: string[]
  fiendishResilienceType?: string
  fiendishResilienceOpen?: boolean
  /** School of Divination Portent d20 results currently held. */
  portentRolls?: number[]
  /** True after a long rest until the Diviner records the Portent dice. */
  portentRollsOpen?: boolean
  /**
   * Expert Divination pending recovery, written only after a validated
   * 2nd-level-or-higher divination slot cast. Omitted otherwise.
   */
  expertDivinationPending?: { spellId: string; slotLevel: SpellSlotLevel }
  /** School of Abjuration Arcane Ward current hit points. Omitted when the ward is not created. */
  arcaneWardHp?: number
  /** Evocation Overchannel uses since the last long rest. */
  overchannelUsesSinceLongRest?: number
  /** Transmuter's Stone may be changed after an eligible transmutation cast. */
  transmuterStoneChangeOpen?: boolean
  /** Active Wild Shape / companion forms. Combat is tracked, not resolved. */
  companions?: CompanionRecord[]
  /** Id of the companion currently used as the character's form, if any. */
  activeFormId?: string | null
  /** DM permission for HOMEbrew companions. Official routes ignore this flag. */
  homebrewCompanionsPermitted?: boolean
  /** Per-character Character-tab layout. Kept so older backups still restore. Presentation only. */
  sheetLayout?: SheetLayout
  /** Per-character layouts for the five main tabs. Presentation only. */
  tabLayouts?: CharacterTabLayouts
  /**
   * Per-character expand/collapse state for layout sections.
   * Presentation only. Separate from hidden and order.
   */
  sectionOpen?: Partial<Record<LayoutTabId, Record<string, boolean>>>
  /**
   * Source ids that currently grant each tool proficiency, parallel to
   * skillProficiencySources. Omitted on older records.
   */
  toolProficiencySources?: Record<string, string[]>
  /** Stable catalogue selections for the character's race and background, when selected. */
  originSelections?: { raceId: string | null; backgroundId: string | null }
  backgroundFeatureNotes?: string
  /** Persisted selectable benefits for the currently selected race and background. */
  originChoiceSelections?: { race?: Record<string, string[]>; background?: Record<string, string[]> }
  /** Feats selected through an Ability Score Improvement or recorded manually. */
  feats?: CharacterFeatRecord[]
  /** Ability scores entered before applying 2014 racial increases. */
  baseAbilityScores?: Record<Ability, number>
  racialAbilityBonuses?: Partial<Record<Ability, number>>
  /** Structured notes for a custom/homebrew race; descriptive only. */
  customRaceProfile?: CustomRaceProfile
  racialFeatureIds?: string[]
  racialDarkvisionFeet?: number
  racialSpeedFeet?: number
  racialDamageResistance?: string
  racialBreathWeapon?: { damageType: string; shape: 'line' | 'cone'; lengthFeet: number; widthFeet?: number }
  racialGrantedCantripIds?: string[]
  racialSpellGrants?: RacialSpellGrant[]
  racialSpellUses?: Record<string, number>
  racialFeatureUses?: Record<string, boolean>
  startingImprovementSelections?: Record<string, AbilityImprovementSelection>
  racialSpellcastingAbility?: Ability
  /** Languages currently known by the character, including manually entered languages. */
  languages?: string[]
  /** Source ids that grant each language, parallel to skill/tool proficiency sources. */
  languageProficiencySources?: Record<string, string[]>
  customLibrarySpells: LibrarySpell[]
  spellNotes: Record<string, string>
  spellSlots: SpellSlots
  wardingFlare: { max: number; used: number }
  channelDivinity: { max: number; used: number }
  hitDice: { die: number; max: number; used: number }
  equipment: Equipment[]
  extraWeapons: ExtraWeapon[]
  conditions: string[]
  conditionNotes: string
  concentration: Concentration
  deathSaves: DeathSaves
  exhaustion: number
  actionEconomy: ActionEconomy
  effects: CombatEffect[]
  currency: Currency
  customResources: CustomResource[]
  /**
   * Usage only for engine-owned class resources (id → used).
   * Maximums and recharge come from the class definition, not this map.
   * Engine-backed 2014 Clerics migrate dedicated Channel/Flare used counts
   * here once on load/import; dedicated fields are then zeroed. Do not copy
   * on every render or save. Omitted on characters that do not use the engine.
   */
  classResourceUsage?: Record<string, { used: number }>
  /**
   * 2014 Cleric replace-all-after-long-rest policy only.
   * true or omitted: ordinary prepared spells may be changed (new sheets and
   * older backups get one initial opportunity). false: locked until the next
   * long rest. Omitted on classes that do not use that policy.
   */
  spellPreparationOpen?: boolean
  /**
   * 2014 Cleric cantrip selection window. true or omitted: ordinary cantrips
   * may be chosen (new sheets and older backups get one initial opportunity).
   * false: locked except for one replacement when gaining a Cleric level.
   * Granted bonus cantrips such as Light Domain *light* are never dropped.
   */
  cantripSelectionOpen?: boolean
  /**
   * Known-spell selection window for classes with a known list.
   * true or omitted: ordinary known spells may be chosen (new sheets and
   * older backups get one initial opportunity). false: locked except for
   * learning new slots and replacing one spell when gaining a class level.
   */
  knownSpellSelectionOpen?: boolean
  journal: Journal
  progression: Progression
  /**
   * Structured class levels. identity.className / subclass remain the
   * presentation strings for the sheet. Future multiclassing adds entries here
   * without changing identity or the library envelope.
   */
  classes: ClassLevel[]
  /** Unrecognised fields preserved on round-trip. The app does not interpret them. */
  unrecognized: Record<string, unknown>
}

export type BackupFile = {
  version: number
  savedAt: string
  app: 'adrik-companion'
  character: CharacterState
  /** Authoritative ruleset. Omitted on pre-Milestone 2.2 files (treated as 2014). */
  ruleset?: RulesetId
}

export const ABILITY_LABELS: Record<Ability, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
}

export const SKILLS: { id: string; name: string; ability: Ability }[] = [
  { id: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { id: 'animal-handling', name: 'Animal Handling', ability: 'wis' },
  { id: 'arcana', name: 'Arcana', ability: 'int' },
  { id: 'athletics', name: 'Athletics', ability: 'str' },
  { id: 'deception', name: 'Deception', ability: 'cha' },
  { id: 'history', name: 'History', ability: 'int' },
  { id: 'insight', name: 'Insight', ability: 'wis' },
  { id: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { id: 'investigation', name: 'Investigation', ability: 'int' },
  { id: 'medicine', name: 'Medicine', ability: 'wis' },
  { id: 'nature', name: 'Nature', ability: 'int' },
  { id: 'perception', name: 'Perception', ability: 'wis' },
  { id: 'performance', name: 'Performance', ability: 'cha' },
  { id: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { id: 'religion', name: 'Religion', ability: 'int' },
  { id: 'sleight-of-hand', name: 'Sleight of Hand', ability: 'dex' },
  { id: 'stealth', name: 'Stealth', ability: 'dex' },
  { id: 'survival', name: 'Survival', ability: 'wis' },
]

export const CONDITIONS = [
  'Blinded',
  'Charmed',
  'Deafened',
  'Frightened',
  'Grappled',
  'Incapacitated',
  'Invisible',
  'Paralyzed',
  'Petrified',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned',
  'Unconscious',
] as const

export const EXHAUSTION_EFFECTS = [
  'No exhaustion.',
  'Disadvantage on ability checks.',
  'Speed halved.',
  'Disadvantage on attack rolls and saving throws.',
  'Hit point maximum halved.',
  'Speed reduced to 0.',
  'Death.',
] as const

export const EMPTY_ACTION_ECONOMY: ActionEconomy = {
  action: true,
  bonusAction: true,
  reaction: true,
  movement: true,
  objectInteraction: true,
}

export const EMPTY_CONCENTRATION: Concentration = {
  active: false,
  spellId: null,
  spellName: '',
  notes: '',
}

export const EMPTY_DEATH_SAVES: DeathSaves = {
  successes: 0,
  failures: 0,
  stable: false,
}

export const EMPTY_CURRENCY: Currency = {
  cp: 0,
  sp: 0,
  ep: 0,
  gp: 0,
  pp: 0,
}

export function emptySpellSlots(): SpellSlots {
  return {
    1: { max: 0, used: 0 },
    2: { max: 0, used: 0 },
    3: { max: 0, used: 0 },
    4: { max: 0, used: 0 },
    5: { max: 0, used: 0 },
    6: { max: 0, used: 0 },
    7: { max: 0, used: 0 },
    8: { max: 0, used: 0 },
    9: { max: 0, used: 0 },
  }
}

/** 2014 Player’s Handbook rules. Do not mix with 2024 unless the user picks another ruleset. */
export const RULESET_2014_5E = 'dnd-5e-2014' as const
/** 2024 Player’s Handbook. Available when the player chooses it. Class content is still incomplete. */
export const RULESET_2024_5E = 'dnd-5e-2024' as const
export type RulesetId = typeof RULESET_2014_5E | typeof RULESET_2024_5E

export const LIBRARY_FORMAT = 'adrik-companion-library' as const
export const LIBRARY_FORMAT_VERSION = 1 as const
export const ADRIK_LOCAL_ID = 'local-adrik-frostbeard' as const

/**
 * Envelope around one CharacterState. Phase 1 defines this so later work can
 * store many characters without changing the sheet itself.
 */
export type CharacterRecord = {
  id: string
  ownerUserId: string | null
  /** Reserved for later campaign membership. Unused in Milestone 2. */
  campaignId: string | null
  ruleset: RulesetId
  schemaVersion: number
  createdAt: string
  updatedAt: string
  archived: boolean
  state: CharacterState
}

export type LocalCharacterLibrary = {
  format: typeof LIBRARY_FORMAT
  formatVersion: typeof LIBRARY_FORMAT_VERSION
  activeCharacterId: string
  characters: CharacterRecord[]
  /** Default Character-tab layout copied onto newly created characters only. */
  sheetLayoutDefaults?: SheetLayout
  /** Default per-tab layouts copied onto newly created characters only. */
  tabLayoutDefaults?: CharacterTabLayouts
  /** When false or omitted, gameplay screens show no layout controls. */
  layoutCustomisationEnabled?: boolean
}
