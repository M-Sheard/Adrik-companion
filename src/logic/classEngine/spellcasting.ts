import { effectiveAbilityMod, effectiveProficiency, proficiencyBonus } from '../calculations.ts'
import { SPELL_SLOT_LEVELS, emptySpellSlots, type CharacterState, type SpellSlots } from '../../types.ts'
import { classLevelNumber, progressionRow } from './definition.ts'
import { ordinarySlotsAt, padSlotMaxes, pactSlotsAt } from './slotTables.ts'
import { resolveFeaturesUnchecked } from './resolve.ts'
import type { CantripProgression } from '../classRules.ts'
import type {
  ClassEngineDefinition,
  EngineSubject,
  KnownListChange,
  PreparationLimit,
  SpellcastingDefinition,
  SpellcastingDelta,
  SpellcastingSnapshot,
  SpellcastingView,
  SpellcastingViewCaster,
} from './types.ts'

function pactFrom(
  spec: NonNullable<ClassEngineDefinition['spellcasting']>,
  level: number,
): { slotLevel: number; count: number } | null {
  if (spec.slotProgression !== 'pact' || !spec.pactTableId) return null
  return pactSlotsAt(spec.pactTableId, level)
}

function slotsFrom(spec: NonNullable<ClassEngineDefinition['spellcasting']>, level: number): number[] | null {
  if (spec.slotProgression === 'none' || spec.slotProgression === 'pact') return null
  if (!spec.slotTableId) return null
  return ordinarySlotsAt(spec.slotTableId, level)
}

export function levelContribution(prep: PreparationLimit, classLevel: number): number | null {
  if (prep.kind !== 'ability-plus-level') return null
  if (prep.level.kind === 'class-level') return classLevel
  return Math.floor(classLevel / 2)
}

/**
 * Prepared-cap dispatcher. Driven only by the definition, class level, and
 * ability scores. No class-id or class-name branches. Does not infer from
 * slotProgression.
 */
export function preparationLimitFor(
  spec: SpellcastingDefinition,
  classLevel: number,
  abilityModFor: (ability: SpellcastingDefinition['ability']) => number,
  preparedTableValue: number | null,
): number | null {
  const prep = spec.preparation
  if (prep.kind === 'none') return null
  if (prep.kind === 'table') return preparedTableValue
  const ability = prep.ability ?? spec.ability
  const contribution = levelContribution(prep, classLevel)
  if (contribution == null) return null
  return Math.max(prep.minimum, contribution + abilityModFor(ability))
}

/**
 * Engine cantrip cap from the definition. `cantrips: 'none'` and a table
 * value of 0 are supported zeros. A missing table is unsupported, not 0.
 */
export function cantripProgressionFromSpec(
  spec: SpellcastingDefinition,
  cantripsKnown: number | null | undefined,
): CantripProgression {
  if (spec.cantrips === 'none') return { kind: 'supported', limit: 0 }
  if (spec.cantrips === 'table' && cantripsKnown != null) {
    return { kind: 'supported', limit: cantripsKnown }
  }
  return { kind: 'unsupported' }
}

/** Snapshot of spellcasting tables at a class level. Prepared math needs a sheet. */
export function spellcastingSnapshot(
  definition: ClassEngineDefinition,
  classLevel: number,
): SpellcastingSnapshot | null {
  const spec = definition.spellcasting
  if (!spec) return null
  const row = progressionRow(definition, classLevel)
  const cantripsKnown = spec.cantrips === 'table' ? (row?.cantripsKnown ?? null) : null
  const preparedSpells = spec.preparation.kind === 'table' ? (row?.preparedSpells ?? null) : null
  const spellsKnown = spec.collection.kind === 'known' ? (row?.spellsKnown ?? null) : null
  return {
    ability: spec.ability,
    slotProgression: spec.slotProgression,
    collection: spec.collection,
    preparation: spec.preparation,
    preparationChange: spec.preparationChange,
    knownChange: spec.knownChange ?? { kind: 'none' },
    listId: spec.listId,
    cantrips: spec.cantrips,
    cantripsKnown,
    preparedSpells,
    spellsKnown,
    spellSlots: slotsFrom(spec, classLevel),
    pactSlots: pactFrom(spec, classLevel),
    ritual: spec.ritual,
    replaceCantripOnLevelUp: spec.replaceCantripOnLevelUp === true,
  }
}

export function spellcastingDelta(
  definition: ClassEngineDefinition,
  fromLevel: number,
  toLevel: number,
): SpellcastingDelta | null {
  const from = spellcastingSnapshot(definition, fromLevel)
  const to = spellcastingSnapshot(definition, toLevel)
  if (!from && !to) return null
  return {
    cantripsKnown: { from: from?.cantripsKnown ?? null, to: to?.cantripsKnown ?? null },
    preparedSpells: { from: from?.preparedSpells ?? null, to: to?.preparedSpells ?? null },
    spellsKnown: { from: from?.spellsKnown ?? null, to: to?.spellsKnown ?? null },
    spellSlots: { from: from?.spellSlots ?? null, to: to?.spellSlots ?? null },
    pactSlots: { from: from?.pactSlots ?? null, to: to?.pactSlots ?? null },
  }
}

function engineProficiency(state: CharacterState, atLevel: number): number {
  if (state.overrides.proficiency && state.proficiencyOverride != null) {
    return state.proficiencyOverride
  }
  if (atLevel === state.identity.level) return effectiveProficiency(state)
  return proficiencyBonus(atLevel)
}

function engineSaveDc(state: CharacterState, abilityMod: number, atLevel: number): number {
  if (state.overrides.spellSaveDc && state.spellSaveDcOverride != null) {
    return state.spellSaveDcOverride
  }
  return 8 + engineProficiency(state, atLevel) + abilityMod
}

function engineSpellAttack(state: CharacterState, abilityMod: number, atLevel: number): number {
  if (state.overrides.spellAttack && state.spellAttackOverride != null) {
    return state.spellAttackOverride
  }
  return engineProficiency(state, atLevel) + abilityMod
}

export function alwaysPreparedIdsFor(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel: number,
): string[] {
  const features = resolveFeaturesUnchecked(state, definition, atLevel)
  const ids: string[] = []
  for (const feature of features) {
    for (const grant of feature.alwaysPreparedSpells) {
      if (grant.minClassLevel <= atLevel && !ids.includes(grant.spellId)) {
        ids.push(grant.spellId)
      }
    }
  }
  return ids
}

export function grantedCantripIdsFor(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel: number,
): string[] {
  const features = resolveFeaturesUnchecked(state, definition, atLevel)
  const ids: string[] = []
  for (const feature of features) {
    for (const grant of feature.grantedCantrips) {
      if (grant.minClassLevel <= atLevel && !ids.includes(grant.spellId)) {
        ids.push(grant.spellId)
      }
    }
  }
  return ids
}

export function extraListSpellIdsFor(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel: number,
): string[] {
  const features = resolveFeaturesUnchecked(state, definition, atLevel)
  const ids: string[] = []
  for (const feature of features) {
    for (const grant of feature.extraListSpells) {
      if (grant.minClassLevel <= atLevel && !ids.includes(grant.spellId)) {
        ids.push(grant.spellId)
      }
    }
  }
  return ids
}

export function knownChangeFromSpec(spec: SpellcastingDefinition): KnownListChange {
  return spec.knownChange ?? { kind: 'none' }
}

export function replaceKnownSpellOnLevelUp(spec: SpellcastingDefinition): boolean {
  const change = knownChangeFromSpec(spec)
  return change.kind === 'replace' && change.trigger === 'class-level'
}

export function magicalSecretsBudget(
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel: number,
): { limit: number; tableIncluded: number } {
  const features = resolveFeaturesUnchecked(state, definition, atLevel)
  let limit = 0
  let tableIncluded = 0
  for (const feature of features) {
    for (const mechanic of feature.mechanics) {
      if (mechanic.mechanicId !== 'magical-secrets') continue
      const count = Math.max(0, Math.floor(Number(mechanic.params?.count) || 0))
      limit += count
      if (mechanic.params?.countsTowardKnownTable !== false) tableIncluded += count
    }
  }
  return { limit, tableIncluded }
}

export function effectiveSpellcasting(
  state: CharacterState,
  definition: ClassEngineDefinition,
): typeof definition.spellcasting {
  const subclassId = state.classes[0]?.subclassId
  if (subclassId) {
    const subclass = definition.subclasses.find((row) => row.id === subclassId)
    if (subclass?.spellcasting) return subclass.spellcasting
  }
  return definition.spellcasting
}

export function spellcastingViewUnchecked(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  atLevel?: number,
): SpellcastingView {
  const state = subject.state
  const level = atLevel ?? classLevelNumber(state)
  const spec = effectiveSpellcasting(state, definition)
  if (!spec) {
    const grantedCantripIds = grantedCantripIdsFor(state, definition, level)
    return grantedCantripIds.length ? { kind: 'none', grantedCantripIds } : { kind: 'none' }
  }

  const row = progressionRow(definition, level)
  const abilityMod = effectiveAbilityMod(state, spec.ability)
  const alwaysPreparedIds = alwaysPreparedIdsFor(state, definition, level)
  const grantedCantripIds = grantedCantripIdsFor(state, definition, level)
  const extraListSpellIds = extraListSpellIdsFor(state, definition, level)
  const ordinaryPreparedIds = (state.preparedSpellIds ?? []).filter((id) => !alwaysPreparedIds.includes(id))
  const knownCantripIds = [...(state.knownCantripIds ?? [])]
  const ordinaryCantripCount = knownCantripIds.filter((id) => !grantedCantripIds.includes(id)).length
  const preparedLimit = preparationLimitFor(
    spec,
    level,
    (ability) => effectiveAbilityMod(state, ability),
    row?.preparedSpells ?? null,
  )
  const cantripProgression = cantripProgressionFromSpec(spec, row?.cantripsKnown)
  const cantripLimit = cantripProgression.kind === 'supported' ? cantripProgression.limit : 0
  const spellsKnownLimit = spec.collection.kind === 'known' ? (row?.spellsKnown ?? null) : null
  const secrets = magicalSecretsBudget(state, definition, level)
  const ordinaryKnownIds = [...(state.knownSpellIds ?? [])].filter(
    (id) => !(state.magicalSecretsIds ?? []).includes(id),
  )
  const magicalSecretsIds = [...(state.magicalSecretsIds ?? [])]
  const ordinaryKnownLimit =
    spec.collection.kind === 'known' && spellsKnownLimit != null
      ? Math.max(0, spellsKnownLimit - secrets.tableIncluded)
      : null
  const knownChange = knownChangeFromSpec(spec)
  const slotMaxes = padSlotMaxes(slotsFrom(spec, level))
  const issues: string[] = []

  if (preparedLimit == null && ordinaryPreparedIds.length > 0) {
    issues.push('Prepared spell ids are present, but this class has no preparation workflow.')
  }
  if (preparedLimit != null && ordinaryPreparedIds.length > preparedLimit) {
    issues.push(
      `Ordinary prepared count ${ordinaryPreparedIds.length} exceeds the prepared limit ${preparedLimit}.`,
    )
  }
  if (spec.cantrips === 'none' && ordinaryCantripCount > 0) {
    issues.push('Known cantrip ids are present, but this class has no cantrip progression.')
  }
  if (cantripProgression.kind === 'supported' && ordinaryCantripCount > cantripProgression.limit) {
    issues.push(
      `Known cantrip count ${ordinaryCantripCount} exceeds the cantrip limit ${cantripProgression.limit}.`,
    )
  }
  if (cantripProgression.kind === 'unsupported') {
    issues.push(`Cantrip progression is unsupported at class level ${level}.`)
  }
  if (spec.preparation.kind === 'table' && row?.preparedSpells == null) {
    issues.push(`Prepared table is missing a value at class level ${level}.`)
  }
  if (spec.cantrips === 'table' && row?.cantripsKnown == null) {
    issues.push(`Cantrip table is missing a value at class level ${level}.`)
  }
  if ((spec.slotProgression === 'full' || spec.slotProgression === 'half' || spec.slotProgression === 'third') && !slotMaxes) {
    issues.push(`Slot table "${spec.slotTableId ?? ''}" has no row at class level ${level}.`)
  }
  if (spec.slotProgression === 'pact' && !pactFrom(spec, level)) {
    issues.push(`Pact table "${spec.pactTableId ?? ''}" has no row at class level ${level}.`)
  }
  if (ordinaryKnownLimit != null && ordinaryKnownIds.length > ordinaryKnownLimit) {
    issues.push(
      `Ordinary known-spell count ${ordinaryKnownIds.length} exceeds the known limit ${ordinaryKnownLimit}.`,
    )
  }
  if (magicalSecretsIds.length > secrets.limit) {
    issues.push(
      `Magical Secrets count ${magicalSecretsIds.length} exceeds the Magical Secrets limit ${secrets.limit}.`,
    )
  }

  const view: SpellcastingViewCaster = {
    kind: 'caster',
    ability: spec.ability,
    slotProgression: spec.slotProgression,
    collection: spec.collection,
    preparation: spec.preparation,
    preparationChange: spec.preparationChange,
    knownChange,
    listId: spec.listId,
    ritual: spec.ritual,
    replaceCantripOnLevelUp: spec.replaceCantripOnLevelUp === true,
    replaceKnownSpellOnLevelUp: replaceKnownSpellOnLevelUp(spec),
    cantrips: spec.cantrips,
    saveDc: engineSaveDc(state, abilityMod, level),
    spellAttack: engineSpellAttack(state, abilityMod, level),
    cantripProgression,
    cantripLimit,
    preparedLimit,
    spellsKnownLimit,
    ordinaryKnownLimit,
    ordinaryPreparedCount: ordinaryPreparedIds.length,
    ordinaryPreparedIds,
    ordinaryKnownIds,
    ordinaryKnownCount: ordinaryKnownIds.length,
    magicalSecretsIds,
    magicalSecretsLimit: secrets.limit,
    knownCantripIds,
    grantedCantripIds,
    slotMaxes,
    pact: pactFrom(spec, level),
    alwaysPreparedIds,
    extraListSpellIds,
    issues,
  }
  return view
}

/**
 * Project stored slot usage onto derived maximums. Does not write the sheet.
 * Same clamp as live mergeSpellSlotMaxes: used = min(newMax, oldUsed).
 */
export function projectSlotUsage(
  stored: SpellSlots,
  slotMaxes: number[] | null,
): SpellSlots {
  const next = emptySpellSlots()
  if (!slotMaxes) return next
  for (const level of SPELL_SLOT_LEVELS) {
    const max = slotMaxes[level - 1] ?? 0
    next[level] = { max, used: Math.min(max, stored[level]?.used ?? 0) }
  }
  return next
}
