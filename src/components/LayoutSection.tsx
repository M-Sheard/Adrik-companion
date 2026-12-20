import type { ReactNode } from 'react'
import { tabSectionBox } from '../logic/sheetLayout.ts'
import type { CharacterState, LayoutTabId } from '../types.ts'

export function LayoutSection({
  state,
  tab,
  id,
  children,
}: {
  state: CharacterState
  tab: LayoutTabId
  id: string
  children: ReactNode
}) {
  const box = tabSectionBox(state, tab, id)
  return (
    <div className="flex flex-col gap-4 empty:hidden" hidden={box.hidden} style={box.style}>
      {children}
    </div>
  )
}
