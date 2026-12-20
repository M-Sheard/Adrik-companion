import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DiceSessionContext, type DiceSessionValue } from './diceSessionContext.ts'
import {
  cancelRollRequest,
  completeRollRequest,
  createRollRequest,
  enqueueRollRequest,
  pendingRollRequests,
  type RollRequest,
} from '../logic/rollRequest.ts'
import type { RollResult } from '../logic/dice.ts'

type ResultHandler = (result: RollResult) => void

export function DiceSessionProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [queue, setQueue] = useState<RollRequest[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [history, setHistory] = useState<RollResult[]>([])
  const handlers = useRef(new Map<string, ResultHandler>())
  const nextId = useRef(1)
  const activeIdRef = useRef<string | null>(null)

  const pending = pendingRollRequests(queue)
  const active = pending.find((row) => row.id === activeId) ?? pending[0] ?? null

  useEffect(() => {
    activeIdRef.current = active?.id ?? null
  }, [active])

  const value = useMemo<DiceSessionValue>(
    () => ({
      open,
      pending,
      active,
      history,
      highlighted: pending.length > 0,
      openRoller: () => setOpen(true),
      closeRoller: () => setOpen(false),
      requestRoll: (input, onResult) => {
        const id = `roll-${nextId.current++}`
        const request = createRollRequest(input, id)
        setQueue((current) => enqueueRollRequest(current, request))
        if (onResult) handlers.current.set(id, onResult)
        setActiveId(id)
        setOpen(true)
      },
      chooseRequest: (id) => setActiveId(id),
      finishActive: (result) => {
        const id = activeIdRef.current
        setHistory((current) => [result, ...current].slice(0, 20))
        if (!id) return
        setQueue((current) => {
          const currentRequest = current.find((row) => row.id === id)
          if (!currentRequest || currentRequest.status !== 'pending') return current
          return completeRollRequest(current, id, result)
        })
        const handler = handlers.current.get(id)
        handlers.current.delete(id)
        handler?.(result)
        setActiveId((current) => (current === id ? null : current))
      },
      cancelActive: () => {
        const id = activeIdRef.current
        if (!id) {
          setOpen(false)
          return
        }
        setQueue((current) => {
          const currentRequest = current.find((row) => row.id === id)
          if (!currentRequest || currentRequest.status !== 'pending') return current
          return cancelRollRequest(current, id)
        })
        handlers.current.delete(id)
        setActiveId((current) => (current === id ? null : current))
      },
      remember: (result) => setHistory((current) => [result, ...current].slice(0, 20)),
    }),
    [active, history, open, pending],
  )

  return <DiceSessionContext.Provider value={value}>{children}</DiceSessionContext.Provider>
}
