/**
 * Circle of the Moon operations on the creature/form tracker.
 *
 * Combat is not resolved. Slot-heal applies a player-entered 1d8-per-slot-level
 * roll to the active Wild Shape form after spending a slot. Elemental Wild Shape
 * spends two Wild Shape uses and records a named elemental form.
 */

import { SPELL_SLOT_LEVELS, type CharacterState, type SpellSlotLevel } from '../../types.ts'
import { emptyCompanion, upsertCompanion, setActiveForm, applyCompanionHp } from './companions.ts'
import { classLevelNumber } from './definition.ts'
import { spendClassResource, listClassResourcesUnchecked } from './resources.ts'
import { spendCreatedAwareSlot } from './sorcererFont.ts'
import type { ClassEngineDefinition } from './types.ts'
import { DRUID_WILD_SHAPE_ID } from './production/druid2014.ts'

export const MOON_ELEMENTALS = ['air', 'earth', 'fire', 'water'] as const
export type MoonElementalKind = (typeof MOON_ELEMENTALS)[number]

export function isMoonDruid(state: CharacterState): boolean {
  return state.classes[0]?.classId === 'druid' && state.classes[0]?.subclassId === 'druid-moon'
}

export function moonFormHealDice(slotLevel: SpellSlotLevel): { count: number; min: number; max: number } {
  const count = SPELL_SLOT_LEVELS.includes(slotLevel) ? slotLevel : 0
  return { count, min: count, max: 8 * count }
}

export function healMoonFormFromSlot(
  state: CharacterState,
  definition: ClassEngineDefinition,
  slotLevel: SpellSlotLevel,
  hpRolled: number,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (definition.id !== 'druid' || !isMoonDruid(state) || classLevelNumber(state) < 2) {
    return { ok: false, errors: ['Combat Wild Shape slot healing is only available to Circle of the Moon Druids.'] }
  }
  const form = (state.companions ?? []).find((row) => row.id === state.activeFormId)
  if (!form || form.kind !== 'wild-shape') {
    return { ok: false, errors: ['You must be in a recorded Wild Shape form to spend a slot to heal it.'] }
  }
  const dice = moonFormHealDice(slotLevel)
  if (dice.count < 1) {
    return { ok: false, errors: ['Spend a 1st-level or higher spell slot.'] }
  }
  const rolled = Math.floor(hpRolled)
  if (rolled < dice.min || rolled > dice.max) {
    return {
      ok: false,
      errors: [`Roll ${dice.count}d8 for a ${slotLevel}-level slot (${dice.min}–${dice.max}) and enter the total.`],
    }
  }
  const spent = spendCreatedAwareSlot(state, slotLevel, 'ordinary')
  if (!spent.ok) return spent
  return { ok: true, state: applyCompanionHp(spent.state, form.id, form.currentHp + rolled) }
}

export function assumeElementalWildShape(
  state: CharacterState,
  definition: ClassEngineDefinition,
  kind: MoonElementalKind,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (!isMoonDruid(state) || classLevelNumber(state) < 10) {
    return { ok: false, errors: ['Elemental Wild Shape is available to Circle of the Moon Druids from 10th level.'] }
  }
  if (!MOON_ELEMENTALS.includes(kind)) {
    return { ok: false, errors: ['Choose air, earth, fire, or water.'] }
  }
  const uses = listClassResourcesUnchecked(state, definition).find((row) => row.id === DRUID_WILD_SHAPE_ID)
  if (!uses) {
    return { ok: false, errors: ['Wild Shape uses are not available.'] }
  }
  let next = state
  if (!uses.unlimited) {
    if (uses.remaining < 2) {
      return { ok: false, errors: ['Elemental Wild Shape costs two Wild Shape uses.'] }
    }
    next = spendClassResource(state, definition, DRUID_WILD_SHAPE_ID, 2)
    const after = listClassResourcesUnchecked(next, definition).find((row) => row.id === DRUID_WILD_SHAPE_ID)
    if (!after || after.remaining !== uses.remaining - 2) {
      return { ok: false, errors: ['Elemental Wild Shape costs two Wild Shape uses.'] }
    }
  }
  const form = {
    ...emptyCompanion('wild-shape', `${capitalize(kind)} Elemental`),
    creatureType: 'elemental',
    size: 'Large',
    cr: '5',
    maxHp: 1,
    currentHp: 1,
    ac: 10,
    speed: '',
    notes: 'Enter HP, AC, and speed from the elemental stat block. The app does not resolve elemental combat.',
  }
  next = upsertCompanion(next, form)
  next = setActiveForm(next, form.id)
  return { ok: true, state: next }
}

function capitalize(value: string): string {
  return value.slice(0, 1).toUpperCase() + value.slice(1)
}
