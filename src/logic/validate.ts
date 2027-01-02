import { createBlankCharacter, DOMAIN_SPELL_IDS, LIGHT_DOMAIN_SHEET_SPELLS } from '../data/defaults.ts'
import { canonicalSpellId, canonicalSpellIds, emptyLibrarySpell, isDomainSpellId, matchLibraryIdByName } from '../data/spellLibrary.ts'
import { inferArmorFromName } from './classRules.ts'
import { applyEngineSheetMigration } from './classAutomation.ts'
import { refreshManagedCompanions } from './classEngine/companionRules.ts'
import { classLevelsFromIdentity, hitDieForClass, isLightDomain } from './identity.ts'
import { parseRulesetField } from './ruleset.ts'
import { parseSectionOpen, parseTabLayouts, resolveSheetLayout } from './sheetLayout.ts'
import type {
  Ability,
  AbilityImprovementSelection,
  ArmorKind,
  BackupFile,
  CharacterState,
  CharacterFeatRecord,
  LevelImprovementRecord,
  CompanionAttack,
  CompanionKind,
  CompanionOrigin,
  CompanionRecord,
  CompanionSpeeds,
  CompanionStatus,
  FamiliarSpiritType,
  HomebrewCompanionConfig,
  SheetLayout,
  SheetSectionId,
  ClassLevel,
  CombatEffect,
  CustomResource,
  Equipment,
  EquipmentCategory,
  JournalSession,
  LibrarySpell,
  ResourceRecharge,
  RulesetId,
  Spell,
  SpellKind,
  SpellSlotLevel,
} from '../types.ts'
import {
  ABILITIES,
  DATA_VERSION,
  EMPTY_ACTION_ECONOMY,
  EMPTY_CONCENTRATION,
  EMPTY_CURRENCY,
  EMPTY_DEATH_SAVES,
  RULESET_2014_5E,
  SHEET_SECTION_IDS,
  SKILLS,
  SPELL_SLOT_LEVELS,
  emptySpellSlots,
} from '../types.ts'

export type ValidateResult =
  | { ok: true; character: CharacterState; ruleset: RulesetId }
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
const ARMOR_KINDS: ArmorKind[] = ['light', 'medium', 'heavy']

const KNOWN_CHARACTER_KEYS = new Set([
  'version',
  'identity',
  'abilities',
  'abilityModOverrides',
  'maxHp',
  'currentHp',
  'tempHp',
  'ac',
  'speed',
  'initiativeOverride',
  'spellSaveDcOverride',
  'spellAttackOverride',
  'proficiencyOverride',
  'spellcastingAbilityOverride',
  'overrides',
  'savingThrowProficiency',
  'skillProficiency',
  'skillProficiencySources',
  'spells',
  'preparedSpellIds',
  'knownCantripIds',
  'knownSpellIds',
  'magicalSecretsIds',
  'wizardFoundSpellIds',
  'spellbookIds',
  'slotRecoveryWindow',
  'createdSpellSlots',
  'pactMagicUsage',
  'bookOfAncientSecretsIds',
  'fiendishResilienceType',
  'fiendishResilienceOpen',
  'portentRolls',
  'portentRollsOpen',
  'expertDivinationPending',
  'arcaneWardHp',
  'overchannelUsesSinceLongRest',
  'transmuterStoneChangeOpen',
  'companions',
  'activeFormId',
  'homebrewCompanionsPermitted',
  'sheetLayout',
  'tabLayouts',
  'sectionOpen',
  'toolProficiencySources',
  'feats',
  'originSelections',
  'backgroundFeatureNotes',
  'originChoiceSelections',
  'baseAbilityScores',
  'racialAbilityBonuses',
  'racialFeatureIds',
  'racialDarkvisionFeet',
  'racialSpeedFeet',
  'racialDamageResistance',
  'racialBreathWeapon',
  'racialGrantedCantripIds',
  'racialSpellGrants',
  'racialSpellUses',
  'racialFeatureUses',
  'startingImprovementSelections',
  'racialSpellcastingAbility',
  'languages',
  'languageProficiencySources',
  'customLibrarySpells',
  'spellNotes',
  'spellSlots',
  'wardingFlare',
  'channelDivinity',
  'hitDice',
  'equipment',
  'extraWeapons',
  'conditions',
  'conditionNotes',
  'concentration',
  'deathSaves',
  'exhaustion',
  'actionEconomy',
  'effects',
  'currency',
  'customResources',
  'classResourceUsage',
  'spellPreparationOpen',
  'cantripSelectionOpen',
  'knownSpellSelectionOpen',
  'journal',
  'progression',
  'classes',
  'unrecognized',
  'character',
])

function collectUnrecognized(raw: Record<string, unknown>): Record<string, unknown> {
  const extra: Record<string, unknown> = isRecord(raw.unrecognized) ? { ...raw.unrecognized } : {}
  for (const [key, value] of Object.entries(raw)) {
    if (!KNOWN_CHARACTER_KEYS.has(key)) extra[key] = value
  }
  return extra
}

export function serializeCharacter(state: CharacterState): Record<string, unknown> {
  const { unrecognized, ...rest } = state
  return { ...unrecognized, ...rest }
}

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
  const byId = new Map(spells.map((s) => [s.id, s]))
  const next = spells.map((s) =>
    s.kind === 'domain' ? { ...s, locked: true, prepared: true } : s,
  )
  for (const domain of LIGHT_DOMAIN_SHEET_SPELLS) {
    if (!byId.has(domain.id) && !next.some((s) => s.kind === 'domain' && s.name === domain.name)) {
      next.push({ ...domain })
    }
  }
  return next
}

function parseSkillProficiencySources(raw: unknown): Record<string, string[]> | undefined {
  if (!isRecord(raw)) return undefined
  const sources: Record<string, string[]> = {}
  for (const [skillId, value] of Object.entries(raw)) {
    if (!skillId || !Array.isArray(value)) continue
    const ids = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    if (ids.length) sources[skillId] = ids
  }
  return Object.keys(sources).length ? sources : undefined
}

function parseClassResourceUsage(raw: unknown): Record<string, { used: number }> | undefined {
  if (!isRecord(raw)) return undefined
  const usage: Record<string, { used: number }> = {}
  for (const [id, value] of Object.entries(raw)) {
    if (id === 'channel-divinity' || id === 'warding-flare') continue
    if (!isRecord(value)) continue
    usage[id] = { used: Math.max(0, Math.floor(asNumber(value.used, 0))) }
  }
  return Object.keys(usage).length ? usage : undefined
}

const COMPANION_KINDS: CompanionKind[] = [
  'wild-shape',
  'beast-companion',
  'familiar',
  'undead-thrall',
  'other',
]

const COMPANION_ORIGINS: CompanionOrigin[] = [
  'find-familiar',
  'pact-of-the-chain',
  'beast-master',
  'homebrew',
  'legacy',
]

const COMPANION_STATUSES: CompanionStatus[] = ['active', 'dismissed', 'dead', 'absent']
const SPIRIT_TYPES: FamiliarSpiritType[] = ['celestial', 'fey', 'fiend']
const PORTRAIT_LIMIT = 80_000

function parseCreatedSpellSlots(raw: unknown): Partial<Record<SpellSlotLevel, number>> | undefined {
  if (!isRecord(raw)) return undefined
  const next: Partial<Record<SpellSlotLevel, number>> = {}
  for (const level of SPELL_SLOT_LEVELS) {
    const value = raw[String(level)]
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      next[level] = Math.floor(value)
    }
  }
  return Object.keys(next).length ? next : undefined
}

function parsePactMagicUsage(raw: unknown): { max: number; used: number; slotLevel: number } | undefined {
  if (!isRecord(raw)) return undefined
  const max = Math.max(0, Math.floor(asNumber(raw.max, 0)))
  const used = Math.min(max, Math.max(0, Math.floor(asNumber(raw.used, 0))))
  const slotLevel = Math.min(9, Math.max(1, Math.floor(asNumber(raw.slotLevel, 1))))
  if (max <= 0 && used <= 0) return undefined
  return { max, used, slotLevel }
}

function parseExpertDivinationPending(
  raw: unknown,
): { spellId: string; slotLevel: SpellSlotLevel } | undefined {
  if (!isRecord(raw)) return undefined
  const spellId = typeof raw.spellId === 'string' ? raw.spellId.trim() : ''
  const slotLevel = Math.floor(asNumber(raw.slotLevel, 0)) as SpellSlotLevel
  if (!spellId || !SPELL_SLOT_LEVELS.includes(slotLevel) || slotLevel < 2) return undefined
  return { spellId, slotLevel }
}

function parsePortentRolls(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const rolls = raw
    .filter((item): item is number => typeof item === 'number' && Number.isInteger(item))
    .map((item) => Math.min(20, Math.max(1, item)))
  return rolls.length ? rolls : undefined
}

function parseSpeeds(raw: unknown): CompanionSpeeds | undefined {
  if (!isRecord(raw)) return undefined
  return {
    walk: Math.max(0, Math.floor(asNumber(raw.walk, 0))),
    fly: Math.max(0, Math.floor(asNumber(raw.fly, 0))),
    swim: Math.max(0, Math.floor(asNumber(raw.swim, 0))),
    climb: Math.max(0, Math.floor(asNumber(raw.climb, 0))),
    burrow: Math.max(0, Math.floor(asNumber(raw.burrow, 0))),
  }
}

function parseAttacks(raw: unknown): CompanionAttack[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const attacks = raw.filter(isRecord).map((item) => ({
    name: asString(item.name, 'Attack'),
    attackBonus: Math.floor(asNumber(item.attackBonus, 0)),
    damage: asString(item.damage),
    damageType: asString(item.damageType),
    notes: asString(item.notes),
  }))
  return attacks.length ? attacks : undefined
}

function parseAbilityScores(raw: unknown): CompanionRecord['abilityScores'] {
  if (!isRecord(raw)) return undefined
  return {
    str: Math.floor(asNumber(raw.str, 10)),
    dex: Math.floor(asNumber(raw.dex, 10)),
    con: Math.floor(asNumber(raw.con, 10)),
    int: Math.floor(asNumber(raw.int, 10)),
    wis: Math.floor(asNumber(raw.wis, 10)),
    cha: Math.floor(asNumber(raw.cha, 10)),
  }
}

function parseHomebrew(raw: unknown): HomebrewCompanionConfig | undefined {
  if (!isRecord(raw)) return undefined
  return {
    dmPermitted: raw.dmPermitted !== false,
    source: raw.source === 'template' ? 'template' : 'custom',
    templateId: asString(raw.templateId),
    telepathy: raw.telepathy === true,
    sharedSenses: raw.sharedSenses === true,
    resummon: raw.resummon === true,
    canAttack: raw.canAttack !== false,
    behaviour: asString(raw.behaviour),
  }
}

function parseCompanions(raw: unknown): CompanionRecord[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const companions = raw.filter(isRecord).map((item, index) => {
    const kind = COMPANION_KINDS.includes(item.kind as CompanionKind) ? (item.kind as CompanionKind) : 'other'
    const maxHp = Math.max(0, Math.floor(asNumber(item.maxHp, 0)))
    const origin = COMPANION_ORIGINS.includes(item.origin as CompanionOrigin)
      ? (item.origin as CompanionOrigin)
      : undefined
    const status = COMPANION_STATUSES.includes(item.status as CompanionStatus)
      ? (item.status as CompanionStatus)
      : undefined
    const spiritType = SPIRIT_TYPES.includes(item.spiritType as FamiliarSpiritType)
      ? (item.spiritType as FamiliarSpiritType)
      : undefined
    const portrait =
      typeof item.portraitDataUrl === 'string' &&
      item.portraitDataUrl.startsWith('data:image/') &&
      item.portraitDataUrl.length <= PORTRAIT_LIMIT
        ? item.portraitDataUrl
        : undefined
    const conditions = Array.isArray(item.conditions)
      ? item.conditions.filter((value): value is string => typeof value === 'string')
      : undefined
    const proficientSaves = Array.isArray(item.proficientSaves)
      ? item.proficientSaves.filter((value): value is Ability => ABILITIES.includes(value as Ability))
      : undefined
    const proficientSkills = Array.isArray(item.proficientSkills)
      ? item.proficientSkills.filter((value): value is string => typeof value === 'string')
      : undefined
    const record: CompanionRecord = {
      id: asString(item.id, `companion-${index}`),
      kind,
      name: asString(item.name, 'Companion'),
      creatureType: asString(item.creatureType),
      size: asString(item.size),
      cr: asString(item.cr),
      maxHp,
      currentHp: Math.min(maxHp, Math.max(0, Math.floor(asNumber(item.currentHp, maxHp)))),
      ac: Math.floor(asNumber(item.ac, 10)),
      speed: asString(item.speed),
      notes: asString(item.notes),
    }
    if (origin) record.origin = origin
    if (typeof item.formId === 'string' && item.formId) record.formId = item.formId
    if (typeof item.templateId === 'string' && item.templateId) record.templateId = item.templateId
    else if (typeof item.formId === 'string' && item.formId) record.templateId = item.formId
    if (typeof item.description === 'string') record.description = item.description
    if (typeof item.appearance === 'string') record.appearance = item.appearance
    if (portrait) record.portraitDataUrl = portrait
    const speeds = parseSpeeds(item.speeds)
    if (speeds) record.speeds = speeds
    const attacks = parseAttacks(item.attacks)
    if (attacks) record.attacks = attacks
    const baseAttacks = parseAttacks(item.baseAttacks)
    if (baseAttacks) record.baseAttacks = baseAttacks
    if (typeof item.abilities === 'string') record.abilities = item.abilities
    if (typeof item.features === 'string') record.features = item.features
    if (conditions) record.conditions = conditions
    if (status) record.status = status
    const abilityScores = parseAbilityScores(item.abilityScores)
    if (abilityScores) record.abilityScores = abilityScores
    if (proficientSaves) record.proficientSaves = proficientSaves
    if (proficientSkills) record.proficientSkills = proficientSkills
    if (typeof item.baseAc === 'number' && Number.isFinite(item.baseAc)) record.baseAc = Math.floor(item.baseAc)
    if (typeof item.baseMaxHp === 'number' && Number.isFinite(item.baseMaxHp)) {
      record.baseMaxHp = Math.max(0, Math.floor(item.baseMaxHp))
    }
    if (spiritType) record.spiritType = spiritType
    if (typeof item.lastCommand === 'string') record.lastCommand = item.lastCommand
    const homebrew = origin === 'homebrew' ? parseHomebrew(item.homebrew) : undefined
    if (homebrew) record.homebrew = homebrew
    return record
  })
  return companions.length ? companions : undefined
}

export function parseSheetLayout(raw: unknown): SheetLayout | undefined {
  if (!isRecord(raw)) return undefined
  const known = new Set<string>(SHEET_SECTION_IDS)
  const order = Array.isArray(raw.order)
    ? raw.order.filter((id): id is SheetSectionId => typeof id === 'string' && known.has(id))
    : []
  const hidden = Array.isArray(raw.hidden)
    ? raw.hidden.filter((id): id is SheetSectionId => typeof id === 'string' && known.has(id))
    : []
  const seen = new Set<SheetSectionId>()
  const uniqueOrder: SheetSectionId[] = []
  for (const id of order) {
    if (seen.has(id)) continue
    seen.add(id)
    uniqueOrder.push(id)
  }
  for (const id of SHEET_SECTION_IDS) {
    if (!seen.has(id)) uniqueOrder.push(id)
  }
  return { order: uniqueOrder, hidden: [...new Set(hidden)] }
}

function parseClassLevels(
  raw: unknown,
  className: string,
  subclass: string,
  level: number,
  ruleset: RulesetId,
): ClassLevel[] {
  if (Array.isArray(raw)) {
    const parsed = raw.filter(isRecord).map((row) => {
      const classId = asString(row.classId).trim()
      const levels = Math.max(1, Math.min(20, Math.floor(asNumber(row.levels, 1))))
      const subclassId = typeof row.subclassId === 'string' && row.subclassId.trim() ? row.subclassId : null
      const choicesRaw = isRecord(row.choices) ? row.choices : {}
      const choices: Record<string, string[]> = {}
      for (const [key, value] of Object.entries(choicesRaw)) {
        if (Array.isArray(value)) {
          choices[key] = canonicalSpellIds(value.filter((item): item is string => typeof item === 'string'))
        }
      }
      return classId ? { classId, subclassId, levels, choices } : null
    })
    const levels = parsed.filter((row): row is ClassLevel => row !== null)
    if (levels.length) return levels
  }
  return classLevelsFromIdentity(className, subclass, level, ruleset)
}

function optionalInventoryCatalogFields(item: Record<string, unknown>): Partial<Equipment> {
  const extra: Partial<Equipment> = {}
  if (typeof item.catalogId === 'string' && item.catalogId.trim()) extra.catalogId = item.catalogId.trim()
  if (typeof item.catalogSource === 'string' && item.catalogSource.trim()) extra.catalogSource = item.catalogSource.trim()
  if (typeof item.catalogLicense === 'string' && item.catalogLicense.trim()) extra.catalogLicense = item.catalogLicense.trim()
  if (typeof item.weightLb === 'number' && Number.isFinite(item.weightLb)) extra.weightLb = item.weightLb
  if (typeof item.weightLabel === 'string' && item.weightLabel.trim()) extra.weightLabel = item.weightLabel.trim()
  if (typeof item.costAmount === 'number' && Number.isFinite(item.costAmount)) extra.costAmount = item.costAmount
  if (item.costCurrency === 'cp' || item.costCurrency === 'sp' || item.costCurrency === 'ep' || item.costCurrency === 'gp' || item.costCurrency === 'pp') {
    extra.costCurrency = item.costCurrency
  }
  if (typeof item.costLabel === 'string' && item.costLabel.trim()) extra.costLabel = item.costLabel.trim()
  if (item.inventoryOrigin === 'catalog' || item.inventoryOrigin === 'custom') extra.inventoryOrigin = item.inventoryOrigin
  return extra
}

function parseArmorKind(value: unknown, itemName: string): ArmorKind | null {
  if (typeof value === 'string' && ARMOR_KINDS.includes(value as ArmorKind)) return value as ArmorKind
  return inferArmorFromName(itemName)?.kind ?? null
}

function parseArmorBase(value: unknown, itemName: string): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  return inferArmorFromName(itemName)?.base ?? null
}

export function parseCharacter(raw: unknown, errors: string[], ruleset: RulesetId = RULESET_2014_5E): CharacterState | null {
  if (!isRecord(raw)) {
    errors.push('Character data is missing.')
    return null
  }
  const identityRaw = isRecord(raw.identity) ? raw.identity : {}
  const fallback = createBlankCharacter({
    name: asString(identityRaw.name, 'Unnamed character'),
    race: asString(identityRaw.race),
    className: asString(identityRaw.className),
    subclass: asString(identityRaw.subclass),
    level: Math.max(1, Math.min(20, Math.floor(asNumber(identityRaw.level, 1)))),
    ruleset,
  })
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
  const spellSlots = emptySpellSlots()
  for (const level of SPELL_SLOT_LEVELS) {
    const fallbackRow = fallback.spellSlots[level] ?? { max: 0, used: 0 }
    const row = isRecord(slotsRaw[level]) ? slotsRaw[level] : {}
    const max = Math.max(0, Math.floor(asNumber(row.max, fallbackRow.max)))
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

  const categories: EquipmentCategory[] = [
    'weapon',
    'armor',
    'shield',
    'wondrous',
    'consumable',
    'treasure',
    'other',
  ]
  if (raw.equipment !== undefined && !Array.isArray(raw.equipment)) {
    errors.push('Equipment must be a list.')
    return null
  }
  const equipment = Array.isArray(raw.equipment)
    ? raw.equipment
        .filter(isRecord)
        .map((item, i): Equipment => {
          const name = asString(item.name, 'Unnamed item')
          return {
            id: asString(item.id, `eq-${i}`),
            name,
            description: asString(item.description),
            notes: asString(item.notes),
            equipped: asBool(item.equipped, false),
            magicalBonus: asNumber(item.magicalBonus, 0),
            category: categories.includes(item.category as EquipmentCategory)
              ? (item.category as EquipmentCategory)
              : 'other',
            armorKind: parseArmorKind(item.armorKind, name),
            armorBase: parseArmorBase(item.armorBase, name),
            damage: asString(item.damage),
            damageType: asString(item.damageType),
            attackBonusNote: asString(item.attackBonusNote),
            weaponRange: item.weaponRange === 'melee' || item.weaponRange === 'ranged' ? item.weaponRange : null,
            weaponFinesse: typeof item.weaponFinesse === 'boolean' ? item.weaponFinesse : null,
            weaponTraining: item.weaponTraining === 'simple' || item.weaponTraining === 'martial' ? item.weaponTraining : null,
            weaponProficiencyId: typeof item.weaponProficiencyId === 'string' && item.weaponProficiencyId.trim()
              ? item.weaponProficiencyId.trim()
              : null,
            quantity: Math.max(0, Math.floor(asNumber(item.quantity, 1))),
            charges: Math.max(0, Math.floor(asNumber(item.charges, 0))),
            maxCharges: Math.max(0, Math.floor(asNumber(item.maxCharges, 0))),
            attunementRequired: asBool(item.attunementRequired, false),
            attuned: asBool(item.attuned, false),
            ...optionalInventoryCatalogFields(item),
          }
        })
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
  const wardingMax = Math.max(0, Math.floor(asNumber(warding.max, fallback.wardingFlare.max)))
  const channelMax = Math.max(0, Math.floor(asNumber(channel.max, fallback.channelDivinity.max)))
  const parsedLevel = Math.max(1, Math.min(20, Math.floor(asNumber(identityRaw.level, fallback.identity.level))))
  const parsedClass = asString(identityRaw.className, fallback.identity.className)
  const parsedSubclass = asString(identityRaw.subclass, fallback.identity.subclass)
  const hitMax = Math.max(0, Math.floor(asNumber(hitDiceRaw.max, fallback.hitDice.max || parsedLevel)))
  const hitDie = Math.max(4, Math.floor(asNumber(hitDiceRaw.die, fallback.hitDice.die || hitDieForClass(parsedClass, ruleset))))

  const concentrationRaw = isRecord(raw.concentration) ? raw.concentration : {}
  const deathRaw = isRecord(raw.deathSaves) ? raw.deathSaves : {}
  const actionRaw = isRecord(raw.actionEconomy) ? raw.actionEconomy : {}
  const currencyRaw = isRecord(raw.currency) ? raw.currency : {}
  const journalRaw = isRecord(raw.journal) ? raw.journal : {}
  const progressionRaw = isRecord(raw.progression) ? raw.progression : {}
  const rechargeTypes: ResourceRecharge[] = ['short', 'long', 'dawn', 'manual']

  const effects: CombatEffect[] = Array.isArray(raw.effects)
    ? raw.effects.filter(isRecord).map((item, i) => ({
        id: asString(item.id, `fx-${i}`),
        name: asString(item.name, 'Effect'),
        notes: asString(item.notes),
        concentration: asBool(item.concentration, false),
        remainingTurns:
          item.remainingTurns === null || item.remainingTurns === undefined
            ? null
            : Math.max(0, Math.floor(asNumber(item.remainingTurns, 0))),
        expired: asBool(item.expired, false),
      }))
    : []

  const customResources: CustomResource[] = Array.isArray(raw.customResources)
    ? raw.customResources.filter(isRecord).map((item, i) => {
        const max = Math.max(0, Math.floor(asNumber(item.max, 1)))
        return {
          id: asString(item.id, `res-${i}`),
          name: asString(item.name, 'Resource'),
          max,
          used: Math.min(max, Math.max(0, Math.floor(asNumber(item.used, 0)))),
          recharge: rechargeTypes.includes(item.recharge as ResourceRecharge)
            ? (item.recharge as ResourceRecharge)
            : 'manual',
          notes: asString(item.notes),
        }
      })
    : []

  const classResourceUsage = parseClassResourceUsage(raw.classResourceUsage)

  const sessions: JournalSession[] = Array.isArray(journalRaw.sessions)
    ? journalRaw.sessions.filter(isRecord).map((item, i) => ({
        id: asString(item.id, `session-${i}`),
        number: Math.max(1, Math.floor(asNumber(item.number, i + 1))),
        date: asString(item.date),
        summary: asString(item.summary),
        npcs: asString(item.npcs),
        locations: asString(item.locations),
        quests: asString(item.quests),
        discoveries: asString(item.discoveries),
        loot: asString(item.loot),
        mysteries: asString(item.mysteries),
        developments: asString(item.developments),
      }))
    : []

  const stringList = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0) : []

  const parsedClasses = parseClassLevels(raw.classes, parsedClass, parsedSubclass, parsedLevel, ruleset)
  const lightDomain = isLightDomain(
    {
      ...fallback,
      identity: {
        ...fallback.identity,
        className: parsedClass,
        subclass: parsedSubclass,
        level: parsedLevel,
      },
      classes: parsedClasses,
    },
    ruleset,
  )
  const keepOrdinaryPrepared = (id: string) => !(lightDomain && isDomainSpellId(id))
  let preparedSpellIds = canonicalSpellIds(stringList(raw.preparedSpellIds).filter(keepOrdinaryPrepared))
  let knownCantripIds = canonicalSpellIds(stringList(raw.knownCantripIds))
  const knownSpellIds = Array.isArray(raw.knownSpellIds) ? canonicalSpellIds(stringList(raw.knownSpellIds)) : undefined
  const magicalSecretsIds = Array.isArray(raw.magicalSecretsIds) ? canonicalSpellIds(stringList(raw.magicalSecretsIds)) : undefined
  const wizardFoundSpellIds = Array.isArray(raw.wizardFoundSpellIds) ? canonicalSpellIds(stringList(raw.wizardFoundSpellIds)) : undefined
  const spellbookIds = Array.isArray(raw.spellbookIds) ? canonicalSpellIds(stringList(raw.spellbookIds)) : undefined
  const bookOfAncientSecretsIds = Array.isArray(raw.bookOfAncientSecretsIds)
    ? canonicalSpellIds(stringList(raw.bookOfAncientSecretsIds))
    : undefined
  const slotRecoveryWindow =
    raw.slotRecoveryWindow === 'during-short-rest' || raw.slotRecoveryWindow === 'after-short-rest'
      ? raw.slotRecoveryWindow
      : undefined
  const createdSpellSlots = parseCreatedSpellSlots(raw.createdSpellSlots)
  const pactMagicUsage = parsePactMagicUsage(raw.pactMagicUsage)
  const fiendishResilienceType =
    typeof raw.fiendishResilienceType === 'string' && raw.fiendishResilienceType.trim()
      ? raw.fiendishResilienceType.trim()
      : undefined
  const fiendishResilienceOpen =
    raw.fiendishResilienceOpen === true ? true : raw.fiendishResilienceOpen === false ? false : undefined
  const portentRolls = parsePortentRolls(raw.portentRolls)
  const portentRollsOpen =
    raw.portentRollsOpen === true ? true : raw.portentRollsOpen === false ? false : undefined
  const expertDivinationPending = parseExpertDivinationPending(raw.expertDivinationPending)
  const arcaneWardHp =
    typeof raw.arcaneWardHp === 'number' && Number.isFinite(raw.arcaneWardHp)
      ? Math.max(0, Math.floor(raw.arcaneWardHp))
      : undefined
  const overchannelUsesSinceLongRest =
    typeof raw.overchannelUsesSinceLongRest === 'number' && Number.isFinite(raw.overchannelUsesSinceLongRest)
      ? Math.max(0, Math.floor(raw.overchannelUsesSinceLongRest))
      : undefined
  const transmuterStoneChangeOpen =
    raw.transmuterStoneChangeOpen === true ? true : raw.transmuterStoneChangeOpen === false ? false : undefined
  const companions = parseCompanions(raw.companions)
  const activeFormId =
    raw.activeFormId === null ? null : typeof raw.activeFormId === 'string' ? raw.activeFormId : undefined
  const homebrewCompanionsPermitted =
    raw.homebrewCompanionsPermitted === true ? true : raw.homebrewCompanionsPermitted === false ? false : undefined
  const sheetLayout = parseSheetLayout(raw.sheetLayout)
  const parsedTabLayouts = parseTabLayouts(raw.tabLayouts)
  const tabLayouts =
    sheetLayout && !parsedTabLayouts?.character
      ? { ...(parsedTabLayouts ?? {}), character: resolveSheetLayout(sheetLayout) }
      : parsedTabLayouts
  const sectionOpen = parseSectionOpen(raw.sectionOpen)
  const toolProficiencySources = parseSkillProficiencySources(raw.toolProficiencySources)
  const skillProficiencySources = parseSkillProficiencySources(raw.skillProficiencySources)
  const languageProficiencySources = parseSkillProficiencySources(raw.languageProficiencySources)
  const originSelections = isRecord(raw.originSelections)
    ? {
        raceId: typeof raw.originSelections.raceId === 'string' && raw.originSelections.raceId.trim()
          ? raw.originSelections.raceId.trim()
          : null,
        backgroundId: typeof raw.originSelections.backgroundId === 'string' && raw.originSelections.backgroundId.trim()
          ? raw.originSelections.backgroundId.trim()
          : null,
      }
    : undefined
  const parseOriginChoices = (value: unknown): Record<string, string[]> | undefined => {
    if (!isRecord(value)) return undefined
    const result: Record<string, string[]> = {}
    for (const [key, selected] of Object.entries(value)) {
      if (Array.isArray(selected)) {
        const cleaned = [...new Set(selected.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim()))]
        if (cleaned.length) result[key] = cleaned
      }
    }
    return Object.keys(result).length ? result : undefined
  }
  const backgroundFeatureNotes = asString(raw.backgroundFeatureNotes)
  const originChoiceSelections = isRecord(raw.originChoiceSelections)
    ? {
        ...(parseOriginChoices(raw.originChoiceSelections.race) ? { race: parseOriginChoices(raw.originChoiceSelections.race) } : {}),
        ...(parseOriginChoices(raw.originChoiceSelections.background) ? { background: parseOriginChoices(raw.originChoiceSelections.background) } : {}),
      }
    : undefined
  const parseAbilityRecord = (value: unknown, requireAll: boolean): Partial<Record<Ability, number>> | undefined => {
    if (!isRecord(value)) return undefined
    const result: Partial<Record<Ability, number>> = {}
    for (const ability of ABILITIES) {
      const score = value[ability]
      if (typeof score === 'number' && Number.isFinite(score)) result[ability] = score
      else if (requireAll) return undefined
    }
    return Object.keys(result).length ? result : undefined
  }
  const baseAbilityScores = parseAbilityRecord(raw.baseAbilityScores, true) as Record<Ability, number> | undefined
  const racialAbilityBonuses = parseAbilityRecord(raw.racialAbilityBonuses, false)
  const racialFeatureIds = Array.isArray(raw.racialFeatureIds)
    ? [...new Set(raw.racialFeatureIds.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim()))]
    : undefined
  const racialDarkvisionFeet = typeof raw.racialDarkvisionFeet === 'number' && Number.isFinite(raw.racialDarkvisionFeet)
    ? Math.max(0, Math.min(120, Math.floor(raw.racialDarkvisionFeet)))
    : undefined
  const racialSpeedFeet = typeof raw.racialSpeedFeet === 'number' && Number.isFinite(raw.racialSpeedFeet)
    ? Math.max(0, Math.min(120, Math.floor(raw.racialSpeedFeet)))
    : undefined
  const racialDamageResistance = typeof raw.racialDamageResistance === 'string' && raw.racialDamageResistance.trim()
    ? raw.racialDamageResistance.trim()
    : undefined
  const racialBreathWeapon = isRecord(raw.racialBreathWeapon)
    && typeof raw.racialBreathWeapon.damageType === 'string'
    && (raw.racialBreathWeapon.shape === 'line' || raw.racialBreathWeapon.shape === 'cone')
    && typeof raw.racialBreathWeapon.lengthFeet === 'number'
    && Number.isFinite(raw.racialBreathWeapon.lengthFeet)
    ? {
        damageType: raw.racialBreathWeapon.damageType,
        shape: raw.racialBreathWeapon.shape as 'line' | 'cone',
        lengthFeet: Math.max(0, Math.min(120, Math.floor(raw.racialBreathWeapon.lengthFeet))),
        ...(typeof raw.racialBreathWeapon.widthFeet === 'number' && Number.isFinite(raw.racialBreathWeapon.widthFeet)
          ? { widthFeet: Math.max(0, Math.min(120, Math.floor(raw.racialBreathWeapon.widthFeet))) }
          : {}),
      }
    : undefined
  const racialGrantedCantripIds = Array.isArray(raw.racialGrantedCantripIds)
    ? canonicalSpellIds(raw.racialGrantedCantripIds.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim()))
    : undefined
  const racialSpellGrants = Array.isArray(raw.racialSpellGrants)
    ? raw.racialSpellGrants.filter(isRecord).flatMap((grant) => {
        if (typeof grant.spellId !== 'string' || !grant.spellId.trim()) return []
        return [{
          spellId: canonicalSpellId(grant.spellId.trim().toLowerCase()),
          spellLevel: Math.max(0, Math.floor(asNumber(grant.spellLevel, 1))),
          minimumLevel: Math.max(1, Math.floor(asNumber(grant.minimumLevel, 1))),
          usesPerLongRest: Math.max(1, Math.floor(asNumber(grant.usesPerLongRest, 1))),
        }]
      })
    : undefined
  const racialSpellUses = isRecord(raw.racialSpellUses)
    ? Object.fromEntries(Object.entries(raw.racialSpellUses).flatMap(([id, used]) =>
        typeof used === 'number' && Number.isFinite(used) && used > 0
          ? [[id.trim().toLowerCase(), Math.floor(used)]]
          : [],
      ))
    : undefined
  const racialFeatureUses = isRecord(raw.racialFeatureUses)
    ? Object.fromEntries(Object.entries(raw.racialFeatureUses).filter(([, used]) => used === true).map(([id]) => [id.trim(), true])) as Record<string, boolean>
    : undefined
  const startingImprovementSelections = isRecord(raw.startingImprovementSelections)
    ? Object.entries(raw.startingImprovementSelections).reduce<Record<string, AbilityImprovementSelection>>((result, [level, value]) => {
        if (!/^([1-9]|1[0-9]|20)$/.test(level) || !isRecord(value)) return result
        if (value.kind === 'increase' && isRecord(value.increases)) {
          const increases = Object.fromEntries(Object.entries(value.increases).filter(([ability, amount]) =>
            ABILITIES.includes(ability as Ability) && typeof amount === 'number' && Number.isFinite(amount) && amount > 0,
          )) as Partial<Record<Ability, number>>
          result[level] = { kind: 'increase', increases }
          return result
        }
        if (value.kind === 'feat' && typeof value.featId === 'string' && value.featId.trim()) {
          result[level] = {
            kind: 'feat',
            featId: value.featId.trim().toLowerCase(),
            ...(typeof value.abilityIncrease === 'string' && ABILITIES.includes(value.abilityIncrease as Ability)
              ? { abilityIncrease: value.abilityIncrease as Ability }
              : {}),
            ...(value.prerequisitesConfirmed === true ? { prerequisitesConfirmed: true } : {}),
            ...(typeof value.notes === 'string' && value.notes.trim() ? { notes: value.notes.trim() } : {}),
          }
        }
        return result
      }, {})
    : undefined
  const racialSpellcastingAbility = typeof raw.racialSpellcastingAbility === 'string'
    && ABILITIES.includes(raw.racialSpellcastingAbility as Ability)
    ? raw.racialSpellcastingAbility as Ability
    : undefined
  const languages = Array.isArray(raw.languages)
    ? [...new Set(raw.languages.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).map((value) => value.trim()))]
    : undefined
  if (!Array.isArray(raw.preparedSpellIds)) {
    preparedSpellIds = spells
      .filter((s) => s.kind === 'prepared' && s.prepared && s.level > 0)
      .map((s) => canonicalSpellId(matchLibraryIdByName(s.name) ?? s.id))
      .filter(keepOrdinaryPrepared)
  }
  if (!Array.isArray(raw.knownCantripIds)) {
    const fromSheet = spells.filter((s) => s.kind === 'cantrip').map((s) => canonicalSpellId(matchLibraryIdByName(s.name) ?? s.id))
    knownCantripIds = fromSheet.length ? canonicalSpellIds(fromSheet) : canonicalSpellIds(fallback.knownCantripIds)
  }

  const customLibrarySpells: LibrarySpell[] = Array.isArray(raw.customLibrarySpells)
    ? raw.customLibrarySpells.filter(isRecord).map((item, i) =>
        emptyLibrarySpell({
          id: asString(item.id, `custom-${i}`),
          name: asString(item.name, 'Custom spell'),
          level: Math.max(0, Math.min(9, Math.floor(asNumber(item.level, 1)))),
          school: asString(item.school),
          castingTime: asString(item.castingTime),
          range: asString(item.range),
          components: Array.isArray(item.components)
            ? item.components.filter((c): c is string => typeof c === 'string')
            : [],
          material: asString(item.material),
          duration: asString(item.duration),
          concentration: asBool(item.concentration, false),
          ritual: asBool(item.ritual, false),
          description: asString(item.description),
          higherLevel: asString(item.higherLevel),
          damageType: asString(item.damageType),
          attackType: asString(item.attackType),
          savingThrow: asString(item.savingThrow),
          saveEffect: asString(item.saveEffect),
          area: asString(item.area),
        }),
      )
    : []

  const spellNotesRaw = isRecord(raw.spellNotes) ? raw.spellNotes : {}
  const spellNotes: Record<string, string> = {}
  for (const [key, value] of Object.entries(spellNotesRaw)) {
    if (typeof value === 'string') spellNotes[key] = value
  }

  const history = Array.isArray(progressionRaw.history)
    ? progressionRaw.history.filter(isRecord).map((item) => {
        let improvement: LevelImprovementRecord | undefined
        if (isRecord(item.improvement) && item.improvement.kind === 'increase' && isRecord(item.improvement.increases)) {
          const increases: Partial<Record<Ability, number>> = {}
          for (const ability of ABILITIES) {
            const amount = item.improvement.increases[ability]
            if (amount === 1 || amount === 2) increases[ability] = amount
          }
          if (Object.values(increases).reduce((sum, amount) => sum + (amount ?? 0), 0) === 2) {
            improvement = { kind: 'increase', increases }
          }
        } else if (isRecord(item.improvement) && item.improvement.kind === 'feat' && typeof item.improvement.featId === 'string') {
          improvement = {
            kind: 'feat',
            featId: item.improvement.featId,
            ...(typeof item.improvement.abilityIncrease === 'string' && ABILITIES.includes(item.improvement.abilityIncrease as Ability)
              ? { abilityIncrease: item.improvement.abilityIncrease as Ability }
              : {}),
          }
        }
        return {
          level: Math.max(1, Math.floor(asNumber(item.level, 1))),
          date: asString(item.date),
          hpGained: Math.max(0, Math.floor(asNumber(item.hpGained, 0))),
          notes: asString(item.notes),
          asi: asString(item.asi),
          features: asString(item.features),
          ...(improvement ? { improvement } : {}),
        }
      })
    : []
  const feats: CharacterFeatRecord[] = Array.isArray(raw.feats)
    ? raw.feats.filter(isRecord).flatMap((item) => {
        if (typeof item.featId !== 'string' || typeof item.name !== 'string') return []
        return [{
          featId: item.featId.trim().toLowerCase(),
          name: item.name.trim(),
          level: Math.max(1, Math.floor(asNumber(item.level, 1))),
          ...(typeof item.abilityIncrease === 'string' && ABILITIES.includes(item.abilityIncrease as Ability)
            ? { abilityIncrease: item.abilityIncrease as Ability }
            : {}),
          ...(typeof item.prerequisite === 'string' ? { prerequisite: item.prerequisite } : {}),
          ...(typeof item.source === 'string' ? { source: item.source } : {}),
          ...(typeof item.license === 'string' ? { license: item.license } : {}),
          ...(typeof item.notes === 'string' ? { notes: item.notes } : {}),
          ...(item.origin === 'race' || item.origin === 'asi' || item.origin === 'manual' ? { origin: item.origin } : {}),
        }]
      })
    : []

  const spellcastingAbilityOverride =
    typeof raw.spellcastingAbilityOverride === 'string' && ABILITIES.includes(raw.spellcastingAbilityOverride as Ability)
      ? (raw.spellcastingAbilityOverride as Ability)
      : null

  let character: CharacterState = {
    version: DATA_VERSION,
    identity: {
      name: asString(identityRaw.name, fallback.identity.name),
      race: asString(identityRaw.race, fallback.identity.race),
      className: parsedClass,
      subclass: parsedSubclass,
      level: parsedLevel,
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
    ac: Math.floor(asNumber(raw.ac, fallback.ac)),
    speed: Math.max(0, Math.floor(asNumber(raw.speed, fallback.speed))),
    initiativeOverride: asNullableNumber(raw.initiativeOverride),
    spellSaveDcOverride: asNullableNumber(raw.spellSaveDcOverride),
    spellAttackOverride: asNullableNumber(raw.spellAttackOverride),
    proficiencyOverride: asNullableNumber(raw.proficiencyOverride),
    spellcastingAbilityOverride,
    overrides: {
      ac: asBool(overridesRaw.ac, fallback.overrides.ac),
      speed: asBool(overridesRaw.speed, fallback.overrides.speed),
      initiative: asBool(overridesRaw.initiative, false),
      spellSaveDc: asBool(overridesRaw.spellSaveDc, false),
      spellAttack: asBool(overridesRaw.spellAttack, false),
      proficiency: asBool(overridesRaw.proficiency, false),
      abilityMods: abilityModFlags,
    },
    savingThrowProficiency,
    skillProficiency,
    ...(skillProficiencySources ? { skillProficiencySources } : {}),
    ...(originSelections ? { originSelections } : {}),
    ...(backgroundFeatureNotes ? { backgroundFeatureNotes } : {}),
    ...(originChoiceSelections ? { originChoiceSelections } : {}),
    ...(baseAbilityScores ? { baseAbilityScores } : {}),
    ...(racialAbilityBonuses ? { racialAbilityBonuses } : {}),
    ...(racialFeatureIds ? { racialFeatureIds } : {}),
    ...(racialDarkvisionFeet != null ? { racialDarkvisionFeet } : {}),
    ...(racialSpeedFeet != null ? { racialSpeedFeet } : {}),
    ...(racialDamageResistance ? { racialDamageResistance } : {}),
    ...(racialBreathWeapon ? { racialBreathWeapon } : {}),
    ...(racialGrantedCantripIds ? { racialGrantedCantripIds } : {}),
    ...(racialSpellGrants ? { racialSpellGrants } : {}),
    ...(racialSpellUses ? { racialSpellUses } : {}),
    ...(racialFeatureUses ? { racialFeatureUses } : {}),
    ...(startingImprovementSelections ? { startingImprovementSelections } : {}),
    ...(racialSpellcastingAbility ? { racialSpellcastingAbility } : {}),
    ...(languages ? { languages } : {}),
    ...(languageProficiencySources ? { languageProficiencySources } : {}),
    spells,
    preparedSpellIds,
    knownCantripIds,
    ...(knownSpellIds ? { knownSpellIds } : {}),
    ...(magicalSecretsIds ? { magicalSecretsIds } : {}),
    ...(wizardFoundSpellIds ? { wizardFoundSpellIds } : {}),
    ...(spellbookIds ? { spellbookIds } : {}),
    ...(slotRecoveryWindow ? { slotRecoveryWindow } : {}),
    ...(createdSpellSlots ? { createdSpellSlots } : {}),
    ...(pactMagicUsage ? { pactMagicUsage } : {}),
    ...(bookOfAncientSecretsIds ? { bookOfAncientSecretsIds } : {}),
    ...(fiendishResilienceType ? { fiendishResilienceType } : {}),
    ...(fiendishResilienceOpen !== undefined ? { fiendishResilienceOpen } : {}),
    ...(portentRolls ? { portentRolls } : {}),
    ...(portentRollsOpen !== undefined ? { portentRollsOpen } : {}),
    ...(expertDivinationPending ? { expertDivinationPending } : {}),
    ...(arcaneWardHp !== undefined ? { arcaneWardHp } : {}),
    ...(overchannelUsesSinceLongRest !== undefined ? { overchannelUsesSinceLongRest } : {}),
    ...(transmuterStoneChangeOpen !== undefined ? { transmuterStoneChangeOpen } : {}),
    ...(companions ? { companions } : {}),
    ...(activeFormId !== undefined ? { activeFormId } : {}),
    ...(homebrewCompanionsPermitted !== undefined ? { homebrewCompanionsPermitted } : {}),
    ...(sheetLayout || tabLayouts?.character ? { sheetLayout: sheetLayout ?? resolveSheetLayout(tabLayouts?.character) } : {}),
    ...(tabLayouts ? { tabLayouts } : {}),
    ...(sectionOpen ? { sectionOpen } : {}),
    ...(toolProficiencySources ? { toolProficiencySources } : {}),
    customLibrarySpells,
    spellNotes,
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
      die: hitDie,
      max: hitMax,
      used: Math.min(hitMax, Math.max(0, Math.floor(asNumber(hitDiceRaw.used, 0)))),
    },
    equipment,
    extraWeapons,
    conditions,
    conditionNotes: asString(raw.conditionNotes),
    concentration: {
      active: asBool(concentrationRaw.active, false),
      spellId: typeof concentrationRaw.spellId === 'string' ? canonicalSpellId(concentrationRaw.spellId) : null,
      spellName: asString(concentrationRaw.spellName),
      notes: asString(concentrationRaw.notes),
    },
    deathSaves: {
      successes: Math.min(3, Math.max(0, Math.floor(asNumber(deathRaw.successes, 0)))),
      failures: Math.min(3, Math.max(0, Math.floor(asNumber(deathRaw.failures, 0)))),
      stable: asBool(deathRaw.stable, false),
    },
    exhaustion: Math.min(6, Math.max(0, Math.floor(asNumber(raw.exhaustion, 0)))),
    actionEconomy: {
      action: asBool(actionRaw.action, EMPTY_ACTION_ECONOMY.action),
      bonusAction: asBool(actionRaw.bonusAction, EMPTY_ACTION_ECONOMY.bonusAction),
      reaction: asBool(actionRaw.reaction, EMPTY_ACTION_ECONOMY.reaction),
      movement: asBool(actionRaw.movement, EMPTY_ACTION_ECONOMY.movement),
      objectInteraction: asBool(actionRaw.objectInteraction, EMPTY_ACTION_ECONOMY.objectInteraction),
    },
    effects,
    currency: {
      cp: Math.max(0, Math.floor(asNumber(currencyRaw.cp, 0))),
      sp: Math.max(0, Math.floor(asNumber(currencyRaw.sp, 0))),
      ep: Math.max(0, Math.floor(asNumber(currencyRaw.ep, 0))),
      gp: Math.max(0, Math.floor(asNumber(currencyRaw.gp, 0))),
      pp: Math.max(0, Math.floor(asNumber(currencyRaw.pp, 0))),
    },
    customResources,
    ...(classResourceUsage ? { classResourceUsage } : {}),
    ...(raw.spellPreparationOpen === true
      ? { spellPreparationOpen: true }
      : raw.spellPreparationOpen === false
        ? { spellPreparationOpen: false }
        : {}),
    ...(raw.cantripSelectionOpen === true
      ? { cantripSelectionOpen: true }
      : raw.cantripSelectionOpen === false
        ? { cantripSelectionOpen: false }
        : {}),
    ...(raw.knownSpellSelectionOpen === true
      ? { knownSpellSelectionOpen: true }
      : raw.knownSpellSelectionOpen === false
        ? { knownSpellSelectionOpen: false }
        : {}),
    journal: {
      storySoFar: asString(journalRaw.storySoFar),
      sessions,
    },
    feats,
    progression: {
      mode: progressionRaw.mode === 'milestone' ? 'milestone' : 'xp',
      xp: Math.max(0, Math.floor(asNumber(progressionRaw.xp, 0))),
      milestoneNotes: asString(progressionRaw.milestoneNotes),
      history,
    },
    classes: parsedClasses,
    unrecognized: collectUnrecognized(raw),
  }

  if (isLightDomain(character, ruleset)) {
    character = { ...character, spells: ensureDomainSpells(character.spells) }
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
  if (raw.app && raw.app !== 'adrik-companion' && raw.app !== 'adrik-table') {
    errors.push('This file does not look like an Adrik Companion backup.')
  }
  const version = typeof raw.version === 'number' ? raw.version : payload.version
  if (typeof version === 'number' && version > DATA_VERSION) {
    errors.push(`Unsupported backup version (${String(version)}).`)
  }

  const rulesetResult = parseRulesetField(raw.ruleset)
  if (!rulesetResult.ok) {
    return { ok: false, errors: [rulesetResult.error] }
  }
  const character = parseCharacter(payload, errors, rulesetResult.ruleset)
  if (!character || errors.length) {
    return { ok: false, errors: errors.length ? errors : ['Could not read the character data.'] }
  }
  return { ok: true, character, ruleset: rulesetResult.ruleset }
}

export function toBackup(character: CharacterState, savedAt: string, ruleset: RulesetId = RULESET_2014_5E): BackupFile {
  return {
    version: DATA_VERSION,
    savedAt,
    app: 'adrik-companion',
    character,
    ruleset,
  }
}

export function migrateCharacter(character: CharacterState, ruleset: RulesetId = RULESET_2014_5E): CharacterState {
  const light = isLightDomain(character, ruleset)
  const classes =
    character.classes?.length
      ? character.classes
      : classLevelsFromIdentity(
          character.identity.className,
          character.identity.subclass,
          character.identity.level,
          ruleset,
        )
  const next: CharacterState = {
    ...character,
    version: DATA_VERSION,
    concentration: character.concentration ?? { ...EMPTY_CONCENTRATION },
    deathSaves: character.deathSaves ?? { ...EMPTY_DEATH_SAVES },
    exhaustion: character.exhaustion ?? 0,
    actionEconomy: character.actionEconomy ?? { ...EMPTY_ACTION_ECONOMY },
    effects: character.effects ?? [],
    currency: character.currency ?? { ...EMPTY_CURRENCY },
    customResources: character.customResources ?? [],
    journal: character.journal ?? { storySoFar: '', sessions: [] },
    progression: character.progression ?? { mode: 'xp', xp: 0, milestoneNotes: '', history: [] },
    preparedSpellIds: character.preparedSpellIds ?? [],
    knownCantripIds:
      character.knownCantripIds ??
      (light ? ['light', 'sacred-flame', 'thaumaturgy'] : []),
    customLibrarySpells: character.customLibrarySpells ?? [],
    spellNotes: character.spellNotes ?? {},
    spellcastingAbilityOverride: character.spellcastingAbilityOverride ?? null,
    classes,
    unrecognized: character.unrecognized ?? {},
    spells: (light ? ensureDomainSpells(character.spells) : character.spells).map((s) =>
      light && DOMAIN_SPELL_IDS.includes(s.id as (typeof DOMAIN_SPELL_IDS)[number])
        ? { ...s, kind: 'domain' as const, locked: true, prepared: true }
        : s,
    ),
  }
  return refreshManagedCompanions(applyEngineSheetMigration(next, ruleset))
}
