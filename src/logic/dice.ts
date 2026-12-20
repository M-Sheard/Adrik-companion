export type DiceMode = 'normal' | 'advantage' | 'disadvantage'

export type DieRoll = {
  sides: number
  value: number
}

export type RollResult = {
  expression: string
  mode: DiceMode
  dice: DieRoll[]
  modifier: number
  total: number
  detail: string
}

export type Rng = () => number

export const SUPPORTED_DICE = [4, 6, 8, 10, 12, 20, 100] as const
export type SupportedDie = (typeof SUPPORTED_DICE)[number]

export class DiceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DiceError'
  }
}

export function parseAttackBonus(text: string): number | null {
  const trimmed = text.trim().replace(/^\+/, '')
  if (!/^-?\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  if (!Number.isInteger(value) || value < -100 || value > 100) return null
  return value
}

export function isSupportedDie(sides: number): sides is SupportedDie {
  return (SUPPORTED_DICE as readonly number[]).includes(sides)
}

export function validateRollInput(count: number, sides: number, modifier: number): void {
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    throw new DiceError('Dice count must be a whole number from 1 to 100.')
  }
  if (!isSupportedDie(sides)) {
    throw new DiceError('That die is not supported. Use d4, d6, d8, d10, d12, d20, or d100.')
  }
  if (!Number.isInteger(modifier) || modifier < -100 || modifier > 100) {
    throw new DiceError('Modifier must be a whole number from -100 to 100.')
  }
}

/** Uniform unit value. Uses rejection sampling when a secure source exists. */
export function secureUnitRandom(): number {
  const source = globalThis.crypto
  if (!source || typeof source.getRandomValues !== 'function') return Math.random()
  const buffer = new Uint32Array(1)
  source.getRandomValues(buffer)
  return buffer[0]! / 0x100000000
}

export function rollDie(sides: number, rng?: Rng): number {
  if (!isSupportedDie(sides)) {
    throw new DiceError('That die is not supported. Use d4, d6, d8, d10, d12, d20, or d100.')
  }
  if (rng) return Math.floor(rng() * sides) + 1
  const source = globalThis.crypto
  if (!source || typeof source.getRandomValues !== 'function') {
    return Math.floor(Math.random() * sides) + 1
  }
  const limit = Math.floor(0x100000000 / sides) * sides
  const buffer = new Uint32Array(1)
  do {
    source.getRandomValues(buffer)
  } while (buffer[0]! >= limit)
  return (buffer[0]! % sides) + 1
}

export function rollDice(count: number, sides: number, rng?: Rng): DieRoll[] {
  validateRollInput(count, sides, 0)
  return Array.from({ length: count }, () => ({ sides, value: rollDie(sides, rng) }))
}

export function rollD20(mode: DiceMode, rng?: Rng): { rolls: number[]; result: number } {
  const a = rollDie(20, rng)
  if (mode === 'normal') return { rolls: [a], result: a }
  const b = rollDie(20, rng)
  const result = mode === 'advantage' ? Math.max(a, b) : Math.min(a, b)
  return { rolls: [a, b], result }
}

export function rollWithBonus(
  bonus: number,
  mode: DiceMode = 'normal',
  rng?: Rng,
  label = 'd20',
): RollResult {
  validateRollInput(1, 20, bonus)
  const d20 = rollD20(mode, rng)
  const total = d20.result + bonus
  const modeNote = mode === 'normal' ? '' : ` ${mode}`
  return {
    expression: `${label}${modeNote}`,
    mode,
    dice: d20.rolls.map((value) => ({ sides: 20, value })),
    modifier: bonus,
    total,
    detail:
      d20.rolls.length === 1
        ? `${d20.result}${formatSigned(bonus)} = ${total}`
        : `${d20.rolls.join(' and ')} → ${d20.result}${formatSigned(bonus)} = ${total}`,
  }
}

export function rollFormula(
  count: number,
  sides: number,
  modifier = 0,
  rng?: Rng,
): RollResult {
  validateRollInput(count, sides, modifier)
  const dice = rollDice(count, sides, rng)
  const sum = dice.reduce((acc, d) => acc + d.value, 0)
  const total = sum + modifier
  return {
    expression: `${count}d${sides}${modifier ? formatSigned(modifier) : ''}`,
    mode: 'normal',
    dice,
    modifier,
    total,
    detail: `${dice.map((d) => d.value).join(' + ')}${modifier ? formatSigned(modifier) : ''} = ${total}`,
  }
}

export type DeathSaveOutcome =
  | { kind: 'success'; rolls: number[]; result: number }
  | { kind: 'failure'; rolls: number[]; result: number }
  | { kind: 'critical-success'; rolls: number[]; result: number }
  | { kind: 'critical-failure'; rolls: number[]; result: number }

/** 2014 death saving throw: 10+ success, 1 counts as two failures, 20 regain 1 HP. */
export function interpretDeathSave(rolls: number[], result: number): DeathSaveOutcome {
  if (result === 20) return { kind: 'critical-success', rolls, result }
  if (result === 1) return { kind: 'critical-failure', rolls, result }
  if (result >= 10) return { kind: 'success', rolls, result }
  return { kind: 'failure', rolls, result }
}

export function rollDeathSave(rng?: Rng): DeathSaveOutcome {
  const { rolls, result } = rollD20('normal', rng)
  return interpretDeathSave(rolls, result)
}

export function rollFromFaces(
  count: number,
  sides: number,
  modifier: number,
  faces: number[],
  mode: DiceMode = 'normal',
  label?: string,
): RollResult {
  validateRollInput(count, sides, modifier)
  const expected = mode === 'normal' ? count : 2
  if (mode !== 'normal' && (count !== 1 || sides !== 20)) {
    throw new DiceError('Advantage and disadvantage apply to a single d20.')
  }
  if (faces.length !== expected) {
    throw new DiceError(`Enter ${expected} dice result${expected === 1 ? '' : 's'}.`)
  }
  for (const face of faces) {
    if (!Number.isInteger(face) || face < 1 || face > sides) {
      throw new DiceError(`Each die must be a whole number from 1 to ${sides}.`)
    }
  }
  if (mode === 'normal') {
    const dice = faces.map((value) => ({ sides, value }))
    const sum = faces.reduce((acc, value) => acc + value, 0)
    const total = sum + modifier
    return {
      expression: `${count}d${sides}${modifier ? formatSigned(modifier) : ''}`,
      mode,
      dice,
      modifier,
      total,
      detail: `${faces.join(' + ')}${modifier ? formatSigned(modifier) : ''} = ${total}`,
    }
  }
  const result = mode === 'advantage' ? Math.max(faces[0]!, faces[1]!) : Math.min(faces[0]!, faces[1]!)
  const total = result + modifier
  return {
    expression: `${label ?? 'd20'} ${mode}`,
    mode,
    dice: faces.map((value) => ({ sides: 20, value })),
    modifier,
    total,
    detail: `${faces.join(' and ')} → ${result}${formatSigned(modifier)} = ${total}`,
  }
}

function formatSigned(n: number): string {
  return n >= 0 ? `+${n}` : String(n)
}
