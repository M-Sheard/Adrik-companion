import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import { DiceSessionProvider } from '../components/DiceSession.tsx'
import { useDiceSession } from '../components/useDiceSession.ts'
import { clearLibraryForTests } from './storage.ts'
import { emptyLibrary } from './characterLibrary.ts'
import { LIBRARY_STORAGE_KEY } from './storage.ts'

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

function diceButton(): HTMLButtonElement {
  const button = document.querySelector('button[aria-label="Dice"]')
  if (!(button instanceof HTMLButtonElement)) throw new Error('Dice button missing')
  return button
}

describe('dice entry point', () => {
  it('keeps the dice icon visible with no character and does not highlight without a request', async () => {
    localStorage.setItem(
      LIBRARY_STORAGE_KEY,
      JSON.stringify({ ...emptyLibrary(), revision: 0 }),
    )
    await renderApp()
    const button = diceButton()
    expect(button).toBeTruthy()
    expect(button.getAttribute('data-dice-pending')).toBe('false')
    await act(async () => {
      button.click()
    })
    expect(document.body.textContent).toContain('General dice')
    expect(document.body.textContent).toContain('No action has requested a roll')
  })

  it('explains a missing secure source and still accepts a physical result', async () => {
    const originalCrypto = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined })
    try {
      await renderApp()
      await act(async () => {
        diceButton().click()
      })
      const roll = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Roll 1d20')
      await act(async () => {
        roll?.click()
      })
      expect(document.body.textContent).toContain('Secure dice rolling is unavailable')
      expect(document.body.textContent).toContain('Enter the physical dice result instead')
      const physical = [...document.querySelectorAll('label')].find((label) =>
        label.textContent?.startsWith('Physical dice results'),
      )
      const physicalInput = physical?.querySelector('input')
      await act(async () => {
        if (!physicalInput) return
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
        setter?.call(physicalInput, '12')
        physicalInput.dispatchEvent(new Event('input', { bubbles: true }))
      })
      const usePhysical = [...document.querySelectorAll('button')].find(
        (button) => button.textContent === 'Use physical result',
      )
      await act(async () => {
        usePhysical?.click()
      })
      expect(document.body.textContent).toContain('12 = 12')
    } finally {
      Object.defineProperty(globalThis, 'crypto', { configurable: true, value: originalCrypto })
    }
  })

  it('highlights only after a request, shows the expression, and returns the result', async () => {
    await renderApp()
    expect(diceButton().getAttribute('data-dice-pending')).toBe('false')

    function Requester() {
      const dice = useDiceSession()
      return createElement(
        'button',
        {
          type: 'button',
          onClick: () =>
            dice.requestRoll(
              {
                requesterId: 'test-save',
                category: 'saving-throw',
                count: 1,
                sides: 20,
                modifier: 4,
                label: 'Wisdom save',
              },
              (result) => {
                document.body.dataset.lastTotal = String(result.total)
              },
            ),
        },
        'Request save',
      )
    }

    await act(async () => {
      root!.render(
        createElement(DiceSessionProvider, null, createElement(App), createElement(Requester)),
      )
    })
    await act(async () => {
      document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    const requestButton = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Request save')
    await act(async () => {
      requestButton?.click()
    })
    expect(diceButton().getAttribute('data-dice-pending')).toBe('true')
    expect(document.body.textContent).toContain('Wisdom save')
    expect(document.body.textContent).toContain('1d20')
    expect((document.querySelector('input[type="number"]') as HTMLInputElement | null)?.value).toBeDefined()
    const modifier = [...document.querySelectorAll('label')].find((label) => label.textContent?.startsWith('Modifier'))
    const modifierInput = modifier?.querySelector('input')
    expect(modifierInput?.value).toBe('4')

    const physical = [...document.querySelectorAll('label')].find((label) =>
      label.textContent?.startsWith('Physical dice results'),
    )
    const physicalInput = physical?.querySelector('input')
    await act(async () => {
      if (!physicalInput) return
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(physicalInput, '11')
      physicalInput.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const usePhysical = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Use physical result')
    await act(async () => {
      usePhysical?.click()
    })
    expect(document.body.dataset.lastTotal).toBe('15')
    expect(diceButton().getAttribute('data-dice-pending')).toBe('false')
  })

  it('cancels a request without rolling and will not reuse it', async () => {
    let rolls = 0
    function Requester() {
      const dice = useDiceSession()
      return createElement(
        'button',
        {
          type: 'button',
          onClick: () =>
            dice.requestRoll(
              {
                requesterId: 'cancel-me',
                category: 'ability-check',
                count: 1,
                sides: 20,
                modifier: 1,
                label: 'Strength check',
              },
              () => {
                rolls += 1
              },
            ),
        },
        'Request check',
      )
    }
    await act(async () => {
      root!.render(createElement(DiceSessionProvider, null, createElement(App), createElement(Requester)))
    })
    const requestButton = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Request check')
    await act(async () => {
      requestButton?.click()
    })
    expect(document.body.textContent).toContain('Strength check')
    const cancel = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Cancel requested roll')
    await act(async () => {
      cancel?.click()
    })
    expect(rolls).toBe(0)
    expect(diceButton().getAttribute('data-dice-pending')).toBe('false')
    expect(document.body.textContent).not.toContain('Cancel requested roll')
  })

  it('keeps two pending requests instead of replacing the first', async () => {
    function Requester() {
      const dice = useDiceSession()
      return createElement(
        'div',
        null,
        createElement(
          'button',
          {
            type: 'button',
            onClick: () =>
              dice.requestRoll({
                requesterId: 'one',
                category: 'attack',
                count: 1,
                sides: 20,
                modifier: 5,
                label: 'First attack',
              }),
          },
          'Request first',
        ),
        createElement(
          'button',
          {
            type: 'button',
            onClick: () =>
              dice.requestRoll({
                requesterId: 'two',
                category: 'skill-check',
                count: 1,
                sides: 20,
                modifier: 2,
                label: 'Second skill',
              }),
          },
          'Request second',
        ),
      )
    }
    await act(async () => {
      root!.render(createElement(DiceSessionProvider, null, createElement(App), createElement(Requester)))
    })
    const first = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Request first')
    const second = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Request second')
    await act(async () => {
      first?.click()
    })
    await act(async () => {
      second?.click()
    })
    expect(document.body.textContent).toContain('More than one roll is waiting')
    expect(document.body.textContent).toContain('First attack')
    expect(document.body.textContent).toContain('Second skill')
  })
})

describe('new character ruleset form', () => {
  it('opens on 2014 and can switch to 2024', async () => {
    await renderApp()
    const switcher = [...document.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Switch') || button.textContent?.includes('character list'),
    )
    await act(async () => {
      switcher?.click()
    })
    expect(document.body.textContent).toContain('New characters default to the 2014')
    const twentyFourteen = [...document.querySelectorAll('button')].find((button) => button.textContent === 'D&D 5e 2014')
    const twentyTwentyFour = [...document.querySelectorAll('button')].find((button) => button.textContent === 'D&D 5e 2024')
    expect(twentyFourteen?.className).toContain('bg-[#d4b45a]')
    await act(async () => {
      twentyTwentyFour?.click()
    })
    expect(twentyTwentyFour?.className).toContain('bg-[#d4b45a]')
  })

  it('returns to 2014 after the creation form resets', async () => {
    await renderApp()
    const switcher = [...document.querySelectorAll('button')].find(
      (button) => button.textContent?.includes('Switch') || button.textContent?.includes('character list'),
    )
    await act(async () => {
      switcher?.click()
    })
    const twentyTwentyFour = [...document.querySelectorAll('button')].find((button) => button.textContent === 'D&D 5e 2024')
    await act(async () => {
      twentyTwentyFour?.click()
    })
    const name = [...document.querySelectorAll('input')].find((input) => input.placeholder === 'Character name')
    await act(async () => {
      if (!name) return
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(name, 'Reset Check')
      name.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const selects = [...document.querySelectorAll('select')]
    await act(async () => {
      const race = selects[0]
      const klass = selects[1]
      if (race) {
        race.value = 'human'
        race.dispatchEvent(new Event('change', { bubbles: true }))
      }
      if (klass) {
        klass.value = 'custom'
        klass.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
    const customClass = [...document.querySelectorAll('input')].find((input) =>
      input.closest('label')?.textContent?.includes('Custom class'),
    )
    await act(async () => {
      if (!customClass) return
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(customClass, 'Wanderer')
      customClass.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const scoreInputs = [...document.querySelectorAll('input')].filter((input) =>
      ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'].some((label) =>
        input.closest('label')?.textContent?.includes(label),
      ),
    )
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      for (const input of scoreInputs) {
        setter?.call(input, '12')
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
    const create = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Create character')
    await act(async () => {
      create?.click()
    })
    const reopen = [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Switch'))
    await act(async () => {
      reopen?.click()
    })
    const twentyFourteen = [...document.querySelectorAll('button')].find((button) => button.textContent === 'D&D 5e 2014')
    expect(document.body.textContent).toContain('Reset Check')
    expect(twentyFourteen?.className).toContain('bg-[#d4b45a]')
  })
})
