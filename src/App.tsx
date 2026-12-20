import { useEffect, useRef, useState } from 'react'
import { useCharacter, type TabId } from './hooks/useCharacter.ts'
import { registerSW } from 'virtual:pwa-register'
import { isNativeApp, subscribeNativeBack, subscribeNativeKeyboard } from './platform/nativeShell.ts'
import { CombatScreen } from './screens/CombatScreen.tsx'
import { SpellsScreen } from './screens/SpellsScreen.tsx'
import { FeaturesScreen } from './screens/FeaturesScreen.tsx'
import { CharacterScreen } from './screens/CharacterScreen.tsx'
import { JournalScreen } from './screens/JournalScreen.tsx'
import { CharactersScreen } from './screens/CharactersScreen.tsx'
import { GameSettings } from './components/GameSettings.tsx'
import { DiceOverlay } from './components/DiceRoller.tsx'
import { useDiceSession } from './components/useDiceSession.ts'
import { BigButton } from './components/ui.tsx'

const TABS: { id: TabId; label: string }[] = [
  { id: 'combat', label: 'Combat' },
  { id: 'spells', label: 'Spells' },
  { id: 'features', label: 'Features' },
  { id: 'journal', label: 'Journal' },
  { id: 'character', label: 'Character' },
]

function formatSaved(store: {
  savedAt: string | null
  saveError: string | null
  persistStatus: string
  dirty: boolean
}): string {
  if (store.saveError) return store.saveError
  if (store.persistStatus === 'saving') return 'Saving…'
  if (store.dirty) return 'Not saved'
  if (!store.savedAt) return 'Not saved yet'
  const date = new Date(store.savedAt)
  if (Number.isNaN(date.getTime())) return 'Saved'
  return `Saved ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
}

let applyPendingUpdate: ((reloadPage?: boolean) => Promise<void>) | null = null

export default function App() {
  const store = useCharacter()
  const dice = useDiceSession()
  const [tab, setTab] = useState<TabId>('combat')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  const listOpen = pickerOpen || !store.hasActive
  const characterName = store.hasActive ? store.state.identity.name : 'No character'

  const pickerOpenRef = useRef(pickerOpen)
  const settingsOpenRef = useRef(settingsOpen)
  const tabRef = useRef(tab)
  const listOpenRef = useRef(listOpen)
  const hasActiveRef = useRef(store.hasActive)
  const diceOpenRef = useRef(dice.open)
  const closeDiceRef = useRef(dice.closeRoller)

  useEffect(() => {
    pickerOpenRef.current = pickerOpen
    settingsOpenRef.current = settingsOpen
    tabRef.current = tab
    listOpenRef.current = listOpen
    hasActiveRef.current = store.hasActive
    diceOpenRef.current = dice.open
    closeDiceRef.current = dice.closeRoller
  }, [dice.closeRoller, dice.open, listOpen, pickerOpen, settingsOpen, store.hasActive, tab])

  useEffect(() => {
    if (isNativeApp()) return
    applyPendingUpdate = registerSW({
      immediate: true,
      onNeedRefresh() {
        setUpdateReady(true)
      },
    })
  }, [])

  useEffect(() => {
    return subscribeNativeKeyboard()
  }, [])

  useEffect(() => {
    return subscribeNativeBack(() => {
      if (diceOpenRef.current) {
        closeDiceRef.current()
        return true
      }
      if (settingsOpenRef.current) {
        setSettingsOpen(false)
        return true
      }
      if (pickerOpenRef.current && hasActiveRef.current) {
        setPickerOpen(false)
        return true
      }
      if (hasActiveRef.current && !listOpenRef.current && tabRef.current !== 'combat') {
        setTab('combat')
        return true
      }
      return false
    })
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [store.activeCharacterId, listOpen, settingsOpen, tab])

  if (!store.storageReady && !store.storageUnavailable) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-5xl items-center justify-center px-6">
        <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-6 text-center">
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--gold)]">Adrik Companion</p>
          <h1 className="mt-3 text-2xl">Opening character storage</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Character sheets stay on this device. The library is not opened for editing until storage has finished
            loading.
          </p>
        </div>
      </div>
    )
  }

  if (store.storageUnavailable) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-5xl items-center justify-center px-6">
        <div className="w-full max-w-md rounded-2xl border border-[#c44532] bg-[#2a1614] p-6">
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--gold)]">Adrik Companion</p>
          <h1 className="mt-3 text-2xl">Character storage could not be opened</h1>
          <p className="mt-2 text-sm">
            {store.saveError ??
              store.loadErrors[0] ??
              'The on-device library could not be read. Nothing has been replaced with an empty library.'}
          </p>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Existing characters have not been deleted. Retry after the device is available, or export a backup once
            storage can be opened.
          </p>
          {store.loadErrors.length > 1 ? (
            <ul className="mt-3 list-disc pl-5 text-sm">
              {store.loadErrors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4">
            <BigButton onClick={() => void store.retryStorage()}>Retry opening storage</BigButton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl">
      <nav className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col gap-1 border-r border-[var(--line)] bg-[var(--bg-2)] p-3 md:flex">
        <p className="px-2 pb-1 text-xs uppercase tracking-[0.2em] text-[var(--gold)]">Adrik Companion</p>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="mb-2 rounded-xl px-2 py-2 text-left text-sm font-semibold text-[var(--ink)]"
        >
          {characterName}
          <span className="mt-0.5 block text-xs font-normal text-[var(--muted)]">Switch character</span>
        </button>
        {TABS.map((item) => (
          <NavButton
            key={item.id}
            active={!listOpen && !settingsOpen && tab === item.id}
            onClick={() => {
              if (!store.hasActive) {
                setPickerOpen(true)
                return
              }
              setSettingsOpen(false)
              setPickerOpen(false)
              setTab(item.id)
            }}
            label={item.label}
          />
        ))}
        <p className="mt-auto px-2 text-xs text-[var(--muted)]">{formatSaved(store)}</p>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-3 py-3 min-[360px]:gap-3 min-[360px]:px-4 md:px-6">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs uppercase tracking-[0.18em] text-[var(--gold)]">Adrik Companion</p>
            <button
              type="button"
              aria-label={listOpen ? 'Close character list' : `${characterName} · Switch`}
              title={listOpen ? 'Close character list' : `${characterName} · Switch`}
              onClick={() => setPickerOpen((open) => !open)}
              className="mt-1 flex min-h-11 w-full max-w-full items-center overflow-hidden rounded-xl bg-[#2a231c] px-3 text-left text-sm font-semibold text-[var(--ink)]"
            >
              <span className="block min-w-0 truncate whitespace-nowrap">
                {listOpen ? 'Close character list' : `${characterName} · Switch`}
              </span>
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <p className="hidden text-xs text-[var(--muted)] min-[384px]:block">{formatSaved(store)}</p>
            <button
              type="button"
              aria-label="Dice"
              title="Dice"
              data-dice-pending={dice.highlighted ? 'true' : 'false'}
              onClick={() => dice.openRoller()}
              className={`flex h-11 w-11 items-center justify-center rounded-xl border text-lg ${
                dice.highlighted
                  ? 'border-[#e07a32] bg-[#e07a32] text-[#1a120c]'
                  : 'border-[var(--line)] bg-[#2a231c] text-[var(--ink)]'
              }`}
            >
              <span aria-hidden="true">⚄</span>
            </button>
            <button
              type="button"
              aria-label="Game Settings"
              title="Game Settings"
              onClick={() => {
                setPickerOpen(false)
                setSettingsOpen((open) => !open)
              }}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line)] bg-[#2a231c] text-lg text-[var(--ink)]"
            >
              <span aria-hidden="true">⚙</span>
            </button>
          </div>
        </div>

        {updateReady ? (
          <div className="m-4 rounded-xl border border-[#a07d2c] bg-[#2a231c] p-4 text-sm">
            <p>A new version is available. Apply it when this session is at a safe pause. Character data stays on this device.</p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <BigButton
                onClick={() => {
                  void applyPendingUpdate?.(true)
                  setUpdateReady(false)
                }}
              >
                Update now
              </BigButton>
              <BigButton tone="ink" onClick={() => setUpdateReady(false)}>
                Keep this version
              </BigButton>
            </div>
          </div>
        ) : null}

        {store.storageConflict ? (
          <div className="m-4 rounded-xl border border-[#a07d2c] bg-[#2a231c] p-4 text-sm">
            <p>{store.storageConflict}</p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <BigButton onClick={() => void store.retrySave()}>Retry save</BigButton>
              <BigButton tone="ink" onClick={() => void store.reloadStoredLibrary()}>
                Load the version stored on this device
              </BigButton>
            </div>
          </div>
        ) : null}

        {store.saveError && !store.storageConflict ? (
          <div className="m-4 rounded-xl border border-[#c44532] bg-[#2a1614] p-4 text-sm">
            <p>{store.saveError}</p>
            <p className="mt-2 panel-muted">
              Your latest edits are still on screen. They have not been written. Export a backup before retrying if this
              device is low on space.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <BigButton onClick={() => void store.retrySave()}>Retry save</BigButton>
            </div>
          </div>
        ) : null}

        {store.corrupt ? (
          <div className="m-4 rounded-xl border border-[#c44532] bg-[#2a1614] p-4 text-sm">
            <p>
              The saved library on this device could not be read. Nothing has been overwritten yet. Export the unreadable
              file before replacing it. The app will not invent a character for you.
            </p>
            {store.recoveredFrom === 'none' ? (
              <p className="mt-2">
                No last-good copy was found. Starting empty will not happen unless you choose that after exporting.
              </p>
            ) : (
              <p className="mt-2">A recoverable copy was loaded in memory. Saving it will replace the unreadable file.</p>
            )}
            {store.loadErrors.length ? (
              <ul className="mt-2 list-disc pl-5">
                {store.loadErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            ) : null}
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <BigButton
                tone="ink"
                onClick={() => {
                  const raw = store.exportCorruptRaw()
                  if (!raw) return
                  const blob = new Blob([raw], { type: 'application/json' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'adrik-companion-unreadable-save.json'
                  a.click()
                  URL.revokeObjectURL(url)
                }}
              >
                Export unreadable file
              </BigButton>
              {store.recoveredFrom === 'none' ? (
                <BigButton tone="danger" onClick={store.startEmptyAfterCorrupt}>
                  Discard unreadable save and start empty
                </BigButton>
              ) : (
                <BigButton onClick={store.dismissCorrupt}>Keep this recovered library and save</BigButton>
              )}
              {store.hasActive ? (
                <BigButton tone="danger" onClick={store.keepCorruptDefault}>
                  Replace the open sheet with a blank character
                </BigButton>
              ) : null}
            </div>
          </div>
        ) : null}

        <main className="flex-1 px-4 pb-28 pt-4 md:px-6 md:pb-8">
          {settingsOpen ? (
            <GameSettings store={store} onClose={() => setSettingsOpen(false)} />
          ) : listOpen ? (
            <CharactersScreen store={store} onOpen={() => setPickerOpen(false)} />
          ) : (
            <>
              {tab === 'combat' ? <CombatScreen store={store} /> : null}
              {tab === 'spells' ? <SpellsScreen store={store} /> : null}
              {tab === 'features' ? <FeaturesScreen store={store} /> : null}
              {tab === 'journal' ? <JournalScreen store={store} /> : null}
              {tab === 'character' ? (
                <CharacterScreen
                  store={store}
                  onOpenFeatures={() => setTab('features')}
                  onOpenSpells={() => setTab('spells')}
                />
              ) : null}
            </>
          )}
        </main>

        <nav
          data-bottom-nav="true"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-0 border-t border-[var(--line)] bg-[#1a1612]/95 px-0.5 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur md:hidden"
        >
          {TABS.map((item) => (
            <NavButton
              key={item.id}
              active={!listOpen && !settingsOpen && tab === item.id}
            onClick={() => {
              if (!store.hasActive) {
                setPickerOpen(true)
                return
              }
              setSettingsOpen(false)
              setPickerOpen(false)
              setTab(item.id)
            }}
              label={item.label}
            />
          ))}
        </nav>
      </div>
      <DiceOverlay store={store.hasActive ? store : null} />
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
      className={`nav-btn whitespace-nowrap rounded-xl px-0 text-xs font-semibold ${
        active ? 'bg-[#d4b45a] text-[#24190f]' : 'text-[var(--muted)]'
      }`}
    >
      {label}
    </button>
  )
}
