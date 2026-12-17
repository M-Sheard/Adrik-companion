import { matchEngineSubject } from './context.ts'
import { classLevelNumber } from './definition.ts'
import {
  applyResourceRest as applyResourceRestUnchecked,
  listClassResourcesUnchecked,
  resourceMaximum as resourceMaximumUnchecked,
  restoreClassResource as restoreClassResourceUnchecked,
  spendClassResource as spendClassResourceUnchecked,
} from './resources.ts'
import {
  inspectFeatureMechanicsUnchecked,
  invalidChoices as invalidChoicesUnchecked,
  requiredPendingChoices as requiredPendingChoicesUnchecked,
  resolveChoices,
  resolveFeaturesUnchecked,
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

export function spendClassResource(
  subject: EngineSubject,
  definition: ClassEngineDefinition | null,
  resourceId: string,
): EngineMutateResult {
  if (!definition) {
    return { ok: true, state: spendClassResourceUnchecked(subject.state, null, resourceId) }
  }
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  return { ok: true, state: spendClassResourceUnchecked(subject.state, definition, resourceId) }
}

export function restoreClassResource(
  subject: EngineSubject,
  definition: ClassEngineDefinition | null,
  resourceId: string,
): EngineMutateResult {
  if (!definition) {
    return { ok: true, state: restoreClassResourceUnchecked(subject.state, null, resourceId) }
  }
  const match = matchEngineSubject(subject, definition)
  if (!match.ok) return match
  return { ok: true, state: restoreClassResourceUnchecked(subject.state, definition, resourceId) }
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
