/**
 * 2014 Font of Magic: sorcery points ↔ spell slots.
 * Created slots cannot be converted back into points this rest.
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

export function convertSlotToPoints(
  state: CharacterState,
  definition: ClassEngineDefinition,
  slotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (slotLevel < 1 || slotLevel > 5) {
    return { ok: false, errors: ['Only 1st–5th-level slots can be converted into sorcery points.'] }
  }
  const created = state.createdSpellSlots?.[slotLevel] ?? 0
  if (created > 0) {
    return { ok: false, errors: ['A slot you created with sorcery points cannot be converted back into points.'] }
  }
  const slot = state.spellSlots[slotLevel]
  if (!slot || slot.used >= slot.max) {
    return { ok: false, errors: [`No unused ${slotLevel}-level spell slots remain.`] }
  }
  const points = listClassResourcesUnchecked(state, definition).find((row) => row.id === SORCERER_SORCERY_POINTS_ID)
  if (!points) return { ok: false, errors: ['Font of Magic is not available.'] }
  if (points.used <= 0 && points.remaining >= points.max) {
    /* unused */
  }
  const spentSlot: CharacterState = {
    ...state,
    spellSlots: {
      ...state.spellSlots,
      [slotLevel]: { ...slot, used: slot.used + 1 },
    },
  }
  const restored = restoreClassResource(spentSlot, definition, SORCERER_SORCERY_POINTS_ID, slotLevel)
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
        [slotLevel]: { max: slot.max + 1, used: slot.used },
      },
    },
  }
}

export function unusedCreatedSlots(state: CharacterState): Partial<Record<SpellSlotLevel, number>> {
  const out: Partial<Record<SpellSlotLevel, number>> = {}
  for (const level of SPELL_SLOT_LEVELS) {
    const created = state.createdSpellSlots?.[level] ?? 0
    if (created > 0) out[level] = created
  }
  return out
}
