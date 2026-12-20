import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import { DiceSessionProvider } from '../components/DiceSession.tsx'
import { EQUIPMENT_CATALOG_ATTRIBUTION } from '../data/equipmentCatalog.ts'
import { RULESET_2014_5E } from '../types.ts'
import { createCharacter, emptyLibrary } from './characterLibrary.ts'
import { clearLibraryForTests, LIBRARY_STORAGE_KEY, saveLibrary } from './storage.ts'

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

async function openCharacterEquipment() {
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
}

async function typeSearch(value: string) {
  const input = document.querySelector('input[placeholder="Longsword, rope, thieves’ tools"]')
  expect(input).toBeInstanceOf(HTMLInputElement)
  await act(async () => {
    const field = input as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('equipment catalogue screen', () => {
  it('searches from the equipment section and adds a selected item', async () => {
    await openCharacterEquipment()
    expect(document.body.textContent).toContain('Find equipment')
    expect(document.body.textContent).not.toContain('Longsword')
    await typeSearch('longsword')
    const result = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Longsword'))
    await act(async () => {
      result?.click()
    })
    expect(document.body.textContent).toContain('1d8 slashing')
    await act(async () => {
      button('Add to inventory')?.click()
    })
    expect(document.body.textContent).toContain('Added Longsword')
    const saved = JSON.parse(localStorage.getItem(LIBRARY_STORAGE_KEY) ?? '{}') as {
      characters?: { state?: { equipment?: { name?: string; catalogId?: string }[] } }[]
    }
    expect(saved.characters?.[0]?.state?.equipment?.some((item) => item.name === 'Longsword' && item.catalogId)).toBe(true)
  })

  it('asks before adding the same catalogue item again and can record a custom item', async () => {
    await openCharacterEquipment()
    await typeSearch('rope, hempen')
    const result = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Rope, hempen'))
    await act(async () => {
      result?.click()
    })
    await act(async () => {
      button('Add to inventory')?.click()
    })
    await act(async () => {
      button('Add to inventory')?.click()
    })
    expect(document.body.textContent).toContain('already in this inventory')
    await act(async () => {
      button('Increase quantity')?.click()
    })
    const saved = JSON.parse(localStorage.getItem(LIBRARY_STORAGE_KEY) ?? '{}') as {
      characters?: { state?: { equipment?: { name?: string; quantity?: number }[] } }[]
    }
    expect(saved.characters?.[0]?.state?.equipment?.find((item) => item.name === 'Rope, hempen (50 feet)')?.quantity).toBe(2)

    await typeSearch('Moon spoon')
    expect(document.body.textContent).toContain('No catalogue item matches')
    await act(async () => {
      button('Enter “Moon spoon” manually')?.click()
    })
    expect(document.body.textContent).toContain('Custom item')
    const after = JSON.parse(localStorage.getItem(LIBRARY_STORAGE_KEY) ?? '{}') as {
      characters?: { state?: { equipment?: { name?: string; inventoryOrigin?: string; catalogId?: string }[] } }[]
    }
    const custom = after.characters?.[0]?.state?.equipment?.find((item) => item.name === 'Moon spoon')
    expect(custom?.inventoryOrigin).toBe('custom')
    expect(custom?.catalogId).toBeUndefined()
  })

  it('keeps the category filter when the search is cleared and shows armour names clearly', async () => {
    await openCharacterEquipment()
    const category = [...document.querySelectorAll('select')].find((item) =>
      [...item.options].some((option) => option.textContent === 'All categories'),
    )
    expect(category).toBeInstanceOf(HTMLSelectElement)
    await act(async () => {
      const field = category as HTMLSelectElement
      field.value = 'armor'
      field.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(document.body.textContent).toContain('Light Armour – Leather')
    expect(document.body.textContent).not.toContain('Leatherworker’s tools')
    await typeSearch('leather')
    expect(document.body.textContent).toContain('Light Armour – Leather')
    expect(document.body.textContent).toContain('Light Armour – Studded leather')
    expect(document.body.textContent).not.toContain('Leatherworker’s tools')
    await typeSearch('')
    expect((category as HTMLSelectElement).value).toBe('armor')
    expect(document.body.textContent).toContain('Light Armour – Leather')
  })

  it('shows the SRD attribution in Game Settings', async () => {
    await renderApp()
    const settings = document.querySelector('button[aria-label="Game Settings"]')
    await act(async () => {
      settings?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(document.body.textContent).toContain(EQUIPMENT_CATALOG_ATTRIBUTION)
  })
})
