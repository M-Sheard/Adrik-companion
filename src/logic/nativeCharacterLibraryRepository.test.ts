import { emptyAdrikLibrary } from '../data/adrikFixture.ts'
import { afterEach, describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { ADRIK_LOCAL_ID, RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import {
  createCharacter,
  emptyLibrary,
  replaceActiveState,
} from './characterLibrary.ts'
import { emptyLoadResult, PersistenceError } from './characterLibraryRepository.ts'
import { getCharacterLibraryRepository } from './defaultCharacterLibraryRepository.ts'
import {
  createMemoryNativeLibraryIo,
  createNativeCharacterLibraryRepository,
  NATIVE_LIBRARY_CORRUPT,
  NATIVE_LIBRARY_LAST_GOOD,
  NATIVE_LIBRARY_PRIMARY,
  NATIVE_LIBRARY_TMP,
} from './nativeCharacterLibraryRepository.ts'
import { clearLibraryForTests, serializeLibraryDocument } from './storage.ts'
import { webCharacterLibraryRepository } from './webCharacterLibraryRepository.ts'

afterEach(() => {
  clearLibraryForTests()
})

function nativeRepo(
  io = createMemoryNativeLibraryIo(),
  loadLegacy: () => ReturnType<typeof emptyLoadResult> = emptyLoadResult,
) {
  return {
    io,
    repo: createNativeCharacterLibraryRepository({ io, loadLegacy }),
  }
}

function libraryWithName(name: string, ruleset = RULESET_2024_5E) {
  const created = createCharacter(emptyLibrary(), {
    name,
    race: 'Human',
    className: 'Fighter',
    subclass: '',
    level: 1,
    ruleset,
  })
  if (!created.ok) throw new Error(created.reason)
  return created.library
}

describe('default repository selection', () => {
  it('uses the web adapter in a browser environment', () => {
    expect(getCharacterLibraryRepository()).toBe(webCharacterLibraryRepository)
  })
})

describe('native JSON repository', () => {
  it('starts with an empty library on first installation', async () => {
    const { repo, io } = nativeRepo()
    const loaded = await repo.load()
    expect(loaded.corrupt).toBe(false)
    expect(loaded.unavailable).toBeFalsy()
    expect(loaded.library.characters).toHaveLength(0)
    expect(loaded.recoveredFrom).toBe('none')
    expect(io.files.size).toBe(0)
  })

  it('saves and reloads a library', async () => {
    const { repo } = nativeRepo()
    const library = libraryWithName('Bram')
    const saved = await repo.save(library, { expectedRevision: 0 })
    expect(saved.revision).toBe(1)
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Bram')
    expect(loaded.library.characters[0]?.ruleset).toBe(RULESET_2024_5E)
    expect(loaded.revision).toBe(1)
    expect(loaded.savedAt).toBe(saved.savedAt)
    expect(loaded.recoveredFrom).toBe('primary')
  })

  it('round-trips multiple characters and an update', async () => {
    const { repo } = nativeRepo()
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
    expect(adrik?.id).toBe(ADRIK_LOCAL_ID)
    expect(ilyra?.ruleset).toBe(RULESET_2024_5E)
    const updated = replaceActiveState(loaded.library, {
      ...loaded.library.characters.find((record) => record.id === loaded.library.activeCharacterId)!.state,
      currentHp: 9,
    })
    await repo.save(updated, { expectedRevision: loaded.revision })
    const reloaded = await repo.load()
    expect(reloaded.library.characters.find((record) => record.id === ADRIK_LOCAL_ID)?.state.currentHp).toBe(38)
    expect(reloaded.revision).toBe(2)
  })

  it('serialises sequential saves so the later revision is stored', async () => {
    const { repo, io } = nativeRepo()
    const first = libraryWithName('One')
    const second = libraryWithName('Two')
    const third = libraryWithName('Three')
    await repo.save(first, { expectedRevision: 0 })
    await repo.save(second, { expectedRevision: 1 })
    await repo.save(third, { expectedRevision: 2 })
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Three')
    expect(loaded.revision).toBe(3)
    expect(io.files.has(NATIVE_LIBRARY_PRIMARY)).toBe(true)
    expect(io.files.has(NATIVE_LIBRARY_TMP)).toBe(false)
  })

  it('rejects a stale revision and keeps the newer library', async () => {
    const { repo } = nativeRepo()
    await repo.save(libraryWithName('Kept'), { expectedRevision: 0 })
    await expect(repo.save(libraryWithName('Stale'), { expectedRevision: 0 })).rejects.toMatchObject({
      code: 'stale',
    })
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Kept')
    expect(loaded.revision).toBe(1)
  })

  it('does not report success when the primary write is interrupted', async () => {
    const { repo, io } = nativeRepo()
    const original = libraryWithName('Original')
    await repo.save(original, { expectedRevision: 0 })
    const lastGood = io.files.get(NATIVE_LIBRARY_LAST_GOOD)
    io.failNextWrite.set(NATIVE_LIBRARY_PRIMARY, 1)
    await expect(repo.save(libraryWithName('Lost'), { expectedRevision: 1 })).rejects.toBeInstanceOf(PersistenceError)
    expect(io.files.get(NATIVE_LIBRARY_LAST_GOOD)).toBe(lastGood)
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Original')
    expect(loaded.recoveredFrom).toBe('primary')
  })

  it('recovers from last-good when the primary file is corrupt and preserves the corrupt bytes', async () => {
    const { repo, io } = nativeRepo()
    await repo.save(libraryWithName('Safe'), { expectedRevision: 0 })
    const lastGood = io.files.get(NATIVE_LIBRARY_LAST_GOOD)
    io.files.set(NATIVE_LIBRARY_PRIMARY, '{"format":"adrik-companion-library","characters":[')
    const loaded = await repo.load()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.recoveredFrom).toBe('last-good')
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Safe')
    expect(loaded.corruptRaw).toContain('characters')
    expect(io.files.get(NATIVE_LIBRARY_CORRUPT)).toContain('characters')
    expect(io.files.get(NATIVE_LIBRARY_LAST_GOOD)).toBe(lastGood)
    expect(io.files.get(NATIVE_LIBRARY_PRIMARY)).toContain('characters')
  })

  it('allows edits to be saved after recovering from last-good and preserves corrupt primary bytes', async () => {
    const { repo, io } = nativeRepo()
    await repo.save(libraryWithName('Safe'), { expectedRevision: 0 })
    const corruptPrimary = '{"format":"adrik-companion-library","characters":['
    io.files.set(NATIVE_LIBRARY_PRIMARY, corruptPrimary)

    const recovered = await repo.load()
    expect(recovered.corrupt).toBe(true)
    expect(recovered.recoveredFrom).toBe('last-good')

    await repo.save(libraryWithName('Updated'), { expectedRevision: recovered.revision })

    const reloaded = await repo.load()
    expect(reloaded.corrupt).toBe(false)
    expect(reloaded.recoveredFrom).toBe('primary')
    expect(reloaded.library.characters[0]?.state.identity.name).toBe('Updated')
    expect(io.files.get(NATIVE_LIBRARY_CORRUPT)).toBe(corruptPrimary)
  })


  it('repairs a corrupt primary after recovering the newer temporary document', async () => {
    const { repo, io } = nativeRepo()
    const original = libraryWithName('Original')
    await repo.save(original, { expectedRevision: 0 })
    const newer = libraryWithName('Recovered from tmp')
    io.files.set(NATIVE_LIBRARY_TMP, serializeLibraryDocument(newer, '2026-12-27T00:00:00.000Z', 2))
    const corruptPrimary = '{not json'
    io.files.set(NATIVE_LIBRARY_PRIMARY, corruptPrimary)

    const recovered = await repo.load()
    expect(recovered.recoveredFrom).toBe('tmp')
    expect(recovered.library.characters[0]?.state.identity.name).toBe('Recovered from tmp')
    await repo.save(libraryWithName('Updated'), { expectedRevision: recovered.revision })

    const reloaded = await repo.load()
    expect(reloaded.corrupt).toBe(false)
    expect(reloaded.revision).toBe(3)
    expect(reloaded.library.characters[0]?.state.identity.name).toBe('Updated')
    expect(io.files.get(NATIVE_LIBRARY_CORRUPT)).toBe(corruptPrimary)
  })

  it('does not treat invalid JSON as an empty first install', async () => {
    const io = createMemoryNativeLibraryIo({
      [NATIVE_LIBRARY_PRIMARY]: '{not json',
    })
    const { repo } = nativeRepo(io)
    const loaded = await repo.load()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.recoveredFrom).toBe('none')
    expect(loaded.library.characters).toHaveLength(0)
    expect(loaded.corruptRaw).toBe('{not json')
    expect(io.files.get(NATIVE_LIBRARY_CORRUPT)).toBe('{not json')
    expect(io.files.get(NATIVE_LIBRARY_PRIMARY)).toBe('{not json')
    await expect(repo.save(emptyLibrary(), { expectedRevision: 0 })).rejects.toMatchObject({
      code: 'unreadable',
    })
    expect(io.files.get(NATIVE_LIBRARY_PRIMARY)).toBe('{not json')
  })

  it('does not replace last-good when a truncated primary write fails verification', async () => {
    const { repo, io } = nativeRepo()
    const original = libraryWithName('Keep')
    const saved = await repo.save(original, { expectedRevision: 0 })
    const lastGood = io.files.get(NATIVE_LIBRARY_LAST_GOOD)
    io.truncateNextWrite.add(NATIVE_LIBRARY_PRIMARY)
    await expect(repo.save(libraryWithName('New'), { expectedRevision: saved.revision })).rejects.toMatchObject({
      code: 'failed',
    })
    expect(io.files.get(NATIVE_LIBRARY_LAST_GOOD)).toBe(lastGood)
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.state.identity.name).toBe('New')
    expect(loaded.recoveredFrom).toBe('tmp')
    expect(loaded.corrupt).toBe(true)
  })

  it('marks initialisation as unavailable when native reads fail', async () => {
    const io = createMemoryNativeLibraryIo()
    io.failAllReads = true
    const { repo } = nativeRepo(io)
    const loaded = await repo.load()
    expect(loaded.unavailable).toBe(true)
    expect(loaded.library.characters).toHaveLength(0)
    expect(loaded.errors.length).toBeGreaterThan(0)
  })

  it('migrates a valid WebView library into native files and keeps the source', async () => {
    const io = createMemoryNativeLibraryIo()
    const legacy = emptyAdrikLibrary()
    legacy.characters[0]!.state.currentHp = 22
    const createdAt = legacy.characters[0]!.createdAt
    let legacyLoads = 0
    const repo = createNativeCharacterLibraryRepository({
      io,
      loadLegacy: () => {
        legacyLoads += 1
        return {
          library: legacy,
          savedAt: createdAt,
          revision: 0,
          corrupt: false,
          migratedFromLegacy: true,
          errors: [],
          corruptRaw: null,
          recoveredFrom: 'legacy',
        }
      },
    })
    const loaded = await repo.load()
    expect(loaded.migratedFromLegacy).toBe(true)
    expect(loaded.library.characters[0]?.id).toBe(ADRIK_LOCAL_ID)
    expect(loaded.library.characters[0]?.ruleset).toBe(RULESET_2014_5E)
    expect(loaded.library.characters[0]?.state.currentHp).toBe(22)
    expect(loaded.library.characters[0]?.createdAt).toBe(createdAt)
    expect(io.files.get(NATIVE_LIBRARY_PRIMARY)).toBeTruthy()
    const again = await repo.load()
    expect(again.migratedFromLegacy).toBe(false)
    expect(again.recoveredFrom).toBe('primary')
    expect(again.library.characters[0]?.state.currentHp).toBe(22)
    expect(legacyLoads).toBe(1)
  })

  it('retries migration after a failed native write without duplicating characters', async () => {
    const io = createMemoryNativeLibraryIo()
    io.failAllWrites = true
    const legacy = emptyAdrikLibrary()
    const repo = createNativeCharacterLibraryRepository({
      io,
      loadLegacy: () => ({
        library: legacy,
        savedAt: '2026-12-01T00:00:00.000Z',
        revision: 0,
        corrupt: false,
        migratedFromLegacy: true,
        errors: [],
        corruptRaw: null,
        recoveredFrom: 'legacy',
      }),
    })
    const failed = await repo.load()
    expect(failed.unavailable).toBe(true)
    expect(failed.library.characters[0]?.id).toBe(ADRIK_LOCAL_ID)
    expect(io.files.size).toBe(0)
    io.failAllWrites = false
    const migrated = await repo.load()
    expect(migrated.unavailable).toBeFalsy()
    expect(migrated.migratedFromLegacy).toBe(true)
    expect(migrated.library.characters).toHaveLength(1)
    const reloaded = await repo.load()
    expect(reloaded.library.characters).toHaveLength(1)
    expect(reloaded.recoveredFrom).toBe('primary')
  })

  it('loads native data even when leftover WebView data exists', async () => {
    const native = libraryWithName('Native')
    const io = createMemoryNativeLibraryIo({
      [NATIVE_LIBRARY_PRIMARY]: serializeLibraryDocument(native, '2026-12-17T00:00:00.000Z', 4),
    })
    let legacyCalled = false
    const repo = createNativeCharacterLibraryRepository({
      io,
      loadLegacy: () => {
        legacyCalled = true
        return {
          library: emptyAdrikLibrary(),
          savedAt: '2026-01-01T00:00:00.000Z',
          revision: 0,
          corrupt: false,
          migratedFromLegacy: true,
          errors: [],
          corruptRaw: null,
          recoveredFrom: 'legacy',
        }
      },
    })
    const loaded = await repo.load()
    expect(legacyCalled).toBe(false)
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Native')
    expect(loaded.revision).toBe(4)
    expect(loaded.migratedFromLegacy).toBe(false)
  })

  it('does not write an empty library over leftover unreadable data', async () => {
    const io = createMemoryNativeLibraryIo()
    const repo = createNativeCharacterLibraryRepository({
      io,
      loadLegacy: () => ({
        library: emptyLibrary(),
        savedAt: null,
        revision: 0,
        corrupt: true,
        migratedFromLegacy: false,
        errors: ['The saved library is not valid JSON.'],
        corruptRaw: '{not json',
        recoveredFrom: 'none',
      }),
    })
    const loaded = await repo.load()
    expect(loaded.corrupt).toBe(true)
    expect(loaded.library.characters).toHaveLength(0)
    expect(io.files.get(NATIVE_LIBRARY_CORRUPT)).toBe('{not json')
    expect(io.files.has(NATIVE_LIBRARY_PRIMARY)).toBe(false)
    await expect(repo.save(emptyLibrary(), { expectedRevision: 0 })).rejects.toMatchObject({
      code: 'unreadable',
    })
    expect(io.files.has(NATIVE_LIBRARY_PRIMARY)).toBe(false)
  })

  it('preserves a missing ruleset as 2014 when migrating a legacy record', async () => {
    const character = createBlankCharacter({
      name: 'Old Sheet',
      race: 'Dwarf',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    const wrapped = emptyAdrikLibrary()
    wrapped.characters[0]!.state = character
    wrapped.characters[0]!.ruleset = RULESET_2014_5E
    const { repo } = nativeRepo(createMemoryNativeLibraryIo(), () => ({
      library: wrapped,
      savedAt: wrapped.characters[0]!.createdAt,
      revision: 0,
      corrupt: false,
      migratedFromLegacy: true,
      errors: [],
      corruptRaw: null,
      recoveredFrom: 'legacy',
    }))
    const loaded = await repo.load()
    expect(loaded.library.characters[0]?.ruleset).toBe(RULESET_2014_5E)
    expect(loaded.library.characters[0]?.state.identity.name).toBe('Old Sheet')
  })
})
