import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../data/adrikFixture.ts'
import {
  DiceError,
  SUPPORTED_DICE,
  interpretDeathSave,
  rollD20,
  rollDie,
  rollFormula,
  rollFromFaces,
  rollWithBonus,
} from './dice.ts'

function seq(values: number[]): () => number {
  let i = 0
  return () => {
    const v = values[i] ?? values[values.length - 1]
    i += 1
    return v
  }
}

const originalCrypto = globalThis.crypto

afterEach(() => {
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: originalCrypto })
})

describe('dice', () => {
  it('rolls a die in 1..sides', () => {
    expect(rollDie(8, () => 0)).toBe(1)
    expect(rollDie(8, () => 0.999)).toBe(8)
  })

  it('rolls every supported die type', () => {
    for (const sides of SUPPORTED_DICE) {
      expect(rollDie(sides, () => 0)).toBe(1)
      expect(rollDie(sides, () => 0.999)).toBe(sides)
      const roll = rollFormula(1, sides, 0, () => 0.5)
      expect(roll.dice).toEqual([{ sides, value: Math.floor(0.5 * sides) + 1 }])
      expect(roll.total).toBe(roll.dice[0]?.value)
    }
  })

  it('rolls multiple dice and shows the breakdown', () => {
    const roll = rollFormula(3, 6, 0, seq([0, 0.5, 0.999]))
    expect(roll.dice.map((die) => die.value)).toEqual([1, 4, 6])
    expect(roll.total).toBe(11)
    expect(roll.detail).toBe('1 + 4 + 6 = 11')
  })

  it('applies positive, negative, and zero modifiers', () => {
    expect(rollFormula(1, 8, 2, () => 0.5).total).toBe(7)
    expect(rollFormula(1, 8, -2, () => 0.5).total).toBe(3)
    expect(rollFormula(1, 8, 0, () => 0.5).total).toBe(5)
    expect(rollWithBonus(4, 'normal', () => 0.5, 'Wisdom').total).toBe(15)
    expect(rollWithBonus(-1, 'normal', () => 0, 'Strength').total).toBe(0)
    expect(rollWithBonus(0, 'normal', () => 0.999, 'Dexterity').total).toBe(20)
  })

  it('advantage takes the higher d20', () => {
    const { rolls, result } = rollD20('advantage', seq([0.0, 0.9]))
    expect(rolls).toEqual([1, 19])
    expect(result).toBe(19)
    const roll = rollWithBonus(2, 'advantage', seq([0.0, 0.9]), 'Perception')
    expect(roll.total).toBe(21)
    expect(roll.detail).toContain('1 and 19')
  })

  it('disadvantage takes the lower d20', () => {
    const { result } = rollD20('disadvantage', seq([0.0, 0.9]))
    expect(result).toBe(1)
    expect(rollWithBonus(3, 'disadvantage', seq([0.0, 0.9]), 'Stealth').total).toBe(4)
  })

  it('adds a modifier to a check', () => {
    const roll = rollWithBonus(4, 'normal', () => 0.5, 'Wisdom')
    expect(roll.total).toBe(11 + 4)
  })

  it('rolls hit dice formulas', () => {
    const roll = rollFormula(1, 8, 2, () => 0.5)
    expect(roll.total).toBe(5 + 2)
  })

  it('uses an injected deterministic source', () => {
    const first = rollFormula(2, 10, 1, seq([0.1, 0.8]))
    const second = rollFormula(2, 10, 1, seq([0.1, 0.8]))
    expect(first).toEqual(second)
    expect(first.dice.map((die) => die.value)).toEqual([2, 9])
  })

  it('rejects invalid or out-of-range inputs', () => {
    expect(() => rollDie(7)).toThrow(DiceError)
    expect(() => rollFormula(0, 6, 0)).toThrow(DiceError)
    expect(() => rollFormula(1.5, 6, 0)).toThrow(DiceError)
    expect(() => rollFormula(1, 6, 1.2)).toThrow(DiceError)
    expect(() => rollFormula(1, 6, 101)).toThrow(DiceError)
    expect(() => rollWithBonus(1.5, 'normal')).toThrow(DiceError)
  })

  it('uses rejection sampling from a secure source', () => {
    const values = [0xffffffff, 0]
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        getRandomValues(buffer: Uint32Array) {
          buffer[0] = values.shift() ?? 0
          return buffer
        },
      },
    })
    expect(rollDie(6)).toBe(1)
  })

  it('fails closed when secure randomness is missing', () => {
    const random = Math.random
    let usedMathRandom = false
    Math.random = () => {
      usedMathRandom = true
      return 0.5
    }
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined })
    try {
      expect(() => rollDie(20)).toThrow(DiceError)
      expect(() => rollDie(20)).toThrow(/physical dice/)
      expect(usedMathRandom).toBe(false)
    } finally {
      Math.random = random
    }
  })

  it('fails closed when the secure source throws', () => {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        getRandomValues() {
          throw new Error('crypto failed')
        },
      },
    })
    expect(() => rollFormula(1, 20, 0)).toThrow(DiceError)
    expect(() => rollFormula(1, 20, 0)).toThrow(/physical dice/)
  })

  it('keeps injected randomness and physical entry when secure randomness is missing', () => {
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined })
    expect(rollDie(8, () => 0)).toBe(1)
    expect(rollFormula(2, 6, 1, () => 0.5).total).toBe(9)
    const physical = rollFromFaces(1, 20, 3, [14])
    expect(physical.total).toBe(17)
    expect(physical.detail).toBe('14+3 = 17')
  })

  it('accepts physical dice results and rejects bad entries', () => {
    const roll = rollFromFaces(2, 6, 1, [3, 5])
    expect(roll.total).toBe(9)
    expect(roll.detail).toBe('3 + 5+1 = 9')
    const adv = rollFromFaces(1, 20, 2, [4, 17], 'advantage', 'Attack')
    expect(adv.total).toBe(19)
    expect(() => rollFromFaces(1, 20, 0, [21])).toThrow(DiceError)
    expect(() => rollFromFaces(2, 6, 0, [3])).toThrow(DiceError)
    expect(() => rollFromFaces(1, 20, 0, [0])).toThrow(DiceError)
  })

  it('does not mutate a character and works with no character', () => {
    const adrik = createDefaultAdrik()
    const before = JSON.stringify(adrik)
    const roll = rollFormula(1, 8, 2, () => 0.25)
    expect(JSON.stringify(adrik)).toBe(before)
    expect(roll.total).toBe(5)
    expect(rollWithBonus(0, 'normal', () => 0).total).toBe(1)
  })
})

describe('death save interpretation', () => {
  it('treats 1 as two failures and 20 as a revive', () => {
    expect(interpretDeathSave([1], 1).kind).toBe('critical-failure')
    expect(interpretDeathSave([20], 20).kind).toBe('critical-success')
    expect(interpretDeathSave([10], 10).kind).toBe('success')
    expect(interpretDeathSave([9], 9).kind).toBe('failure')
  })
})
