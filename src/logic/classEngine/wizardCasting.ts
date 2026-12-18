/**
 * Wizard-only cast modes: ordinary slot, Spell Mastery (lowest level, no slot),
 * and Signature Spell free use (3rd level, no slot, one per rest each).
 */

import { SPELL_SLOT_LEVELS, type CharacterState, type SpellSlotLevel } from '../../types.ts'
import { resolveSpell } from '../../data/spellLibrary.ts'
import { spendClassResource } from './resources.ts'
import { classLevelNumber, engineReadiness, primaryClassLevel } from './definition.ts'
import type { ClassEngineDefinition } from './types.ts'

function selectedIds(state: CharacterState, featureId: string): string[] {
  return primaryClassLevel(state)?.choices[featureId] ?? []
}

export const WIZARD_SPELL_MASTERY_1ST_FEATURE = 'wizard-spell-mastery-1st'
export const WIZARD_SPELL_MASTERY_2ND_FEATURE = 'wizard-spell-mastery-2nd'
export const WIZARD_SIGNATURE_FEATURE = 'wizard-signature-spells'
export const WIZARD_SIGNATURE_FREE_FIRST_ID = 'wizard-signature-free-first'
export const WIZARD_SIGNATURE_FREE_SECOND_ID = 'wizard-signature-free-second'

export type WizardCastMode = 'slot' | 'spell-mastery' | 'signature-free'

export function spellMasteryIds(state: CharacterState): string[] {
  return [
    ...selectedIds(state, WIZARD_SPELL_MASTERY_1ST_FEATURE),
    ...selectedIds(state, WIZARD_SPELL_MASTERY_2ND_FEATURE),
  ]
}

export function signatureSpellIds(state: CharacterState): string[] {
  return selectedIds(state, WIZARD_SIGNATURE_FEATURE)
}

export function wizardCastModesFor(
  state: CharacterState,
  spellId: string,
): WizardCastMode[] {
  const modes: WizardCastMode[] = ['slot']
  if (classLevelNumber(state) >= 18 && spellMasteryIds(state).includes(spellId)) {
    modes.push('spell-mastery')
  }
  if (classLevelNumber(state) >= 20 && signatureSpellIds(state).includes(spellId)) {
    modes.push('signature-free')
  }
  return modes
}

function spendOrdinarySlot(
  state: CharacterState,
  slotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const slot = state.spellSlots[slotLevel]
  if (!slot || slot.used >= slot.max) {
    return { ok: false, errors: [`No unused ${slotLevel}-level spell slots remain.`] }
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

export function applyWizardCast(
  state: CharacterState,
  definition: ClassEngineDefinition,
  spellId: string,
  mode: WizardCastMode,
  slotLevel?: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const ready = engineReadiness(definition)
  if (!ready.ok) return ready
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level === 0) {
    return { ok: false, errors: ['Choose a 1st-level or higher spell.'] }
  }
  if (mode === 'spell-mastery') {
    if (classLevelNumber(state) < 18 || !spellMasteryIds(state).includes(spellId)) {
      return { ok: false, errors: ['That spell is not one of your Spell Mastery spells.'] }
    }
    return { ok: true, state }
  }
  if (mode === 'signature-free') {
    const signatures = signatureSpellIds(state)
    const index = signatures.indexOf(spellId)
    if (classLevelNumber(state) < 20 || index < 0) {
      return { ok: false, errors: ['That spell is not one of your Signature Spells.'] }
    }
    const resourceId = index === 0 ? WIZARD_SIGNATURE_FREE_FIRST_ID : WIZARD_SIGNATURE_FREE_SECOND_ID
    const next = spendClassResource(state, definition, resourceId, 1)
    if (next === state) {
      return { ok: false, errors: ['That Signature Spell’s free use is already spent. It returns after a short or long rest.'] }
    }
    return { ok: true, state: next }
  }
  const level = (slotLevel ?? spell.level) as SpellSlotLevel
  if (!SPELL_SLOT_LEVELS.includes(level) || level < spell.level) {
    return { ok: false, errors: ['Choose a spell slot of the spell’s level or higher.'] }
  }
  return spendOrdinarySlot(state, level)
}

/**
 * Expert Divination: after casting a 2nd-level or higher divination spell with
 * a slot, recover one expended slot of a lower level (max 5th).
 */
export function applyExpertDivination(
  state: CharacterState,
  castSlotLevel: SpellSlotLevel,
  recoverSlotLevel: SpellSlotLevel,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (castSlotLevel < 2) {
    return { ok: false, errors: ['Expert Divination only triggers when you cast a divination spell of 2nd level or higher.'] }
  }
  if (recoverSlotLevel >= castSlotLevel || recoverSlotLevel > 5) {
    return {
      ok: false,
      errors: ['The recovered slot must be of a lower level than the spell you just cast, and cannot be 6th or higher.'],
    }
  }
  const slot = state.spellSlots[recoverSlotLevel]
  if (!slot || slot.used <= 0) {
    return { ok: false, errors: [`No expended ${recoverSlotLevel}-level slots to recover.`] }
  }
  return {
    ok: true,
    state: {
      ...state,
      spellSlots: {
        ...state.spellSlots,
        [recoverSlotLevel]: { ...slot, used: slot.used - 1 },
      },
    },
  }
}

export function recordPortentRolls(state: CharacterState, rolls: number[]): CharacterState {
  const cleaned = rolls
    .map((roll) => Math.min(20, Math.max(1, Math.floor(roll) || 1)))
    .slice(0, 3)
  return { ...state, portentRolls: cleaned }
}

export function spendPortentRoll(
  state: CharacterState,
  roll: number,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  const rolls = [...(state.portentRolls ?? [])]
  const index = rolls.indexOf(roll)
  if (index < 0) return { ok: false, errors: ['That Portent number is not available.'] }
  rolls.splice(index, 1)
  if (rolls.length) return { ok: true, state: { ...state, portentRolls: rolls } }
  const next = { ...state }
  delete next.portentRolls
  return { ok: true, state: next }
}
