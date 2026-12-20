import type { DiceMode, RollResult } from './dice.ts'
import { DiceError, validateRollInput } from './dice.ts'

export const ROLL_CATEGORIES = [
  'attack',
  'damage',
  'saving-throw',
  'ability-check',
  'skill-check',
  'healing',
  'generic',
] as const

export type RollCategory = (typeof ROLL_CATEGORIES)[number]

export type RollRequestInput = {
  requesterId: string
  category: RollCategory
  count: number
  sides: number
  modifier: number
  mode?: DiceMode
  label: string
  context?: string
}

export type RollRequest = RollRequestInput & {
  id: string
  mode: DiceMode
  status: 'pending' | 'completed' | 'cancelled'
  result?: RollResult
}

export function createRollRequest(input: RollRequestInput, id: string): RollRequest {
  if (!input.requesterId.trim()) throw new DiceError('A roll request needs a requester.')
  if (!input.label.trim()) throw new DiceError('A roll request needs a label.')
  if (!ROLL_CATEGORIES.includes(input.category)) throw new DiceError('Unknown roll category.')
  const mode = input.mode ?? 'normal'
  validateRollInput(input.count, input.sides, input.modifier)
  if (mode !== 'normal' && (input.count !== 1 || input.sides !== 20)) {
    throw new DiceError('Advantage and disadvantage apply to a single d20.')
  }
  return { ...input, id, mode, status: 'pending' }
}

export function enqueueRollRequest(queue: RollRequest[], request: RollRequest): RollRequest[] {
  if (queue.some((row) => row.id === request.id)) {
    throw new DiceError('That roll request is already queued.')
  }
  return [...queue, request]
}

export function pendingRollRequests(queue: RollRequest[]): RollRequest[] {
  return queue.filter((row) => row.status === 'pending')
}

export function completeRollRequest(queue: RollRequest[], id: string, result: RollResult): RollRequest[] {
  const current = queue.find((row) => row.id === id)
  if (!current || current.status !== 'pending') {
    throw new DiceError('That roll request is no longer waiting.')
  }
  return queue.map((row) => (row.id === id ? { ...row, status: 'completed', result } : row))
}

export function cancelRollRequest(queue: RollRequest[], id: string): RollRequest[] {
  const current = queue.find((row) => row.id === id)
  if (!current || current.status !== 'pending') {
    throw new DiceError('That roll request is no longer waiting.')
  }
  return queue.map((row) => (row.id === id ? { ...row, status: 'cancelled' } : row))
}
