import { describe, expect, it } from 'vitest'
import { DiceError, rollFromFaces } from './dice.ts'
import {
  cancelRollRequest,
  completeRollRequest,
  createRollRequest,
  enqueueRollRequest,
  pendingRollRequests,
} from './rollRequest.ts'

const attack = {
  requesterId: 'lightbringer',
  category: 'attack' as const,
  count: 1,
  sides: 20,
  modifier: 7,
  label: 'Lightbringer',
}

describe('roll requests', () => {
  it('queues a typed request without guessing the die or modifier', () => {
    const request = createRollRequest(attack, 'roll-1')
    expect(request).toMatchObject({
      id: 'roll-1',
      count: 1,
      sides: 20,
      modifier: 7,
      label: 'Lightbringer',
      status: 'pending',
    })
  })

  it('does not silently overwrite a pending request', () => {
    const first = createRollRequest(attack, 'roll-1')
    const second = createRollRequest({ ...attack, requesterId: 'save', label: 'Wisdom save', modifier: 5 }, 'roll-2')
    const queue = enqueueRollRequest(enqueueRollRequest([], first), second)
    expect(pendingRollRequests(queue).map((row) => row.id)).toEqual(['roll-1', 'roll-2'])
    expect(() => enqueueRollRequest(queue, first)).toThrow(DiceError)
  })

  it('returns a result to the completed request and refuses reuse', () => {
    const request = createRollRequest(attack, 'roll-1')
    const result = rollFromFaces(1, 20, 7, [12])
    const completed = completeRollRequest([request], 'roll-1', result)
    expect(completed[0]?.status).toBe('completed')
    expect(completed[0]?.result?.total).toBe(19)
    expect(pendingRollRequests(completed)).toEqual([])
    expect(() => completeRollRequest(completed, 'roll-1', result)).toThrow(DiceError)
    expect(() => cancelRollRequest(completed, 'roll-1')).toThrow(DiceError)
  })

  it('cancels without a result and refuses reuse', () => {
    const request = createRollRequest(attack, 'roll-1')
    const cancelled = cancelRollRequest([request], 'roll-1')
    expect(cancelled[0]?.status).toBe('cancelled')
    expect(cancelled[0]?.result).toBeUndefined()
    expect(pendingRollRequests(cancelled)).toEqual([])
    expect(() => cancelRollRequest(cancelled, 'roll-1')).toThrow(DiceError)
  })

  it('rejects advantage on anything other than one d20', () => {
    expect(() => createRollRequest({ ...attack, count: 2, sides: 6, mode: 'advantage' }, 'roll-1')).toThrow(DiceError)
  })
})
