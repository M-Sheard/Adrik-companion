import type { CharacterState, SpellSlotLevel } from '../types.ts'

export function applyDamage(
  currentHp: number,
  tempHp: number,
  amount: number,
): { currentHp: number; tempHp: number } {
  let remaining = Math.max(0, Math.floor(amount))
  let temp = Math.max(0, tempHp)
  let current = Math.max(0, currentHp)
  if (temp > 0 && remaining > 0) {
    const absorbed = Math.min(temp, remaining)
    temp -= absorbed
    remaining -= absorbed
  }
  current = Math.max(0, current - remaining)
  return { currentHp: current, tempHp: temp }
}

export function applyHeal(currentHp: number, maxHp: number, amount: number): number {
  const heal = Math.max(0, Math.floor(amount))
  const max = Math.max(1, maxHp)
  return Math.min(max, Math.max(0, currentHp) + heal)
}

export function setTempHp(amount: number): number {
  return Math.max(0, Math.floor(amount))
}

export function spendSpellSlot(
  slots: CharacterState['spellSlots'],
  level: SpellSlotLevel,
): CharacterState['spellSlots'] {
  const row = slots[level]
  const used = Math.min(row.max, row.used + 1)
  return { ...slots, [level]: { ...row, used } }
}

export function restoreSpellSlot(
  slots: CharacterState['spellSlots'],
  level: SpellSlotLevel,
): CharacterState['spellSlots'] {
  const row = slots[level]
  const used = Math.max(0, row.used - 1)
  return { ...slots, [level]: { ...row, used } }
}

export function remainingSlots(
  slots: CharacterState['spellSlots'],
  level: SpellSlotLevel,
): number {
  const row = slots[level]
  return Math.max(0, row.max - row.used)
}

export function restoreAllSpellSlots(
  slots: CharacterState['spellSlots'],
): CharacterState['spellSlots'] {
  return {
    1: { ...slots[1], used: 0 },
    2: { ...slots[2], used: 0 },
    3: { ...slots[3], used: 0 },
  }
}

export function clampUses(used: number, max: number): number {
  return Math.min(Math.max(0, used), Math.max(0, max))
}

export function spendUse(used: number, max: number): number {
  return clampUses(used + 1, max)
}

export function restoreUse(used: number): number {
  return Math.max(0, used - 1)
}

/** 2014 long rest: regain half of total Hit Dice (minimum 1). */
export function hitDiceRestoredOnLongRest(max: number): number {
  return Math.max(1, Math.floor(max / 2))
}

export function applyShortRest(state: CharacterState): CharacterState {
  return {
    ...state,
    channelDivinity: { ...state.channelDivinity, used: 0 },
  }
}

export function applyLongRest(state: CharacterState, restoreHpToMax: boolean): CharacterState {
  const restoredDice = hitDiceRestoredOnLongRest(state.hitDice.max)
  return {
    ...state,
    currentHp: restoreHpToMax ? state.maxHp : state.currentHp,
    tempHp: 0,
    spellSlots: restoreAllSpellSlots(state.spellSlots),
    wardingFlare: { ...state.wardingFlare, used: 0 },
    channelDivinity: { ...state.channelDivinity, used: 0 },
    hitDice: {
      ...state.hitDice,
      used: Math.max(0, state.hitDice.used - restoredDice),
    },
  }
}

export function spendHitDie(state: CharacterState): CharacterState {
  if (state.hitDice.used >= state.hitDice.max) return state
  return {
    ...state,
    hitDice: { ...state.hitDice, used: state.hitDice.used + 1 },
  }
}

export function restoreHitDie(state: CharacterState): CharacterState {
  if (state.hitDice.used <= 0) return state
  return {
    ...state,
    hitDice: { ...state.hitDice, used: state.hitDice.used - 1 },
  }
}
