/**
 * Pact Magic usage is independent of CharacterState.spellSlots[1–9].
 * Ordinary slot pips must not spend Warlock pact slots.
 */

import type { CharacterState, SpellSlotLevel } from '../../types.ts'

export type PactMagicView = { slotLevel: number; count: number }

export function projectPactMagicUsage(
  state: CharacterState,
  pact: PactMagicView | null,
): CharacterState {
  if (!pact) {
    if (!state.pactMagicUsage) return state
    const next = { ...state }
    delete next.pactMagicUsage
    return next
  }
  const slotLevel = Math.max(1, Math.min(9, Math.floor(pact.slotLevel) || 1)) as SpellSlotLevel
  const max = Math.max(0, Math.floor(pact.count) || 0)
  const used = Math.min(max, state.pactMagicUsage?.used ?? 0)
  return { ...state, pactMagicUsage: { max, used, slotLevel } }
}

export function spendPactSlot(state: CharacterState): CharacterState {
  const pact = state.pactMagicUsage
  if (!pact || pact.used >= pact.max) return state
  return { ...state, pactMagicUsage: { ...pact, used: pact.used + 1 } }
}

export function restorePactSlot(state: CharacterState): CharacterState {
  const pact = state.pactMagicUsage
  if (!pact || pact.used <= 0) return state
  return { ...state, pactMagicUsage: { ...pact, used: pact.used - 1 } }
}

export function restoreAllPactSlots(state: CharacterState): CharacterState {
  const pact = state.pactMagicUsage
  if (!pact || pact.used <= 0) return state
  return { ...state, pactMagicUsage: { ...pact, used: 0 } }
}

export function remainingPactSlots(state: CharacterState): number {
  const pact = state.pactMagicUsage
  if (!pact) return 0
  return Math.max(0, pact.max - pact.used)
}
