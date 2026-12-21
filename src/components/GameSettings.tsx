import { useRef, useState } from 'react'
import type { CharacterStore } from '../hooks/useCharacter.ts'
import { characterFileName } from '../logic/characterLibrary.ts'
import { EQUIPMENT_CATALOG_ATTRIBUTION } from '../data/equipmentCatalog.ts'
import { layoutCustomisationEnabled, layoutEditorVisible } from '../logic/sheetLayout.ts'
import { SheetCustomiser } from './SheetCustomiser.tsx'
import { BigButton, Panel } from './ui.tsx'
import { FeedbackForm } from './FeedbackForm.tsx'

export function GameSettings({ store, onClose }: { store: CharacterStore; onClose: () => void }) {
  const enabled = layoutCustomisationEnabled(store.library)
  const fileRef = useRef<HTMLInputElement>(null)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const [confirmImport, setConfirmImport] = useState<string | null>(null)

  function downloadBackup() {
    if (!store.hasActive) return
    const blob = new Blob([store.exportText()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = characterFileName(store.state)
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl">Game Settings</h1>
        <p className="text-[var(--muted)]">
          Layout settings change presentation only. Character backup uses the same JSON files as before.
        </p>
      </header>
      <Panel>
        <label className="flex min-h-12 items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => store.setLayoutCustomisationEnabled(event.target.checked)}
          />
          Enable layout customisation
        </label>
        <p className="mt-2 text-sm panel-muted">
          Off by default. Turning this off hides the layout controls and keeps every saved layout.
        </p>
      </Panel>
      <FeedbackForm />
      {layoutEditorVisible(enabled) && store.hasActive ? (
        <Panel>
          <SheetCustomiser store={store} />
        </Panel>
      ) : null}
      {layoutEditorVisible(enabled) && !store.hasActive ? (
        <p className="text-sm panel-muted">Open a character to customise that character’s tab layouts.</p>
      ) : null}
      <Panel>
        <h2 className="text-2xl">Backup</h2>
        <p className="text-sm">
          Changes save automatically on this phone. Export a JSON file if you change devices or reinstall.
        </p>
        {store.hasActive ? null : (
          <p className="mt-2 text-sm panel-muted">Open a character to export or replace that character’s backup.</p>
        )}
        <div className="mt-3 grid gap-2">
          <BigButton disabled={!store.hasActive} onClick={downloadBackup}>
            Export backup
          </BigButton>
          <BigButton tone="ink" disabled={!store.hasActive} onClick={() => fileRef.current?.click()}>
            Import backup
          </BigButton>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              const text = await file.text()
              setConfirmImport(text)
            }}
          />
          {confirmImport && store.hasActive ? (
            <div className="rounded-lg border border-[#c44532] p-3 text-sm">
              <p>
                Replace {store.state.identity.name}’s current saved data with this backup? Other characters on this
                device are not changed. This cannot be undone except by importing again.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <BigButton
                  tone="danger"
                  onClick={() => {
                    const result = store.importBackup(confirmImport)
                    setConfirmImport(null)
                    setImportMessage(result.ok ? 'Backup restored.' : result.errors.join(' '))
                  }}
                >
                  Replace data
                </BigButton>
                <BigButton tone="ink" onClick={() => setConfirmImport(null)}>
                  Cancel
                </BigButton>
              </div>
            </div>
          ) : null}
          {importMessage ? <p className="text-sm">{importMessage}</p> : null}
        </div>
      </Panel>
      <Panel>
        <h2 className="text-2xl">Legal</h2>
        <p className="text-sm">{EQUIPMENT_CATALOG_ATTRIBUTION}</p>
        <p className="mt-2 text-sm panel-muted">
          Equipment catalogue entries are taken from SRD 5.1 and used under CC BY 4.0. Descriptions are condensed from
          that source. Material that is not in SRD 5.1 is not included.
        </p>
      </Panel>
      <BigButton tone="ink" onClick={onClose}>
        Close Game Settings
      </BigButton>
    </div>
  )
}
