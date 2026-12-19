/**
 * Diamond Soul (Monk 14): proficiency in all saves is a grant-proficiency
 * mechanic. This helper spends 1 ki to reroll a failed save.
 */

import type { CharacterState } from '../../types.ts'
import { classLevelNumber } from './definition.ts'
import { MONK_KI_ID } from './production/monk2014.ts'
import { listClassResourcesUnchecked, spendClassResource } from './resources.ts'
import type { ClassEngineDefinition } from './types.ts'

export function spendDiamondSoulReroll(
  state: CharacterState,
  definition: ClassEngineDefinition,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (definition.id !== 'monk' || classLevelNumber(state) < 14) {
    return { ok: false, errors: ['Diamond Soul is available to Monks from 14th level.'] }
  }
  const ki = listClassResourcesUnchecked(state, definition).find((row) => row.id === MONK_KI_ID)
  if (!ki) {
    return { ok: false, errors: ['Ki is not available.'] }
  }
  if (ki.remaining < 1) {
    return { ok: false, errors: ['Spending 1 ki to reroll a failed save requires 1 ki.'] }
  }
  return { ok: true, state: spendClassResource(state, definition, MONK_KI_ID, 1) }
}
