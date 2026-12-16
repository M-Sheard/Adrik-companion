import { describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../data/defaults.ts'
import {
  applyDamage,
  applyHeal,
  applyLongRest,
  applyShortRest,
  remainingSlots,
  restoreSpellSlot,
  spendSpellSlot,
  spendUse,
} from './resources.ts'

describe('hit points', () => {
  it('reduces current HP', () => {
    expect(applyDamage(38, 0, 10)).toEqual({ currentHp: 28, tempHp: 0 })
  })

  it('temporary HP absorbs damage first', () => {
    expect(applyDamage(38, 8, 5)).toEqual({ currentHp: 38, tempHp: 3 })
    expect(applyDamage(38, 8, 12)).toEqual({ currentHp: 34, tempHp: 0 })
  })

  it('HP cannot go below 0', () => {
    expect(applyDamage(5, 0, 20)).toEqual({ currentHp: 0, tempHp: 0 })
  })

  it('ordinary healing does not exceed maximum', () => {
    expect(applyHeal(30, 38, 20)).toBe(38)
    expect(applyHeal(38, 38, 4)).toBe(38)
  })
})

describe('spell slots', () => {
  const slots = createDefaultAdrik().spellSlots

  it('spends a slot without going below zero remaining', () => {
    let next = slots
    for (let i = 0; i < 10; i += 1) next = spendSpellSlot(next, 1)
    expect(next[1].used).toBe(4)
    expect(remainingSlots(next, 1)).toBe(0)
  })

  it('restores a slot without exceeding maximum', () => {
    const spent = spendSpellSlot(slots, 2)
    expect(remainingSlots(spent, 2)).toBe(2)
    const restored = restoreSpellSlot(restoreSpellSlot(restoreSpellSlot(spent, 2), 2), 2)
    expect(restored[2].used).toBe(0)
    expect(remainingSlots(restored, 2)).toBe(3)
  })
})

describe('class resources and rests', () => {
  it('Warding Flare cannot exceed 4 uses spent', () => {
    expect(spendUse(3, 4)).toBe(4)
    expect(spendUse(4, 4)).toBe(4)
  })

  it('short rest restores Channel Divinity only', () => {
    const spent = createDefaultAdrik()
    spent.channelDivinity.used = 1
    spent.wardingFlare.used = 2
    spent.spellSlots[1].used = 2
    const rested = applyShortRest(spent)
    expect(rested.channelDivinity.used).toBe(0)
    expect(rested.wardingFlare.used).toBe(2)
    expect(rested.spellSlots[1].used).toBe(2)
    expect(rested.identity.name).toBe('Adrik Frostbeard')
    expect(rested.spells).toEqual(spent.spells)
  })

  it('long rest restores slots, flare, channel, clears temp HP, and can restore HP', () => {
    const spent = createDefaultAdrik()
    spent.currentHp = 10
    spent.tempHp = 6
    spent.spellSlots[1].used = 4
    spent.spellSlots[3].used = 2
    spent.wardingFlare.used = 4
    spent.channelDivinity.used = 1
    spent.equipment[0].notes = 'keep this'
    const rested = applyLongRest(spent, true)
    expect(rested.spellSlots[1].used).toBe(0)
    expect(rested.spellSlots[3].used).toBe(0)
    expect(rested.wardingFlare.used).toBe(0)
    expect(rested.channelDivinity.used).toBe(0)
    expect(rested.tempHp).toBe(0)
    expect(rested.currentHp).toBe(38)
    expect(rested.equipment[0].notes).toBe('keep this')
    expect(rested.spells).toEqual(spent.spells)
  })
})
