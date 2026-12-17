import { abilityModifier } from '../calculations.ts'
import type { CharacterState, LevelRecord } from '../../types.ts'
import { matchEngineSubject } from './context.ts'
import { classLevelNumber, engineReadiness, primaryClassLevel, progressionRow } from './definition.ts'
import { resourceMaxDeltas } from './resources.ts'
import {
  invalidChoices as invalidChoicesUnchecked,
  requiredPendingChoices as requiredPendingChoicesUnchecked,
  resolveChoices,
  resolveFeaturesUnchecked,
} from './resolve.ts'
import { spellcastingDelta } from './spellcasting.ts'
import type {
  ClassEngineDefinition,
  EngineApplyResult,
  EngineProgressionApply,
  EngineProgressionPreview,
  EngineSubject,
  ResolvedFeature,
} from './types.ts'

function withClassLevel(state: CharacterState, level: number): CharacterState {
  const primary = primaryClassLevel(state)
  const classes = primary
    ? state.classes.map((row, index) => (index === 0 ? { ...row, levels: level } : row))
    : state.classes
  return {
    ...state,
    identity: { ...state.identity, level },
    classes,
  }
}

function featureDiff(from: ResolvedFeature[], to: ResolvedFeature[]): ResolvedFeature[] {
  const have = new Set(from.map((feature) => feature.id))
  return to.filter((feature) => !have.has(feature.id))
}

export function previewEngineProgression(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  toLevel?: number,
): { ok: true; preview: EngineProgressionPreview } | { ok: false; errors: string[] } {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  const ready = engineReadiness(definition)
  if (!ready.ok) return ready
  const state = subject.state
  const from = classLevelNumber(state)
  const to = toLevel ?? from + 1
  if (to <= from || to > 20) {
    return { ok: false, errors: [`Cannot progress from level ${from} to ${to}.`] }
  }

  const fromState = withClassLevel(state, from)
  const toState = withClassLevel(state, to)
  const fromFeatures = resolveFeaturesUnchecked(fromState, definition, from)
  const toFeatures = resolveFeaturesUnchecked(toState, definition, to)
  const gained = featureDiff(fromFeatures, toFeatures)
  const choices = resolveChoices(toState, definition, to)
  const currentPending = requiredPendingChoicesUnchecked(fromState, definition, from)
  const upcomingPending = requiredPendingChoicesUnchecked(toState, definition, to)
  const currentPendingIds = new Set(currentPending.map((row) => `${row.featureId}:${row.choiceId}`))
  const row = progressionRow(definition, to)
  const conMod = abilityModifier(state.abilities.con)
  const averageDie = Math.floor(definition.hitDie / 2) + 1

  return {
    ok: true,
    preview: {
      from,
      to,
      hitDie: definition.hitDie,
      hitDiceMax: to,
      featuresGained: gained,
      subclassFeaturesGained: gained.filter((feature) => feature.source === 'subclass'),
      choices,
      requiredPendingChoices: currentPending,
      upcomingRequiredChoices: upcomingPending.filter(
        (row) => !currentPendingIds.has(`${row.featureId}:${row.choiceId}`),
      ),
      invalidChoices: invalidChoicesUnchecked(fromState, definition, from),
      resourceChanges: resourceMaxDeltas(state, definition, from, to),
      spellcasting: spellcastingDelta(definition, from, to),
      events: row?.events ?? [],
      hpAverage: Math.max(1, averageDie + conMod),
      hpFormula: `1d${definition.hitDie} ${conMod >= 0 ? '+' : ''}${conMod}`,
    },
  }
}

export function applyEngineProgression(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  apply: EngineProgressionApply,
  toLevel?: number,
): EngineApplyResult {
  const previewed = previewEngineProgression(subject, definition, toLevel)
  if (!previewed.ok) return previewed
  const { preview } = previewed
  const state = subject.state
  if (preview.invalidChoices.length) {
    return {
      ok: false,
      errors: preview.invalidChoices.flatMap((choice) =>
        choice.reasons.map((reason) => `${choice.prompt}: ${reason}`),
      ),
    }
  }
  if (preview.requiredPendingChoices.length) {
    return {
      ok: false,
      errors: preview.requiredPendingChoices.map(
        (choice) => `Required choice pending: ${choice.prompt}`,
      ),
    }
  }

  const hpGained = Math.max(0, Math.floor(apply.hpGained))
  const maxHp = state.maxHp + hpGained
  const record: LevelRecord = {
    level: preview.to,
    date: apply.date,
    hpGained,
    notes: apply.notes,
    asi: apply.asiNotes,
    features: [
      ...preview.events,
      ...preview.featuresGained.map((feature) => feature.name),
    ].join('; '),
  }
  const primary = primaryClassLevel(state)
  const classes = primary
    ? state.classes.map((row, index) => (index === 0 ? { ...row, levels: preview.to } : row))
    : state.classes

  return {
    ok: true,
    state: {
      ...state,
      identity: { ...state.identity, level: preview.to },
      maxHp,
      currentHp: Math.min(maxHp, state.currentHp + hpGained),
      hitDice: {
        ...state.hitDice,
        die: preview.hitDie,
        max: preview.hitDiceMax,
      },
      classes,
      progression: {
        ...state.progression,
        history: [...state.progression.history, record],
      },
    },
  }
}
