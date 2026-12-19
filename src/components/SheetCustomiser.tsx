import { useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  moveSheetSection,
  resetCharacterSheetLayout,
  resolveSheetLayout,
  setSheetSectionHidden,
  SHEET_SECTION_LABELS,
} from '../logic/sheetLayout.ts'
import type { SheetLayout } from '../types.ts'
import { BigButton, Panel } from './ui.tsx'

export function SheetCustomiser({
  store,
  open,
  onClose,
}: {
  store: CharacterStore
  open: boolean
  onClose: () => void
}) {
  const [confirmCharacter, setConfirmCharacter] = useState(false)
  const [confirmGlobal, setConfirmGlobal] = useState(false)
  const [editingGlobal, setEditingGlobal] = useState(false)
  if (!open) return null

  const characterLayout = resolveSheetLayout(store.state.sheetLayout)
  const globalLayout = resolveSheetLayout(store.library.sheetLayoutDefaults)
  const layout = editingGlobal ? globalLayout : characterLayout

  function save(next: SheetLayout) {
    if (editingGlobal) {
      store.setGlobalSheetLayout(next)
      return
    }
    store.patch((current) => ({ ...current, sheetLayout: next }), true)
  }

  return (
    <Panel>
      <h2 className="text-2xl">Customise sheet</h2>
      <p className="text-sm panel-muted">
        Move sections and hide the ones you do not use. This changes the layout only. Collapse and expand stay on the
        sheet itself.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <BigButton tone={editingGlobal ? 'ink' : 'gold'} onClick={() => setEditingGlobal(false)}>
          This character
        </BigButton>
        <BigButton tone={editingGlobal ? 'gold' : 'ink'} onClick={() => setEditingGlobal(true)}>
          New character defaults
        </BigButton>
      </div>
      <p className="mt-2 text-sm panel-muted">
        {editingGlobal
          ? 'These defaults are copied only when a new character is created. Existing sheets stay as they are.'
          : 'This arrangement belongs to the current character.'}
      </p>
      <ul className="mt-3 space-y-2">
        {layout.order.map((id, index) => {
          const hidden = layout.hidden.includes(id)
          return (
            <li key={id} className="rounded-lg border border-[#c9b17a] p-2">
              <p className="font-semibold">
                {SHEET_SECTION_LABELS[id]}
                {hidden ? ' · hidden' : ''}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <BigButton tone="ink" disabled={index === 0} onClick={() => save(moveSheetSection(layout, id, -1))}>
                  Up
                </BigButton>
                <BigButton
                  tone="ink"
                  disabled={index === layout.order.length - 1}
                  onClick={() => save(moveSheetSection(layout, id, 1))}
                >
                  Down
                </BigButton>
                <BigButton tone={hidden ? 'ok' : 'ember'} onClick={() => save(setSheetSectionHidden(layout, id, !hidden))}>
                  {hidden ? 'Show' : 'Hide'}
                </BigButton>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 space-y-2">
        {editingGlobal ? (
          confirmGlobal ? (
            <>
              <p className="text-sm">Reset new-character defaults to the original section order?</p>
              <BigButton
                tone="danger"
                onClick={() => {
                  store.setGlobalSheetLayout(undefined)
                  setConfirmGlobal(false)
                }}
              >
                Confirm reset defaults
              </BigButton>
              <BigButton tone="ink" onClick={() => setConfirmGlobal(false)}>
                Keep defaults
              </BigButton>
            </>
          ) : (
            <BigButton tone="ember" onClick={() => setConfirmGlobal(true)}>
              Reset global defaults
            </BigButton>
          )
        ) : confirmCharacter ? (
          <>
            <p className="text-sm">Reset this character’s sheet layout? The current arrangement will be discarded.</p>
            <BigButton
              tone="danger"
              onClick={() => {
                store.patch((current) => resetCharacterSheetLayout(current), true)
                setConfirmCharacter(false)
              }}
            >
              Confirm reset this sheet
            </BigButton>
            <BigButton tone="ink" onClick={() => setConfirmCharacter(false)}>
              Keep this layout
            </BigButton>
          </>
        ) : (
          <BigButton tone="ember" onClick={() => setConfirmCharacter(true)}>
            Reset this character’s layout
          </BigButton>
        )}
        <BigButton tone="ink" onClick={onClose}>
          Done
        </BigButton>
      </div>
    </Panel>
  )
}
