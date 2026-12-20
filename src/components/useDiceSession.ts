import { useContext } from 'react'
import { DiceSessionContext, type DiceSessionValue } from './diceSessionContext.ts'

export function useDiceSession(): DiceSessionValue {
  const value = useContext(DiceSessionContext)
  if (!value) throw new Error('Dice session is not available.')
  return value
}
