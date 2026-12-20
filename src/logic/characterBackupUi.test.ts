import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import { DiceSessionProvider } from '../components/DiceSession.tsx'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E } from '../types.ts'
import { createCharacter, emptyLibrary } from './characterLibrary.ts'
import { clearLibraryForTests, LIBRARY_STORAGE_KEY, saveLibrary, exportBackup } from './storage.ts'
import { inspectBackupText } from './backup.ts'

vi.mock('virtual:pwa-register', () => ({
  registerSW: () => async () => undefined,
}))

let root: Root | null = null
let host: HTMLDivElement | null = null

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  clearLibraryForTests()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  host?.remove()
  root = null
  host = null
  clearLibraryForTests()
})

async function renderApp() {
  await act(async () => {
    root!.render(createElement(DiceSessionProvider, null, createElement(App)))
  })
}

function button(label: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find((item) => item.textContent === label)
}

async function openSettings() {
  const settings = document.querySelector('button[aria-label="Game Settings"]')
  await act(async () => {
    settings?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

describe('character backup location', () => {
  it('shows backup controls in Game Settings when no character is open', async () => {
    await renderApp()
    await openSettings()
    expect(document.body.textContent).toContain('Game Settings')
    expect(document.body.textContent).toContain('Open a character to export or replace that character’s backup.')
    expect(button('Export backup')?.disabled).toBe(true)
    expect(button('Import backup')?.disabled).toBe(true)
  })

  it('keeps backup controls off the Character screen and restores a character backup from Game Settings', async () => {
    const sheet = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    sheet.identity.notes = 'before import'
    const created = createCharacter(emptyLibrary(), {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    saveLibrary(created.library)
    await renderApp()

    const characterTab = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Character')
    await act(async () => {
      characterTab?.click()
    })
    expect(document.body.textContent).toContain('Bram')
    expect(button('Export backup')).toBeUndefined()
    expect(button('Import backup')).toBeUndefined()

    await openSettings()
    expect(button('Export backup')?.disabled).toBe(false)

    const restored = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    restored.maxHp = 17
    restored.currentHp = 17
    const backupText = exportBackup(restored, '2026-12-20T00:00:00.000Z', RULESET_2014_5E)
    expect(inspectBackupText(backupText).kind).toBe('character')

    const input = document.querySelector('input[type="file"]')
    expect(input).toBeInstanceOf(HTMLInputElement)
    const file = new File([backupText], 'bram.json', { type: 'application/json' })
    await act(async () => {
      Object.defineProperty(input, 'files', { configurable: true, value: [file] })
      input?.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(document.body.textContent).toContain('Replace Bram’s current saved data with this backup?')
    await act(async () => {
      button('Replace data')?.click()
    })
    expect(document.body.textContent).toContain('Backup restored.')
    const saved = JSON.parse(localStorage.getItem(LIBRARY_STORAGE_KEY) ?? '{}') as {
      characters?: { state?: { maxHp?: number } }[]
    }
    expect(saved.characters?.[0]?.state?.maxHp).toBe(17)

    const bad = new File(['{not json'], 'bad.json', { type: 'application/json' })
    await act(async () => {
      Object.defineProperty(input, 'files', { configurable: true, value: [bad] })
      input?.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await act(async () => {
      button('Replace data')?.click()
    })
    expect(document.body.textContent).toContain('That file is not valid JSON.')
  })

  it('exports the open character backup from Game Settings', async () => {
    const created = createCharacter(emptyLibrary(), {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    saveLibrary(created.library)
    const clicks: string[] = []
    const createObjectURL = vi.fn(() => 'blob:backup')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    const originalClick = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function click() {
      clicks.push(this.download)
    }
    try {
      await renderApp()
      await openSettings()
      await act(async () => {
        button('Export backup')?.click()
      })
      expect(createObjectURL).toHaveBeenCalled()
      expect(clicks).toEqual(['bram.json'])
    } finally {
      HTMLAnchorElement.prototype.click = originalClick
    }
  })
})
