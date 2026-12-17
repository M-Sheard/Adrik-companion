import type { CharacterState } from '../../types.ts'

/** Dedicated 2014 Cleric fields. Never mirrored into classResourceUsage. */
export const LEGACY_RESOURCE_IDS = ['channel-divinity', 'warding-flare'] as const
export type LegacyResourceId = (typeof LEGACY_RESOURCE_IDS)[number]

export function isLegacyResourceId(id: string): id is LegacyResourceId {
  return id === 'channel-divinity' || id === 'warding-flare'
}

export function dedicatedResource(
  state: CharacterState,
  id: LegacyResourceId,
): { max: number; used: number } {
  return id === 'channel-divinity' ? state.channelDivinity : state.wardingFlare
}

export function writeDedicatedUsed(
  state: CharacterState,
  id: LegacyResourceId,
  used: number,
): CharacterState {
  const current = dedicatedResource(state, id)
  const nextUsed = Math.max(0, Math.min(current.max, used))
  if (id === 'channel-divinity') {
    return { ...state, channelDivinity: { ...state.channelDivinity, used: nextUsed } }
  }
  return { ...state, wardingFlare: { ...state.wardingFlare, used: nextUsed } }
}

/**
 * Expose Adrik's dedicated fields through the common resource view.
 * Does not create classResourceUsage entries.
 */
export function legacyDedicatedViews(state: CharacterState): Array<{
  id: LegacyResourceId
  name: string
  max: number
  used: number
}> {
  const views: Array<{ id: LegacyResourceId; name: string; max: number; used: number }> = []
  if (state.channelDivinity.max > 0) {
    views.push({
      id: 'channel-divinity',
      name: 'Channel Divinity',
      max: state.channelDivinity.max,
      used: state.channelDivinity.used,
    })
  }
  if (state.wardingFlare.max > 0) {
    views.push({
      id: 'warding-flare',
      name: 'Warding Flare',
      max: state.wardingFlare.max,
      used: state.wardingFlare.used,
    })
  }
  return views
}

export function usageMap(state: CharacterState): Record<string, { used: number }> {
  return state.classResourceUsage ?? {}
}

export function writeUsage(state: CharacterState, id: string, used: number): CharacterState {
  if (isLegacyResourceId(id)) return writeDedicatedUsed(state, id, used)
  const current = usageMap(state)
  return {
    ...state,
    classResourceUsage: { ...current, [id]: { used: Math.max(0, used) } },
  }
}
