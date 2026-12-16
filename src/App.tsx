import { useState } from 'react'
import { useCharacter, type TabId } from './hooks/useCharacter.ts'
import { CombatScreen } from './screens/CombatScreen.tsx'
import { SpellsScreen } from './screens/SpellsScreen.tsx'
import { FeaturesScreen } from './screens/FeaturesScreen.tsx'
import { CharacterScreen } from './screens/CharacterScreen.tsx'
import { JournalScreen } from './screens/JournalScreen.tsx'
import { BigButton } from './components/ui.tsx'

const TABS: { id: TabId; label: string }[] = [
  { id: 'combat', label: 'Combat' },
  { id: 'spells', label: 'Spells' },
  { id: 'features', label: 'Features' },
  { id: 'journal', label: 'Journal' },
  { id: 'character', label: 'Character' },
]

function formatSaved(savedAt: string | null): string {
  if (!savedAt) return 'Not saved yet'
  const date = new Date(savedAt)
  if (Number.isNaN(date.getTime())) return 'Saved'
  return `Saved ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
}

export default function App() {
  const store = useCharacter()
  const [tab, setTab] = useState<TabId>('combat')

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl">
      <nav className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col gap-1 border-r border-[var(--line)] bg-[var(--bg-2)] p-3 md:flex">
        <p className="px-2 pb-3 text-xs uppercase tracking-[0.2em] text-[var(--gold)]">Adrik Companion</p>
        {TABS.map((item) => (
          <NavButton key={item.id} active={tab === item.id} onClick={() => setTab(item.id)} label={item.label} />
        ))}
        <p className="mt-auto px-2 text-xs text-[var(--muted)]">{formatSaved(store.savedAt)}</p>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3 md:px-6">
          <p className="text-sm text-[var(--gold)]">Adrik Companion</p>
          <p className="text-xs text-[var(--muted)]">
            {store.saveError ?? formatSaved(store.savedAt)}
          </p>
        </div>

        {store.corrupt ? (
          <div className="m-4 rounded-xl border border-[#c44532] bg-[#2a1614] p-4 text-sm">
            <p>The saved file on this device could not be read. Adrik’s default sheet is shown. Nothing has been overwritten yet.</p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <BigButton onClick={store.keepCorruptDefault}>Use default Adrik and save</BigButton>
              <BigButton tone="ink" onClick={store.dismissCorrupt}>
                Keep this sheet and save over the broken data
              </BigButton>
            </div>
          </div>
        ) : null}

        <main className="flex-1 px-4 pb-28 pt-4 md:px-6 md:pb-8">
          {tab === 'combat' ? <CombatScreen store={store} /> : null}
          {tab === 'spells' ? <SpellsScreen store={store} /> : null}
          {tab === 'features' ? <FeaturesScreen store={store} /> : null}
          {tab === 'journal' ? <JournalScreen store={store} /> : null}
          {tab === 'character' ? <CharacterScreen store={store} /> : null}
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-0.5 border-t border-[var(--line)] bg-[#1a1612]/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur md:hidden">
          {TABS.map((item) => (
            <NavButton key={item.id} active={tab === item.id} onClick={() => setTab(item.id)} label={item.label} />
          ))}
        </nav>
      </div>
    </div>
  )
}

function NavButton({
  active,
  onClick,
  label,
}: {
  active: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`nav-btn rounded-xl px-1 text-xs font-semibold sm:text-sm ${
        active ? 'bg-[#d4b45a] text-[#24190f]' : 'text-[var(--muted)]'
      }`}
    >
      {label}
    </button>
  )
}
