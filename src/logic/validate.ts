import { createDefaultAdrik, DOMAIN_SPELL_IDS } from '../data/defaults.ts'
import type { Ability, BackupFile, CharacterState, Spell, SpellKind } from '../types.ts'
import { ABILITIES, DATA_VERSION, SKILLS, SPELL_SLOT_LEVELS } from '../types.ts'

export type ValidateResult =
  | { ok: true; character: CharacterState }
  | { ok: false; errors: string[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

const SPELL_KINDS: SpellKind[] = ['cantrip', 'prepared', 'domain', 'other']

function parseSpell(raw: unknown, index: number, errors: string[]): Spell | null {
  if (!isRecord(raw)) {
    errors.push(`Spell ${index + 1} is not an object.`)
    return null
  }
  const kind = raw.kind
  if (typeof kind !== 'string' || !SPELL_KINDS.includes(kind as SpellKind)) {
    errors.push(`Spell ${index + 1} has an invalid category.`)
    return null
  }
  const name = asString(raw.name)
  if (!name.trim()) {
    errors.push(`Spell ${index + 1} is missing a name.`)
    return null
  }
  const locked = kind === 'domain' ? true : asBool(raw.locked, false)
  return {
    id: asString(raw.id, `spell-${index}`),
    name,
    level: Math.max(0, Math.min(9, Math.floor(asNumber(raw.level, 0)))),
    kind: kind as SpellKind,
    description: asString(raw.description),
    notes: asString(raw.notes),
    concentration: typeof raw.concentration === 'boolean' ? raw.concentration : null,
    ritual: typeof raw.ritual === 'boolean' ? raw.ritual : null,
    castingTime: asString(raw.castingTime),
    range: asString(raw.range),
    duration: asString(raw.duration),
    prepared: asBool(raw.prepared, kind === 'domain' || kind === 'cantrip'),
    locked,
  }
}

function ensureDomainSpells(spells: Spell[]): Spell[] {
  const defaults = createDefaultAdrik().spells.filter((s) => s.kind === 'domain')
  const byId = new Map(spells.map((s) => [s.id, s]))
  const next = spells.map((s) =>
    s.kind === 'domain' ? { ...s, locked: true, prepared: true } : s,
  )
  for (const domain of defaults) {
    if (!byId.has(domain.id) && !next.some((s) => s.kind === 'domain' && s.name === domain.name)) {
      next.push(domain)
    }
  }
  return next
}

export function parseCharacter(raw: unknown, errors: string[]): CharacterState | null {
  if (!isRecord(raw)) {
    errors.push('Character data is missing.')
    return null
  }
  const fallback = createDefaultAdrik()
  const identityRaw = isRecord(raw.identity) ? raw.identity : {}
  const abilitiesRaw = isRecord(raw.abilities) ? raw.abilities : {}
  const abilities = { ...fallback.abilities }
  for (const ability of ABILITIES) {
    abilities[ability] = Math.max(1, Math.min(30, Math.floor(asNumber(abilitiesRaw[ability], abilities[ability]))))
  }

  const savingRaw = isRecord(raw.savingThrowProficiency) ? raw.savingThrowProficiency : {}
  const savingThrowProficiency = { ...fallback.savingThrowProficiency }
  for (const ability of ABILITIES) {
    savingThrowProficiency[ability] = asBool(savingRaw[ability], savingThrowProficiency[ability])
  }

  const skillRaw = isRecord(raw.skillProficiency) ? raw.skillProficiency : {}
  const skillProficiency: Record<string, boolean> = { ...fallback.skillProficiency }
  for (const skill of SKILLS) {
    skillProficiency[skill.id] = asBool(skillRaw[skill.id], false)
  }

  const slotsRaw = isRecord(raw.spellSlots) ? raw.spellSlots : {}
  const spellSlots = { ...fallback.spellSlots }
  for (const level of SPELL_SLOT_LEVELS) {
    const row = isRecord(slotsRaw[level]) ? slotsRaw[level] : {}
    const max = Math.max(0, Math.floor(asNumber(row.max, spellSlots[level].max)))
    const used = Math.min(max, Math.max(0, Math.floor(asNumber(row.used, 0))))
    spellSlots[level] = { max, used }
  }

  const spells: Spell[] = []
  if (raw.spells !== undefined && !Array.isArray(raw.spells)) {
    errors.push('Spells must be a list.')
    return null
  }
  if (Array.isArray(raw.spells)) {
    raw.spells.forEach((item, i) => {
      const parsed = parseSpell(item, i, errors)
      if (parsed) spells.push(parsed)
    })
  } else {
    spells.push(...fallback.spells)
  }

  const overridesRaw = isRecord(raw.overrides) ? raw.overrides : {}
  const abilityModOverridesRaw = isRecord(raw.abilityModOverrides) ? raw.abilityModOverrides : {}
  const abilityModOverrides: Partial<Record<Ability, number>> = {}
  const abilityModFlags: Partial<Record<Ability, boolean>> = {}
  const flagsRaw = isRecord(overridesRaw.abilityMods) ? overridesRaw.abilityMods : {}
  for (const ability of ABILITIES) {
    if (typeof abilityModOverridesRaw[ability] === 'number') {
      abilityModOverrides[ability] = abilityModOverridesRaw[ability] as number
    }
    if (typeof flagsRaw[ability] === 'boolean') {
      abilityModFlags[ability] = flagsRaw[ability] as boolean
    }
  }

  const equipment = Array.isArray(raw.equipment)
    ? raw.equipment
        .filter(isRecord)
        .map((item, i) => ({
          id: asString(item.id, `eq-${i}`),
          name: asString(item.name, 'Unnamed item'),
          description: asString(item.description),
          notes: asString(item.notes),
          equipped: asBool(item.equipped, false),
          magicalBonus: asNumber(item.magicalBonus, 0),
          category: (['weapon', 'armor', 'shield', 'wondrous', 'other'] as const).includes(
            item.category as never,
          )
            ? (item.category as CharacterState['equipment'][number]['category'])
            : 'other',
          damage: asString(item.damage),
          damageType: asString(item.damageType),
          attackBonusNote: asString(item.attackBonusNote),
        }))
    : fallback.equipment

  const extraWeapons = Array.isArray(raw.extraWeapons)
    ? raw.extraWeapons.filter(isRecord).map((item, i) => ({
        id: asString(item.id, `wpn-${i}`),
        name: asString(item.name, 'Weapon'),
        attackBonus: asString(item.attackBonus),
        damage: asString(item.damage),
        damageType: asString(item.damageType),
        magicalBonus: asNumber(item.magicalBonus, 0),
        notes: asString(item.notes),
      }))
    : []

  const conditions = Array.isArray(raw.conditions)
    ? raw.conditions.filter((c): c is string => typeof c === 'string')
    : []

  const maxHp = Math.max(1, Math.floor(asNumber(raw.maxHp, fallback.maxHp)))
  const warding = isRecord(raw.wardingFlare) ? raw.wardingFlare : {}
  const channel = isRecord(raw.channelDivinity) ? raw.channelDivinity : {}
  const hitDiceRaw = isRecord(raw.hitDice) ? raw.hitDice : {}
  const wardingMax = Math.max(0, Math.floor(asNumber(warding.max, 4)))
  const channelMax = Math.max(0, Math.floor(asNumber(channel.max, 1)))
  const hitMax = Math.max(0, Math.floor(asNumber(hitDiceRaw.max, 5)))

  const character: CharacterState = {
    version: DATA_VERSION,
    identity: {
      name: asString(identityRaw.name, fallback.identity.name),
      race: asString(identityRaw.race, fallback.identity.race),
      className: asString(identityRaw.className, fallback.identity.className),
      subclass: asString(identityRaw.subclass, fallback.identity.subclass),
      level: Math.max(1, Math.min(20, Math.floor(asNumber(identityRaw.level, 5)))),
      deity: asString(identityRaw.deity, fallback.identity.deity),
      campaign: asString(identityRaw.campaign, fallback.identity.campaign),
      background: asString(identityRaw.background),
      alignment: asString(identityRaw.alignment),
      age: asString(identityRaw.age),
      height: asString(identityRaw.height),
      appearance: asString(identityRaw.appearance),
      personality: asString(identityRaw.personality, fallback.identity.personality),
      ideals: asString(identityRaw.ideals, fallback.identity.ideals),
      bonds: asString(identityRaw.bonds, fallback.identity.bonds),
      flaws: asString(identityRaw.flaws, fallback.identity.flaws),
      backstory: asString(identityRaw.backstory, fallback.identity.backstory),
      notes: asString(identityRaw.notes),
      motto: asString(identityRaw.motto, fallback.identity.motto),
      belief: asString(identityRaw.belief, fallback.identity.belief),
      concept: asString(identityRaw.concept, fallback.identity.concept),
    },
    abilities,
    abilityModOverrides,
    maxHp,
    currentHp: Math.min(maxHp, Math.max(0, Math.floor(asNumber(raw.currentHp, maxHp)))),
    tempHp: Math.max(0, Math.floor(asNumber(raw.tempHp, 0))),
    ac: Math.floor(asNumber(raw.ac, 18)),
    speed: Math.max(0, Math.floor(asNumber(raw.speed, 30))),
    initiativeOverride: asNullableNumber(raw.initiativeOverride),
    spellSaveDcOverride: asNullableNumber(raw.spellSaveDcOverride),
    spellAttackOverride: asNullableNumber(raw.spellAttackOverride),
    proficiencyOverride: asNullableNumber(raw.proficiencyOverride),
    overrides: {
      ac: asBool(overridesRaw.ac, true),
      speed: asBool(overridesRaw.speed, true),
      initiative: asBool(overridesRaw.initiative, false),
      spellSaveDc: asBool(overridesRaw.spellSaveDc, false),
      spellAttack: asBool(overridesRaw.spellAttack, false),
      proficiency: asBool(overridesRaw.proficiency, false),
      abilityMods: abilityModFlags,
    },
    savingThrowProficiency,
    skillProficiency,
    spells: ensureDomainSpells(spells),
    spellSlots,
    wardingFlare: {
      max: wardingMax,
      used: Math.min(wardingMax, Math.max(0, Math.floor(asNumber(warding.used, 0)))),
    },
    channelDivinity: {
      max: channelMax,
      used: Math.min(channelMax, Math.max(0, Math.floor(asNumber(channel.used, 0)))),
    },
    hitDice: {
      die: Math.max(4, Math.floor(asNumber(hitDiceRaw.die, 8))),
      max: hitMax,
      used: Math.min(hitMax, Math.max(0, Math.floor(asNumber(hitDiceRaw.used, 0)))),
    },
    equipment: equipment.length ? equipment : fallback.equipment,
    extraWeapons,
    conditions,
    conditionNotes: asString(raw.conditionNotes),
  }

  return character
}

export function validateBackup(raw: unknown): ValidateResult {
  const errors: string[] = []
  if (raw == null) {
    return { ok: false, errors: ['The file is empty.'] }
  }
  if (!isRecord(raw)) {
    return { ok: false, errors: ['That file is not a valid Adrik Companion backup.'] }
  }

  const payload = isRecord(raw.character) ? raw.character : raw
  if (raw.app && raw.app !== 'adrik-companion') {
    errors.push('This file does not look like an Adrik Companion backup.')
  }
  if (raw.version != null && raw.version !== DATA_VERSION && payload.version == null) {
    errors.push(`Unsupported backup version (${String(raw.version)}).`)
  }

  const character = parseCharacter(payload, errors)
  if (!character || errors.length) {
    return { ok: false, errors: errors.length ? errors : ['Could not read the character data.'] }
  }
  return { ok: true, character }
}

export function toBackup(character: CharacterState, savedAt: string): BackupFile {
  return {
    version: DATA_VERSION,
    savedAt,
    app: 'adrik-companion',
    character,
  }
}

export function migrateCharacter(character: CharacterState): CharacterState {
  const withDomain = {
    ...character,
    version: DATA_VERSION,
    spells: ensureDomainSpells(character.spells).map((s) =>
      DOMAIN_SPELL_IDS.includes(s.id as (typeof DOMAIN_SPELL_IDS)[number])
        ? { ...s, kind: 'domain' as const, locked: true, prepared: true }
        : s,
    ),
  }
  return withDomain
}
