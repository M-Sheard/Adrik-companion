import type { CharacterStore } from '../hooks/useCharacter.ts'
import { layoutCustomisationEnabled, layoutEditorVisible } from '../logic/sheetLayout.ts'
import { SheetCustomiser } from './SheetCustomiser.tsx'
import { BigButton, Panel } from './ui.tsx'

export function GameSettings({ store, onClose }: { store: CharacterStore; onClose: () => void }) {
  const enabled = layoutCustomisationEnabled(store.library)
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl">Game Settings</h1>
        <p className="text-[var(--muted)]">These settings change presentation only. They do not change game rules.</p>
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
      {layoutEditorVisible(enabled) && store.hasActive ? (
        <Panel>
          <SheetCustomiser store={store} />
        </Panel>
      ) : null}
      {layoutEditorVisible(enabled) && !store.hasActive ? (
        <p className="text-sm panel-muted">Open a character to customise that character’s tab layouts.</p>
      ) : null}
      <BigButton tone="ink" onClick={onClose}>
        Close Game Settings
      </BigButton>
    </div>
  )
}
