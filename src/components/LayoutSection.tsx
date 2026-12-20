import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { sectionIsOpen, setSectionOpen, tabSectionBox, TAB_SECTION_LABELS } from '../logic/sheetLayout.ts'
import type { LayoutTabId } from '../types.ts'
import { Collapsible, LayoutSectionScope } from './ui.tsx'

export function LayoutSection({
  store,
  tab,
  id,
  badge,
  children,
}: {
  store: CharacterStore
  tab: LayoutTabId
  id: string
  badge?: string
  children: ReactNode
}) {
  const box = tabSectionBox(store.state, tab, id)
  const open = sectionIsOpen(store.state, tab, id)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [empty, setEmpty] = useState(false)

  useLayoutEffect(() => {
    const node = bodyRef.current
    if (!node) return
    const hasControl = Boolean(node.querySelector('input, button, textarea, select, summary, img'))
    const hasText = Boolean(node.textContent?.trim())
    const nextEmpty = !hasControl && !hasText
    setEmpty((current) => (current === nextEmpty ? current : nextEmpty))
  }, [children, id, open, store.state, tab])

  return (
    <div className="flex flex-col gap-4" hidden={box.hidden || empty} style={box.style}>
      <Collapsible
        title={TAB_SECTION_LABELS[tab][id] ?? id}
        badge={badge}
        open={open}
        onOpenChange={(next) => store.patch((current) => setSectionOpen(current, tab, id, next))}
      >
        <div ref={bodyRef}>
          <LayoutSectionScope>{children}</LayoutSectionScope>
        </div>
      </Collapsible>
    </div>
  )
}
