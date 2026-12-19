/**
 * 2014 Font of Magic: sorcery points ↔ spell slots.
 *
 * Created slots are additional unused slots. They sit beside the Sorcerer
 * table, may exist at a level the table has not granted yet (up to 5th),
 * and vanish on a long rest. Ordinary table max and used are never mutated
 * by creation. Converting a slot into points spends one unused slot of that
 * level (ordinary first, then created) and restores that many points, capped
 * at the Sorcery Point maximum.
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

export type SlotSpendPrefer = 'created' | 'ordinary'

export function ordinaryUnusedSlots(state: CharacterState, slotLevel: SpellSlotLevel): number {
  const slot = state.spellSlots[slotLevel]
  if (!slot) return 0
  return Math.max(0, slot.max - slot.used)
}

export function createdUnusedSlots(state: CharacterState, slotLevel: SpellSlotLevel): number {
  return Math.max(0, Math.floor(state.createdSpellSlots?.[slotLevel] ?? 0))
}

export function availableSlots(state: CharacterState, slotLevel: SpellSlotLevel): number {
  return ordinaryUnusedSlots(state, slotLevel) + createdUnusedSlots(state, slotLevel)
}

export function unusedCreatedSlots(state: CharacterState): Partial<Record<SpellSlotLevel, number>> {
  const out: Partial<Record<SpellSlotLevel, number>> = {}
  for (const level of SPELL_SLOT_LEVELS) {
    const created = createdUnusedSlots(state, level)
    if (created > 0) out[level] = created
  }
  return out
}

function writeCreated(
  state: CharacterState,
  created: Partial<Record<SpellSlotLevel, number>>,
): CharacterState {
  const cleaned: Partial<Record<SpellSlotLevel, number>> = {}
  for (const level of SPELL_SLOT_LEVELS) {
    const count = Math.floor(created[level] ?? 0)
    if (count > 0) cleaned[level] = count
  }
  const next: CharacterState = { ...state }
  if (Object.keys(cleaned).length) next.createdSpellSlots = cleaned
  else delete next.createdSpellSlots
  return next
}

function decrementCreated(state: CharacterState, slotLevel: SpellSlotLevel): CharacterState {
  const remaining = createdUnusedSlots(state, slotLevel) - 1
  const created = { ...(state.createdSpellSlots ?? {}) }
  if (remaining > 0) created[slotLevel] = remaining
  else delete created[slotLevel]
  return writeCreated(state, created)
}

function spendOrdinarySlot(
  state: CharacterState,
  slotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const slot = state.spellSlots[slotLevel]
  if (!slot || ordinaryUnusedSlots(state, slotLevel) <= 0) {
    return { ok: false, errors: [`No unused ordinary ${slotLevel}-level spell slots remain.`] }
  }
  return {
    ok: true,
    state: {
      ...state,
      spellSlots: {
        ...state.spellSlots,
        [slotLevel]: { ...slot, used: slot.used + 1 },
      },
    },
  }
}

export function spendCreatedAwareSlot(
  state: CharacterState,
  slotLevel: SpellSlotLevel,
  prefer: SlotSpendPrefer = 'created',
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const created = createdUnusedSlots(state, slotLevel)
  const ordinary = ordinaryUnusedSlots(state, slotLevel)
  const spendCreated = prefer === 'created' ? created > 0 : ordinary <= 0 && created > 0
  if (spendCreated) return { ok: true, state: decrementCreated(state, slotLevel) }
  if (ordinary > 0) return spendOrdinarySlot(state, slotLevel)
  return { ok: false, errors: [`No unused ${slotLevel}-level spell slots remain.`] }
}

export function convertSlotToPoints(
  state: CharacterState,
  definition: ClassEngineDefinition,
  slotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (slotLevel < 1 || slotLevel > 5) {
    return { ok: false, errors: ['Only 1st–5th-level slots can be converted into sorcery points.'] }
  }
  const points = listClassResourcesUnchecked(state, definition).find((row) => row.id === SORCERER_SORCERY_POINTS_ID)
  if (!points) return { ok: false, errors: ['Font of Magic is not available.'] }
  if (points.used <= 0) {
    return {
      ok: false,
      errors: ['Sorcery Points are already at maximum. Converting a slot would restore no points, so the slot is not spent.'],
    }
  }
  const ordinary = ordinaryUnusedSlots(state, slotLevel)
  const created = createdUnusedSlots(state, slotLevel)
  if (ordinary <= 0 && created <= 0) {
    return { ok: false, errors: [`No unused ${slotLevel}-level spell slots remain.`] }
  }
  const spent =
    ordinary > 0 ? spendOrdinarySlot(state, slotLevel) : { ok: true as const, state: decrementCreated(state, slotLevel) }
  if (!spent.ok) return spent
  const restored = restoreClassResource(spent.state, definition, SORCERER_SORCERY_POINTS_ID, slotLevel)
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
  const spent = spendClassResource(state, definition, SORCERER_SORCERY_POINTS_ID, cost)
  const created = { ...(spent.createdSpellSlots ?? {}) }
  created[slotLevel] = (created[slotLevel] ?? 0) + 1
  return { ok: true, state: writeCreated(spent, created) }
}

export function clearCreatedSlotsOnLongRest(state: CharacterState): CharacterState {
  if (!state.createdSpellSlots) return state
  const next = { ...state }
  delete next.createdSpellSlots
  return next
}
