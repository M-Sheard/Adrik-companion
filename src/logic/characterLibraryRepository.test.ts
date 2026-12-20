import { emptyAdrikLibrary } from '../data/adrikFixture.ts'
import { afterEach, describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { ADRIK_LOCAL_ID, RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { exportLibraryBackup, inspectBackupText, validateLibraryBackup } from './backup.ts'
import {
  addImportedCharacter,
  createCharacter,
  deleteCharacter,
  duplicateCharacter,
  emptyLibrary,
  replaceActiveState,
  selectCharacter,
} from './characterLibrary.ts'
import {
  PersistenceError,
  createLibraryPersistSession,
  createMemoryCharacterLibraryRepository,
} from './characterLibraryRepository.ts'
import {
  LIBRARY_CORRUPT_KEY,
  LIBRARY_LAST_GOOD_KEY,
  LIBRARY_STORAGE_KEY,
  LIBRARY_TMP_KEY,
  clearLibraryForTests,
  loadLibraryFromStorage,
  saveLibraryToStorage,
} from './storage.ts'
import { createWebCharacterLibraryRepository } from './webCharacterLibraryRepository.ts'
import { toBackup } from './validate.ts'

afterEach(() => {
  clearLibraryForTests()
})

describe('memory repository (abstraction)', () => {
  it('loads an empty library when nothing is stored', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    const loaded = await repo.load()
    expect(loaded.corrupt).toBe(false)
    expect(loaded.library.characters).toHaveLength(0)
    expect(loaded.revision).toBe(0)
    expect(loaded.recoveredFrom).toBe('none')
  })

  it('round-trips a save and reports the new revision', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    const library = emptyAdrikLibrary()
    const saved = await repo.save(library, { expectedRevision: 0 })
    expect(saved.revision).toBe(1)
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.id).toBe(ADRIK_LOCAL_ID)
    expect(loaded.revision).toBe(1)
    expect(loaded.savedAt).toBe(saved.savedAt)
  })

  it('rejects a stale write and keeps the newer library', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const first = emptyAdrikLibrary()
    first.characters[0]!.state.currentHp = 10
    await repo.save(first, { expectedRevision: 1 })
    const stale = emptyAdrikLibrary()
    stale.characters[0]!.state.currentHp = 1
    await expect(repo.save(stale, { expectedRevision: 1 })).rejects.toMatchObject({ code: 'stale' })
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.currentHp).toBe(10)
    expect(loaded.revision).toBe(2)
  })

  it('does not write over unreadable storage without an explicit overwrite', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    repo.setCorruptRaw('{not json')
    await expect(repo.save(emptyLibrary(), { expectedRevision: 0 })).rejects.toMatchObject({
      code: 'unreadable',
    })
    expect(repo.stored).toBeNull()
    const loaded = await repo.load()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.library.characters).toHaveLength(0)
    expect(loaded.corruptRaw).toBe('{not json')
  })

  it('overwrites unreadable storage only when asked', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    repo.setCorruptRaw('{not json')
    const saved = await repo.save(emptyAdrikLibrary(), { expectedRevision: 0, overwriteUnreadable: true })
    expect(saved.revision).toBe(1)
    expect(repo.corruptRaw).toBeNull()
    const loaded = await repo.load()
    expect(loaded.corrupt).toBe(false)
    expect(loaded.library.characters).toHaveLength(1)
  })
})

describe('persist session (async queue)', () => {
  it('coalesces overlapping saves so the earlier library cannot finish last', async () => {
    const repo = createMemoryCharacterLibraryRepository({ delayMs: 20 })
    const saved: number[] = []
    const session = createLibraryPersistSession(repo, {
      onSaving() {},
      onSaved() {},
      onError() {},
    })
    session.applyLoad(await repo.load())
    const first = emptyAdrikLibrary()
    first.characters[0]!.state.currentHp = 5
    const second = emptyAdrikLibrary()
    second.characters[0]!.state.currentHp = 20
    const originalSave = repo.save.bind(repo)
    repo.save = async (library, options) => {
      const result = await originalSave(library, options)
      saved.push(library.characters[0]!.state.currentHp)
      return result
    }
    const pendingFirst = session.persist(first)
    const pendingSecond = session.persist(second)
    await Promise.all([pendingFirst, pendingSecond])
    expect(saved.at(-1)).toBe(20)
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.currentHp).toBe(20)
  })

  it('keeps the in-flight library retryable after a failed save', async () => {
    const repo = createMemoryCharacterLibraryRepository({ failNextSaves: 1 })
    const errors: string[] = []
    let savedAt: string | null = null
    const session = createLibraryPersistSession(repo, {
      onSaving() {},
      onSaved(result) {
        savedAt = result.savedAt
      },
      onError(error) {
        errors.push(error.message)
      },
    })
    session.applyLoad(await repo.load())
    const library = emptyAdrikLibrary()
    library.characters[0]!.state.currentHp = 22
    await session.persist(library)
    expect(errors).toHaveLength(1)
    expect(savedAt).toBeNull()
    expect(repo.stored).toBeNull()
    await session.persist(library)
    expect(savedAt).toBeTruthy()
    expect(repo.stored?.library.characters[0]?.state.currentHp).toBe(22)
  })

  it('does not treat a failed save as success', async () => {
    const repo = createMemoryCharacterLibraryRepository({ failNextSaves: 1 })
    let status: 'saving' | 'saved' | 'error' | null = null
    const session = createLibraryPersistSession(repo, {
      onSaving() {
        status = 'saving'
      },
      onSaved() {
        status = 'saved'
      },
      onError() {
        status = 'error'
      },
    })
    session.applyLoad(await repo.load())
    await session.persist(emptyAdrikLibrary())
    expect(status).toBe('error')
  })

  it('persistCommitted resolves only after a verified save and rejects on failure', async () => {
    const repo = createMemoryCharacterLibraryRepository({ failNextSaves: 1 })
    const session = createLibraryPersistSession(repo, {
      onSaving() {},
      onSaved() {},
      onError() {},
    })
    session.applyLoad(await repo.load())
    await expect(session.persistCommitted(emptyAdrikLibrary())).rejects.toMatchObject({ code: 'failed' })
    expect(repo.stored).toBeNull()
    const saved = await session.persistCommitted(emptyAdrikLibrary())
    expect(saved.revision).toBe(1)
    expect(repo.stored?.library.characters).toHaveLength(1)
  })
})

describe('web localStorage adapter', () => {
  it('loads, saves, and reloads through the repository interface', async () => {
    const repo = createWebCharacterLibraryRepository()
    const loadedEmpty = await repo.load()
    expect(loadedEmpty.library.characters).toHaveLength(0)
    const created = createCharacter(loadedEmpty.library, {
      name: 'Bram',
      race: 'Human',
      className: 'Fighter',
      subclass: '',
      level: 3,
      ruleset: RULESET_2024_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const saved = await repo.save(created.library, { expectedRevision: loadedEmpty.revision })
    expect(saved.revision).toBe(1)
    const reloaded = await repo.load()
    expect(reloaded.library.characters[0]?.state.identity.name).toBe('Bram')
    expect(reloaded.library.characters[0]?.ruleset).toBe(RULESET_2024_5E)
    expect(reloaded.revision).toBe(1)
  })

  it('preserves 2014 Adrik beside a new 2024 character', async () => {
    const repo = createWebCharacterLibraryRepository()
    let library = emptyAdrikLibrary()
    const created = createCharacter(library, {
      name: 'Ilyra',
      race: 'High Elf',
      className: 'Wizard',
      subclass: '',
      level: 1,
      ruleset: RULESET_2024_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    library = created.library
    await repo.save(library, { expectedRevision: 0 })
    const loaded = await repo.load()
    const adrik = loaded.library.characters.find((record) => record.id === ADRIK_LOCAL_ID)
    const ilyra = loaded.library.characters.find((record) => record.state.identity.name === 'Ilyra')
    expect(adrik?.ruleset).toBe(RULESET_2014_5E)
    expect(adrik?.state.currentHp).toBe(38)
    expect(ilyra?.ruleset).toBe(RULESET_2024_5E)
    expect(ilyra?.id).not.toBe(ADRIK_LOCAL_ID)
  })

  it('duplicates, switches, edits, and deletes without mixing sheets', async () => {
    const repo = createWebCharacterLibraryRepository()
    let library = emptyAdrikLibrary()
    const copied = duplicateCharacter(library, ADRIK_LOCAL_ID)
    expect(copied.ok).toBe(true)
    if (!copied.ok) return
    library = copied.library
    const copyId = library.activeCharacterId
    library = replaceActiveState(library, {
      ...library.characters.find((record) => record.id === copyId)!.state,
      currentHp: 7,
    })
    const switched = selectCharacter(library, ADRIK_LOCAL_ID)
    expect(switched.ok).toBe(true)
    if (!switched.ok) return
    library = switched.library
    await repo.save(library, { expectedRevision: 0 })
    const loaded = await repo.load()
    expect(loaded.library.characters.find((record) => record.id === ADRIK_LOCAL_ID)?.state.currentHp).toBe(38)
    expect(loaded.library.characters.find((record) => record.id === copyId)?.state.currentHp).toBe(7)
    const removed = deleteCharacter(loaded.library, copyId)
    expect(removed.ok).toBe(true)
    if (!removed.ok) return
    await repo.save(removed.library, { expectedRevision: loaded.revision })
    const afterDelete = await repo.load()
    expect(afterDelete.library.characters).toHaveLength(1)
    expect(afterDelete.library.activeCharacterId).toBe(ADRIK_LOCAL_ID)
  })

  it('refuses a stale expectedRevision against the real adapter', async () => {
    const repo = createWebCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const newer = emptyAdrikLibrary()
    newer.characters[0]!.state.currentHp = 11
    await repo.save(newer, { expectedRevision: 1 })
    const stale = emptyAdrikLibrary()
    stale.characters[0]!.state.currentHp = 2
    await expect(repo.save(stale, { expectedRevision: 1 })).rejects.toBeInstanceOf(PersistenceError)
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.currentHp).toBe(11)
  })

  it('uses a valid tmp copy when primary is malformed, before last-good', () => {
    const lastGood = emptyAdrikLibrary()
    lastGood.characters[0]!.state.currentHp = 38
    saveLibraryToStorage(lastGood, { expectedRevision: 0 })
    const tmpLibrary = emptyAdrikLibrary()
    tmpLibrary.characters[0]!.state.currentHp = 21
    const tmpBody = JSON.stringify({ ...tmpLibrary, savedAt: '2026-12-17T00:00:00.000Z', revision: 2 })
    localStorage.setItem(LIBRARY_TMP_KEY, tmpBody)
    localStorage.setItem(LIBRARY_STORAGE_KEY, '{"format":"adrik-companion-library","characters":[')
    const loaded = loadLibraryFromStorage()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.recoveredFrom).toBe('tmp')
    expect(loaded.library.characters[0]?.state.currentHp).toBe(21)
    expect(localStorage.getItem(LIBRARY_CORRUPT_KEY)).toContain('adrik-companion-library')
  })

  it('does not write an empty library over unreadable primary', () => {
    localStorage.setItem(LIBRARY_STORAGE_KEY, '{not json')
    expect(() => saveLibraryToStorage(emptyLibrary(), { expectedRevision: 0 })).toThrow(/unreadable/)
    expect(localStorage.getItem(LIBRARY_STORAGE_KEY)).toBe('{not json')
    expect(localStorage.getItem(LIBRARY_LAST_GOOD_KEY)).toBeNull()
  })

  it('keeps last-good when a later primary write throws', () => {
    saveLibraryToStorage(emptyAdrikLibrary(), { expectedRevision: 0 })
    const before = localStorage.getItem(LIBRARY_STORAGE_KEY)
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === LIBRARY_STORAGE_KEY) {
        throw new DOMException('quota', 'QuotaExceededError')
      }
      return original.call(this, key, value)
    }
    try {
      expect(() => saveLibraryToStorage(emptyAdrikLibrary(), { expectedRevision: 1 })).toThrow(/storage space/)
    } finally {
      Storage.prototype.setItem = original
    }
    expect(localStorage.getItem(LIBRARY_LAST_GOOD_KEY)).toBe(before)
  })
})

describe('backup compatibility through the repository', () => {
  it('exports a full library that restores identifiers and rulesets', async () => {
    const repo = createWebCharacterLibraryRepository()
    let library = emptyAdrikLibrary()
    const created = createCharacter(library, {
      name: 'Nix',
      race: 'Halfling',
      className: 'Rogue',
      subclass: 'Thief',
      level: 4,
      ruleset: RULESET_2014_5E,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    library = created.library
    await repo.save(library, { expectedRevision: 0 })
    const loaded = await repo.load()
    const text = exportLibraryBackup(loaded.library, loaded.savedAt ?? '2026-12-17T00:00:00.000Z')
    expect(text).not.toContain('"revision"')
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    const restored = validateLibraryBackup(JSON.parse(text))
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    const adrik = restored.library.characters.find((record) => record.id === ADRIK_LOCAL_ID)
    const nix = restored.library.characters.find((record) => record.state.identity.name === 'Nix')
    expect(adrik?.id).toBe(ADRIK_LOCAL_ID)
    expect(adrik?.ruleset).toBe(RULESET_2014_5E)
    expect(nix?.ruleset).toBe(RULESET_2014_5E)
  })

  it('imports a single-character backup without wiping Adrik', async () => {
    const repo = createWebCharacterLibraryRepository()
    let library = emptyAdrikLibrary()
    const other = createBlankCharacter({
      name: 'Imported',
      race: '',
      className: 'Fighter',
      subclass: '',
      level: 1,
      ruleset: RULESET_2024_5E,
    })
    other.currentHp = 11
    library = addImportedCharacter(library, other, RULESET_2024_5E)
    await repo.save(library, { expectedRevision: 0 })
    const loaded = await repo.load()
    expect(loaded.library.characters).toHaveLength(2)
    expect(loaded.library.characters.some((record) => record.id === ADRIK_LOCAL_ID)).toBe(true)
    expect(
      loaded.library.characters.some(
        (record) => record.state.identity.name === 'Imported' && record.ruleset === RULESET_2024_5E,
      ),
    ).toBe(true)
    const single = toBackup(other, 't', RULESET_2024_5E)
    const inspected = inspectBackupText(JSON.stringify(single))
    expect(inspected.kind).toBe('character')
    if (inspected.kind !== 'character') return
    expect(inspected.ruleset).toBe(RULESET_2024_5E)
  })

  it('rejects invalid backups without touching stored data', async () => {
    const repo = createWebCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const before = localStorage.getItem(LIBRARY_STORAGE_KEY)
    expect(inspectBackupText('{not json').kind).toBe('invalid')
    expect(inspectBackupText(JSON.stringify({ format: 'other', characters: [] })).kind).toBe('invalid')
    expect(localStorage.getItem(LIBRARY_STORAGE_KEY)).toBe(before)
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.id).toBe(ADRIK_LOCAL_ID)
  })
})
