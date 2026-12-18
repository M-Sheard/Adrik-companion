/**
 * Generic choice-completion and pending-choice notifications.
 *
 * Driven by class-engine ChoiceStatus plus known-spell / Magical Secrets /
 * cantrip deficits from the spellcasting view. No class-id branches.
 */

import type { CharacterState, RulesetId } from '../types.ts'
import {
  applyFeatureChoice,
  applyKnownSpell,
  applyMagicalSecret,
  applyPreparedCantrip,
  applySpellbookSpell,
  applySubclassSelection,
  completeCantripSelection,
  completeKnownSpellSelection,
  engineChoices,
  engineSpellcastingView,
  resolveClassAutomation,
} from './classAutomation.ts'
import {
  SUBCLASS_CHOICE_ID,
  choiceIsCompletable,
  remainingChoicePicks,
  type ChoiceStatus,
  type SpellcastingViewCaster,
} from './classEngine/index.ts'

export { choiceIsCompletable }

export type PendingChoiceRoute = 'features' | 'spells'

export type PendingChoiceKind = 'required' | 'optional' | 'invalid' | 'spell'

export type PendingChoiceItem = {
  id: string
  prompt: string
  detail: string
  kind: PendingChoiceKind
  featureId: string | null
  route: PendingChoiceRoute
  completable: boolean
}

export type PendingChoiceSummary = {
  items: PendingChoiceItem[]
  requiredCount: number
  optionalCount: number
  invalidCount: number
  spellCount: number
  /** Required + invalid + spell deficits. Optional available choices are listed but not counted here. */
  outstandingCount: number
}

export function remainingPicks(choice: ChoiceStatus): number {
  return remainingChoicePicks(choice)
}

export function blockingCreationChoices(choices: ChoiceStatus[]): ChoiceStatus[] {
  return choices.filter((choice) => choice.kind === 'required-pending' || choice.kind === 'invalid')
}

export function creationChoicesFor(state: CharacterState, ruleset: RulesetId): ChoiceStatus[] {
  return engineChoices(state, ruleset)
}

export type CreationGate =
  | { ok: true }
  | { ok: false; blocking: ChoiceStatus[]; spells: PendingChoiceItem[] }

export function canCompleteCreation(state: CharacterState, ruleset: RulesetId): CreationGate {
  const blocking = blockingCreationChoices(creationChoicesFor(state, ruleset))
  const spells = spellDeficitItems(state, ruleset)
  if (blocking.length || spells.length) return { ok: false, blocking, spells }
  return { ok: true }
}

export function creationGateReasons(gate: CreationGate): string[] {
  if (gate.ok) return []
  return [...gate.blocking.map((row) => row.prompt), ...gate.spells.map((row) => row.prompt)]
}

/** Open the creation-choice modal when anything mandatory is outstanding, including incomplete prerequisites. */
export function shouldPresentCreationChoices(state: CharacterState, ruleset: RulesetId): boolean {
  return pendingChoiceSummary(state, ruleset).outstandingCount > 0
}

export function creationSpellSections(
  state: CharacterState,
  ruleset: RulesetId,
): {
  view: SpellcastingViewCaster | null
  cantrips: boolean
  known: boolean
  spellbook: boolean
  secrets: boolean
} {
  const view = engineSpellcastingView(state, ruleset)
  if (view?.kind !== 'caster') {
    return { view: null, cantrips: false, known: false, spellbook: false, secrets: false }
  }
  return {
    view,
    cantrips: view.cantrips === 'table' && view.cantripLimit > 0,
    known: view.collection.kind === 'known' && (view.ordinaryKnownLimit ?? 0) > 0,
    spellbook: view.collection.kind === 'spellbook',
    secrets: view.magicalSecretsLimit > 0,
  }
}

export function applyCreationFeatureChoice(
  state: CharacterState,
  ruleset: RulesetId,
  featureId: string,
  optionIds: string[],
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  return applyFeatureChoice(state, ruleset, featureId, optionIds)
}

export function applyCreationSubclass(
  state: CharacterState,
  ruleset: RulesetId,
  subclassId: string | null,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  return applySubclassSelection(state, ruleset, subclassId)
}

export function applyCreationCantrip(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const { result, state: next } = applyPreparedCantrip(state, ruleset, spellId)
  if (!result.ok) return { ok: false, errors: [result.reason] }
  return { ok: true, state: next }
}

export function applyCreationKnownSpell(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const { result, state: next } = applyKnownSpell(state, ruleset, spellId)
  if (!result.ok) return { ok: false, errors: [result.reason] }
  return { ok: true, state: next }
}

export function applyCreationMagicalSecret(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const { result, state: next } = applyMagicalSecret(state, ruleset, spellId)
  if (!result.ok) return { ok: false, errors: [result.reason] }
  return { ok: true, state: next }
}

export function applyCreationSpellbookSpell(
  state: CharacterState,
  ruleset: RulesetId,
  spellId: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const { result, state: next } = applySpellbookSpell(state, ruleset, spellId)
  if (!result.ok) return { ok: false, errors: [result.reason] }
  return { ok: true, state: next }
}

/** Close seeded spell windows once their mandatory counts are filled. */
export function finalizeCreationSheet(state: CharacterState, ruleset: RulesetId): CharacterState {
  const spells = spellDeficitItems(state, ruleset)
  let next = state
  if (!spells.some((item) => item.id === 'spell:cantrips')) {
    next = completeCantripSelection(next, ruleset)
  }
  if (!spells.some((item) => item.id === 'spell:known')) {
    next = completeKnownSpellSelection(next, ruleset)
  }
  return next
}

function itemFromChoice(choice: ChoiceStatus): PendingChoiceItem {
  const remaining = remainingPicks(choice)
  const completable = choiceIsCompletable(choice)
  const kind: PendingChoiceKind =
    choice.kind === 'invalid' ? 'invalid' : choice.kind === 'required-pending' ? 'required' : 'optional'
  const status =
    choice.kind === 'invalid'
      ? choice.reasons[0] ?? 'This selection is not valid.'
      : remaining
        ? `${remaining} of ${choice.pick} still to choose`
        : 'Complete'
  const eligibility =
    !completable && choice.kind !== 'completed'
      ? choice.prerequisite.message
        ? ` ${choice.prerequisite.message}`
        : choice.eligibleOptionIds.length === 0
          ? ' No eligible options yet — meet the listed requirements first.'
          : ` ${choice.eligibleOptionIds.length} eligible option(s); ${remaining} still needed.`
      : ''
  return {
    id: `${choice.featureId}:${choice.choiceId}`,
    prompt: choice.prompt,
    detail: `${status}.${eligibility}`,
    kind,
    featureId: choice.choiceId === SUBCLASS_CHOICE_ID ? SUBCLASS_CHOICE_ID : choice.featureId,
    route: 'features',
    completable,
  }
}

function spellDeficitItems(state: CharacterState, ruleset: RulesetId): PendingChoiceItem[] {
  const view = engineSpellcastingView(state, ruleset)
  if (view?.kind !== 'caster') return []
  const items: PendingChoiceItem[] = []
  if (view.cantrips === 'table' && view.cantripLimit > 0) {
    const ordinary = (state.knownCantripIds ?? []).filter((id) => !view.grantedCantripIds.includes(id)).length
    const missing = view.cantripLimit - ordinary
    if (missing > 0) {
      items.push({
        id: 'spell:cantrips',
        prompt: 'Known cantrips',
        detail: `${ordinary} of ${view.cantripLimit} ordinary cantrips chosen. ${missing} still to choose.`,
        kind: 'spell',
        featureId: null,
        route: 'spells',
        completable: true,
      })
    }
  }
  if (view.collection.kind === 'spellbook') {
    const target = 6 + 2 * (Math.max(1, state.identity.level) - 1)
    const have = (state.spellbookIds ?? []).length
    const missing = target - have
    if (missing > 0) {
      items.push({
        id: 'spell:spellbook',
        prompt: 'Spellbook',
        detail: `${have} of ${target} wizard spells in the spellbook. ${missing} still to add (six at 1st level, then two per Wizard level).`,
        kind: 'spell',
        featureId: null,
        route: 'spells',
        completable: true,
      })
    }
  }
  if (view.collection.kind === 'known' && view.ordinaryKnownLimit != null && view.ordinaryKnownLimit > 0) {
    const missing = view.ordinaryKnownLimit - view.ordinaryKnownCount
    if (missing > 0) {
      items.push({
        id: 'spell:known',
        prompt: 'Known spells',
        detail: `${view.ordinaryKnownCount} of ${view.ordinaryKnownLimit} ${view.listId} spells known. ${missing} still to choose.`,
        kind: 'spell',
        featureId: null,
        route: 'spells',
        completable: true,
      })
    }
  }
  if (view.magicalSecretsLimit > 0) {
    const have = view.magicalSecretsIds.length
    const missing = view.magicalSecretsLimit - have
    if (missing > 0) {
      items.push({
        id: 'spell:magical-secrets',
        prompt: 'Magical Secrets',
        detail: `${have} of ${view.magicalSecretsLimit} Magical Secrets chosen. ${missing} still to choose from any class list.`,
        kind: 'spell',
        featureId: null,
        route: 'spells',
        completable: true,
      })
    }
  }
  return items
}

export function pendingChoiceSummary(state: CharacterState, ruleset: RulesetId): PendingChoiceSummary {
  const automation = resolveClassAutomation(state, ruleset)
  if (automation.kind !== 'engine') {
    return { items: [], requiredCount: 0, optionalCount: 0, invalidCount: 0, spellCount: 0, outstandingCount: 0 }
  }
  const choices = engineChoices(state, ruleset)
  const fromChoices = choices
    .filter((choice) => choice.kind === 'required-pending' || choice.kind === 'available' || choice.kind === 'invalid')
    .map(itemFromChoice)
  const fromSpells = spellDeficitItems(state, ruleset)
  const items = [...fromChoices, ...fromSpells]
  const requiredCount = items.filter((item) => item.kind === 'required').length
  const optionalCount = items.filter((item) => item.kind === 'optional').length
  const invalidCount = items.filter((item) => item.kind === 'invalid').length
  const spellCount = items.filter((item) => item.kind === 'spell').length
  return {
    items,
    requiredCount,
    optionalCount,
    invalidCount,
    spellCount,
    outstandingCount: requiredCount + invalidCount + spellCount,
  }
}

export function pendingChoiceLabel(summary: PendingChoiceSummary): string | null {
  if (summary.outstandingCount <= 0 && summary.optionalCount <= 0) return null
  const bits: string[] = []
  if (summary.requiredCount) {
    bits.push(
      summary.requiredCount === 1
        ? '1 required choice outstanding'
        : `${summary.requiredCount} required choices outstanding`,
    )
  }
  if (summary.invalidCount) {
    bits.push(summary.invalidCount === 1 ? '1 invalid choice' : `${summary.invalidCount} invalid choices`)
  }
  if (summary.spellCount) {
    bits.push(
      summary.spellCount === 1 ? '1 spell selection outstanding' : `${summary.spellCount} spell selections outstanding`,
    )
  }
  if (!bits.length && summary.optionalCount) {
    bits.push(
      summary.optionalCount === 1 ? '1 optional choice available' : `${summary.optionalCount} optional choices available`,
    )
  }
  return bits.join('. ') + '.'
}
