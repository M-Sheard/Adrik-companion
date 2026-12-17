/**
 * Live class-automation dispatcher (Milestone 2.4D-D).
 *
 * Long-term kinds are `engine` | `none`. `live-helpers` is a temporary shim
 * for 2014 Cleric catalog automation when no ready production definition
 * matches. Fixtures are never returned.
 *
 * Removal condition: production 2014 Cleric remains wired, equivalence tests
 * pass, and no remaining class uses `progression.ts` Cleric helpers. Delete
 * `live-helpers` once that is true and the live Cleric branch in
 * `applyLevelUp` is unused.
 */

import { RULESET_2014_5E, type CharacterState, type RulesetId } from '../types.ts'
import { isCleric } from './identity.ts'
import { applyLevelUp, previewLevelUp, type LevelUpApply } from './progression.ts'
import { applyLongRest, applyShortRest } from './resources.ts'
import type { CantripResult, PrepareResult } from './spellbook.ts'
import { toggleCantrip, togglePrepared } from './spellbook.ts'
import {
  CLERIC_CHANNEL_DIVINITY_ID,
  CLERIC_LIGHT_WARDING_FLARE_ID,
  applyEngineProgression,
  applyResourceRest,
  destroyUndeadCrAt,
  engineDefinitionFor,
  engineIsReady,
  listClassResources,
  matchEngineSubject,
  previewEngineProgression,
  projectSlotUsage,
  resolveChoices,
  resolveFeatures,
  restoreClassResource,
  replaceKnownCantrip,
  learnKnownCantrip,
  selectCantrip,
  selectChoice,
  selectPrepared,
  selectSubclass,
  spendClassResource,
  spellcastingView,
  type ChoiceStatus,
  type ClassEngineDefinition,
  type ClassResourceView,
  type EngineProgressionPreview,
  type EngineSubject,
  type ResolvedFeature,
  type SpellcastingView,
} from './classEngine/index.ts'

export type ClassAutomation =
  | { kind: 'engine'; definition: ClassEngineDefinition }
  | { kind: 'live-helpers' }
  | { kind: 'none' }

/** Engine 2014 Cleric replace-all-after-long-rest, or unrestricted for everyone else. */
export type SpellPreparationAvailability = 'open' | 'closed' | 'unrestricted'

function usesReplaceAllOnLongRest(automation: ClassAutomation): boolean {
  if (automation.kind === 'engine') {
    const change = automation.definition.spellcasting?.preparationChange
    return change?.kind === 'replace' && change.trigger === 'long-rest' && change.quantity === 'all'
  }
  return automation.kind === 'live-helpers'
}

export function spellPreparationAvailability(
  state: CharacterState,
  ruleset: RulesetId,
): SpellPreparationAvailability {
  if (!usesReplaceAllOnLongRest(resolveClassAutomation(state, ruleset))) return 'unrestricted'
  return state.spellPreparationOpen === false ? 'closed' : 'open'
}

function seedSpellPreparation(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (!usesReplaceAllOnLongRest(resolveClassAutomation(state, ruleset))) return state
  if (state.spellPreparationOpen !== undefined) return state
  return { ...state, spellPreparationOpen: true }
}

export function completeSpellPreparation(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (spellPreparationAvailability(state, ruleset) === 'unrestricted') return state
  if (state.spellPreparationOpen === false) return state
  return { ...state, spellPreparationOpen: false }
}

function usesCantripLevelReplace(automation: ClassAutomation): boolean {
  if (automation.kind !== 'engine') return false
  return automation.definition.spellcasting?.replaceCantripOnLevelUp === true
}

function additionalOrdinaryCantripsFor(state: CharacterState, ruleset: RulesetId): number {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine' || !usesCantripLevelReplace(automation)) return 0
  const previewed = previewEngineProgression(engineSubject(state, ruleset), automation.definition)
  if (!previewed.ok) return 0
  const from = previewed.preview.spellcasting?.cantripsKnown?.from
  const to = previewed.preview.spellcasting?.cantripsKnown?.to
  if (from == null || to == null) return 0
  return Math.max(0, to - from)
}

export function cantripSelectionAvailability(
  state: CharacterState,
  ruleset: RulesetId,
): SpellPreparationAvailability {
  if (!usesCantripLevelReplace(resolveClassAutomation(state, ruleset))) return 'unrestricted'
  return state.cantripSelectionOpen === false ? 'closed' : 'open'
}

function seedCantripSelection(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (!usesCantripLevelReplace(resolveClassAutomation(state, ruleset))) return state
  if (state.cantripSelectionOpen !== undefined) return state
  return { ...state, cantripSelectionOpen: true }
}

export function completeCantripSelection(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (cantripSelectionAvailability(state, ruleset) === 'unrestricted') return state
  if (state.cantripSelectionOpen === false) return state
  return { ...state, cantripSelectionOpen: false }
}

export const LIVE_HELPERS_REMOVAL_CONDITION =
  'Delete live-helpers when every 2014 Cleric sheet matches a ready production definition, equivalence tests pass, and progression.ts / dedicated Channel-Flare UI paths are unused.'

export function engineSubject(state: CharacterState, ruleset: RulesetId): EngineSubject {
  return { state, ruleset }
}

export function resolveClassAutomation(state: CharacterState, ruleset: RulesetId): ClassAutomation {
  const classId = state.classes[0]?.classId
  if (classId) {
    const definition = engineDefinitionFor(classId, ruleset)
    if (
      definition &&
      definition.origin === 'production' &&
      definition.implemented &&
      engineIsReady(definition)
    ) {
      const match = matchEngineSubject({ state, ruleset }, definition)
      if (match.ok) return { kind: 'engine', definition }
    }
  }
  if (isCleric(state, ruleset) && ruleset === RULESET_2014_5E) {
    return { kind: 'live-helpers' }
  }
  return { kind: 'none' }
}

/**
 * One-time dedicated Channel/Flare → classResourceUsage for engine Clerics.
 * Copies dedicated used only when the engine key is absent. Never overwrites
 * existing engine used counts. Zeros dedicated fields so they cannot diverge.
 * No-op for live-helpers / none.
 */
export function migrateLegacyClassResources(state: CharacterState, ruleset: RulesetId): CharacterState {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return state

  const usage = { ...(state.classResourceUsage ?? {}) }
  let channel = state.channelDivinity
  let flare = state.wardingFlare
  let changed = false

  if (usage[CLERIC_CHANNEL_DIVINITY_ID] === undefined) {
    usage[CLERIC_CHANNEL_DIVINITY_ID] = { used: Math.max(0, channel.used) }
    changed = true
  }
  if (channel.max !== 0 || channel.used !== 0) {
    channel = { max: 0, used: 0 }
    changed = true
  }

  const light = state.classes[0]?.subclassId === 'cleric-light'
  if (light && usage[CLERIC_LIGHT_WARDING_FLARE_ID] === undefined) {
    usage[CLERIC_LIGHT_WARDING_FLARE_ID] = { used: Math.max(0, flare.used) }
    changed = true
  }
  if (flare.max !== 0 || flare.used !== 0) {
    flare = { max: 0, used: 0 }
    changed = true
  }

  if (!changed) return state
  return {
    ...state,
    classResourceUsage: usage,
    channelDivinity: channel,
    wardingFlare: flare,
  }
}

function projectEngineSlots(
  state: CharacterState,
  ruleset: RulesetId,
  definition: ClassEngineDefinition,
): CharacterState {
  const view = spellcastingView(engineSubject(state, ruleset), definition)
  if (!view.ok || view.value.kind !== 'caster') return state
  return { ...state, spellSlots: projectSlotUsage(state.spellSlots, view.value.slotMaxes) }
}

/** Parse/load migration: dedicated resources + derived slot maxes for engine Clerics. */
export function applyEngineSheetMigration(state: CharacterState, ruleset: RulesetId): CharacterState {
  const migrated = migrateLegacyClassResources(state, ruleset)
  const automation = resolveClassAutomation(migrated, ruleset)
  if (automation.kind !== 'engine') {
    return seedCantripSelection(seedSpellPreparation(migrated, ruleset), ruleset)
  }
  return seedCantripSelection(
    seedSpellPreparation(projectEngineSlots(migrated, ruleset, automation.definition), ruleset),
    ruleset,
  )
}

export type CharacterProgressionPreview = {
  from: number
  to: number
  hitDie: number
  hitDiceMax: number
  hpAverage: number
  hpFormula: string
  asi: boolean
  features: string[]
  preparedLimit: number | null
  cantrips: number | null
  channelMax: number | null
  flareMax: number | null
  destroyUndead: string | null
  spellSlots: CharacterState['spellSlots'] | null
  requiredPending: string[]
  invalidChoices: string[]
  automation: ClassAutomation['kind']
  enginePreview: EngineProgressionPreview | null
  replaceCantripOnLevelUp: boolean
  /** Ordinary cantrips granted by the class table on this level-up (2014 Cleric: 1 at 4 and 10). */
  additionalOrdinaryCantrips: number
}

function withHillDwarf(state: CharacterState, hpAverage: number, hpFormula: string): {
  hpAverage: number
  hpFormula: string
} {
  if (!state.identity.race.toLowerCase().includes('hill dwarf')) {
    return { hpAverage, hpFormula }
  }
  return {
    hpAverage: hpAverage + 1,
    hpFormula: `${hpFormula} + 1 (Hill Dwarf)`,
  }
}

export function previewCharacterProgression(
  state: CharacterState,
  ruleset: RulesetId,
): CharacterProgressionPreview | null {
  const from = state.identity.level
  if (from >= 20) return null
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const previewed = previewEngineProgression(engineSubject(state, ruleset), automation.definition)
    if (!previewed.ok) return null
    const { preview } = previewed
    const hill = withHillDwarf(state, preview.hpAverage, preview.hpFormula)
    const viewAtNext = spellcastingView(
      engineSubject(
        {
          ...state,
          identity: { ...state.identity, level: preview.to },
          classes: state.classes.map((row, index) => (index === 0 ? { ...row, levels: preview.to } : row)),
        },
        ruleset,
      ),
      automation.definition,
    )
    const caster = viewAtNext.ok && viewAtNext.value.kind === 'caster' ? viewAtNext.value : null
    const channel = preview.resourceChanges.find((row) => row.id === CLERIC_CHANNEL_DIVINITY_ID)
    const flare = preview.resourceChanges.find((row) => row.id === CLERIC_LIGHT_WARDING_FLARE_ID)
    return {
      from: preview.from,
      to: preview.to,
      hitDie: preview.hitDie,
      hitDiceMax: preview.hitDiceMax,
      hpAverage: hill.hpAverage,
      hpFormula: hill.hpFormula,
      asi: preview.events.includes('asi'),
      features: preview.featuresGained.map((feature) => feature.name),
      preparedLimit: caster?.preparedLimit ?? null,
      cantrips: caster?.cantripLimit ?? null,
      channelMax: channel?.toMax ?? null,
      flareMax: flare?.toMax ?? null,
      destroyUndead: destroyUndeadCrAt(preview.to),
      spellSlots: caster ? projectSlotUsage(state.spellSlots, caster.slotMaxes) : null,
      requiredPending: preview.requiredPendingChoices.map((row) => row.prompt),
      invalidChoices: preview.invalidChoices.map((row) => row.prompt),
      automation: 'engine',
      enginePreview: preview,
      replaceCantripOnLevelUp: caster?.replaceCantripOnLevelUp === true,
      additionalOrdinaryCantrips: additionalOrdinaryCantripsFor(state, ruleset),
    }
  }

  const live = previewLevelUp(state, ruleset)
  if (!live) return null
  return {
    from: live.from,
    to: live.to,
    hitDie: live.hitDie,
    hitDiceMax: live.hitDiceMax,
    hpAverage: live.hpAverage,
    hpFormula: live.hpFormula,
    asi: live.asi,
    features: live.features,
    preparedLimit: live.automatedClass === 'cleric' ? live.preparedLimit : null,
    cantrips: live.automatedClass === 'cleric' ? live.cantrips : null,
    channelMax: live.automatedClass === 'cleric' ? live.channelMax : null,
    flareMax: live.automatedClass === 'cleric' ? live.flareMax : null,
    destroyUndead: live.automatedClass === 'cleric' ? live.destroyUndead : null,
    spellSlots: live.automatedClass === 'cleric' ? live.spellSlots : null,
    requiredPending: [],
    invalidChoices: [],
    automation: automation.kind,
    enginePreview: null,
    replaceCantripOnLevelUp: false,
    additionalOrdinaryCantrips: 0,
  }
}

export function applyCharacterProgression(
  state: CharacterState,
  apply: LevelUpApply,
  ruleset: RulesetId,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  let next: CharacterState
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(state, ruleset)
    const applied = applyEngineProgression(engineSubject(migrated, ruleset), automation.definition, apply)
    if (!applied.ok) return applied
    next = projectEngineSlots(applied.state, ruleset, automation.definition)
  } else {
    next = applyLevelUp(state, apply, ruleset)
  }
  const additional = additionalOrdinaryCantripsFor(state, ruleset)
  if (apply.cantripLearn && additional <= 0) {
    return { ok: false, errors: ['This level does not grant an additional Cleric cantrip.'] }
  }
  if (additional > 0 && !apply.cantripLearn) {
    return { ok: false, errors: ['Choose the additional Cleric cantrip this level grants.'] }
  }
  if (!apply.cantripLearn && !apply.cantripReplace) return { ok: true, state: next }

  const after = resolveClassAutomation(next, ruleset)
  if (after.kind !== 'engine' || !usesCantripLevelReplace(after)) {
    return { ok: false, errors: ['This character cannot change cantrips when gaining a level.'] }
  }
  if (apply.cantripLearn) {
    if (apply.cantripReplace && apply.cantripLearn === apply.cantripReplace.addId) {
      return {
        ok: false,
        errors: ['The additional cantrip and the replacement must be different spells.'],
      }
    }
    const learned = learnKnownCantrip(engineSubject(next, ruleset), after.definition, apply.cantripLearn)
    if (!learned.ok) return learned
    next = learned.state
  }
  if (apply.cantripReplace) {
    const swapped = replaceKnownCantrip(
      engineSubject(next, ruleset),
      after.definition,
      apply.cantripReplace.removeId,
      apply.cantripReplace.addId,
    )
    if (!swapped.ok) return swapped
    next = swapped.state
  }
  return { ok: true, state: next }
}

export function applyCharacterRest(
  state: CharacterState,
  rest: 'short' | 'long',
  ruleset: RulesetId,
  longRest: { restoreHpToMax: boolean; endConcentration: boolean } = {
    restoreHpToMax: true,
    endConcentration: false,
  },
): CharacterState {
  const afterLive =
    rest === 'short'
      ? applyShortRest(state)
      : applyLongRest(state, longRest.restoreHpToMax, longRest.endConcentration, ruleset)
  const automation = resolveClassAutomation(afterLive, ruleset)
  let next = afterLive
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(afterLive, ruleset)
    const result = applyResourceRest(engineSubject(migrated, ruleset), automation.definition, rest)
    next = result.ok ? result.state : migrated
  }
  if (rest === 'long' && usesReplaceAllOnLongRest(resolveClassAutomation(next, ruleset))) {
    return { ...next, spellPreparationOpen: true }
  }
  return next
}

export function engineSpellcastingView(
  state: CharacterState,
  ruleset: RulesetId,
): SpellcastingView | null {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return null
  const result = spellcastingView(engineSubject(state, ruleset), automation.definition)
  return result.ok ? result.value : null
}

export function engineFeatures(state: CharacterState, ruleset: RulesetId): ResolvedFeature[] {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return []
  const result = resolveFeatures(engineSubject(state, ruleset), automation.definition)
  return result.ok ? result.value : []
}

export function engineChoices(state: CharacterState, ruleset: RulesetId): ChoiceStatus[] {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return []
  const result = resolveChoices(engineSubject(state, ruleset), automation.definition)
  return result.ok ? result.value : []
}

export function listCharacterResources(state: CharacterState, ruleset: RulesetId): ClassResourceView[] {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const listed = listClassResources(engineSubject(state, ruleset), automation.definition)
    return listed.ok ? listed.value : []
  }
  if (automation.kind === 'live-helpers') {
    const listed = listClassResources(engineSubject(state, ruleset), null)
    return listed.ok ? listed.value : []
  }
  return []
}

export function spendCharacterResource(
  state: CharacterState,
  ruleset: RulesetId,
  resourceId: string,
): CharacterState {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(state, ruleset)
    const result = spendClassResource(engineSubject(migrated, ruleset), automation.definition, resourceId)
    return result.ok ? result.state : migrated
  }
  if (automation.kind === 'live-helpers') {
    const result = spendClassResource(engineSubject(state, ruleset), null, resourceId)
    return result.ok ? result.state : state
  }
  return state
}

export function restoreCharacterResource(
  state: CharacterState,
  ruleset: RulesetId,
  resourceId: string,
): CharacterState {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(state, ruleset)
    const result = restoreClassResource(engineSubject(migrated, ruleset), automation.definition, resourceId)
    return result.ok ? result.state : migrated
  }
  if (automation.kind === 'live-helpers') {
    const result = restoreClassResource(engineSubject(state, ruleset), null, resourceId)
    return result.ok ? result.state : state
  }
  return state
}

export function applyPreparedSpell(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { result: PrepareResult; state: CharacterState } {
  if (spellPreparationAvailability(state, ruleset) === 'closed') {
    return {
      result: {
        ok: false,
        reason: 'Prepared spells can only be changed after a long rest.',
        preparedSpellIds: state.preparedSpellIds ?? [],
      },
      state,
    }
  }
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(state, ruleset)
    const next = selectPrepared(engineSubject(migrated, ruleset), automation.definition, spellId)
    if (!next.ok) {
      return {
        result: {
          ok: false,
          reason: next.errors[0] ?? 'That spell cannot be prepared.',
          preparedSpellIds: migrated.preparedSpellIds ?? [],
        },
        state: migrated,
      }
    }
    return {
      result: { ok: true, preparedSpellIds: next.state.preparedSpellIds ?? [] },
      state: next.state,
    }
  }
  const result = togglePrepared(state, spellId, ruleset)
  return {
    result,
    state: result.ok ? { ...state, preparedSpellIds: result.preparedSpellIds } : state,
  }
}

export function applyPreparedCantrip(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { result: CantripResult; state: CharacterState } {
  if (cantripSelectionAvailability(state, ruleset) === 'closed') {
    return {
      result: {
        ok: false,
        reason: 'Ordinary cantrips can only be replaced when you gain a Cleric level.',
        knownCantripIds: state.knownCantripIds ?? [],
      },
      state,
    }
  }
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(state, ruleset)
    const next = selectCantrip(engineSubject(migrated, ruleset), automation.definition, spellId)
    if (!next.ok) {
      return {
        result: {
          ok: false,
          reason: next.errors[0] ?? 'That cantrip cannot be chosen.',
          knownCantripIds: migrated.knownCantripIds ?? [],
        },
        state: migrated,
      }
    }
    return {
      result: { ok: true, knownCantripIds: next.state.knownCantripIds ?? [] },
      state: next.state,
    }
  }
  const result = toggleCantrip(state, spellId, ruleset)
  return {
    result,
    state: result.ok ? { ...state, knownCantripIds: result.knownCantripIds } : state,
  }
}

export function applySubclassSelection(
  state: CharacterState,
  ruleset: RulesetId,
  subclassId: string | null,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Subclass selection is only automated for engine-backed classes.'] }
  }
  const migrated = migrateLegacyClassResources(state, ruleset)
  return selectSubclass(engineSubject(migrated, ruleset), automation.definition, subclassId)
}

export function applyFeatureChoice(
  state: CharacterState,
  ruleset: RulesetId,
  featureId: string,
  optionIds: string[],
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Feature choices are only automated for engine-backed classes.'] }
  }
  const migrated = migrateLegacyClassResources(state, ruleset)
  return selectChoice(engineSubject(migrated, ruleset), automation.definition, featureId, optionIds)
}

export type { ClassResourceView, ResolvedFeature, ChoiceStatus }
