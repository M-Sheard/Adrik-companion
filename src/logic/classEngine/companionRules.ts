/**
 * 2014 companion rules for Find Familiar, Pact of the Chain, Beast Master,
 * and explicitly configured HOMEbrew companions.
 *
 * Combat is tracked, not resolved. Official and homebrew benefits stay separate.
 */

import type {
  CharacterState,
  CompanionAttack,
  CompanionOrigin,
  CompanionRecord,
  CompanionSpeeds,
  FamiliarSpiritType,
  HomebrewCompanionConfig,
} from '../../types.ts'
import { CONDITIONS } from '../../types.ts'
import { abilityModifier, effectiveProficiency } from '../calculations.ts'
import { classLevelNumber } from './definition.ts'
import { beastMasterCompanionHpMax, emptyCompanion, removeCompanion, upsertCompanion } from './companions.ts'
import {
  beastMasterEligibility,
  beastMasterForm,
  challengeRatingValue,
  findFamiliarForm,
  formatSpeeds,
  getCreatureTemplate,
  homebrewTemplate,
  pactChainForm,
  sizeRank,
  type CompanionTemplate,
} from './companionTemplates.ts'

export const FIND_FAMILIAR_SPELL_ID = 'find-familiar'
export const FIND_FAMILIAR_COMPONENT_GP = 10
export const FIND_FAMILIAR_FORMS_LABEL =
  'bat, cat, crab, frog, hawk, lizard, octopus, owl, poisonous snake, quipper, rat, raven, sea horse, spider, or weasel'
export const PACT_CHAIN_EXTRA_FORMS_LABEL = 'imp, pseudodragon, quasit, or sprite'

export type CompanionResult =
  | { ok: true; state: CharacterState; companionId?: string }
  | { ok: false; errors: string[] }

export type CompanionBenefitView = {
  officialFamiliar: boolean
  homebrew: boolean
  telepathy: boolean
  sharedSenses: boolean
  resummon: boolean
  canAttack: boolean
  chainAttack: boolean
  voiceOfTheChainMaster: boolean
  chainsOfCarceri: boolean
  exceptionalTraining: boolean
  bestialFury: boolean
  shareSpells: boolean
  proficiencyBonus: number
  notes: string[]
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `companion-${Date.now()}`
}

function primary(state: CharacterState) {
  return state.classes[0] ?? null
}

export function rangerLevelOf(state: CharacterState): number {
  const row = primary(state)
  return row?.classId === 'ranger' ? row.levels : 0
}

export function warlockLevelOf(state: CharacterState): number {
  const row = primary(state)
  return row?.classId === 'warlock' ? row.levels : 0
}

export function hasPactOfTheChain(state: CharacterState): boolean {
  const row = primary(state)
  return row?.classId === 'warlock' && row.levels >= 3 && (row.choices['warlock-pact-boon'] ?? []).includes('chain')
}

export function hasInvocation(state: CharacterState, invocationId: string): boolean {
  const row = primary(state)
  return row?.classId === 'warlock' && (row.choices['warlock-eldritch-invocations'] ?? []).includes(invocationId)
}

export function isBeastMaster(state: CharacterState): boolean {
  const row = primary(state)
  return row?.classId === 'ranger' && row.subclassId === 'ranger-beast-master' && row.levels >= 3
}

function spellIds(state: CharacterState): Set<string> {
  const ids = new Set<string>()
  for (const id of state.spellbookIds ?? []) ids.add(id)
  for (const id of state.knownSpellIds ?? []) ids.add(id)
  for (const id of state.preparedSpellIds ?? []) ids.add(id)
  for (const id of state.magicalSecretsIds ?? []) ids.add(id)
  for (const id of state.bookOfAncientSecretsIds ?? []) ids.add(id)
  for (const spell of state.spells ?? []) {
    if (spell.id === FIND_FAMILIAR_SPELL_ID || spell.name.trim().toLowerCase() === 'find familiar') {
      ids.add(FIND_FAMILIAR_SPELL_ID)
    }
  }
  return ids
}

/** True when the character can actually cast Find Familiar under 2014 rules. */
export function canCastFindFamiliar(state: CharacterState): boolean {
  if (hasPactOfTheChain(state)) return true
  return spellIds(state).has(FIND_FAMILIAR_SPELL_ID)
}

export function findFamiliarAccessReason(state: CharacterState): string | null {
  if (hasPactOfTheChain(state)) return null
  if (spellIds(state).has(FIND_FAMILIAR_SPELL_ID)) return null
  return 'Find Familiar requires the spell in a spellbook, known or prepared list, Magical Secrets, Book of Ancient Secrets, or Pact of the Chain.'
}

export function officialFamiliarOf(state: CharacterState): CompanionRecord | undefined {
  return (state.companions ?? []).find(
    (row) => row.origin === 'find-familiar' || row.origin === 'pact-of-the-chain',
  )
}

export function beastMasterCompanionOf(state: CharacterState): CompanionRecord | undefined {
  return (state.companions ?? []).find((row) => row.origin === 'beast-master' && row.status !== 'dead')
}

export function isOfficialFamiliarOrigin(origin: CompanionOrigin | undefined): boolean {
  return origin === 'find-familiar' || origin === 'pact-of-the-chain'
}

export function isLegalBeastMasterBeast(size: string, cr: string): { ok: true } | { ok: false; reason: string } {
  const rank = sizeRank(size)
  if (rank === null) return { ok: false, reason: 'Record the beast’s size.' }
  if (rank > 2) return { ok: false, reason: 'A 2014 Beast Master companion must be Medium or smaller.' }
  const rating = challengeRatingValue(cr)
  if (rating === null) return { ok: false, reason: 'Record the beast’s challenge rating.' }
  if (rating > 0.25) return { ok: false, reason: 'A 2014 Beast Master companion must be CR 1/4 or lower.' }
  return { ok: true }
}

function currencyInCopper(state: CharacterState): number {
  const { cp, sp, ep, gp, pp } = state.currency
  return cp + sp * 10 + ep * 50 + gp * 100 + pp * 1000
}

function writeCopper(state: CharacterState, copper: number): CharacterState {
  let left = Math.max(0, Math.floor(copper))
  const pp = Math.floor(left / 1000)
  left -= pp * 1000
  const gp = Math.floor(left / 100)
  left -= gp * 100
  const ep = Math.floor(left / 50)
  left -= ep * 50
  const sp = Math.floor(left / 10)
  left -= sp * 10
  return { ...state, currency: { pp, gp, ep, sp, cp: left } }
}

export function spendFindFamiliarComponents(state: CharacterState): CompanionResult {
  const cost = FIND_FAMILIAR_COMPONENT_GP * 100
  if (currencyInCopper(state) < cost) {
    return {
      ok: false,
      errors: ['Find Familiar consumes 10 gp of charcoal, incense, and herbs. Add that gold on the sheet, or the casting cannot be recorded.'],
    }
  }
  if (state.currency.gp >= FIND_FAMILIAR_COMPONENT_GP) {
    return {
      ok: true,
      state: { ...state, currency: { ...state.currency, gp: state.currency.gp - FIND_FAMILIAR_COMPONENT_GP } },
    }
  }
  return { ok: true, state: writeCopper(state, currencyInCopper(state) - cost) }
}

function attacksFromTemplate(template: CompanionTemplate): CompanionAttack[] {
  return template.attacks.map((row) => ({ ...row }))
}

function recordFromTemplate(
  template: CompanionTemplate,
  origin: CompanionOrigin,
  name: string,
  creatureType: string,
): CompanionRecord {
  const base = emptyCompanion(origin === 'beast-master' ? 'beast-companion' : 'familiar', name || template.name)
  return {
    ...base,
    id: newId(),
    origin,
    formId: template.id,
    templateId: template.id,
    creatureType,
    size: template.size,
    cr: template.cr,
    maxHp: template.maxHp,
    currentHp: template.maxHp,
    ac: template.ac,
    speed: formatSpeeds(template.speeds),
    speeds: { ...template.speeds },
    attacks: attacksFromTemplate(template),
    baseAttacks: attacksFromTemplate(template),
    abilities: template.abilities,
    features: template.features,
    abilityScores: { ...template.abilityScores },
    proficientSaves: [...template.proficientSaves],
    proficientSkills: [...template.proficientSkills],
    baseAc: template.ac,
    baseMaxHp: template.maxHp,
    conditions: [],
    status: 'active',
    description: '',
    appearance: '',
    notes: '',
  }
}

function derivedAttackBonus(attack: CompanionAttack, proficiency: number): CompanionAttack {
  return { ...attack, attackBonus: attack.attackBonus + proficiency }
}

function derivedDamage(attack: CompanionAttack, proficiency: number): CompanionAttack {
  if (!proficiency) return attack
  const match = attack.damage.match(/^(.+?)([+-]\d+)?$/)
  if (!match) {
    return { ...attack, damage: `${attack.damage}+${proficiency}` }
  }
  const dice = match[1] ?? attack.damage
  const current = match[2] ? Number(match[2]) : 0
  const next = current + proficiency
  const sign = next >= 0 ? `+${next}` : String(next)
  return { ...attack, damage: `${dice}${sign}` }
}

export function refreshBeastMasterCompanion(state: CharacterState, companion: CompanionRecord): CompanionRecord {
  if (companion.origin !== 'beast-master') return companion
  const rangerLevel = rangerLevelOf(state) || classLevelNumber(state)
  const proficiency = effectiveProficiency(state)
  const baseAc = companion.baseAc ?? companion.ac
  const baseMaxHp = companion.baseMaxHp ?? companion.maxHp
  const maxHp = beastMasterCompanionHpMax(baseMaxHp, rangerLevel)
  const baseAttacks = companion.baseAttacks ?? companion.attacks ?? []
  const currentHp =
    companion.currentHp >= companion.maxHp && companion.status !== 'dead'
      ? maxHp
      : Math.min(maxHp, Math.max(0, companion.currentHp))
  return {
    ...companion,
    baseAc,
    baseMaxHp,
    baseAttacks,
    ac: baseAc + proficiency,
    maxHp,
    currentHp: companion.status === 'dead' ? 0 : currentHp,
    attacks: baseAttacks.map((row) => derivedDamage(derivedAttackBonus(row, proficiency), proficiency)),
  }
}

export function refreshManagedCompanions(state: CharacterState): CharacterState {
  if (!state.companions?.length) return state
  return {
    ...state,
    companions: state.companions.map((row) => refreshBeastMasterCompanion(state, row)),
  }
}

export function companionBenefits(state: CharacterState, companion: CompanionRecord): CompanionBenefitView {
  const proficiency = effectiveProficiency(state)
  const notes: string[] = []
  if (companion.origin === 'find-familiar' || companion.origin === 'pact-of-the-chain') {
    const chain = companion.origin === 'pact-of-the-chain'
    const voice = chain && hasInvocation(state, 'voice-of-the-chain-master')
    const carceri = chain && hasInvocation(state, 'chains-of-carceri')
    notes.push('This familiar cannot attack unless Pact of the Chain lets you forgo one of your attacks.')
    if (!chain) notes.push('You can telepathically communicate with it and share its senses within 100 feet.')
    if (chain) {
      notes.push('Pact of the Chain: you can forgo one attack so the familiar can attack with its reaction.')
      if (voice) notes.push('Voice of the Chain Master: telepathy, shared senses, and speech through the familiar on the same plane.')
      if (carceri) notes.push('Chains of Carceri is available. Casting it is still resolved at the table.')
    }
    return {
      officialFamiliar: true,
      homebrew: false,
      telepathy: true,
      sharedSenses: true,
      resummon: true,
      canAttack: chain,
      chainAttack: chain,
      voiceOfTheChainMaster: voice,
      chainsOfCarceri: carceri,
      exceptionalTraining: false,
      bestialFury: false,
      shareSpells: false,
      proficiencyBonus: proficiency,
      notes,
    }
  }
  if (companion.origin === 'beast-master') {
    const level = rangerLevelOf(state)
    notes.push('Command it to Attack, Dash, Disengage, or Help. If you issue no command, the beast takes the Dodge action.')
    notes.push('Attacks, AC, and proficient saves and skills already include your proficiency bonus.')
    if (level >= 5) notes.push('Extra Attack: you can make one weapon attack when you command the beast to Attack.')
    if (level >= 7) notes.push('Exceptional Training: bonus action Dash, Disengage, or Help when the beast does not attack. Its attacks count as magical.')
    if (level >= 11) notes.push('Bestial Fury: when commanded to Attack, the beast makes two attacks.')
    if (level >= 15) notes.push('Share Spells: a spell that targets you can also affect the beast within 30 feet.')
    return {
      officialFamiliar: false,
      homebrew: false,
      telepathy: false,
      sharedSenses: false,
      resummon: false,
      canAttack: true,
      chainAttack: false,
      voiceOfTheChainMaster: false,
      chainsOfCarceri: false,
      exceptionalTraining: level >= 7,
      bestialFury: level >= 11,
      shareSpells: level >= 15,
      proficiencyBonus: proficiency,
      notes,
    }
  }
  if (companion.origin === 'homebrew') {
    const config = companion.homebrew
    notes.push('HOMEbrew companion. Official Find Familiar benefits are off unless configured here.')
    return {
      officialFamiliar: false,
      homebrew: true,
      telepathy: Boolean(config?.telepathy),
      sharedSenses: Boolean(config?.sharedSenses),
      resummon: Boolean(config?.resummon),
      canAttack: config?.canAttack !== false,
      chainAttack: false,
      voiceOfTheChainMaster: false,
      chainsOfCarceri: false,
      exceptionalTraining: false,
      bestialFury: false,
      shareSpells: false,
      proficiencyBonus: 0,
      notes,
    }
  }
  return {
    officialFamiliar: false,
    homebrew: false,
    telepathy: false,
    sharedSenses: false,
    resummon: false,
    canAttack: companion.kind !== 'familiar',
    chainAttack: false,
    voiceOfTheChainMaster: false,
    chainsOfCarceri: false,
    exceptionalTraining: false,
    bestialFury: false,
    shareSpells: false,
    proficiencyBonus: 0,
    notes: ['Legacy tracker record. Official companion rules are not applied automatically.'],
  }
}

export function createFindFamiliar(
  state: CharacterState,
  input: { formId: string; name: string; spiritType: FamiliarSpiritType },
): CompanionResult {
  const access = findFamiliarAccessReason(state)
  if (access) return { ok: false, errors: [access] }
  if (hasPactOfTheChain(state)) {
    return createPactChainFamiliar(state, input)
  }
  const template = findFamiliarForm(input.formId)
  if (!template) {
    return { ok: false, errors: [`Find Familiar can take the form of a ${FIND_FAMILIAR_FORMS_LABEL}.`] }
  }
  if (!['celestial', 'fey', 'fiend'].includes(input.spiritType)) {
    return { ok: false, errors: ['Choose celestial, fey, or fiend. The familiar is not a beast.'] }
  }
  const existing = officialFamiliarOf(state)
  if (existing && existing.status !== 'dead') {
    return { ok: false, errors: ['You can have only one familiar at a time. Dismiss or lose the current familiar first.'] }
  }
  const paid = spendFindFamiliarComponents(state)
  if (!paid.ok) return paid
  let next = paid.state
  if (existing) next = removeCompanion(next, existing.id)
  const companion = {
    ...recordFromTemplate(template, 'find-familiar', input.name.trim() || template.name, input.spiritType),
    spiritType: input.spiritType,
  }
  return { ok: true, state: upsertCompanion(next, companion), companionId: companion.id }
}

export function createPactChainFamiliar(
  state: CharacterState,
  input: { formId: string; name: string; spiritType: FamiliarSpiritType },
): CompanionResult {
  if (!hasPactOfTheChain(state)) {
    return { ok: false, errors: ['Pact of the Chain requires a Warlock of 3rd level or higher with that pact boon.'] }
  }
  const special = pactChainForm(input.formId)
  const ordinary = findFamiliarForm(input.formId)
  const template = special ?? ordinary
  if (!template) {
    return {
      ok: false,
      errors: [`Pact of the Chain can use a normal Find Familiar form, or an ${PACT_CHAIN_EXTRA_FORMS_LABEL}.`],
    }
  }
  if (!special && !['celestial', 'fey', 'fiend'].includes(input.spiritType)) {
    return { ok: false, errors: ['A normal familiar form is celestial, fey, or fiend.'] }
  }
  const existing = officialFamiliarOf(state)
  if (existing && existing.status !== 'dead') {
    return { ok: false, errors: ['You can have only one familiar at a time.'] }
  }
  const paid = spendFindFamiliarComponents(state)
  if (!paid.ok) return paid
  let next = paid.state
  if (existing) next = removeCompanion(next, existing.id)
  const creatureType = special ? template.creatureType : input.spiritType
  const companion = {
    ...recordFromTemplate(template, 'pact-of-the-chain', input.name.trim() || template.name, creatureType),
    spiritType: special ? undefined : input.spiritType,
  }
  return { ok: true, state: upsertCompanion(next, companion), companionId: companion.id }
}

export function createBeastMasterCompanion(
  state: CharacterState,
  input: { formId?: string; name: string; size?: string; cr?: string; custom?: Partial<CompanionRecord> },
): CompanionResult {
  if (!isBeastMaster(state)) {
    return { ok: false, errors: ['A Beast Master companion requires a Ranger of 3rd level or higher with the Beast Master subclass.'] }
  }
  const living = beastMasterCompanionOf(state)
  if (living) {
    return { ok: false, errors: ['You already have a living Beast Master companion.'] }
  }
  const dead = (state.companions ?? []).find((row) => row.origin === 'beast-master' && row.status === 'dead')
  const template = input.formId ? beastMasterForm(input.formId) : null
  if (input.formId && !template) {
    const listed = getCreatureTemplate(input.formId)
    if (listed) {
      const eligibility = beastMasterEligibility(listed)
      return { ok: false, errors: eligibility.reasons.length ? eligibility.reasons : ['That creature is not a legal 2014 Beast Master companion.'] }
    }
    return { ok: false, errors: ['Choose a listed beast, or enter a custom legal beast.'] }
  }
  let companion: CompanionRecord
  if (template) {
    companion = recordFromTemplate(template, 'beast-master', input.name.trim() || template.name, 'beast')
  } else {
    const size = input.size ?? input.custom?.size ?? ''
    const cr = input.cr ?? input.custom?.cr ?? ''
    const legal = isLegalBeastMasterBeast(size, cr)
    if (!legal.ok) return { ok: false, errors: [legal.reason] }
    if (/\bswarm\b/i.test(input.name) || /\bswarm\b/i.test(input.custom?.creatureType ?? '')) {
      return { ok: false, errors: ['A swarm is not a legal 2014 Beast Master companion.'] }
    }
    const customType = input.custom?.creatureType?.trim().toLowerCase()
    if (customType && customType !== 'beast') {
      return { ok: false, errors: ['A 2014 Beast Master companion must be a beast.'] }
    }
    const base = emptyCompanion('beast-companion', input.name.trim() || 'Beast companion')
    const maxHp = Math.max(1, Math.floor(input.custom?.baseMaxHp ?? input.custom?.maxHp ?? 1))
    const ac = Math.floor(input.custom?.baseAc ?? input.custom?.ac ?? 10)
    companion = {
      ...base,
      origin: 'beast-master',
      creatureType: 'beast',
      size,
      cr,
      baseAc: ac,
      baseMaxHp: maxHp,
      ac,
      maxHp,
      currentHp: maxHp,
      speed: input.custom?.speed ?? '',
      speeds: input.custom?.speeds,
      attacks: input.custom?.attacks ?? [],
      baseAttacks: input.custom?.baseAttacks ?? input.custom?.attacks ?? [],
      abilities: input.custom?.abilities ?? '',
      features: input.custom?.features ?? '',
      abilityScores: input.custom?.abilityScores,
      proficientSaves: input.custom?.proficientSaves ?? [],
      proficientSkills: input.custom?.proficientSkills ?? [],
      conditions: [],
      status: 'active',
      description: input.custom?.description ?? '',
      appearance: input.custom?.appearance ?? '',
    }
  }
  const legal = isLegalBeastMasterBeast(companion.size, companion.cr)
  if (!legal.ok) return { ok: false, errors: [legal.reason] }
  let next = state
  if (dead) next = removeCompanion(next, dead.id)
  companion = refreshBeastMasterCompanion(next, companion)
  companion.currentHp = companion.maxHp
  next = upsertCompanion(next, companion)
  const choiceId =
    companion.formId === 'wolf' || companion.formId === 'panther' || companion.formId === 'boar' || companion.formId === 'giant-frog' || companion.formId === 'hawk'
      ? companion.formId
      : 'other-cr-quarter'
  if (next.classes[0]) {
    next = {
      ...next,
      classes: next.classes.map((row, index) =>
        index === 0
          ? { ...row, choices: { ...row.choices, 'ranger-bm-companion': [choiceId] } }
          : row,
      ),
    }
  }
  return { ok: true, state: next, companionId: companion.id }
}

const EMPTY_HOMEBREW: HomebrewCompanionConfig = {
  dmPermitted: true,
  source: 'custom',
  templateId: '',
  telepathy: false,
  sharedSenses: false,
  resummon: false,
  canAttack: true,
  behaviour: '',
}

export function setHomebrewCompanionsPermitted(state: CharacterState, permitted: boolean): CharacterState {
  return { ...state, homebrewCompanionsPermitted: permitted }
}

export function createHomebrewCompanion(
  state: CharacterState,
  input: {
    name: string
    source: 'template' | 'custom'
    templateId?: string
    config?: Partial<HomebrewCompanionConfig>
    custom?: Partial<CompanionRecord>
  },
): CompanionResult {
  if (!state.homebrewCompanionsPermitted) {
    return { ok: false, errors: ['HOMEbrew companions need DM permission on this character.'] }
  }
  const template = input.source === 'template' && input.templateId ? homebrewTemplate(input.templateId) : null
  if (input.source === 'template' && !template) {
    return { ok: false, errors: ['Choose a creature template, or switch to a completely custom creature.'] }
  }
  const config: HomebrewCompanionConfig = {
    ...EMPTY_HOMEBREW,
    ...input.config,
    dmPermitted: true,
    source: input.source,
    templateId: template?.id ?? '',
    telepathy: Boolean(input.config?.telepathy),
    sharedSenses: Boolean(input.config?.sharedSenses),
    resummon: Boolean(input.config?.resummon),
    canAttack: input.config?.canAttack !== false,
  }
  const fromTemplate = template
    ? recordFromTemplate(template, 'homebrew', input.name.trim() || template.name, template.creatureType)
    : {
        ...emptyCompanion('other', input.name.trim() || 'HOMEbrew companion'),
        origin: 'homebrew' as const,
        creatureType: input.custom?.creatureType ?? '',
        size: input.custom?.size ?? '',
        cr: input.custom?.cr ?? '',
        maxHp: Math.max(1, Math.floor(input.custom?.maxHp ?? 1)),
        currentHp: Math.max(1, Math.floor(input.custom?.maxHp ?? 1)),
        ac: Math.floor(input.custom?.ac ?? 10),
        speed: input.custom?.speed ?? '',
        speeds: input.custom?.speeds,
        attacks: input.custom?.attacks ?? [],
        abilities: input.custom?.abilities ?? '',
        features: input.custom?.features ?? '',
        description: input.custom?.description ?? '',
        appearance: input.custom?.appearance ?? '',
        conditions: [],
        status: 'active' as const,
      }
  const companion: CompanionRecord = {
    ...fromTemplate,
    origin: 'homebrew',
    kind: 'other',
    homebrew: config,
    notes: 'HOMEbrew. Official familiar benefits apply only if configured on this record.',
  }
  return { ok: true, state: upsertCompanion(state, companion), companionId: companion.id }
}

function replaceCompanion(state: CharacterState, companion: CompanionRecord): CharacterState {
  return upsertCompanion(state, companion)
}

function requireCompanion(state: CharacterState, id: string): CompanionRecord | null {
  return (state.companions ?? []).find((row) => row.id === id) ?? null
}

export function updateCompanionDetails(
  state: CharacterState,
  id: string,
  patch: Partial<CompanionRecord>,
): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current) return { ok: false, errors: ['That companion is not on this sheet.'] }
  const next: CompanionRecord = {
    ...current,
    ...patch,
    id: current.id,
    origin: current.origin,
    kind: current.kind,
    formId: current.formId,
    templateId: current.templateId,
    homebrew: current.origin === 'homebrew' ? { ...(current.homebrew ?? EMPTY_HOMEBREW), ...(patch.homebrew ?? {}) } : current.homebrew,
  }
  if (current.origin === 'beast-master') {
    if (patch.baseAc !== undefined) next.baseAc = Math.floor(patch.baseAc)
    if (patch.baseMaxHp !== undefined) next.baseMaxHp = Math.max(0, Math.floor(patch.baseMaxHp))
    if (patch.baseAttacks) next.baseAttacks = patch.baseAttacks
    const legal = isLegalBeastMasterBeast(next.size, next.cr)
    if (!legal.ok) return { ok: false, errors: [legal.reason] }
    return { ok: true, state: replaceCompanion(state, refreshBeastMasterCompanion(state, next)) }
  }
  if (current.origin === 'homebrew' && next.homebrew) {
    next.homebrew = {
      ...next.homebrew,
      dmPermitted: true,
      telepathy: Boolean(next.homebrew.telepathy),
      sharedSenses: Boolean(next.homebrew.sharedSenses),
      resummon: Boolean(next.homebrew.resummon),
    }
  }
  if (isOfficialFamiliarOrigin(current.origin)) {
    next.ac = current.ac
    next.maxHp = current.maxHp
    next.attacks = current.attacks
    next.baseAc = current.baseAc
    next.baseMaxHp = current.baseMaxHp
    next.baseAttacks = current.baseAttacks
    next.creatureType = current.creatureType
    next.formId = current.formId
    next.spiritType = current.spiritType
    next.cr = current.cr
    next.size = current.size
    next.speeds = current.speeds
    next.speed = current.speed
  }
  next.currentHp = Math.min(next.maxHp, Math.max(0, Math.floor(next.currentHp) || 0))
  return { ok: true, state: replaceCompanion(state, next) }
}

export function setManagedCompanionHp(state: CharacterState, id: string, hp: number): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current) return { ok: false, errors: ['That companion is not on this sheet.'] }
  const currentHp = Math.min(current.maxHp, Math.max(0, Math.floor(hp) || 0))
  let status = current.status ?? 'active'
  if (currentHp <= 0 && (isOfficialFamiliarOrigin(current.origin) || current.origin === 'beast-master')) {
    status = 'dead'
  } else if (currentHp > 0 && status === 'dead' && current.origin === 'homebrew') {
    status = 'active'
  }
  const next = { ...current, currentHp: status === 'dead' && isOfficialFamiliarOrigin(current.origin) ? 0 : currentHp, status }
  return { ok: true, state: replaceCompanion(state, next) }
}

export function dismissFamiliar(state: CharacterState, id: string): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current || !isOfficialFamiliarOrigin(current.origin)) {
    return { ok: false, errors: ['Only an official familiar can be dismissed into a pocket dimension.'] }
  }
  if (current.status === 'dead') return { ok: false, errors: ['A familiar at 0 hit points is gone. Cast Find Familiar again.'] }
  return { ok: true, state: replaceCompanion(state, { ...current, status: 'dismissed' }) }
}

export function recallFamiliar(state: CharacterState, id: string): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current || !isOfficialFamiliarOrigin(current.origin)) {
    return { ok: false, errors: ['Only a dismissed official familiar can reappear this way.'] }
  }
  if (current.status === 'dead') return { ok: false, errors: ['Cast Find Familiar again to regain a familiar that dropped to 0 hit points.'] }
  if (current.status !== 'dismissed') return { ok: false, errors: ['That familiar is already present.'] }
  return { ok: true, state: replaceCompanion(state, { ...current, status: 'active' }) }
}

export function dismissFamiliarForever(state: CharacterState, id: string): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current || !isOfficialFamiliarOrigin(current.origin)) {
    return { ok: false, errors: ['Only an official familiar can be dismissed forever.'] }
  }
  return { ok: true, state: removeCompanion(state, id) }
}

export function recastFindFamiliar(
  state: CharacterState,
  id: string,
  input: { formId: string; name: string; spiritType: FamiliarSpiritType },
): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current || !isOfficialFamiliarOrigin(current.origin)) {
    return { ok: false, errors: ['Recasting Find Familiar applies only to an official familiar.'] }
  }
  const without = removeCompanion(state, id)
  if (current.origin === 'pact-of-the-chain' || hasPactOfTheChain(without)) {
    return createPactChainFamiliar(without, input)
  }
  return createFindFamiliar(without, input)
}

export function commandBeastCompanion(
  state: CharacterState,
  id: string,
  command: 'Attack' | 'Dash' | 'Disengage' | 'Dodge' | 'Help',
  asBonusAction = false,
): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current || current.origin !== 'beast-master') {
    return { ok: false, errors: ['Only a Beast Master companion uses these commands.'] }
  }
  if (current.status === 'dead') return { ok: false, errors: ['That companion is dead. Bond a new beast after 8 hours.'] }
  if (command === 'Dodge') {
    return {
      ok: false,
      errors: ['Dodge is not a command. If you issue no command, the beast takes the Dodge action.'],
    }
  }
  const level = rangerLevelOf(state)
  if (asBonusAction) {
    if (level < 7) return { ok: false, errors: ['Exceptional Training is gained at Ranger 7.'] }
    if (command === 'Attack') return { ok: false, errors: ['Exceptional Training cannot command the Attack action.'] }
  }
  const attackNote =
    command === 'Attack' && level >= 11
      ? 'Bestial Fury: the companion makes two attacks. Resolve them at the table.'
      : command === 'Attack'
        ? 'The companion takes the Attack action. Resolve the attack at the table.'
        : `The companion takes the ${command} action.`
  return {
    ok: true,
    state: replaceCompanion(state, { ...current, lastCommand: attackNote }),
  }
}

/** Attacks stored on the companion record. The library template is not consulted. */
export function companionAttackOptions(companion: CompanionRecord): CompanionAttack[] {
  return (companion.attacks ?? []).map((row) => ({ ...row }))
}

export function formatCompanionAttack(attack: CompanionAttack): string {
  const bonus = `${attack.attackBonus >= 0 ? '+' : ''}${attack.attackBonus}`
  const effect = attack.notes.trim() ? ` ${attack.notes.trim()}` : ''
  return `${attack.name}: ${bonus} to hit, ${attack.damage} ${attack.damageType}.${effect}`
}

export function commandFamiliarAttack(state: CharacterState, id: string, attackName = ''): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current) return { ok: false, errors: ['That companion is not on this sheet.'] }
  const benefits = companionBenefits(state, current)
  if (!benefits.canAttack) {
    return { ok: false, errors: ['This familiar cannot attack.'] }
  }
  if (current.origin === 'beast-master') {
    return { ok: false, errors: ['A Beast Master companion attacks only when commanded to Attack.'] }
  }
  if (current.origin !== 'pact-of-the-chain' && current.origin !== 'homebrew') {
    return { ok: false, errors: ['This companion does not use a familiar attack.'] }
  }
  const chosen = attackName.trim()
  if (!chosen) return { ok: false, errors: ['Select an attack from this companion’s attack list.'] }
  const attack = companionAttackOptions(current).find((row) => row.name === chosen)
  if (!attack) return { ok: false, errors: ['That attack is not on this companion’s record.'] }
  const detail = formatCompanionAttack(attack)
  const lastCommand =
    current.origin === 'pact-of-the-chain'
      ? `You forgo one attack. The familiar makes one attack with its reaction: ${detail} Resolve it at the table.`
      : `HOMEbrew attack recorded: ${detail} Resolve it at the table.`
  return {
    ok: true,
    state: replaceCompanion(state, { ...current, lastCommand }),
  }
}

export function resummonHomebrew(state: CharacterState, id: string): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current || current.origin !== 'homebrew') {
    return { ok: false, errors: ['Official resummoning is not a HOMEbrew default.'] }
  }
  if (!current.homebrew?.resummon) {
    return { ok: false, errors: ['Resummoning was not configured for this HOMEbrew companion.'] }
  }
  return {
    ok: true,
    state: replaceCompanion(state, { ...current, status: 'active', currentHp: current.maxHp }),
  }
}

export function toggleCompanionCondition(state: CharacterState, id: string, condition: string): CompanionResult {
  const current = requireCompanion(state, id)
  if (!current) return { ok: false, errors: ['That companion is not on this sheet.'] }
  if (!(CONDITIONS as readonly string[]).includes(condition)) {
    return { ok: false, errors: ['Unknown condition.'] }
  }
  const conditions = new Set(current.conditions ?? [])
  if (conditions.has(condition)) conditions.delete(condition)
  else conditions.add(condition)
  return { ok: true, state: replaceCompanion(state, { ...current, conditions: [...conditions] }) }
}

export function bondReplacementBeastMaster(
  state: CharacterState,
  input: { formId?: string; name: string; size?: string; cr?: string; custom?: Partial<CompanionRecord> },
): CompanionResult {
  const dead = (state.companions ?? []).find((row) => row.origin === 'beast-master' && row.status === 'dead')
  if (!dead) return { ok: false, errors: ['A new companion is bonded only after the current one dies.'] }
  return createBeastMasterCompanion(state, input)
}

export function beastMasterSaveBonus(state: CharacterState, companion: CompanionRecord, ability: keyof NonNullable<CompanionRecord['abilityScores']>): number {
  const score = companion.abilityScores?.[ability] ?? 10
  const proficient = (companion.proficientSaves ?? []).includes(ability)
  const bonus = abilityModifier(score)
  if (companion.origin === 'beast-master' && proficient) return bonus + effectiveProficiency(state)
  return bonus
}

export function beastMasterSkillBonus(state: CharacterState, companion: CompanionRecord, skill: string, ability: keyof NonNullable<CompanionRecord['abilityScores']>): number {
  const score = companion.abilityScores?.[ability] ?? 10
  const proficient = (companion.proficientSkills ?? []).includes(skill)
  const bonus = abilityModifier(score)
  if (companion.origin === 'beast-master' && proficient) return bonus + effectiveProficiency(state)
  return bonus
}

export function emptySpeeds(): CompanionSpeeds {
  return { walk: 0, fly: 0, swim: 0, climb: 0, burrow: 0 }
}
