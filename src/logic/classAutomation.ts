/**
 * Live class-automation dispatcher.
 *
 * Kinds are `engine` | `none`. Fixtures are never returned. A 2014 class
 * with a matching production definition uses the engine. Everything else,
 * including every 2024 sheet, is `none`.
 */

import { type Ability, type CharacterState, type RulesetId, type SpellSlotLevel } from '../types.ts'
import { calculatedEquipmentAc, effectiveAbilityMod, effectiveProficiency, skillBonus } from './calculations.ts'
import { is2014HillDwarf } from './hitPoints.ts'
import { classIdFor } from './identity.ts'
import { applyLevelUp, previewLevelUp, type LevelUpApply } from './progression.ts'
import { applyLongRest, applyShortRest } from './resources.ts'
import { applyAbilityImprovement, validateAbilityImprovement } from './abilityImprovements2014.ts'
import { adjustHitPointsForConstitutionChange } from './hitPoints.ts'
import { refreshManagedCompanions } from './classEngine/companionRules.ts'
import type { CantripResult, PrepareResult } from './spellbook.ts'
import { toggleCantrip, togglePrepared } from './spellbook.ts'
import {
  CLERIC_CHANNEL_DIVINITY_ID,
  CLERIC_LIGHT_WARDING_FLARE_ID,
  applyArcaneRecovery,
  applyEngineProgression,
  applyNaturalRecovery,
  applyResourceRest,
  afterShortRestWindow,
  beginShortRestWindow,
  cancelShortRestWindow,
  clearRecoveryWindowOnLongRest,
  findWizardSpell,
  inscribeFoundSpell,
  learnSpellbookSpell,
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
  learnKnownSpell,
  replaceKnownSpell,
  replaceKnownSpellOnLevelUp,
  selectCantrip,
  selectChoice,
  selectKnownSpell,
  selectMagicalSecret,
  selectPrepared,
  seedMissingClassSkillChoices,
  selectSubclass,
  spendClassResource,
  spellcastingView,
  type SlotRestorePlan,
  type ChoiceStatus,
  type ClassEngineDefinition,
  type ClassResourceView,
  type EngineProgressionPreview,
  type EngineSubject,
  type ResolvedFeature,
  type SpellcastingView,
} from './classEngine/index.ts'
import { createSlotFromPoints, convertSlotToPoints } from './classEngine/sorcererFont.ts'
import { assumeElementalWildShape, healMoonFormFromSlot, type MoonElementalKind } from './classEngine/moonForms.ts'
import { spendDiamondSoulReroll } from './classEngine/diamondSoul.ts'
import { isSavingThrowProficient } from './classEngine/savingThrows.ts'
import { applySchoolFeatureRest } from './classEngine/wizardCasting.ts'
import { projectPactMagicUsage, restoreAllPactSlots } from './classEngine/pactMagic.ts'
import { WARLOCK_ELDRITCH_MASTER_ID } from './classEngine/production/warlock2014.ts'
import { unarmouredBaseAc, unarmouredDefenceContributions } from './classEngine/unarmouredDefence.ts'

export type ClassAutomation =
  | { kind: 'engine'; definition: ClassEngineDefinition }
  | { kind: 'none' }

/** Engine 2014 Cleric replace-all-after-long-rest, or unrestricted for everyone else. */
export type SpellPreparationAvailability = 'open' | 'closed' | 'unrestricted'

function usesReplaceAllOnLongRest(automation: ClassAutomation): boolean {
  if (automation.kind !== 'engine') return false
  const change = automation.definition.spellcasting?.preparationChange
  return change?.kind === 'replace' && change.trigger === 'long-rest' && change.quantity === 'all'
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

function usesCantripSelectionWindow(automation: ClassAutomation): boolean {
  return usesCantripTable(automation)
}

function usesCantripTable(automation: ClassAutomation): boolean {
  if (automation.kind !== 'engine') return false
  return automation.definition.spellcasting?.cantrips === 'table'
}

function additionalOrdinaryCantripsFor(state: CharacterState, ruleset: RulesetId): number {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine' || !usesCantripTable(automation)) return 0
  const previewed = previewEngineProgression(engineSubject(state, ruleset), automation.definition)
  if (!previewed.ok) return 0
  const from = previewed.preview.spellcasting?.cantripsKnown?.from
  const to = previewed.preview.spellcasting?.cantripsKnown?.to
  if (from == null || to == null) return 0
  return Math.max(0, to - from)
}

function additionalSpellbookSpellsFor(state: CharacterState, ruleset: RulesetId): number {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return 0
  if (automation.definition.spellcasting?.collection.kind !== 'spellbook') return 0
  const previewed = previewEngineProgression(engineSubject(state, ruleset), automation.definition)
  if (!previewed.ok) return 0
  return previewed.preview.to > previewed.preview.from ? 2 : 0
}

export function cantripSelectionAvailability(
  state: CharacterState,
  ruleset: RulesetId,
): SpellPreparationAvailability {
  if (!usesCantripSelectionWindow(resolveClassAutomation(state, ruleset))) return 'unrestricted'
  return state.cantripSelectionOpen === false ? 'closed' : 'open'
}

function seedCantripSelection(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (!usesCantripSelectionWindow(resolveClassAutomation(state, ruleset))) return state
  if (state.cantripSelectionOpen !== undefined) return state
  return { ...state, cantripSelectionOpen: true }
}

export function completeCantripSelection(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (cantripSelectionAvailability(state, ruleset) === 'unrestricted') return state
  if (state.cantripSelectionOpen === false) return state
  return { ...state, cantripSelectionOpen: false }
}

function usesKnownList(automation: ClassAutomation): boolean {
  if (automation.kind !== 'engine') return false
  return automation.definition.spellcasting?.collection.kind === 'known'
}

function usesKnownSpellLevelReplace(automation: ClassAutomation): boolean {
  if (automation.kind !== 'engine' || !automation.definition.spellcasting) return false
  return replaceKnownSpellOnLevelUp(automation.definition.spellcasting)
}

export function knownSpellSelectionAvailability(
  state: CharacterState,
  ruleset: RulesetId,
): SpellPreparationAvailability {
  if (!usesKnownSpellLevelReplace(resolveClassAutomation(state, ruleset))) return 'unrestricted'
  return state.knownSpellSelectionOpen === false ? 'closed' : 'open'
}

function seedKnownSpellSelection(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (!usesKnownList(resolveClassAutomation(state, ruleset))) return state
  if (state.knownSpellSelectionOpen !== undefined) return state
  return { ...state, knownSpellSelectionOpen: true }
}

export function completeKnownSpellSelection(state: CharacterState, ruleset: RulesetId): CharacterState {
  if (knownSpellSelectionAvailability(state, ruleset) === 'unrestricted') return state
  if (state.knownSpellSelectionOpen === false) return state
  return { ...state, knownSpellSelectionOpen: false }
}

function additionalOrdinaryKnownFor(state: CharacterState, ruleset: RulesetId): number {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine' || !usesKnownList(automation)) return 0
  const previewed = previewEngineProgression(engineSubject(state, ruleset), automation.definition)
  if (!previewed.ok) return 0
  const from = previewed.preview.spellcasting?.spellsKnown?.from
  const to = previewed.preview.spellcasting?.spellsKnown?.to
  if (from == null || to == null) return 0
  const fromView = spellcastingView(engineSubject(state, ruleset), automation.definition)
  const toState = {
    ...state,
    identity: { ...state.identity, level: previewed.preview.to },
    classes: state.classes.map((row, index) => (index === 0 ? { ...row, levels: previewed.preview.to } : row)),
  }
  const toView = spellcastingView(engineSubject(toState, ruleset), automation.definition)
  if (!fromView.ok || fromView.value.kind !== 'caster' || !toView.ok || toView.value.kind !== 'caster') {
    return Math.max(0, to - from)
  }
  const fromLimit = fromView.value.ordinaryKnownLimit ?? 0
  const toLimit = toView.value.ordinaryKnownLimit ?? 0
  return Math.max(0, toLimit - fromLimit)
}

export function engineSubject(state: CharacterState, ruleset: RulesetId): EngineSubject {
  return { state, ruleset }
}

export function resolveClassAutomation(state: CharacterState, ruleset: RulesetId): ClassAutomation {
  const classId = classIdFor(state, ruleset)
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
  return { kind: 'none' }
}

/**
 * One-time dedicated Channel/Flare → classResourceUsage for engine Clerics.
 * Copies dedicated used only when the engine key is absent. Never overwrites
 * existing engine used counts. Zeros dedicated fields so they cannot diverge.
 * No-op for `none`.
 */
export function migrateLegacyClassResources(state: CharacterState, ruleset: RulesetId): CharacterState {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return state

  const usage = { ...(state.classResourceUsage ?? {}) }
  let channel = state.channelDivinity
  let flare = state.wardingFlare
  let changed = false
  const resourceIds = new Set([
    ...automation.definition.resources.map((row) => row.id),
    ...automation.definition.subclasses.flatMap((row) => row.resources.map((item) => item.id)),
  ])

  if (resourceIds.has(CLERIC_CHANNEL_DIVINITY_ID) && usage[CLERIC_CHANNEL_DIVINITY_ID] === undefined) {
    usage[CLERIC_CHANNEL_DIVINITY_ID] = { used: Math.max(0, channel.used) }
    changed = true
  }
  if (channel.max !== 0 || channel.used !== 0) {
    channel = { max: 0, used: 0 }
    changed = true
  }

  const light = state.classes[0]?.subclassId === 'cleric-light'
  if (
    light &&
    resourceIds.has(CLERIC_LIGHT_WARDING_FLARE_ID) &&
    usage[CLERIC_LIGHT_WARDING_FLARE_ID] === undefined
  ) {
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
  const withSlots = { ...state, spellSlots: projectSlotUsage(state.spellSlots, view.value.slotMaxes) }
  return projectPactMagicUsage(withSlots, view.value.pact)
}

export function levelConflict(state: CharacterState): { sheetLevel: number; classLevel: number } | null {
  const classLevel = state.classes[0]?.levels
  if (classLevel == null || classLevel === state.identity.level) return null
  return { sheetLevel: state.identity.level, classLevel }
}

/** Explicit level edit. Does not rewrite hit points or level-up history. */
export function setCharacterLevel(state: CharacterState, ruleset: RulesetId, level: number): CharacterState {
  const nextLevel = Math.max(1, Math.min(20, Math.floor(level) || 1))
  const classes =
    state.classes.length === 1
      ? state.classes.map((row) => ({ ...row, levels: nextLevel }))
      : state.classes
  const next: CharacterState = {
    ...state,
    identity: { ...state.identity, level: nextLevel },
    classes,
  }
  const automation = resolveClassAutomation(next, ruleset)
  if (automation.kind !== 'engine') return next
  return projectEngineSlots(next, ruleset, automation.definition)
}

/** Parse/load migration: dedicated resources + derived slot maxes for engine Clerics. */
export function applyEngineSheetMigration(state: CharacterState, ruleset: RulesetId): CharacterState {
  const migrated = migrateLegacyClassResources(state, ruleset)
  const automation = resolveClassAutomation(migrated, ruleset)
  if (automation.kind !== 'engine') {
    return seedKnownSpellSelection(seedCantripSelection(seedSpellPreparation(migrated, ruleset), ruleset), ruleset)
  }
  return seedKnownSpellSelection(
    seedCantripSelection(
      seedSpellPreparation(
        projectEngineSlots(
          seedMissingClassSkillChoices(migrated, automation.definition),
          ruleset,
          automation.definition,
        ),
        ruleset,
      ),
      ruleset,
    ),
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
  /** Choices that unlock at the destination level. Do not block this level-up. */
  upcomingChoices: string[]
  invalidChoices: string[]
  automation: ClassAutomation['kind']
  enginePreview: EngineProgressionPreview | null
  replaceCantripOnLevelUp: boolean
  /** Ordinary cantrips granted by the class table on this level-up (2014 Cleric: 1 at 4 and 10). */
  additionalOrdinaryCantrips: number
  replaceKnownSpellOnLevelUp: boolean
  /** Ordinary known-spell slots granted by this class level (Ranger 1→2 is 2). */
  additionalOrdinaryKnown: number
  /** Two free Wizard spells gained with a class level. Independent of found-then-inscribe. */
  additionalSpellbookSpells: number
}

function withHpBonuses(
  state: CharacterState,
  ruleset: RulesetId,
  hpAverage: number,
  hpFormula: string,
): {
  hpAverage: number
  hpFormula: string
} {
  let avg = hpAverage
  let formula = hpFormula
  if (is2014HillDwarf(state.identity.race, ruleset)) {
    avg += 1
    formula = `${formula} + 1 (Hill Dwarf)`
  }
  if (state.classes[0]?.classId === 'sorcerer' && state.classes[0]?.subclassId === 'sorcerer-draconic') {
    avg += 1
    formula = `${formula} + 1 (Draconic Resilience)`
  }
  if ((state.feats ?? []).some((feat) => feat.featId === 'tough')) {
    avg += 2
    formula = `${formula} + 2 (Tough)`
  }
  return { hpAverage: avg, hpFormula: formula }
}

export function previewCharacterProgression(
  state: CharacterState,
  ruleset: RulesetId,
): CharacterProgressionPreview | null {
  const from = state.identity.level
  if (from >= 20) return null
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const previewed = previewEngineProgression(
      engineSubject(seedMissingClassSkillChoices(state, automation.definition), ruleset),
      automation.definition,
    )
    if (!previewed.ok) return null
    const { preview } = previewed
    const hill = withHpBonuses(state, ruleset, preview.hpAverage, preview.hpFormula)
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
      destroyUndead: automation.definition.id === 'cleric' ? destroyUndeadCrAt(preview.to) : null,
      spellSlots: caster ? projectSlotUsage(state.spellSlots, caster.slotMaxes) : null,
      requiredPending: preview.requiredPendingChoices.map((row) => row.prompt),
      upcomingChoices: preview.upcomingRequiredChoices.map((row) => row.prompt),
      invalidChoices: preview.invalidChoices.map((row) => row.prompt),
      automation: 'engine',
      enginePreview: preview,
      replaceCantripOnLevelUp: caster?.replaceCantripOnLevelUp === true,
      additionalOrdinaryCantrips: additionalOrdinaryCantripsFor(state, ruleset),
      replaceKnownSpellOnLevelUp: caster?.replaceKnownSpellOnLevelUp === true,
      additionalOrdinaryKnown: additionalOrdinaryKnownFor(state, ruleset),
      additionalSpellbookSpells: additionalSpellbookSpellsFor(state, ruleset),
    }
  }

  const live = previewLevelUp(state, ruleset)
  if (!live) return null
  const hpPreview = withHpBonuses(state, ruleset, live.hpAverage, live.hpFormula)
  return {
    from: live.from,
    to: live.to,
    hitDie: live.hitDie,
    hitDiceMax: live.hitDiceMax,
    hpAverage: hpPreview.hpAverage,
    hpFormula: hpPreview.hpFormula,
    asi: live.asi,
    features: live.features,
    preparedLimit: live.automatedClass === 'cleric' ? live.preparedLimit : null,
    cantrips: live.automatedClass === 'cleric' ? live.cantrips : null,
    channelMax: live.automatedClass === 'cleric' ? live.channelMax : null,
    flareMax: live.automatedClass === 'cleric' ? live.flareMax : null,
    destroyUndead: live.automatedClass === 'cleric' ? live.destroyUndead : null,
    spellSlots: live.automatedClass === 'cleric' ? live.spellSlots : null,
    requiredPending: [],
    upcomingChoices: [],
    invalidChoices: [],
    automation: automation.kind,
    enginePreview: null,
    replaceCantripOnLevelUp: false,
    additionalOrdinaryCantrips: 0,
    replaceKnownSpellOnLevelUp: false,
    additionalOrdinaryKnown: 0,
    additionalSpellbookSpells: 0,
  }
}

export function applyCharacterProgression(
  state: CharacterState,
  apply: LevelUpApply,
  ruleset: RulesetId,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const preview = previewCharacterProgression(state, ruleset)
  if (!preview) return { ok: false, errors: ['Character progression is not available at this level.'] }
  if (preview.asi) {
    const improvementErrors = validateAbilityImprovement(state, apply.improvement)
    if (improvementErrors.length) return { ok: false, errors: improvementErrors }
  } else if (apply.improvement) {
    return { ok: false, errors: ['This class level does not grant an Ability Score Improvement.'] }
  }
  const automation = resolveClassAutomation(state, ruleset)
  let next: CharacterState
  if (automation.kind === 'engine') {
    const migrated = seedMissingClassSkillChoices(
      migrateLegacyClassResources(state, ruleset),
      automation.definition,
    )
    const applied = applyEngineProgression(engineSubject(migrated, ruleset), automation.definition, apply)
    if (!applied.ok) return applied
    next = projectEngineSlots(applied.state, ruleset, automation.definition)
  } else {
    next = applyLevelUp(state, apply, ruleset)
  }
  const additional = additionalOrdinaryCantripsFor(state, ruleset)
  if (apply.cantripLearn && additional <= 0) {
    return { ok: false, errors: ['This level does not grant an additional cantrip.'] }
  }
  if (additional > 0 && !apply.cantripLearn) {
    return { ok: false, errors: ['Choose the additional cantrip this level grants.'] }
  }
  const additionalKnown = additionalOrdinaryKnownFor(state, ruleset)
  const knownLearn = apply.knownLearn ?? []
  if (knownLearn.length && additionalKnown <= 0) {
    return { ok: false, errors: ['This level does not grant additional known spells.'] }
  }
  if (additionalKnown > 0 && knownLearn.length !== additionalKnown) {
    return {
      ok: false,
      errors: [`Choose the ${additionalKnown} known spell${additionalKnown === 1 ? '' : 's'} this level grants.`],
    }
  }
  if (new Set(knownLearn).size !== knownLearn.length) {
    return { ok: false, errors: ['Each newly learned spell must be different.'] }
  }

  const after = resolveClassAutomation(next, ruleset)
  if (apply.cantripLearn) {
    if (after.kind !== 'engine' || !usesCantripTable(after)) {
      return { ok: false, errors: ['This character cannot learn an additional cantrip when gaining a level.'] }
    }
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
    if (after.kind !== 'engine' || !usesCantripLevelReplace(after)) {
      return { ok: false, errors: ['This character cannot replace a cantrip when gaining a level.'] }
    }
    const swapped = replaceKnownCantrip(
      engineSubject(next, ruleset),
      after.definition,
      apply.cantripReplace.removeId,
      apply.cantripReplace.addId,
    )
    if (!swapped.ok) return swapped
    next = swapped.state
  }

  const additionalBook = additionalSpellbookSpellsFor(state, ruleset)
  const bookLearn = apply.spellbookLearn ?? []
  if (bookLearn.length && additionalBook <= 0) {
    return { ok: false, errors: ['This level does not grant free spellbook spells.'] }
  }
  if (additionalBook > 0 && bookLearn.length !== additionalBook) {
    return {
      ok: false,
      errors: [`Choose the ${additionalBook} wizard spells this level grants directly into the spellbook.`],
    }
  }
  if (new Set(bookLearn).size !== bookLearn.length) {
    return { ok: false, errors: ['Each newly learned spellbook spell must be different.'] }
  }
  if (bookLearn.length) {
    const bookAfter = resolveClassAutomation(next, ruleset)
    if (bookAfter.kind !== 'engine') {
      return { ok: false, errors: ['This character has no spellbook.'] }
    }
    for (const spellId of bookLearn) {
      const learned = learnSpellbookSpell(engineSubject(next, ruleset), bookAfter.definition, spellId)
      if (!learned.ok) return learned
      next = learned.state
    }
  }

  if (knownLearn.length || apply.knownReplace) {
    const knownAfter = resolveClassAutomation(next, ruleset)
    if (knownAfter.kind !== 'engine' || !usesKnownList(knownAfter)) {
      return { ok: false, errors: ['This character cannot change known spells when gaining a level.'] }
    }
    for (const spellId of knownLearn) {
      if (apply.knownReplace && spellId === apply.knownReplace.addId) {
        return { ok: false, errors: ['The additional known spell and the replacement must be different spells.'] }
      }
      const learned = learnKnownSpell(engineSubject(next, ruleset), knownAfter.definition, spellId)
      if (!learned.ok) return learned
      next = learned.state
    }
    if (apply.knownReplace) {
      if (knownAfter.kind !== 'engine' || !usesKnownSpellLevelReplace(knownAfter)) {
        return { ok: false, errors: ['This character cannot replace a known spell when gaining a level.'] }
      }
      const swapped = replaceKnownSpell(
        engineSubject(next, ruleset),
        knownAfter.definition,
        apply.knownReplace.removeId,
        apply.knownReplace.addId,
      )
      if (!swapped.ok) return swapped
      next = swapped.state
    }
  }

  if (usesKnownList(resolveClassAutomation(next, ruleset))) {
    next = { ...next, knownSpellSelectionOpen: true }
  }
  if (preview.asi) {
    const previousConstitution = next.abilities.con
    const improved = applyAbilityImprovement(next, apply.improvement, next.identity.level)
    if (!improved.ok) return improved
    next = adjustHitPointsForConstitutionChange(
      improved.state,
      previousConstitution,
      improved.state.abilities.con,
    )
  }
  return { ok: true, state: refreshManagedCompanions(next) }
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
    next =
      rest === 'short'
        ? afterShortRestWindow(next, automation.definition)
        : clearRecoveryWindowOnLongRest(next)
  }
  next = applySchoolFeatureRest(next, rest)
  if (rest === 'long' && usesReplaceAllOnLongRest(resolveClassAutomation(next, ruleset))) {
    return { ...next, spellPreparationOpen: true }
  }
  return next
}

export function beginCharacterShortRest(state: CharacterState, ruleset: RulesetId): CharacterState {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return state
  return beginShortRestWindow(state, automation.definition)
}

export function cancelCharacterShortRest(state: CharacterState): CharacterState {
  return cancelShortRestWindow(state)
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
  return []
}

export function characterEquipmentAc(state: CharacterState, ruleset: RulesetId) {
  const features = engineFeatures(state, ruleset)
  const extras = unarmouredDefenceContributions(features, state)
  const base = unarmouredBaseAc(features)
  return calculatedEquipmentAc(state.equipment, effectiveAbilityMod(state, 'dex'), extras, base)
}

export function characterEffectiveAc(state: CharacterState, ruleset: RulesetId): number {
  if (state.overrides.ac) return state.ac
  return characterEquipmentAc(state, ruleset).total
}

export function spendCharacterResource(
  state: CharacterState,
  ruleset: RulesetId,
  resourceId: string,
  amount = 1,
): CharacterState {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(state, ruleset)
    const result = spendClassResource(engineSubject(migrated, ruleset), automation.definition, resourceId, amount)
    return result.ok ? result.state : migrated
  }
  return state
}

export function restoreCharacterResource(
  state: CharacterState,
  ruleset: RulesetId,
  resourceId: string,
  amount = 1,
): CharacterState {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind === 'engine') {
    const migrated = migrateLegacyClassResources(state, ruleset)
    const result = restoreClassResource(engineSubject(migrated, ruleset), automation.definition, resourceId, amount)
    return result.ok ? result.state : migrated
  }
  return state
}

export function applyCharacterEldritchMaster(
  state: CharacterState,
  ruleset: RulesetId,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine' || automation.definition.id !== 'warlock') {
    return { ok: false, errors: ['Eldritch Master is only available to Warlocks.'] }
  }
  const migrated = migrateLegacyClassResources(state, ruleset)
  const listed = listClassResources(engineSubject(migrated, ruleset), automation.definition)
  const master = listed.ok ? listed.value.find((row) => row.id === WARLOCK_ELDRITCH_MASTER_ID) : null
  if (!master) {
    return { ok: false, errors: ['Eldritch Master unlocks at Warlock level 20.'] }
  }
  if (master.remaining <= 0) {
    return { ok: false, errors: ['Eldritch Master has already been used since your last long rest.'] }
  }
  const spent = spendClassResource(engineSubject(migrated, ruleset), automation.definition, WARLOCK_ELDRITCH_MASTER_ID, 1)
  if (!spent.ok) return spent
  return { ok: true, state: restoreAllPactSlots(spent.state) }
}

export function applyCharacterNaturalRecovery(
  state: CharacterState,
  ruleset: RulesetId,
  plan: SlotRestorePlan,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Natural Recovery is only available to Circle of the Land Druids.'] }
  }
  const migrated = migrateLegacyClassResources(state, ruleset)
  return applyNaturalRecovery(migrated, automation.definition, plan)
}

export function applyCharacterArcaneRecovery(
  state: CharacterState,
  ruleset: RulesetId,
  plan: SlotRestorePlan,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Arcane Recovery is only available to Wizards.'] }
  }
  const migrated = migrateLegacyClassResources(state, ruleset)
  return applyArcaneRecovery(migrated, automation.definition, plan)
}

export function applyCharacterCreateSlot(
  state: CharacterState,
  ruleset: RulesetId,
  slotLevel: 1 | 2 | 3 | 4 | 5,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Font of Magic is only available to Sorcerers.'] }
  }
  return createSlotFromPoints(migrateLegacyClassResources(state, ruleset), automation.definition, slotLevel)
}

export function applyCharacterConvertSlot(
  state: CharacterState,
  ruleset: RulesetId,
  slotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Font of Magic is only available to Sorcerers.'] }
  }
  return convertSlotToPoints(migrateLegacyClassResources(state, ruleset), automation.definition, slotLevel)
}

export function applyCharacterMoonFormHeal(
  state: CharacterState,
  ruleset: RulesetId,
  slotLevel: SpellSlotLevel,
  hpRolled: number,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Combat Wild Shape slot healing is only available to Circle of the Moon Druids.'] }
  }
  return healMoonFormFromSlot(migrateLegacyClassResources(state, ruleset), automation.definition, slotLevel, hpRolled)
}

export function applyCharacterElementalWildShape(
  state: CharacterState,
  ruleset: RulesetId,
  kind: MoonElementalKind,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Elemental Wild Shape is only available to Circle of the Moon Druids.'] }
  }
  return assumeElementalWildShape(migrateLegacyClassResources(state, ruleset), automation.definition, kind)
}

export function applyCharacterDiamondSoulReroll(
  state: CharacterState,
  ruleset: RulesetId,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { ok: false, errors: ['Diamond Soul is only available to Monks.'] }
  }
  return spendDiamondSoulReroll(migrateLegacyClassResources(state, ruleset), automation.definition)
}

function bookResult(
  next: { ok: true; state: CharacterState } | { ok: false; errors: string[] },
  fallback: CharacterState,
): { result: PrepareResult; state: CharacterState } {
  if (!next.ok) {
    return {
      result: { ok: false, reason: next.errors[0] ?? 'That spell cannot be changed.', preparedSpellIds: fallback.preparedSpellIds ?? [] },
      state: fallback,
    }
  }
  return {
    result: { ok: true, preparedSpellIds: next.state.preparedSpellIds ?? [] },
    state: next.state,
  }
}

export function applyFoundWizardSpell(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { result: PrepareResult; state: CharacterState } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return {
      result: { ok: false, reason: 'Only Wizards keep a found-spell list.', preparedSpellIds: state.preparedSpellIds ?? [] },
      state,
    }
  }
  return bookResult(findWizardSpell(engineSubject(state, ruleset), automation.definition, spellId), state)
}

export function applyInscribeWizardSpell(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { result: PrepareResult; state: CharacterState } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return {
      result: { ok: false, reason: 'Only Wizards inscribe a spellbook.', preparedSpellIds: state.preparedSpellIds ?? [] },
      state,
    }
  }
  return bookResult(inscribeFoundSpell(engineSubject(state, ruleset), automation.definition, spellId), state)
}

export function applySpellbookSpell(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { result: PrepareResult; state: CharacterState } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return {
      result: { ok: false, reason: 'Only Wizards use a spellbook.', preparedSpellIds: state.preparedSpellIds ?? [] },
      state,
    }
  }
  return bookResult(learnSpellbookSpell(engineSubject(state, ruleset), automation.definition, spellId), state)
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
        reason: 'Ordinary cantrips can only be replaced when you gain a class level.',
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

export function applyKnownSpell(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { result: PrepareResult; state: CharacterState } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return {
      result: { ok: false, reason: 'This class does not learn a known-spell list.', preparedSpellIds: state.preparedSpellIds ?? [] },
      state,
    }
  }
  const migrated = migrateLegacyClassResources(state, ruleset)
  const next = selectKnownSpell(engineSubject(migrated, ruleset), automation.definition, spellId)
  if (!next.ok) {
    return {
      result: {
        ok: false,
        reason: next.errors[0] ?? 'That spell cannot be learned.',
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

export function applyMagicalSecret(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { result: PrepareResult; state: CharacterState } {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return {
      result: { ok: false, reason: 'This character has no Magical Secrets.', preparedSpellIds: state.preparedSpellIds ?? [] },
      state,
    }
  }
  const migrated = migrateLegacyClassResources(state, ruleset)
  const next = selectMagicalSecret(engineSubject(migrated, ruleset), automation.definition, spellId)
  if (!next.ok) {
    return {
      result: {
        ok: false,
        reason: next.errors[0] ?? 'That spell cannot be a Magical Secret.',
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

export function classSavingThrowProficient(state: CharacterState, ruleset: RulesetId, ability: Ability): boolean {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') return false
  return automation.definition.savingThrows.includes(ability)
}

export function characterSavingThrowProficient(
  state: CharacterState,
  ruleset: RulesetId,
  ability: Ability,
): boolean {
  const resilient = (state.feats ?? []).some(
    (feat) => feat.featId === 'resilient' && feat.abilityIncrease === ability,
  )
  return (
    resilient ||
    classSavingThrowProficient(state, ruleset, ability) ||
    isSavingThrowProficient(state, engineFeatures(state, ruleset), ability)
  )
}

export function characterSavingThrowBonus(state: CharacterState, ruleset: RulesetId, ability: Ability): number {
  const mod = effectiveAbilityMod(state, ability)
  const proficient = characterSavingThrowProficient(state, ruleset, ability)
  return mod + (proficient ? effectiveProficiency(state) : 0)
}

/** Skill bonus plus Jack of All Trades-style half proficiency from granted mechanics. */
export function characterSkillBonus(state: CharacterState, ruleset: RulesetId, skillId: string): number {
  const base = skillBonus(state, skillId)
  if (state.skillProficiency[skillId]) return base
  const halfProf = engineFeatures(state, ruleset).some((feature) =>
    feature.mechanics.some(
      (mechanic) =>
        mechanic.mechanicId === 'skill-check-bonus' &&
        mechanic.params?.when === 'not-proficient' &&
        mechanic.params?.amount === 'half-proficiency',
    ),
  )
  if (!halfProf) return base
  return base + Math.floor(effectiveProficiency(state) / 2)
}

export type { ClassResourceView, ResolvedFeature, ChoiceStatus }
