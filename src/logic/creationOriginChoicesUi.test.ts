import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CreationOriginChoices } from '../components/CreationOriginChoices.tsx'
import { createBlankCharacter } from '../data/defaults.ts'
import { RULESET_2014_5E, type CharacterState } from '../types.ts'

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

function selectByValue(select: HTMLSelectElement, values: string[]) {
  for (const option of [...select.options]) option.selected = values.includes(option.value)
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

function button(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)
  if (!found) throw new Error(`Button not found: ${label}`)
  return found
}

describe('2014 character creation origin screen', () => {
  it('replaces race and background selections without retaining stale bonuses, skills or languages', async () => {
    const initial = createBlankCharacter({
      name: 'Bram',
      race: 'Hill Dwarf',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    const applied: { current: CharacterState | null } = { current: null }
    const onDirty = vi.fn()

    const render = (state: CharacterState, raceId: string) => root!.render(createElement(CreationOriginChoices, {
      state,
      raceId,
      ruleset: RULESET_2014_5E,
      reviewRequired: false,
      onApply: (next: CharacterState) => { applied.current = next },
      onDirty,
    }))

    await act(async () => render(initial, 'hill-dwarf'))

    const selects = [...document.querySelectorAll('select')]
    expect(selects.length).toBe(2)
    await act(async () => {
      selectByValue(selects[0]!, ['smiths-tools'])
      selectByValue(selects[1]!, ['sage'])
    })
    const languageChoice = [...document.querySelectorAll('select')].find((select) => select.multiple)
    expect(languageChoice).toBeInstanceOf(HTMLSelectElement)
    await act(async () => selectByValue(languageChoice as HTMLSelectElement, ['celestial', 'elvish']))
    await act(async () => button('Apply race and background').click())

    expect(applied.current).not.toBeNull()
    const sageState = applied.current!
    expect(sageState.originSelections?.raceId).toBe('hill-dwarf')
    expect(sageState.originSelections?.backgroundId).toBe('sage')
    expect(sageState.skillProficiency.arcana).toBe(true)
    expect(sageState.skillProficiency.history).toBe(true)
    expect(sageState.languages).toContain('celestial')
    expect(sageState.abilities.con).toBe(12)

    applied.current = null
    await act(async () => render(sageState, 'half-orc'))
    const updatedSelects = [...document.querySelectorAll('select')]
    await act(async () => {
      selectByValue(updatedSelects[0]!, ['hermit'])
    })
    await act(async () => button('Apply race and background').click())

    expect(applied.current).not.toBeNull()
    const finalState = applied.current!
    expect(finalState.originSelections?.raceId).toBe('half-orc')
    expect(finalState.originSelections?.backgroundId).toBe('hermit')
    expect(finalState.racialFeatureIds).toContain('relentless-endurance')
    expect(finalState.racialFeatureIds).not.toContain('dwarven-resilience')
    expect(finalState.abilities.con).toBe(11)
    expect(finalState.skillProficiency.arcana).toBe(false)
    expect(finalState.skillProficiency.history).toBe(false)
    expect(finalState.skillProficiency.medicine).toBe(true)
    expect(finalState.skillProficiency.religion).toBe(true)
    expect(finalState.languages).not.toContain('celestial')
    expect(finalState.languages).not.toContain('elvish')
    expect(finalState.languages).toContain('orc')
  })

  it('keeps a selected Human language visible and prevents Acolyte from choosing it again', async () => {
    const initial = createBlankCharacter({
      name: 'Human language test',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    const applied: { current: CharacterState | null } = { current: null }

    await act(async () => root!.render(createElement(CreationOriginChoices, {
      state: initial,
      raceId: 'human',
      ruleset: RULESET_2014_5E,
      reviewRequired: false,
      onApply: (next: CharacterState) => { applied.current = next },
      onDirty: vi.fn(),
    })))

    const field = (name: string) => [...document.querySelectorAll('label')]
      .find((label) => label.textContent?.includes(name))
      ?.querySelector('select') ?? null
    const raceLanguage = field('Choose one additional language')
    const background = field('Background')
    expect(raceLanguage).toBeInstanceOf(HTMLSelectElement)
    expect(background).toBeInstanceOf(HTMLSelectElement)

    await act(async () => selectByValue(raceLanguage as HTMLSelectElement, ['abyssal']))
    expect((raceLanguage as HTMLSelectElement).value).toBe('abyssal')
    await act(async () => selectByValue(background as HTMLSelectElement, ['acolyte']))

    const backgroundLanguages = [...document.querySelectorAll('select')].find((select) => select.multiple)
    expect(backgroundLanguages).toBeInstanceOf(HTMLSelectElement)
    expect([...((backgroundLanguages as HTMLSelectElement).options)].some((option) => option.value === 'abyssal')).toBe(false)

    await act(async () => {
      selectByValue(backgroundLanguages as HTMLSelectElement, ['celestial', 'dwarvish'])
      selectByValue(field('Choose a holy symbol') as HTMLSelectElement, ['holy-symbol-amulet'])
      selectByValue(field('Choose a prayer book or prayer wheel') as HTMLSelectElement, ['prayer-book'])
    })
    expect((raceLanguage as HTMLSelectElement).value).toBe('abyssal')
    await act(async () => button('Apply race and background').click())

    expect(applied.current).not.toBeNull()
    expect(applied.current!.languages).toEqual(expect.arrayContaining(['common', 'abyssal', 'celestial', 'dwarvish']))
  })

  it('does not offer another selected background language as a duplicate replacement', async () => {
    const base = createBlankCharacter({
      name: 'Saved duplicate language test',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2014_5E,
      classId: 'fighter',
    })
    const initial: CharacterState = {
      ...base,
      originSelections: { raceId: 'human', backgroundId: 'acolyte' },
      originChoiceSelections: {
        race: { 'extra-language': ['abyssal'] },
        background: {
          languages: ['abyssal', 'celestial'],
          'holy-symbol': ['holy-symbol-amulet'],
          'prayer-text': ['prayer-book'],
        },
      },
    }
    const applied: { current: CharacterState | null } = { current: null }

    await act(async () => root!.render(createElement(CreationOriginChoices, {
      state: initial,
      raceId: 'human',
      ruleset: RULESET_2014_5E,
      reviewRequired: false,
      onApply: (next: CharacterState) => { applied.current = next },
      onDirty: vi.fn(),
    })))

    const replacement = [...document.querySelectorAll('label')]
      .find((label) => label.textContent?.includes('Alternative for duplicate Abyssal language'))
      ?.querySelector('select')
    expect(replacement).toBeInstanceOf(HTMLSelectElement)
    const replacementOptions = [...(replacement as HTMLSelectElement).options].map((option) => option.value)
    expect(replacementOptions).not.toContain('abyssal')
    expect(replacementOptions).not.toContain('celestial')
    expect(replacementOptions).toContain('deep-speech')

    await act(async () => selectByValue(replacement as HTMLSelectElement, ['deep-speech']))
    await act(async () => button('Apply race and background').click())
    expect(applied.current).not.toBeNull()
    expect(applied.current!.languages).toEqual(expect.arrayContaining(['common', 'abyssal', 'celestial', 'deep-speech']))
    const languages = applied.current!.languages ?? []
    expect(new Set(languages).size).toBe(languages.length)
  })

})
