/**
 * 2014 Font of Magic: sorcery points ↔ spell slots.
 *
 * Created slots restore an expended table slot and are tagged so they cannot
 * be converted back. Slot maximums never exceed the Sorcerer table.
 */

import { SPELL_SLOT_LEVELS, type CharacterState, type SpellSlotLevel } from '../../types.ts'
import { spendClassResource, restoreClassResource, listClassResourcesUnchecked } from './resources.ts'
import type { ClassEngineDefinition } from './types.ts'

export const SORCERER_SORCERY_POINTS_ID = 'sorcerer-sorcery-points' as const

/** PHB: creating a slot costs 2/3/5/6/7 points for 1st–5th. */
export const SLOT_CREATION_COST: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 2,
  2: 3,
  3: 5,
  4: 6,
  5: 7,
}

export function ordinaryUnusedSlots(state: CharacterState, slotLevel: SpellSlotLevel): number {
  const slot = state.spellSlots[slotLevel]
  if (!slot) return 0
  const created = Math.min(slot.max - slot.used, state.createdSpellSlots?.[slotLevel] ?? 0)
  return Math.max(0, slot.max - slot.used - created)
}

export function spendCreatedAwareSlot(
  state: CharacterState,
  slotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const slot = state.spellSlots[slotLevel]
  if (!slot || slot.used >= slot.max) {
    return { ok: false, errors: [`No unused ${slotLevel}-level spell slots remain.`] }
  }
  const created = state.createdSpellSlots?.[slotLevel] ?? 0
  const unusedCreated = Math.min(created, slot.max - slot.used)
  const createdNext = { ...(state.createdSpellSlots ?? {}) }
  if (unusedCreated > 0) {
    const remaining = created - 1
    if (remaining > 0) createdNext[slotLevel] = remaining
    else delete createdNext[slotLevel]
  }
  const next: CharacterState = {
    ...state,
    spellSlots: {
      ...state.spellSlots,
      [slotLevel]: { ...slot, used: slot.used + 1 },
    },
  }
  if (Object.keys(createdNext).length) next.createdSpellSlots = createdNext
  else delete next.createdSpellSlots
  return { ok: true, state: next }
}

export function convertSlotToPoints(
  state: CharacterState,
  definition: ClassEngineDefinition,
  slotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (slotLevel < 1 || slotLevel > 5) {
    return { ok: false, errors: ['Only 1st–5th-level slots can be converted into sorcery points.'] }
  }
  if (ordinaryUnusedSlots(state, slotLevel) <= 0) {
    const created = state.createdSpellSlots?.[slotLevel] ?? 0
    if (created > 0) {
      return { ok: false, errors: ['A slot you created with sorcery points cannot be converted back into points.'] }
    }
    return { ok: false, errors: [`No unused ordinary ${slotLevel}-level spell slots remain.`] }
  }
  const points = listClassResourcesUnchecked(state, definition).find((row) => row.id === SORCERER_SORCERY_POINTS_ID)
  if (!points) return { ok: false, errors: ['Font of Magic is not available.'] }
  if (points.used <= 0) {
    return {
      ok: false,
      errors: ['Sorcery Points are already at maximum. Converting a slot would restore no points, so the slot is not spent.'],
    }
  }
  const slot = state.spellSlots[slotLevel]
  const spentSlot: CharacterState = {
    ...state,
    spellSlots: {
      ...state.spellSlots,
      [slotLevel]: { ...slot, used: slot.used + 1 },
    },
  }
  const restored = restoreClassResource(spentSlot, definition, SORCERER_SORCERY_POINTS_ID, slotLevel)
  const afterPoints = listClassResourcesUnchecked(restored, definition).find((row) => row.id === SORCERER_SORCERY_POINTS_ID)
  if (!afterPoints || afterPoints.remaining <= points.remaining) {
    return {
      ok: false,
      errors: ['Sorcery Points are already at maximum. Converting a slot would restore no points, so the slot is not spent.'],
    }
  }
  return { ok: true, state: restored }
}

export function createSlotFromPoints(
  state: CharacterState,
  definition: ClassEngineDefinition,
  slotLevel: 1 | 2 | 3 | 4 | 5,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const cost = SLOT_CREATION_COST[slotLevel]
  const points = listClassResourcesUnchecked(state, definition).find((row) => row.id === SORCERER_SORCERY_POINTS_ID)
  if (!points || points.remaining < cost) {
    return { ok: false, errors: [`Creating a ${slotLevel}-level slot costs ${cost} sorcery points.`] }
  }
  const slot = state.spellSlots[slotLevel]
  if (!slot || slot.max <= 0) {
    return { ok: false, errors: [`The Sorcerer table has no ${slotLevel}-level slots to restore.`] }
  }
  if (slot.used <= 0) {
    return {
      ok: false,
      errors: [
        `Creating a ${slotLevel}-level slot cannot exceed the Sorcerer table maximum of ${slot.max}. Restore an expended slot of that level, or wait until you have spent one.`,
      ],
    }
  }
  const spent = spendClassResource(state, definition, SORCERER_SORCERY_POINTS_ID, cost)
  const created = { ...(spent.createdSpellSlots ?? {}) }
  created[slotLevel] = (created[slotLevel] ?? 0) + 1
  return {
    ok: true,
    state: {
      ...spent,
      createdSpellSlots: created,
      spellSlots: {
        ...spent.spellSlots,
        [slotLevel]: { max: slot.max, used: slot.used - 1 },
      },
    },
  }
}

export function unusedCreatedSlots(state: CharacterState): Partial<Record<SpellSlotLevel, number>> {
  const out: Partial<Record<SpellSlotLevel, number>> = {}
  for (const level of SPELL_SLOT_LEVELS) {
    const slot = state.spellSlots[level]
    const created = Math.min(slot.max - slot.used, state.createdSpellSlots?.[level] ?? 0)
    if (created > 0) out[level] = created
  }
  return out
}

export function clearCreatedSlotsOnLongRest(state: CharacterState): CharacterState {
  if (!state.createdSpellSlots) return state
  const next = { ...state }
  delete next.createdSpellSlots
  return next
}
