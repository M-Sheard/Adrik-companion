import { abilityModifier } from '../logic/calculations.ts'
import { startingHitPoints } from '../logic/hitPoints.ts'
import { resolveCreatedClass } from '../logic/identity.ts'
import { DEFAULT_NEW_CHARACTER_RULESET } from '../logic/ruleset.ts'
import type { CharacterState, Identity, RulesetId, Spell } from '../types.ts'
import { RULESET_2014_5E } from '../types.ts'
import {
  DATA_VERSION,
  EMPTY_ACTION_ECONOMY,
  EMPTY_CONCENTRATION,
  EMPTY_CURRENCY,
  EMPTY_DEATH_SAVES,
  SKILLS,
  emptySpellSlots,
} from '../types.ts'

function skillProficiency(): Record<string, boolean> {
  const map: Record<string, boolean> = {}
  for (const skill of SKILLS) map[skill.id] = false
  return map
}

function spell(partial: Pick<Spell, 'id' | 'name' | 'level' | 'kind'> & Partial<Spell>): Spell {
  const kind = partial.kind
  const base: Spell = {
    id: partial.id,
    name: partial.name,
    level: partial.level,
    kind,
    description: partial.description ?? '',
    notes: partial.notes ?? '',
    concentration: partial.concentration ?? null,
    ritual: partial.ritual ?? null,
    castingTime: partial.castingTime ?? '',
    range: partial.range ?? '',
    duration: partial.duration ?? '',
    prepared: partial.prepared ?? (kind === 'domain' || kind === 'cantrip'),
    locked: kind === 'domain' ? true : Boolean(partial.locked),
  }
  return base
}

export const DOMAIN_SPELL_IDS = [
  'domain-burning-hands',
  'domain-faerie-fire',
  'domain-flaming-sphere',
  'domain-scorching-ray',
  'domain-daylight',
  'domain-fireball',
] as const

const DOMAIN_NOTE = 'Always prepared. Light Domain. Does not count against prepared cleric spells.'

/** Light Domain sheet rows. Class content, not a character template. */
export const LIGHT_DOMAIN_SHEET_SPELLS: Spell[] = [
  spell({
    id: 'domain-burning-hands',
    name: 'Burning Hands',
    level: 1,
    kind: 'domain',
    notes: DOMAIN_NOTE,
  }),
  spell({
    id: 'domain-faerie-fire',
    name: 'Faerie Fire',
    level: 1,
    kind: 'domain',
    notes: DOMAIN_NOTE,
  }),
  spell({
    id: 'domain-flaming-sphere',
    name: 'Flaming Sphere',
    level: 2,
    kind: 'domain',
    notes: DOMAIN_NOTE,
  }),
  spell({
    id: 'domain-scorching-ray',
    name: 'Scorching Ray',
    level: 2,
    kind: 'domain',
    notes: DOMAIN_NOTE,
  }),
  spell({
    id: 'domain-daylight',
    name: 'Daylight',
    level: 3,
    kind: 'domain',
    notes: DOMAIN_NOTE,
  }),
  spell({
    id: 'domain-fireball',
    name: 'Fireball',
    level: 3,
    kind: 'domain',
    notes: DOMAIN_NOTE,
  }),
]

export type NewCharacterDraft = {
  name: string
  race: string
  className: string
  subclass: string
  level: number
  /** Defaults to 2014 when omitted. */
  ruleset?: RulesetId
  /** Catalog class id. Authoritative for gameplay when present and valid. */
  classId?: string | null
  /** Catalog subclass id. Ignored when it does not belong to classId. */
  subclassId?: string | null
  /** Entered ability scores. Omitted only for sheets that are not created through the form. */
  abilities?: CharacterState['abilities']
}

function clampAbility(score: number): number {
  return Math.max(1, Math.min(30, Math.floor(score) || 1))
}

export function parseAbilityScore(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const score = Number(trimmed)
  if (!Number.isInteger(score) || score < 1 || score > 30) return null
  return score
}

function emptyIdentity(): Identity {
  return {
    name: '',
    race: '',
    className: '',
    subclass: '',
    level: 1,
    deity: '',
    campaign: '',
    background: '',
    alignment: '',
    age: '',
    height: '',
    appearance: '',
    personality: '',
    ideals: '',
    bonds: '',
    flaws: '',
    backstory: '',
    notes: '',
    motto: '',
    belief: '',
    concept: '',
  }
}

/** Empty sheet for a new character. Does not copy another character’s gear, spells, or story. */
export function createBlankCharacter(draft: NewCharacterDraft): CharacterState {
  const level = Math.max(1, Math.min(20, Math.floor(draft.level) || 1))
  const ruleset = draft.ruleset ?? DEFAULT_NEW_CHARACTER_RULESET
  const resolved = resolveCreatedClass({
    className: draft.className,
    subclass: draft.subclass,
    level,
    ruleset,
    classId: draft.classId,
    subclassId: draft.subclassId,
  })
  const hitDie = resolved.hitDie
  const classes = resolved.classes
  const abilities = draft.abilities
    ? {
        str: clampAbility(draft.abilities.str),
        dex: clampAbility(draft.abilities.dex),
        con: clampAbility(draft.abilities.con),
        int: clampAbility(draft.abilities.int),
        wis: clampAbility(draft.abilities.wis),
        cha: clampAbility(draft.abilities.cha),
      }
    : { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }
  const maxHp = startingHitPoints({
    level,
    hitDie,
    conMod: abilityModifier(abilities.con),
    race: draft.race.trim(),
    ruleset,
    subclassId: classes[0]?.subclassId,
  })
  return {
    version: DATA_VERSION,
    identity: {
      ...emptyIdentity(),
      name: draft.name.trim() || 'Unnamed character',
      race: draft.race.trim(),
      className: resolved.className,
      subclass: resolved.subclass,
      level,
    },
    abilities,
    abilityModOverrides: {},
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac: 10,
    speed: 30,
    initiativeOverride: null,
    spellSaveDcOverride: null,
    spellAttackOverride: null,
    proficiencyOverride: null,
    spellcastingAbilityOverride: null,
    overrides: {
      ac: false,
      speed: false,
      initiative: false,
      spellSaveDc: false,
      spellAttack: false,
      proficiency: false,
      abilityMods: {},
    },
    savingThrowProficiency: {
      str: false,
      dex: false,
      con: false,
      int: false,
      wis: false,
      cha: false,
    },
    skillProficiency: skillProficiency(),
    originSelections: { raceId: null, backgroundId: null },
    backgroundFeatureNotes: '',
    languages: [],
    spells: [],
    spellSlots: emptySpellSlots(),
    wardingFlare: { max: 0, used: 0 },
    channelDivinity: { max: 0, used: 0 },
    hitDice: { die: hitDie, max: level, used: 0 },
    equipment: [],
    extraWeapons: [],
    conditions: [],
    conditionNotes: '',
    preparedSpellIds: [],
    knownCantripIds: [],
    knownSpellIds: [],
    magicalSecretsIds: [],
    customLibrarySpells: [],
    spellNotes: {},
    concentration: { ...EMPTY_CONCENTRATION },
    deathSaves: { ...EMPTY_DEATH_SAVES },
    exhaustion: 0,
    actionEconomy: { ...EMPTY_ACTION_ECONOMY },
    effects: [],
    currency: { ...EMPTY_CURRENCY },
    customResources: [],
    journal: { storySoFar: '', sessions: [] },
    feats: [],
    progression: { mode: 'xp', xp: 0, milestoneNotes: '', history: [] },
    classes,
    ...(ruleset === RULESET_2014_5E && classes[0]?.classId === 'cleric'
      ? { spellPreparationOpen: true, cantripSelectionOpen: true }
      : {}),
    unrecognized: {},
  }
}
