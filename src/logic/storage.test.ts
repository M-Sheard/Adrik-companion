import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultAdrik } from '../data/defaults.ts'
import { DATA_VERSION } from '../types.ts'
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

  it('keeps the live save key and sheet schema version unchanged', () => {
    expect(STORAGE_KEY).toBe('adrik-companion-v1')
    expect(DATA_VERSION).toBe(3)
    expect(createDefaultAdrik().version).toBe(3)
  })

  it('recovers from corrupt JSON without throwing', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const loaded = loadCharacter()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.character.identity.name).toBe('Adrik Frostbeard')
    expect(loaded.character.currentHp).toBe(38)
  })
})
