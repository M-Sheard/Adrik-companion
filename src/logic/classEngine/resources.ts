import { effectiveAbilityMod, proficiencyBonus } from '../calculations.ts'
import type { CharacterState } from '../../types.ts'
import {
  dedicatedResource,
  isLegacyResourceId,
  legacyDedicatedViews,
  usageMap,
  writeUsage,
} from './compatibility.ts'
import { allResources, classLevelNumber, progressionRow } from './definition.ts'
import { resolveFeaturesUnchecked } from './resolve.ts'
import type {
  ClassEngineDefinition,
  ClassResourceView,
  ResourceDefinition,
  ResourceMaxDelta,
  ResourceRechargePolicy,
} from './types.ts'

function resourceGranted(
  resource: ResourceDefinition,
  state: CharacterState,
  definition: ClassEngineDefinition,
  atLevel: number,
): boolean {
  if ((resource.minLevel ?? 1) > atLevel) return false
  if (resource.maxLevel != null && atLevel > resource.maxLevel) return false
  if (resource.subclassId) {
    const subclassId = state.classes[0]?.subclassId
    if (subclassId !== resource.subclassId) return false
    if (atLevel < definition.subclassLevel) return false
  }
  if (resource.grantedByFeatureId) {
    const features = resolveFeaturesUnchecked(state, definition, atLevel)
    if (!features.some((feature) => feature.id === resource.grantedByFeatureId)) return false
  }
  return true
}

export function resourceMaximum(
  state: CharacterState,
  definition: ClassEngineDefinition,
  resource: ResourceDefinition,
  atLevel = classLevelNumber(state),
): number {
  const spec = resource.max
  if (spec.kind === 'unlimited') return 0
  if (spec.kind === 'fixed') return Math.max(0, spec.value)
  if (spec.kind === 'class-level') return Math.max(0, atLevel)
  if (spec.kind === 'class-level-times') return Math.max(0, atLevel * spec.multiplier)
  if (spec.kind === 'class-level-times-plus-ability') {
    const mod = effectiveAbilityMod(state, spec.ability)
    return Math.max(0, atLevel * spec.multiplier + mod)
  }
  if (spec.kind === 'proficiency') return Math.max(0, proficiencyBonus(atLevel))
  if (spec.kind === 'ability-mod') {
    const mod = effectiveAbilityMod(state, spec.ability) + (spec.bonus ?? 0)
    const min = spec.min ?? 0
    return Math.max(min, mod)
  }
  const row = progressionRow(definition, atLevel)
  return Math.max(0, row?.resourceValues?.[spec.column] ?? 0)
}

function usedAmount(state: CharacterState, resourceId: string, max: number): number {
  if (isLegacyResourceId(resourceId)) {
    return Math.min(max, dedicatedResource(state, resourceId).used)
  }
  return Math.min(max, usageMap(state)[resourceId]?.used ?? 0)
}

export function listClassResourcesUnchecked(
  state: CharacterState,
  definition: ClassEngineDefinition | null,
  atLevel = classLevelNumber(state),
): ClassResourceView[] {
  if (!definition) {
    return legacyDedicatedViews(state).map((row) => ({
      id: row.id,
      name: row.name,
      max: row.max,
      used: row.used,
      remaining: Math.max(0, row.max - row.used),
      recharge:
        row.id === 'channel-divinity'
          ? { short: 'all', long: 'all' }
          : { short: 'none', long: 'all' },
      legacyDedicated: true,
    }))
  }

  const views: ClassResourceView[] = []
  const seen = new Set<string>()
  for (const resource of allResources(definition)) {
    if (!resourceGranted(resource, state, definition, atLevel)) continue
    if (seen.has(resource.id)) continue
    seen.add(resource.id)
    const unlimited = resource.max.kind === 'unlimited'
    const max = unlimited ? 0 : resourceMaximum(state, definition, resource, atLevel)
    const used = unlimited ? 0 : usedAmount(state, resource.id, max)
    views.push({
      id: resource.id,
      name: resource.name,
      max,
      used,
      remaining: Math.max(0, max - used),
      recharge: resource.recharge,
      legacyDedicated: isLegacyResourceId(resource.id),
      ...(unlimited ? { unlimited: true } : {}),
      ...(resource.presentation ? { presentation: resource.presentation } : {}),
      ...(resource.slotRecoveryWindow ? { slotRecoveryWindow: resource.slotRecoveryWindow } : {}),
    })
  }
  return views
}

export function spendClassResource(
  state: CharacterState,
  definition: ClassEngineDefinition | null,
  resourceId: string,
  amount = 1,
): CharacterState {
  const spend = Math.max(1, Math.floor(amount) || 1)
  const view = listClassResourcesUnchecked(state, definition).find((row) => row.id === resourceId)
  if (!view || view.unlimited || view.remaining < spend) return state
  return writeUsage(state, resourceId, view.used + spend)
}

export function restoreClassResource(
  state: CharacterState,
  definition: ClassEngineDefinition | null,
  resourceId: string,
  amount = 1,
): CharacterState {
  const restore = Math.max(1, Math.floor(amount) || 1)
  const view = listClassResourcesUnchecked(state, definition).find((row) => row.id === resourceId)
  if (!view || view.unlimited || view.used <= 0) return state
  return writeUsage(state, resourceId, Math.max(0, view.used - restore))
}

function rechargeUsed(used: number, amount: ResourceRechargePolicy['short']): number {
  if (amount === 'all') return 0
  if (amount === 'one') return Math.max(0, used - 1)
  if (typeof amount === 'number') return Math.max(0, used - Math.max(0, Math.floor(amount)))
  return used
}

export function applyResourceRest(
  state: CharacterState,
  definition: ClassEngineDefinition,
  rest: 'short' | 'long',
): CharacterState {
  let next = state
  for (const view of listClassResourcesUnchecked(state, definition)) {
    if (view.unlimited) continue
    const amount = rest === 'short' ? view.recharge.short : view.recharge.long
    const used = rechargeUsed(view.used, amount)
    if (used === view.used) continue
    next = writeUsage(next, view.id, used)
  }
  return next
}

export function resourceMaxDeltas(
  state: CharacterState,
  definition: ClassEngineDefinition,
  fromLevel: number,
  toLevel: number,
): ResourceMaxDelta[] {
  const fromViews = listClassResourcesUnchecked(state, definition, fromLevel)
  const toViews = listClassResourcesUnchecked(state, definition, toLevel)
  const fromById = new Map(fromViews.map((row) => [row.id, row]))
  const deltas: ResourceMaxDelta[] = []
  for (const to of toViews) {
    const from = fromById.get(to.id)
    const fromMax = from?.max ?? 0
    const fromUnlimited = Boolean(from?.unlimited)
    const toUnlimited = Boolean(to.unlimited)
    if (from && fromMax === to.max && fromUnlimited === toUnlimited) continue
    deltas.push({
      id: to.id,
      name: to.name,
      fromMax,
      toMax: to.max,
      ...(fromUnlimited ? { fromUnlimited: true } : {}),
      ...(toUnlimited ? { toUnlimited: true } : {}),
    })
  }
  return deltas
}
