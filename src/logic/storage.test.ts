import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../data/defaults.ts'
import { loadCharacter, saveCharacter, STORAGE_KEY } from './storage.ts'

describe('local persistence', () => {
  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY)
  })

  it('round-trips HP changes', () => {
    const adrik = createDefaultAdrik()
    adrik.currentHp = 22
    saveCharacter(adrik)
    const loaded = loadCharacter()
    expect(loaded.corrupt).toBe(false)
    expect(loaded.character.currentHp).toBe(22)
    expect(loaded.character.identity.name).toBe('Adrik Frostbeard')
  })

  it('recovers from corrupt JSON without throwing', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const loaded = loadCharacter()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.character.identity.name).toBe('Adrik Frostbeard')
    expect(loaded.character.currentHp).toBe(38)
  })
})
