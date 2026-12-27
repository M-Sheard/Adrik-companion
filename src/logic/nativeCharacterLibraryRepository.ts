import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { emptyLibrary } from './characterLibrary.ts'
import {
  PersistenceError,
  emptyLoadResult,
  type CharacterLibraryRepository,
  type LibraryLoadResult,
  type LibrarySaveOptions,
  type SaveLibraryResult,
} from './characterLibraryRepository.ts'
import {
  assertSafetySnapshotMatches,
  interpretStoredDocuments,
  loadLibraryFromStorage,
  parseLibraryDocument,
  serializeLibraryDocument,
} from './storage.ts'
import type { LocalCharacterLibrary } from '../types.ts'

/**
 * App-private files under Capacitor `Directory.Data`.
 * Android: `getFilesDir()` (not WebView localStorage, cache, or IndexedDB).
 * iOS later: the same plugin + directory maps to the app Documents folder.
 */
export const NATIVE_LIBRARY_DIR = 'adrik-companion'
export const NATIVE_LIBRARY_PRIMARY = 'adrik-companion/library.json'
export const NATIVE_LIBRARY_TMP = 'adrik-companion/library.json.tmp'
export const NATIVE_LIBRARY_LAST_GOOD = 'adrik-companion/library.last-good.json'
export const NATIVE_LIBRARY_CORRUPT = 'adrik-companion/library.corrupt.json'
export const NATIVE_LIBRARY_REPLACE_SNAPSHOT = 'adrik-companion/library.replace-snapshot.json'

export type NativeLibraryIo = {
  read(path: string): Promise<string | null>
  write(path: string, data: string): Promise<void>
  remove(path: string): Promise<void>
}

export type MemoryNativeLibraryIo = NativeLibraryIo & {
  files: Map<string, string>
  failNextWrite: Map<string, number>
  truncateNextWrite: Set<string>
  failAllReads: boolean
  failAllWrites: boolean
}

const UNREADABLE_MESSAGE =
  'The saved library on this device is unreadable. Export it before replacing it.'
const STALE_MESSAGE =
  'This library was updated in another tab. Your latest edits were not written over that copy. Export a backup if you need both versions.'
const UNAVAILABLE_MESSAGE = 'Could not open character storage on this device.'
const MIGRATION_FAILED_MESSAGE =
  'Existing characters were found in the previous on-device store, but they could not be copied into native storage. The original copy has not been deleted.'

function isMissingFileError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /does not exist|not found|ENOENT|OS-PLUG-FILE-0008/i.test(message)
}

function toNativeFailure(error: unknown): PersistenceError {
  if (error instanceof PersistenceError) return error
  const message = error instanceof Error ? error.message : 'Could not save to this device.'
  if (/quota|no space|ENOSPC/i.test(message)) {
    return new PersistenceError(
      'This device is out of storage space. Export a backup before continuing.',
      'quota',
    )
  }
  return new PersistenceError(message, 'failed')
}

export function createMemoryNativeLibraryIo(
  initial: Record<string, string> = {},
): MemoryNativeLibraryIo {
  const files = new Map(Object.entries(initial))
  const io: MemoryNativeLibraryIo = {
    files,
    failNextWrite: new Map(),
    truncateNextWrite: new Set(),
    failAllReads: false,
    failAllWrites: false,
    async read(path) {
      if (io.failAllReads) {
        throw new Error('Native storage is unavailable.')
      }
      return files.has(path) ? files.get(path)! : null
    },
    async write(path, data) {
      if (io.failAllWrites) {
        throw new Error('Native storage is unavailable.')
      }
      const remaining = io.failNextWrite.get(path) ?? 0
      if (remaining > 0) {
        io.failNextWrite.set(path, remaining - 1)
        throw new Error(`Write interrupted: ${path}`)
      }
      if (io.truncateNextWrite.has(path)) {
        io.truncateNextWrite.delete(path)
        files.set(path, data.slice(0, Math.min(24, Math.max(1, data.length - 1))))
        return
      }
      files.set(path, data)
    },
    async remove(path) {
      files.delete(path)
    },
  }
  return io
}

export function createCapacitorNativeLibraryIo(): NativeLibraryIo {
  const directory = Directory.Data
  const encoding = Encoding.UTF8

  async function ensureParent() {
    try {
      await Filesystem.mkdir({
        path: NATIVE_LIBRARY_DIR,
        directory,
        recursive: true,
      })
    } catch (error) {
      if (isMissingFileError(error)) throw error
      // Directory already exists (OS-PLUG-FILE-0010) is fine.
    }
  }

  return {
    async read(path) {
      try {
        const result = await Filesystem.readFile({ path, directory, encoding })
        if (typeof result.data !== 'string') {
          throw new PersistenceError(UNAVAILABLE_MESSAGE, 'unavailable')
        }
        return result.data
      } catch (error) {
        if (error instanceof PersistenceError) throw error
        if (isMissingFileError(error)) return null
        throw error
      }
    },
    async write(path, data) {
      await ensureParent()
      await Filesystem.writeFile({
        path,
        directory,
        encoding,
        data,
        recursive: true,
      })
    },
    async remove(path) {
      try {
        await Filesystem.deleteFile({ path, directory })
      } catch (error) {
        if (isMissingFileError(error)) return
        throw error
      }
    },
  }
}

async function readNativeDocuments(io: NativeLibraryIo) {
  const [primary, tmp, lastGood, corrupt] = await Promise.all([
    io.read(NATIVE_LIBRARY_PRIMARY),
    io.read(NATIVE_LIBRARY_TMP),
    io.read(NATIVE_LIBRARY_LAST_GOOD),
    io.read(NATIVE_LIBRARY_CORRUPT),
  ])
  return { primary, tmp, lastGood, corrupt }
}

async function stashCorrupt(io: NativeLibraryIo, raw: string | null) {
  if (!raw) return
  try {
    await io.write(NATIVE_LIBRARY_CORRUPT, raw)
  } catch {
    // The on-screen error still tells the user not to overwrite.
  }
}

async function writeAndVerify(io: NativeLibraryIo, path: string, body: string) {
  await io.write(path, body)
  const readBack = await io.read(path)
  if (readBack !== body) {
    throw new PersistenceError(
      'The library file could not be verified after writing. The previous copy has not been treated as saved.',
      'failed',
    )
  }
  const parsed = parseLibraryDocument(readBack)
  if (!parsed.library) {
    throw new PersistenceError(
      parsed.errors[0] ?? 'The library file was not valid JSON after writing.',
      'failed',
    )
  }
}

function unavailableResult(errors: string[], library = emptyLibrary(), extra: Partial<LibraryLoadResult> = {}): LibraryLoadResult {
  return {
    library,
    savedAt: extra.savedAt ?? null,
    revision: extra.revision ?? 0,
    corrupt: extra.corrupt ?? false,
    migratedFromLegacy: extra.migratedFromLegacy ?? false,
    errors,
    corruptRaw: extra.corruptRaw ?? null,
    recoveredFrom: extra.recoveredFrom ?? 'none',
    unavailable: true,
  }
}

function isGenuineEmpty(result: LibraryLoadResult): boolean {
  return (
    !result.corrupt &&
    !result.unavailable &&
    result.recoveredFrom === 'none' &&
    !result.migratedFromLegacy &&
    result.library.characters.length === 0 &&
    !result.corruptRaw
  )
}

export function createNativeCharacterLibraryRepository(options?: {
  io?: NativeLibraryIo
  loadLegacy?: () => LibraryLoadResult | Promise<LibraryLoadResult>
}): CharacterLibraryRepository {
  const io = options?.io ?? createCapacitorNativeLibraryIo()
  const loadLegacy = options?.loadLegacy ?? loadLibraryFromStorage

  let writeChain: Promise<unknown> = Promise.resolve()
  function enqueue<T>(work: () => Promise<T>): Promise<T> {
    const next = writeChain.then(work, work)
    writeChain = next.then(
      () => undefined,
      () => undefined,
    )
    return next
  }

  async function loadInternal(): Promise<LibraryLoadResult> {
    let documents: Awaited<ReturnType<typeof readNativeDocuments>>
    try {
      documents = await readNativeDocuments(io)
    } catch (error) {
      const message = error instanceof Error ? error.message : UNAVAILABLE_MESSAGE
      return unavailableResult([message || UNAVAILABLE_MESSAGE])
    }

    const interpreted = interpretStoredDocuments(documents.primary, documents.tmp, documents.lastGood)
    if (interpreted) {
      if (interpreted.corruptRaw) await stashCorrupt(io, interpreted.corruptRaw)
      return interpreted
    }

    let legacy: LibraryLoadResult
    try {
      legacy = await loadLegacy()
    } catch (error) {
      const message = error instanceof Error ? error.message : UNAVAILABLE_MESSAGE
      return unavailableResult([message || UNAVAILABLE_MESSAGE])
    }

    if (isGenuineEmpty(legacy)) {
      return emptyLoadResult()
    }

    if (legacy.corrupt && legacy.recoveredFrom === 'none') {
      await stashCorrupt(io, legacy.corruptRaw)
      return {
        ...legacy,
        migratedFromLegacy: false,
      }
    }

    try {
      const saved = await saveInternal(legacy.library, {
        expectedRevision: 0,
        overwriteUnreadable: true,
      })
      const verified = parseLibraryDocument((await io.read(NATIVE_LIBRARY_PRIMARY)) ?? '')
      if (!verified.library) {
        throw new PersistenceError(MIGRATION_FAILED_MESSAGE, 'failed')
      }
      return {
        library: verified.library,
        savedAt: saved.savedAt,
        revision: saved.revision,
        corrupt: false,
        migratedFromLegacy: true,
        errors: [],
        corruptRaw: null,
        recoveredFrom: 'legacy',
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : MIGRATION_FAILED_MESSAGE
      return unavailableResult([MIGRATION_FAILED_MESSAGE, message], legacy.library, {
        savedAt: legacy.savedAt,
        revision: legacy.revision,
        recoveredFrom: legacy.recoveredFrom,
        corruptRaw: legacy.corruptRaw,
        corrupt: legacy.corrupt,
      })
    }
  }

  async function saveInternal(
    library: LocalCharacterLibrary,
    saveOptions: LibrarySaveOptions,
  ): Promise<SaveLibraryResult> {
    const documents = await readNativeDocuments(io)
    const interpreted = interpretStoredDocuments(documents.primary, documents.tmp, documents.lastGood)
    const primaryParsed = documents.primary ? parseLibraryDocument(documents.primary) : null
    const primaryValid = Boolean(primaryParsed?.library)
    const recovered = !primaryValid && interpreted?.library &&
      (interpreted.recoveredFrom === 'tmp' || interpreted.recoveredFrom === 'last-good')

    if (primaryValid) {
      if (primaryParsed!.revision !== saveOptions.expectedRevision) {
        throw new PersistenceError(STALE_MESSAGE, 'stale')
      }
    } else if (recovered) {
      if (interpreted.revision !== saveOptions.expectedRevision) {
        throw new PersistenceError(STALE_MESSAGE, 'stale')
      }
      if (documents.primary) await stashCorrupt(io, documents.primary)
    } else if ((documents.primary || documents.tmp || documents.lastGood) && !saveOptions.overwriteUnreadable) {
      if (documents.primary) await stashCorrupt(io, documents.primary)
      throw new PersistenceError(UNREADABLE_MESSAGE, 'unreadable')
    } else if (!interpreted && !saveOptions.overwriteUnreadable) {
      if (documents.corrupt) {
        throw new PersistenceError(UNREADABLE_MESSAGE, 'unreadable')
      }
      const leftover = await loadLegacy()
      if (leftover.corrupt && leftover.recoveredFrom === 'none') {
        await stashCorrupt(io, leftover.corruptRaw)
        throw new PersistenceError(UNREADABLE_MESSAGE, 'unreadable')
      }
      if (leftover.library.characters.length > 0 && library.characters.length === 0) {
        throw new PersistenceError(
          'Existing characters on this device have not been copied into native storage yet.',
          'unreadable',
        )
      }
    }

    const baseRevision = primaryValid ? primaryParsed!.revision : saveOptions.expectedRevision
    const revision = baseRevision + 1
    const savedAt = new Date().toISOString()
    const body = serializeLibraryDocument(library, savedAt, revision)

    try {
      await writeAndVerify(io, NATIVE_LIBRARY_TMP, body)
      await writeAndVerify(io, NATIVE_LIBRARY_PRIMARY, body)
      try {
        await writeAndVerify(io, NATIVE_LIBRARY_LAST_GOOD, body)
      } catch {
        // Primary is already verified. Keep last-good as the previous copy if this fails.
      }
      try {
        await io.remove(NATIVE_LIBRARY_TMP)
      } catch {
        // Tmp leftover is still a valid recovery source.
      }
    } catch (error) {
      throw toNativeFailure(error)
    }

    return { savedAt, revision }
  }

  return {
    load() {
      return enqueue(loadInternal)
    },
    save(library, saveOptions) {
      return enqueue(() => saveInternal(library, saveOptions))
    },
    async readCorruptRaw() {
      try {
        return await io.read(NATIVE_LIBRARY_CORRUPT)
      } catch {
        return null
      }
    },
    createSafetySnapshot(library, savedAt, revision) {
      return enqueue(async () => {
        const body = serializeLibraryDocument(library, savedAt, revision)
        await writeAndVerify(io, NATIVE_LIBRARY_REPLACE_SNAPSHOT, body)
        assertSafetySnapshotMatches(body, library)
      })
    },
    async readSafetySnapshot() {
      try {
        return await io.read(NATIVE_LIBRARY_REPLACE_SNAPSHOT)
      } catch {
        return null
      }
    },
  }
}
