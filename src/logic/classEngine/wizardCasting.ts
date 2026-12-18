/**
 * Wizard-only cast modes: ordinary slot, Spell Mastery (lowest level, no slot),
 * and Signature Spell free use (3rd level, no slot, one per rest each).
 * School helpers for Portent, Arcane Ward, Overchannel, Expert Divination,
 * and Transmuter's Stone live here so Features and Spells share one path.
 */

import { SPELL_SLOT_LEVELS, type CharacterState, type SpellSlotLevel } from '../../types.ts'
import { resolveSpell } from '../../data/spellLibrary.ts'
import { effectiveAbilityMod } from '../calculations.ts'
import { spendClassResource } from './resources.ts'
import { classLevelNumber, engineReadiness, primaryClassLevel } from './definition.ts'
import { spendCreatedAwareSlot } from './sorcererFont.ts'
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

function isPreparedForMastery(state: CharacterState, spellId: string): boolean {
  if ((state.preparedSpellIds ?? []).includes(spellId)) return true
  return signatureSpellIds(state).includes(spellId)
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
    if (!isPreparedForMastery(state, spellId)) {
      return {
        ok: false,
        errors: ['Spell Mastery free casting requires the spell to be prepared. Prepare it, or expend a slot to cast it at a higher level.'],
      }
    }
    if (slotLevel != null && slotLevel !== spell.level) {
      return {
        ok: false,
        errors: ['Spell Mastery free casting is at the spell’s lowest level. Use an ordinary slot to cast it at a higher level.'],
      }
    }
    return { ok: true, state }
  }
  if (mode === 'signature-free') {
    const signatures = signatureSpellIds(state)
    const index = signatures.indexOf(spellId)
    if (classLevelNumber(state) < 20 || index < 0) {
      return { ok: false, errors: ['That spell is not one of your Signature Spells.'] }
    }
    if (slotLevel != null && slotLevel !== spell.level) {
      return {
        ok: false,
        errors: ['Signature Spell free casting is at 3rd level. Use an ordinary slot to cast it at a higher level; that does not consume the free use.'],
      }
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
  const spent = spendCreatedAwareSlot(state, level)
  if (!spent.ok) return spent
  let next = spent.state
  if (spell.school.toLowerCase() === 'abjuration') {
    next = applyArcaneWardFromCast(next, level)
  }
  if (spell.school.toLowerCase() === 'transmutation') {
    next = { ...next, transmuterStoneChangeOpen: true }
  }
  return { ok: true, state: next }
}

/**
 * Expert Divination: after casting a 2nd-level or higher divination spell with
 * a slot, recover one expended slot of a lower level (max 5th).
 */
export function applyExpertDivination(
  state: CharacterState,
  castSlotLevel: SpellSlotLevel,
  recoverSlotLevel: SpellSlotLevel,
  spellId?: string,
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (state.classes[0]?.subclassId !== 'wizard-divination') {
    return { ok: false, errors: ['Expert Divination requires the School of Divination.'] }
  }
  if (classLevelNumber(state) < 6) {
    return { ok: false, errors: ['Expert Divination is gained at Wizard level 6.'] }
  }
  if (spellId) {
    const spell = resolveSpell(state, spellId)
    if (!spell || spell.school.toLowerCase() !== 'divination') {
      return { ok: false, errors: ['Expert Divination only triggers when you cast a divination spell.'] }
    }
  }
  if (castSlotLevel < 2) {
    return { ok: false, errors: ['Expert Divination only triggers when you cast a divination spell of 2nd level or higher using a slot.'] }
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

export function portentRollCount(classLevel: number): number {
  return classLevel >= 14 ? 3 : 2
}

export function recordPortentRolls(
  state: CharacterState,
  rolls: number[],
): { ok: true; state: CharacterState } | { ok: false; errors: string[] } {
  if (state.classes[0]?.subclassId !== 'wizard-divination') {
    return { ok: false, errors: ['Portent requires the School of Divination.'] }
  }
  const needed = portentRollCount(classLevelNumber(state))
  if (rolls.length !== needed) {
    return { ok: false, errors: [`Record ${needed} d20 result${needed === 1 ? '' : 's'} after you finish a long rest.`] }
  }
  const cleaned = rolls.map((roll) => Math.min(20, Math.max(1, Math.floor(roll) || 1)))
  const next = { ...state, portentRolls: cleaned }
  delete next.portentRollsOpen
  return { ok: true, state: next }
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

export function arcaneWardMaximum(state: CharacterState): number {
  const level = classLevelNumber(state)
  return Math.max(0, 2 * level + effectiveAbilityMod(state, 'int'))
}

export function applyArcaneWardFromCast(state: CharacterState, spellLevel: SpellSlotLevel): CharacterState {
  if (state.classes[0]?.subclassId !== 'wizard-abjuration' || classLevelNumber(state) < 2) return state
  if (spellLevel < 1) return state
  const max = arcaneWardMaximum(state)
  const current = state.arcaneWardHp
  if (current == null) {
    return { ...state, arcaneWardHp: max }
  }
  return { ...state, arcaneWardHp: Math.min(max, current + 2 * spellLevel) }
}

export function absorbArcaneWardDamage(
  state: CharacterState,
  damage: number,
): { ok: true; state: CharacterState; leftover: number } | { ok: false; errors: string[] } {
  if (state.arcaneWardHp == null) {
    return { ok: false, errors: ['The Arcane Ward has not been created yet. Cast an abjuration spell of 1st level or higher.'] }
  }
  const incoming = Math.max(0, Math.floor(damage) || 0)
  const absorbed = Math.min(state.arcaneWardHp, incoming)
  return {
    ok: true,
    state: { ...state, arcaneWardHp: state.arcaneWardHp - absorbed },
    leftover: incoming - absorbed,
  }
}

export function overchannelNecroticDice(usesIncludingThis: number, spellLevel: number): number {
  if (usesIncludingThis <= 1) return 0
  return usesIncludingThis * Math.max(1, spellLevel)
}

export function applyOverchannel(
  state: CharacterState,
  spellLevel: SpellSlotLevel,
): { ok: true; state: CharacterState; necroticDice: number } | { ok: false; errors: string[] } {
  if (state.classes[0]?.subclassId !== 'wizard-evocation' || classLevelNumber(state) < 14) {
    return { ok: false, errors: ['Overchannel requires the School of Evocation at 14th level.'] }
  }
  if (spellLevel < 1 || spellLevel > 5) {
    return { ok: false, errors: ['Overchannel only applies to wizard spells of 1st through 5th level that deal damage.'] }
  }
  const uses = (state.overchannelUsesSinceLongRest ?? 0) + 1
  return {
    ok: true,
    state: { ...state, overchannelUsesSinceLongRest: uses },
    necroticDice: overchannelNecroticDice(uses, spellLevel),
  }
}

export function wizardInscriptionCost(
  state: CharacterState,
  spellId: string,
): { hours: number; gp: number; savant: boolean; school: string } | null {
  const spell = resolveSpell(state, spellId)
  if (!spell || spell.level < 1) return null
  const subclassId = state.classes[0]?.subclassId ?? ''
  const savantSchool =
    subclassId === 'wizard-abjuration'
      ? 'abjuration'
      : subclassId === 'wizard-conjuration'
        ? 'conjuration'
        : subclassId === 'wizard-divination'
          ? 'divination'
          : subclassId === 'wizard-enchantment'
            ? 'enchantment'
            : subclassId === 'wizard-evocation'
              ? 'evocation'
              : subclassId === 'wizard-illusion'
                ? 'illusion'
                : subclassId === 'wizard-necromancy'
                  ? 'necromancy'
                  : subclassId === 'wizard-transmutation'
                    ? 'transmutation'
                    : ''
  const savant = Boolean(savantSchool) && spell.school.toLowerCase() === savantSchool
  const hours = (savant ? 1 : 2) * spell.level
  const gp = (savant ? 25 : 50) * spell.level
  return { hours, gp, savant, school: spell.school }
}

export function applySchoolFeatureRest(state: CharacterState, rest: 'short' | 'long'): CharacterState {
  let next = { ...state }
  if (rest === 'long') {
    if (next.classes[0]?.subclassId === 'wizard-divination' && classLevelNumber(next) >= 2) {
      delete next.portentRolls
      next.portentRollsOpen = true
    } else {
      delete next.portentRolls
      delete next.portentRollsOpen
    }
    if (next.classes[0]?.subclassId === 'wizard-abjuration') {
      delete next.arcaneWardHp
    }
    delete next.overchannelUsesSinceLongRest
  }
  if (next.classes[0]?.subclassId === 'wizard-transmutation' && classLevelNumber(next) >= 6) {
    next.transmuterStoneChangeOpen = true
  }
  if (next.classes[0]?.subclassId === 'warlock-fiend' && classLevelNumber(next) >= 10) {
    next.fiendishResilienceOpen = true
  }
  return next
}
