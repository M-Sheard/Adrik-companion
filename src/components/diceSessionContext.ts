import { createContext } from 'react'
import type { RollRequest, RollRequestInput } from '../logic/rollRequest.ts'
import type { RollResult } from '../logic/dice.ts'

export type DiceSessionValue = {
  open: boolean
  pending: RollRequest[]
  active: RollRequest | null
  history: RollResult[]
  highlighted: boolean
  openRoller: () => void
  closeRoller: () => void
  requestRoll: (input: RollRequestInput, onResult?: (result: RollResult) => void) => void
  chooseRequest: (id: string) => void
  finishActive: (result: RollResult) => void
  cancelActive: () => void
  remember: (result: RollResult) => void
}

export const DiceSessionContext = createContext<DiceSessionValue | null>(null)
