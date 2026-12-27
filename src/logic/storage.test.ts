import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultAdrik, emptyAdrikLibrary } from '../data/adrikFixture.ts'
import { ADRIK_LOCAL_ID, DATA_VERSION } from '../types.ts'
import { toBackup } from './validate.ts'
import {
  addImportedCharacter,
  createCharacter,
  replaceActiveState,
} from './characterLibrary.ts'
import {
  LIBRARY_CORRUPT_KEY,
  LIBRARY_LAST_GOOD_KEY,
  LIBRARY_STORAGE_KEY,
  LIBRARY_TMP_KEY,
  clearLibraryForTests,
  loadCharacter,
  loadLibrary,
  saveCharacter,
  saveLibrary,
  serializeLibraryDocument,
  STORAGE_KEY,
} from './storage.ts'

describe('local persistence', () => {
  afterEach(() => {
    clearLibraryForTests()
  })

  it('starts with an empty library when nothing is stored', () => {
    const loaded = loadLibrary()
    expect(loaded.corrupt).toBe(false)
    expect(loaded.library.characters).toHaveLength(0)
    expect(loaded.library.activeCharacterId).toBe('')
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

  it('recovers from corrupt JSON without throwing or inventing Adrik', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const loaded = loadCharacter()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.character.identity.name).toBe('Unnamed character')
    expect(loaded.character.identity.deity).toBe('')
    expect(loaded.character.equipment).toEqual([])
  })

  it('does not silently replace a corrupt library with Adrik', () => {
    localStorage.setItem(LIBRARY_STORAGE_KEY, '{not json')
    const loaded = loadLibrary()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.recoveredFrom).toBe('none')
    expect(loaded.library.characters).toHaveLength(0)
    expect(loaded.corruptRaw).toBe('{not json')
    expect(localStorage.getItem(LIBRARY_CORRUPT_KEY)).toBe('{not json')
    expect(localStorage.getItem(LIBRARY_STORAGE_KEY)).toBe('{not json')
  })

  it('restores last-good when the primary library is malformed', () => {
    let library = emptyAdrikLibrary()
    saveLibrary(library)
    const lastGood = localStorage.getItem(LIBRARY_LAST_GOOD_KEY)
    expect(lastGood).toBeTruthy()
    localStorage.setItem(LIBRARY_STORAGE_KEY, '{"format":"adrik-companion-library","characters":[')
    const loaded = loadLibrary()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.library.characters).toHaveLength(1)
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Adrik Frostbeard')
  })

  it('allows edits to be saved after recovering from last-good and preserves corrupt primary bytes', () => {
    const original = emptyAdrikLibrary()
    saveLibrary(original)
    const corruptPrimary = '{"format":"adrik-companion-library","characters":['
    localStorage.setItem(LIBRARY_STORAGE_KEY, corruptPrimary)

    const recovered = loadLibrary()
    expect(recovered.corrupt).toBe(true)
    expect(recovered.recoveredFrom).toBe('last-good')
    const updated = replaceActiveState(recovered.library, {
      ...recovered.library.characters[0]!.state,
      currentHp: 17,
    })

    saveLibrary(updated, recovered.revision)

    const reloaded = loadLibrary()
    expect(reloaded.corrupt).toBe(false)
    expect(reloaded.recoveredFrom).toBe('primary')
    expect(reloaded.library.characters[0]?.state.currentHp).toBe(17)
    expect(localStorage.getItem(LIBRARY_CORRUPT_KEY)).toBe(corruptPrimary)
  })


  it('repairs a corrupt primary after recovering the newer temporary document', () => {
    const original = emptyAdrikLibrary()
    saveLibrary(original)
    const recoveredLibrary = replaceActiveState(original, {
      ...original.characters[0]!.state,
      currentHp: 21,
    })
    localStorage.setItem(LIBRARY_TMP_KEY, serializeLibraryDocument(recoveredLibrary, '2026-12-27T00:00:00.000Z', 2))
    const corruptPrimary = '{not json'
    localStorage.setItem(LIBRARY_STORAGE_KEY, corruptPrimary)

    const recovered = loadLibrary()
    expect(recovered.recoveredFrom).toBe('tmp')
    expect(recovered.library.characters[0]?.state.currentHp).toBe(21)
    const updated = replaceActiveState(recovered.library, {
      ...recovered.library.characters[0]!.state,
      currentHp: 12,
    })
    saveLibrary(updated, recovered.revision)

    const reloaded = loadLibrary()
    expect(reloaded.corrupt).toBe(false)
    expect(reloaded.revision).toBe(3)
    expect(reloaded.library.characters[0]?.state.currentHp).toBe(12)
    expect(localStorage.getItem(LIBRARY_CORRUPT_KEY)).toBe(corruptPrimary)
  })

  it('keeps last-good when a later save throws', () => {
    let library = emptyAdrikLibrary()
    saveLibrary(library)
    const before = localStorage.getItem(LIBRARY_STORAGE_KEY)
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === LIBRARY_STORAGE_KEY) {
        const err = new DOMException('quota', 'QuotaExceededError')
        throw err
      }
      return original.call(this, key, value)
    }
    try {
      expect(() => saveLibrary(library)).toThrow(/storage space/)
    } finally {
      Storage.prototype.setItem = original
    }
    expect(localStorage.getItem(LIBRARY_LAST_GOOD_KEY)).toBe(before)
  })

  it('migrates the legacy Adrik save into a library without writing until save', () => {
    const adrik = createDefaultAdrik()
    adrik.currentHp = 19
    saveCharacter(adrik)
    expect(localStorage.getItem(LIBRARY_STORAGE_KEY)).toBeNull()
    const loaded = loadLibrary()
    expect(loaded.migratedFromLegacy).toBe(true)
    expect(loaded.library.activeCharacterId).toBe(ADRIK_LOCAL_ID)
    expect(loaded.library.characters[0]?.state.currentHp).toBe(19)
    expect(localStorage.getItem(LIBRARY_STORAGE_KEY)).toBeNull()
  })

  it('does not copy HP onto another character and does not dual-write the legacy v1 key', () => {
    const leftover = createDefaultAdrik()
    leftover.currentHp = 19
    leftover.identity = { ...leftover.identity, name: 'Legacy slot' }
    saveCharacter(leftover)
    let library = emptyAdrikLibrary()
    const created = createCharacter(library, {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 3,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    library = created.library
    library = replaceActiveState(library, {
      ...library.characters.find((c) => c.id === library.activeCharacterId)!.state,
      currentHp: 4,
    })
    saveLibrary(library)
    const reloaded = loadLibrary()
    expect(reloaded.library.characters).toHaveLength(2)
    const bram = reloaded.library.characters.find((c) => c.state.identity.name === 'Bram')
    const adrik = reloaded.library.characters.find((c) => c.id === ADRIK_LOCAL_ID)
    expect(bram?.state.currentHp).toBe(4)
    expect(adrik?.state.currentHp).toBe(38)
    const legacy = loadCharacter()
    expect(legacy.character.identity.name).toBe('Legacy slot')
    expect(legacy.character.currentHp).toBe(19)
  })

  it('importing a backup adds a character instead of wiping Adrik', () => {
    let library = emptyAdrikLibrary()
    const other = createDefaultAdrik()
    other.identity = { ...other.identity, name: 'Imported' }
    other.currentHp = 11
    library = addImportedCharacter(library, other)
    saveLibrary(library)
    const loaded = loadLibrary()
    expect(loaded.library.characters).toHaveLength(2)
    expect(loaded.library.characters.some((c) => c.id === ADRIK_LOCAL_ID)).toBe(true)
    expect(loaded.library.characters.some((c) => c.state.identity.name === 'Imported' && c.state.currentHp === 11)).toBe(
      true,
    )
    expect(toBackup(createDefaultAdrik(), 't').app).toBe('adrik-companion')
  })
})
