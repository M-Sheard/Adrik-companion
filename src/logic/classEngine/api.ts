import { isLegacyResourceId } from './compatibility.ts'
import { matchEngineSubject, matchLegacyClericResources } from './context.ts'
import { classLevelNumber, engineReadiness, subclassOf } from './definition.ts'
import { spellcastingViewUnchecked } from './spellcasting.ts'
import {
  applyResourceRest as applyResourceRestUnchecked,
  listClassResourcesUnchecked,
  resourceMaximum as resourceMaximumUnchecked,
  restoreClassResource as restoreClassResourceUnchecked,
  spendClassResource as spendClassResourceUnchecked,
} from './resources.ts'
import {
  choiceSelectionErrors,
  inspectFeatureMechanicsUnchecked,
  invalidChoices as invalidChoicesUnchecked,
  requiredPendingChoices as requiredPendingChoicesUnchecked,
  resolveChoices,
  resolveFeaturesUnchecked,
  seedMissingClassSkillChoices as seedMissingClassSkillChoicesUnchecked,
  selectChoiceUnchecked,
  selectSubclassUnchecked,
  syncGrantedSkillProficiencies,
} from './resolve.ts'
import type { CharacterState } from '../../types.ts'
import type {
  ChoiceStatus,
  ClassEngineDefinition,
  ClassResourceView,
  EngineSubject,
  MechanicInspection,
  ResolvedFeature,
  ResourceDefinition,
  SpellcastingView,
} from './types.ts'

export type EngineListResult<T> = { ok: true; value: T } | { ok: false; errors: string[] }
export type EngineMutateResult = { ok: true; state: CharacterState } | { ok: false; errors: string[] }

function gated<T>(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  run: () => T,
): EngineListResult<T> {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  return { ok: true, value: run() }
}

export function resolveFeatures(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  atLevel?: number,
): EngineListResult<ResolvedFeature[]> {
  return gated(subject, definition, () =>
    resolveFeaturesUnchecked(subject.state, definition, atLevel ?? classLevelNumber(subject.state)),
  )
}

export function resolveChoicesFor(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  atLevel?: number,
): EngineListResult<ChoiceStatus[]> {
  return gated(subject, definition, () =>
    resolveChoices(subject.state, definition, atLevel ?? classLevelNumber(subject.state)),
  )
}

export function requiredPendingChoices(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  atLevel?: number,
): EngineListResult<ChoiceStatus[]> {
  return gated(subject, definition, () =>
    requiredPendingChoicesUnchecked(subject.state, definition, atLevel ?? classLevelNumber(subject.state)),
  )
}

export function invalidChoices(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  atLevel?: number,
): EngineListResult<ChoiceStatus[]> {
  return gated(subject, definition, () =>
    invalidChoicesUnchecked(subject.state, definition, atLevel ?? classLevelNumber(subject.state)),
  )
}

export function inspectFeatureMechanics(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
): EngineListResult<MechanicInspection[]> {
  return gated(subject, definition, () => inspectFeatureMechanicsUnchecked(subject.state, definition))
}

export function listClassResources(
  subject: EngineSubject,
  definition: ClassEngineDefinition | null,
  atLevel?: number,
): EngineListResult<ClassResourceView[]> {
  if (!definition) {
    const legacy = matchLegacyClericResources(subject)
    if (!legacy.ok) return legacy
    return { ok: true, value: listClassResourcesUnchecked(subject.state, null, atLevel) }
  }
  return gated(subject, definition, () =>
    listClassResourcesUnchecked(
      subject.state,
      definition,
      atLevel ?? classLevelNumber(subject.state),
    ),
  )
}

export function resourceMaximum(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  resource: ResourceDefinition,
  atLevel?: number,
): EngineListResult<number> {
  return gated(subject, definition, () =>
    resourceMaximumUnchecked(
      subject.state,
      definition,
      resource,
      atLevel ?? classLevelNumber(subject.state),
    ),
  )
}

function legacyResourceMutation(
  subject: EngineSubject,
  resourceId: string,
  run: () => CharacterState,
): EngineMutateResult {
  const legacy = matchLegacyClericResources(subject)
  if (!legacy.ok) return legacy
  if (!isLegacyResourceId(resourceId)) {
    return { ok: false, errors: [`"${resourceId}" is not a legacy Cleric resource.`] }
  }
  return { ok: true, state: run() }
}

export function spendClassResource(
  subject: EngineSubject,
  definition: ClassEngineDefinition | null,
  resourceId: string,
  amount = 1,
): EngineMutateResult {
  if (!definition) {
    return legacyResourceMutation(subject, resourceId, () =>
      spendClassResourceUnchecked(subject.state, null, resourceId, amount),
    )
  }
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  return { ok: true, state: spendClassResourceUnchecked(subject.state, definition, resourceId, amount) }
}

export function restoreClassResource(
  subject: EngineSubject,
  definition: ClassEngineDefinition | null,
  resourceId: string,
  amount = 1,
): EngineMutateResult {
  if (!definition) {
    return legacyResourceMutation(subject, resourceId, () =>
      restoreClassResourceUnchecked(subject.state, null, resourceId, amount),
    )
  }
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  return { ok: true, state: restoreClassResourceUnchecked(subject.state, definition, resourceId, amount) }
}

export function selectChoice(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  featureId: string,
  optionIds: string[],
): EngineMutateResult {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  const errors = choiceSelectionErrors(subject.state, definition, featureId, optionIds)
  if (errors.length) return { ok: false, errors }
  const previous = subject.state.classes[0]?.choices[featureId] ?? []
  const next = selectChoiceUnchecked(subject.state, featureId, optionIds)
  return {
    ok: true,
    state: syncGrantedSkillProficiencies(next, definition, featureId, previous, optionIds),
  }
}

export function selectSubclass(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  subclassId: string | null,
): EngineMutateResult {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  if (subclassId !== null && !subclassOf(definition, subclassId)) {
    return {
      ok: false,
      errors: [`Subclass "${subclassId}" is not on this class definition.`],
    }
  }
  if (subclassId !== null && classLevelNumber(subject.state) < definition.subclassLevel) {
    return {
      ok: false,
      errors: [`Subclass cannot be selected before level ${definition.subclassLevel}.`],
    }
  }
  const next = selectSubclassUnchecked(subject.state, subclassId)
  const subclass = subclassId ? subclassOf(definition, subclassId) : null
  return {
    ok: true,
    state: {
      ...next,
      identity: { ...next.identity, subclass: subclass?.name ?? '' },
    },
  }
}

export function seedMissingClassSkillChoices(
  state: CharacterState,
  definition: ClassEngineDefinition,
): CharacterState {
  return seedMissingClassSkillChoicesUnchecked(state, definition)
}

export function applyResourceRest(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  rest: 'short' | 'long',
): EngineMutateResult {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  return { ok: true, state: applyResourceRestUnchecked(subject.state, definition, rest) }
}

export function spellcastingView(
  subject: EngineSubject,
  definition: ClassEngineDefinition,
  atLevel?: number,
): EngineListResult<SpellcastingView> {
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  const ready = engineReadiness(definition)
  if (!ready.ok) return ready
  return { ok: true, value: spellcastingViewUnchecked(subject, definition, atLevel) }
}
