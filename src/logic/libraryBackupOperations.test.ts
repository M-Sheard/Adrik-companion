import { emptyAdrikLibrary } from '../data/adrikFixture.ts'
import { afterEach, describe, expect, it } from 'vitest'
import { createBlankCharacter } from '../data/defaults.ts'
import { ADRIK_LOCAL_ID, LIBRARY_FORMAT, LIBRARY_FORMAT_VERSION, RULESET_2014_5E, RULESET_2024_5E } from '../types.ts'
import { createMemoryBackupDocuments } from '../platform/backupDocuments.ts'
import {
  createCharacter,
  emptyLibrary,
} from './characterLibrary.ts'
import {
  createLibraryPersistSession,
  createMemoryCharacterLibraryRepository,
} from './characterLibraryRepository.ts'
import {
  exportLibraryBackup,
  inspectBackupText,
  libraryBackupFileName,
  mergeLibrariesWithReport,
} from './backup.ts'
import {
  exportFullLibraryBackup,
  mergeLibraryFromBackup,
  pickLibraryBackup,
  replaceLibraryFromBackup,
} from './libraryBackupOperations.ts'
import {
  createMemoryNativeLibraryIo,
  createNativeCharacterLibraryRepository,
  NATIVE_LIBRARY_PRIMARY,
  NATIVE_LIBRARY_REPLACE_SNAPSHOT,
} from './nativeCharacterLibraryRepository.ts'
import { clearLibraryForTests } from './storage.ts'

afterEach(() => {
  clearLibraryForTests()
})

function mixedLibrary() {
  let library = emptyAdrikLibrary()
  const created = createCharacter(library, {
    name: 'Ilyra',
    race: 'High Elf',
    className: 'Wizard',
    subclass: '',
    level: 1,
    ruleset: RULESET_2024_5E,
  })
  if (!created.ok) throw new Error(created.reason)
  library = created.library
  const ilyra = library.characters.find((record) => record.state.identity.name === 'Ilyra')!
  ilyra.state.abilities.int = 16
  ilyra.createdAt = '2026-01-02T00:00:00.000Z'
  ilyra.updatedAt = '2026-01-03T00:00:00.000Z'
  return library
}

function sessionFor(repo: ReturnType<typeof createMemoryCharacterLibraryRepository>) {
  return createLibraryPersistSession(repo, {
    onSaving() {},
    onSaved() {},
    onError() {},
  })
}

describe('full-library backup operations', () => {
  it('round-trips a mixed 2014/2024 library through export and import', async () => {
    const library = mixedLibrary()
    const documents = createMemoryBackupDocuments()
    const exported = await exportFullLibraryBackup(documents, library, '2026-12-17T12:00:00.000Z', new Date('2026-12-17'))
    expect(exported.status).toBe('saved')
    expect(documents.saved[0]?.fileName).toBe('adrik-companion-library-2026-12-17.json')
    const text = documents.saved[0]!.contents
    const inspected = inspectBackupText(text)
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    expect(inspected.summary.characterCount).toBe(2)
    expect(inspected.summary.entries.map((entry) => entry.ruleset).sort()).toEqual([
      RULESET_2014_5E,
      RULESET_2024_5E,
    ])
    const adrik = inspected.backup.characters.find((record) => record.id === ADRIK_LOCAL_ID)
    const ilyra = inspected.backup.characters.find((record) => record.state.identity.name === 'Ilyra')
    expect(adrik?.id).toBe(ADRIK_LOCAL_ID)
    expect(adrik?.ruleset).toBe(RULESET_2014_5E)
    expect(adrik?.schemaVersion).toBe(adrik?.state.version)
    expect(ilyra?.ruleset).toBe(RULESET_2024_5E)
    expect(ilyra?.state.abilities.int).toBe(16)
    expect(ilyra?.createdAt).toBe('2026-01-02T00:00:00.000Z')
    expect(inspected.backup.format).toBe(LIBRARY_FORMAT)
    expect(inspected.backup.formatVersion).toBe(LIBRARY_FORMAT_VERSION)
  })

  it('picks a valid backup and rejects invalid JSON without changing storage', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const before = repo.stored
    const documents = createMemoryBackupDocuments()
    documents.setNextOpen({ status: 'opened', text: '{not json', name: 'backup.json' })
    const picked = await pickLibraryBackup(documents)
    expect(picked.status).toBe('invalid')
    expect(repo.stored).toBe(before)
  })

  it('rejects an unsupported schema version and a corrupt backup', async () => {
    const documents = createMemoryBackupDocuments()
    documents.setNextOpen({
      status: 'opened',
      text: JSON.stringify({
        format: LIBRARY_FORMAT,
        formatVersion: 99,
        characters: [],
        activeCharacterId: '',
      }),
    })
    const unsupported = await pickLibraryBackup(documents)
    expect(unsupported.status).toBe('invalid')
    if (unsupported.status === 'invalid') {
      expect(unsupported.errors.join(' ')).toMatch(/Unsupported library version/)
    }
    documents.setNextOpen({
      status: 'opened',
      text: JSON.stringify({ format: LIBRARY_FORMAT, formatVersion: 1, characters: [{ id: 'broken' }] }),
    })
    const incomplete = await pickLibraryBackup(documents)
    expect(incomplete.status).toBe('invalid')
  })

  it('treats an empty library backup as valid and warns', async () => {
    const text = exportLibraryBackup(emptyLibrary(), '2026-12-17T00:00:00.000Z')
    const documents = createMemoryBackupDocuments()
    documents.setNextOpen({ status: 'opened', text })
    const picked = await pickLibraryBackup(documents)
    expect(picked.status).toBe('ready')
    if (picked.status !== 'ready') return
    expect(picked.summary.characterCount).toBe(0)
    expect(picked.summary.warnings.join(' ')).toMatch(/no characters/)
  })

  it('treats file picker cancellation as neither an error nor a restore', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const documents = createMemoryBackupDocuments()
    documents.setNextOpen({ status: 'cancelled' })
    const picked = await pickLibraryBackup(documents)
    expect(picked).toEqual({ status: 'cancelled' })
    expect(repo.stored?.library.characters).toHaveLength(1)
  })

  it('reports a file read failure without touching the library', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const documents = createMemoryBackupDocuments()
    documents.setNextOpen({ status: 'failed', message: 'Could not read the selected file.' })
    const picked = await pickLibraryBackup(documents)
    expect(picked.status).toBe('invalid')
    expect(repo.stored?.library.characters[0]?.id).toBe(ADRIK_LOCAL_ID)
  })

  it('does not write during export cancellation or write failure', async () => {
    const documents = createMemoryBackupDocuments()
    documents.setNextSave({ status: 'cancelled' })
    const cancelled = await exportFullLibraryBackup(documents, emptyAdrikLibrary(), '2026-12-17T00:00:00.000Z')
    expect(cancelled.status).toBe('cancelled')
    expect(documents.saved).toHaveLength(0)
    documents.setNextSave({ status: 'failed', message: 'No document provider is available to save a backup on this device.' })
    const failed = await exportFullLibraryBackup(documents, emptyAdrikLibrary(), '2026-12-17T00:00:00.000Z')
    expect(failed.status).toBe('failed')
    expect(documents.saved).toHaveLength(0)
  })

  it('creates a verified safety snapshot before replace and keeps it after success', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    const original = emptyAdrikLibrary()
    await repo.save(original, { expectedRevision: 0 })
    const session = sessionFor(repo)
    session.applyLoad(await repo.load())
    const incoming = mixedLibrary()
    const result = await replaceLibraryFromBackup({
      repository: repo,
      persistCommitted: (library, options) => session.persistCommitted(library, options),
      current: original,
      currentSavedAt: '2026-12-01T00:00:00.000Z',
      currentRevision: 1,
      backupText: exportLibraryBackup(incoming, '2026-12-17T00:00:00.000Z'),
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.library.characters).toHaveLength(2)
    expect(repo.stored?.library.characters).toHaveLength(2)
    const snapshot = await repo.readSafetySnapshot()
    expect(snapshot).toContain(ADRIK_LOCAL_ID)
    expect(JSON.parse(snapshot!).characters).toHaveLength(1)
  })

  it('does not replace when the safety snapshot cannot be created', async () => {
    const repo = createMemoryCharacterLibraryRepository({ failNextSnapshots: 1 })
    const original = emptyAdrikLibrary()
    await repo.save(original, { expectedRevision: 0 })
    const session = sessionFor(repo)
    session.applyLoad(await repo.load())
    const result = await replaceLibraryFromBackup({
      repository: repo,
      persistCommitted: (library, options) => session.persistCommitted(library, options),
      current: original,
      currentSavedAt: '2026-12-01T00:00:00.000Z',
      currentRevision: 1,
      backupText: exportLibraryBackup(mixedLibrary(), '2026-12-17T00:00:00.000Z'),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.preserved).toBe(true)
    expect(repo.stored?.library.characters).toHaveLength(1)
    expect(repo.stored?.library.characters[0]?.id).toBe(ADRIK_LOCAL_ID)
  })

  it('preserves the original library when replacement persistence fails', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    const original = emptyAdrikLibrary()
    await repo.save(original, { expectedRevision: 0 })
    const session = sessionFor(repo)
    session.applyLoad(await repo.load())
    repo.failNextSaves = 1
    const result = await replaceLibraryFromBackup({
      repository: repo,
      persistCommitted: (library, options) => session.persistCommitted(library, options),
      current: original,
      currentSavedAt: '2026-12-01T00:00:00.000Z',
      currentRevision: 1,
      backupText: exportLibraryBackup(mixedLibrary(), '2026-12-17T00:00:00.000Z'),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.preserved).toBe(true)
    expect(repo.stored?.library.characters).toHaveLength(1)
    expect(repo.stored?.library.characters[0]?.state.identity.name).toBe('Adrik Frostbeard')
    expect(await repo.readSafetySnapshot()).toBeTruthy()
  })

  it('does not mutate storage before validation completes', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const session = sessionFor(repo)
    session.applyLoad(await repo.load())
    const before = structuredClone(repo.stored)
    const result = await replaceLibraryFromBackup({
      repository: repo,
      persistCommitted: (library, options) => session.persistCommitted(library, options),
      current: emptyAdrikLibrary(),
      currentSavedAt: '2026-12-01T00:00:00.000Z',
      currentRevision: 1,
      backupText: '{not json',
    })
    expect(result.ok).toBe(false)
    expect(repo.stored).toEqual(before)
    expect(repo.snapshot).toBeNull()
  })

  it('merges without overwriting duplicate ids and reports reassigned records', async () => {
    const repo = createMemoryCharacterLibraryRepository()
    await repo.save(emptyAdrikLibrary(), { expectedRevision: 0 })
    const session = sessionFor(repo)
    session.applyLoad(await repo.load())
    const incoming = emptyAdrikLibrary()
    incoming.characters[0]!.state.currentHp = 11
    const result = await mergeLibraryFromBackup({
      persistCommitted: (library, options) => session.persistCommitted(library, options),
      current: emptyAdrikLibrary(),
      backupText: exportLibraryBackup(incoming, '2026-12-17T00:00:00.000Z'),
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.library.characters).toHaveLength(2)
    expect(result.report.reassigned).toHaveLength(1)
    expect(result.report.reassigned[0]?.previousId).toBe(ADRIK_LOCAL_ID)
    expect(result.library.characters.find((record) => record.id === ADRIK_LOCAL_ID)?.state.currentHp).toBe(38)
    expect(result.library.characters.find((record) => record.id !== ADRIK_LOCAL_ID)?.state.currentHp).toBe(11)
  })

  it('uses the existing merge helper for duplicate ids', () => {
    const report = mergeLibrariesWithReport(emptyAdrikLibrary(), emptyAdrikLibrary())
    expect(report.imported).toBe(1)
    expect(report.reassigned).toHaveLength(1)
    expect(new Set(report.library.characters.map((record) => record.id)).size).toBe(2)
  })
})

describe('native adapter backup persistence', () => {
  it('writes a verified snapshot and still has the replaced library after a new repository is created', async () => {
    const io = createMemoryNativeLibraryIo()
    const repo = createNativeCharacterLibraryRepository({
      io,
      loadLegacy: () => ({
        library: emptyLibrary(),
        savedAt: null,
        revision: 0,
        corrupt: false,
        migratedFromLegacy: false,
        errors: [],
        corruptRaw: null,
        recoveredFrom: 'none',
      }),
    })
    const original = emptyAdrikLibrary()
    await repo.save(original, { expectedRevision: 0 })
    const session = createLibraryPersistSession(repo, {
      onSaving() {},
      onSaved() {},
      onError() {},
    })
    session.applyLoad(await repo.load())
    const incoming = mixedLibrary()
    const result = await replaceLibraryFromBackup({
      repository: repo,
      persistCommitted: (library, options) => session.persistCommitted(library, options),
      current: original,
      currentSavedAt: '2026-12-01T00:00:00.000Z',
      currentRevision: 1,
      backupText: exportLibraryBackup(incoming, '2026-12-17T00:00:00.000Z'),
    })
    expect(result.ok).toBe(true)
    expect(io.files.has(NATIVE_LIBRARY_REPLACE_SNAPSHOT)).toBe(true)
    expect(io.files.has(NATIVE_LIBRARY_PRIMARY)).toBe(true)
    const restarted = createNativeCharacterLibraryRepository({
      io,
      loadLegacy: () => {
        throw new Error('legacy should not run when native files exist')
      },
    })
    const loaded = await restarted.load()
    expect(loaded.library.characters).toHaveLength(2)
    expect(loaded.library.characters.some((record) => record.ruleset === RULESET_2024_5E)).toBe(true)
    expect(loaded.library.characters.some((record) => record.id === ADRIK_LOCAL_ID)).toBe(true)
  })

  it('does not overwrite native files when snapshot verification cannot complete', async () => {
    const io = createMemoryNativeLibraryIo()
    const repo = createNativeCharacterLibraryRepository({
      io,
      loadLegacy: () => ({
        library: emptyLibrary(),
        savedAt: null,
        revision: 0,
        corrupt: false,
        migratedFromLegacy: false,
        errors: [],
        corruptRaw: null,
        recoveredFrom: 'none',
      }),
    })
    const original = emptyAdrikLibrary()
    await repo.save(original, { expectedRevision: 0 })
    const primary = io.files.get(NATIVE_LIBRARY_PRIMARY)
    io.failNextWrite.set(NATIVE_LIBRARY_REPLACE_SNAPSHOT, 1)
    const session = createLibraryPersistSession(repo, {
      onSaving() {},
      onSaved() {},
      onError() {},
    })
    session.applyLoad(await repo.load())
    const result = await replaceLibraryFromBackup({
      repository: repo,
      persistCommitted: (library, options) => session.persistCommitted(library, options),
      current: original,
      currentSavedAt: '2026-12-01T00:00:00.000Z',
      currentRevision: 1,
      backupText: exportLibraryBackup(mixedLibrary(), '2026-12-17T00:00:00.000Z'),
    })
    expect(result.ok).toBe(false)
    expect(io.files.get(NATIVE_LIBRARY_PRIMARY)).toBe(primary)
  })
})

describe('backup filename', () => {
  it('includes the app name, a date, and a json extension', () => {
    expect(libraryBackupFileName(new Date('2026-07-04T15:00:00Z'))).toBe(
      'adrik-companion-library-2026-07-04.json',
    )
  })
})

describe('blank 2014 character in a library backup', () => {
  it('preserves a missing-ruleset-compatible 2014 sheet', () => {
    const character = createBlankCharacter({
      name: 'Old Sheet',
      race: 'Dwarf',
      className: 'Cleric',
      subclass: 'Light Domain',
      level: 5,
      ruleset: RULESET_2014_5E,
    })
    const library = emptyAdrikLibrary()
    library.characters[0]!.state = character
    library.characters[0]!.ruleset = RULESET_2014_5E
    const inspected = inspectBackupText(exportLibraryBackup(library, '2026-12-17T00:00:00.000Z'))
    expect(inspected.kind).toBe('library')
    if (inspected.kind !== 'library') return
    expect(inspected.backup.characters[0]?.ruleset).toBe(RULESET_2014_5E)
  })
})
