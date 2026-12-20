import { useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import {
  LAYOUT_TAB_LABELS,
  TAB_SECTION_LABELS,
  applyTabLayout,
  libraryTabDefaults,
  moveTabSection,
  resetCharacterTabLayout,
  resolveCharacterTabLayout,
  resolveTabLayout,
  setTabSectionHidden,
} from '../logic/sheetLayout.ts'
import { LAYOUT_TAB_IDS, type LayoutTabId, type TabLayout } from '../types.ts'
import { BigButton } from './ui.tsx'

export function SheetCustomiser({ store }: { store: CharacterStore }) {
  const [tab, setTab] = useState<LayoutTabId>('combat')
  const [confirmTab, setConfirmTab] = useState(false)
  const [confirmGlobal, setConfirmGlobal] = useState(false)
  const [editingGlobal, setEditingGlobal] = useState(false)

  const characterLayout = resolveCharacterTabLayout(store.state, tab)
  const globalLayout = resolveTabLayout(tab, libraryTabDefaults(store.library)[tab])
  const layout = editingGlobal ? globalLayout : characterLayout

  function save(next: TabLayout) {
    if (editingGlobal) {
      store.setGlobalTabLayout(tab, next)
      return
    }
    store.patch((current) => applyTabLayout(current, tab, next), true)
  }

  return (
    <div>
      <h3 className="text-xl">Customise tab layout</h3>
      <p className="text-sm panel-muted">
        Move sections and hide the ones you do not use. This changes the layout only. Collapse and expand stay on the
        tab itself. Changing one tab does not change another tab.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {LAYOUT_TAB_IDS.map((id) => (
          <BigButton
            key={id}
            tone={tab === id ? 'gold' : 'ink'}
            onClick={() => {
              setTab(id)
              setConfirmTab(false)
              setConfirmGlobal(false)
            }}
          >
            {LAYOUT_TAB_LABELS[id]}
          </BigButton>
        ))}
      </div>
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
          ? `These ${LAYOUT_TAB_LABELS[tab]} defaults are copied only when a new character is created. Existing sheets stay as they are.`
          : `This ${LAYOUT_TAB_LABELS[tab]} arrangement belongs to the current character.`}
      </p>
      <ul className="mt-3 space-y-2">
        {layout.order.map((id, index) => {
          const hidden = layout.hidden.includes(id)
          return (
            <li key={id} className="rounded-lg border border-[#c9b17a] p-2">
              <p className="font-semibold">
                {TAB_SECTION_LABELS[tab][id] ?? id}
                {hidden ? ' · hidden' : ''}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <BigButton tone="ink" disabled={index === 0} onClick={() => save(moveTabSection(tab, layout, id, -1))}>
                  Up
                </BigButton>
                <BigButton
                  tone="ink"
                  disabled={index === layout.order.length - 1}
                  onClick={() => save(moveTabSection(tab, layout, id, 1))}
                >
                  Down
                </BigButton>
                <BigButton
                  tone={hidden ? 'ok' : 'ember'}
                  onClick={() => save(setTabSectionHidden(tab, layout, id, !hidden))}
                >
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
              <p className="text-sm">Reset the {LAYOUT_TAB_LABELS[tab]} defaults to the original section order?</p>
              <BigButton
                tone="danger"
                onClick={() => {
                  store.resetGlobalTabLayouts(tab)
                  setConfirmGlobal(false)
                }}
              >
                Confirm reset {LAYOUT_TAB_LABELS[tab]} defaults
              </BigButton>
              <BigButton tone="ink" onClick={() => setConfirmGlobal(false)}>
                Keep defaults
              </BigButton>
            </>
          ) : (
            <>
              <BigButton tone="ember" onClick={() => setConfirmGlobal(true)}>
                Reset this tab’s defaults
              </BigButton>
              <BigButton
                tone="ink"
                onClick={() => {
                  store.resetGlobalTabLayouts()
                }}
              >
                Reset global defaults
              </BigButton>
            </>
          )
        ) : confirmTab ? (
          <>
            <p className="text-sm">
              Reset this character’s {LAYOUT_TAB_LABELS[tab]} layout? The other tabs stay as they are.
            </p>
            <BigButton
              tone="danger"
              onClick={() => {
                store.patch((current) => resetCharacterTabLayout(current, tab), true)
                setConfirmTab(false)
              }}
            >
              Confirm reset this tab
            </BigButton>
            <BigButton tone="ink" onClick={() => setConfirmTab(false)}>
              Keep this layout
            </BigButton>
          </>
        ) : (
          <BigButton tone="ember" onClick={() => setConfirmTab(true)}>
            Reset this character’s {LAYOUT_TAB_LABELS[tab]} layout
          </BigButton>
        )}
      </div>
    </div>
  )
}
