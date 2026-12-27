import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CreationStartingEquipment, type StartingEquipmentDraft } from '../components/CreationStartingEquipment.tsx'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E } from '../types.ts'

let root: Root | null = null
let host: HTMLDivElement | null = null

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
})

function button(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)
  if (!found) throw new Error(`Button not found: ${label}`)
  return found
}

describe('2014 starting equipment screen', () => {
  it('rejects an invalid wealth roll and applies background gear plus class wealth without class equipment', async () => {
    const state = createBlankCharacter({
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    state.originSelections = { raceId: 'human', backgroundId: 'sage' }
    const applied: { current: StartingEquipmentDraft | null } = { current: null }
    const onDirty = vi.fn()

    await act(async () => {
      root!.render(createElement(CreationStartingEquipment, {
        state,
        reviewRequired: false,
        onApply: (draft: StartingEquipmentDraft) => { applied.current = draft },
        onDirty,
      }))
    })

    const mode = document.querySelector('select')
    expect(mode).toBeInstanceOf(HTMLSelectElement)
    await act(async () => {
      ;(mode as HTMLSelectElement).value = 'wealth'
      mode!.dispatchEvent(new Event('change', { bubbles: true }))
    })

    const roll = document.querySelector('input[type="number"]')
    expect(roll).toBeInstanceOf(HTMLInputElement)
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(roll, '49')
      roll!.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => button('Apply starting equipment').click())
    expect(applied.current).toBeNull()
    expect(document.body.textContent).toContain('5d4')

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(roll, '200')
      roll!.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => button('Apply starting equipment').click())

    expect(applied.current).not.toBeNull()
    const draft = applied.current!
    expect(draft.startingGold).toBe(210)
    expect(draft.equipment.some((item) => item.name === 'Quill')).toBe(true)
    expect(draft.equipment.some((item) => item.name === 'Chain mail')).toBe(false)
    expect(draft.equipment.some((item) => item.name === 'Shield')).toBe(false)
    expect(draft.notes).toContain('Class starting wealth rolled: 200 gp.')
  })
})
