export const DATA_VERSION = 1 as const

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const
export type Ability = (typeof ABILITIES)[number]

export const SPELL_SLOT_LEVELS = [1, 2, 3] as const
export type SpellSlotLevel = (typeof SPELL_SLOT_LEVELS)[number]

export type SpellKind = 'cantrip' | 'prepared' | 'domain' | 'other'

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

export type EquipmentCategory = 'weapon' | 'armor' | 'shield' | 'wondrous' | 'other'

export type Equipment = {
  id: string
  name: string
  description: string
  notes: string
  equipped: boolean
  magicalBonus: number
  category: EquipmentCategory
  damage: string
  damageType: string
  attackBonusNote: string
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
  overrides: Overrides
  savingThrowProficiency: Record<Ability, boolean>
  skillProficiency: Record<string, boolean>
  spells: Spell[]
  spellSlots: SpellSlots
  wardingFlare: { max: number; used: number }
  channelDivinity: { max: number; used: number }
  hitDice: { die: number; max: number; used: number }
  equipment: Equipment[]
  extraWeapons: ExtraWeapon[]
  conditions: string[]
  conditionNotes: string
}

export type BackupFile = {
  version: typeof DATA_VERSION
  savedAt: string
  app: 'adrik-companion'
  character: CharacterState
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
