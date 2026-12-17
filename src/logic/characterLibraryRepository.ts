import { emptyLibrary } from './characterLibrary.ts'
import type { LocalCharacterLibrary } from '../types.ts'

/**
 * Persistence port for the character library.
 *
 * Character create / update / delete / duplicate / switch stay in
 * `characterLibrary.ts` as pure functions. This port only loads and saves the
 * whole library blob — that is the I/O unit the app actually uses.
 *
 * CRUD is therefore: mutate with `characterLibrary.ts`, then `save`.
 * Backups stay in `backup.ts` and never call this port.
 */

export type LibraryRecoverySource = 'primary' | 'tmp' | 'last-good' | 'legacy' | 'none'

export type LibraryLoadResult = {
  library: LocalCharacterLibrary
  savedAt: string | null
  /** Monotonic storage revision. Missing/legacy payloads count as 0. */
  revision: number
  corrupt: boolean
  migratedFromLegacy: boolean
  errors: string[]
  corruptRaw: string | null
  recoveredFrom: LibraryRecoverySource
  /**
   * Native I/O could not be completed. The hook must not treat this as an empty
   * first install or allow writes.
   */
  unavailable?: boolean
}

export type LibrarySaveOptions = {
  /**
   * Revision this client last loaded or saved. A different on-disk revision
   * means another instance wrote first; the save is refused.
   */
  expectedRevision: number
  /**
   * Replace an unreadable primary after the user has been shown the corrupt
   * banner. Normal edits must not set this.
   */
  overwriteUnreadable?: boolean
}

export type SaveLibraryResult = {
  savedAt: string
  revision: number
}

export type PersistenceErrorCode = 'quota' | 'stale' | 'unreadable' | 'unavailable' | 'failed'

export class PersistenceError extends Error {
  readonly code: PersistenceErrorCode

  constructor(message: string, code: PersistenceErrorCode) {
    super(message)
    this.name = 'PersistenceError'
    this.code = code
  }
}

export function isPersistenceError(error: unknown): error is PersistenceError {
  return error instanceof PersistenceError
}

export function toPersistenceError(error: unknown): PersistenceError {
  if (error instanceof PersistenceError) return error
  if (error instanceof Error) return new PersistenceError(error.message, 'failed')
  return new PersistenceError('Could not save to this device.', 'failed')
}

export type CharacterLibraryRepository = {
  /** Read the library. Does not write. Distinguishes empty, legacy, and corrupt. */
  load(): Promise<LibraryLoadResult>
  /**
   * Write the whole library. Rejects on quota, stale revision, or unreadable
   * primary (unless `overwriteUnreadable`).
   */
  save(library: LocalCharacterLibrary, options: LibrarySaveOptions): Promise<SaveLibraryResult>
  /** Raw unreadable payload, if one was stashed. */
  readCorruptRaw(): Promise<string | null>
  /**
   * App-private copy of the current library taken immediately before a replace.
   * Must write and verify before the caller commits the backup.
   */
  createSafetySnapshot(
    library: LocalCharacterLibrary,
    savedAt: string,
    revision: number,
  ): Promise<void>
  /** Raw safety snapshot, if one was written. Used by tests and recovery. */
  readSafetySnapshot(): Promise<string | null>
  /**
   * Optional. Web adapter uses `storage` events. Native adapters may omit this.
   * The callback must not assume it runs in the same tab that wrote.
   */
  subscribeToExternalWrites?(onChange: () => void): () => void
  /**
   * Optional. Web localStorage can answer on the first paint without a flash of
   * an empty library. Native adapters will omit this; the hook then loads async.
   */
  loadSync?(): LibraryLoadResult
}

export type PersistStatus = 'idle' | 'saving' | 'saved' | 'error'

type PersistCallbacks = {
  onSaving: () => void
  onSaved: (result: SaveLibraryResult) => void
  onError: (error: PersistenceError) => void
}

type PendingWrite = {
  library: LocalCharacterLibrary
  options: Omit<LibrarySaveOptions, 'expectedRevision'>
}

export type LibraryPersistSession = {
  applyLoad: (result: LibraryLoadResult) => void
  revision: () => number
  persist: (
    library: LocalCharacterLibrary,
    options?: Omit<LibrarySaveOptions, 'expectedRevision'>,
  ) => Promise<void>
  /**
   * Wait for the persist queue to idle, then save this library and resolve only
   * after the repository confirms the write. Rejects without treating the save
   * as success.
   */
  persistCommitted: (
    library: LocalCharacterLibrary,
    options?: Omit<LibrarySaveOptions, 'expectedRevision'>,
  ) => Promise<SaveLibraryResult>
}

/**
 * Serialises saves so a later in-memory library cannot be overwritten by an
 * earlier write finishing last. Native I/O is async; this queue is the
 * in-process safeguard. Cross-instance races use `expectedRevision`.
 */
export function createLibraryPersistSession(
  repository: CharacterLibraryRepository,
  callbacks: PersistCallbacks,
): LibraryPersistSession {
  let expectedRevision = 0
  let writing = false
  let pending: PendingWrite | null = null
  /** True only after a last-good/tmp recovery, so the next save can replace unreadable primary. */
  let recoverUnreadable = false
  let idleWaiters: Array<() => void> = []

  function notifyIdle() {
    if (writing || pending) return
    const waiters = idleWaiters
    idleWaiters = []
    for (const waiter of waiters) waiter()
  }

  function whenIdle(): Promise<void> {
    if (!writing && !pending) return Promise.resolve()
    return new Promise((resolve) => {
      idleWaiters.push(resolve)
    })
  }

  async function drain() {
    if (writing) return
    writing = true
    callbacks.onSaving()
    try {
      while (pending) {
        const next = pending
        pending = null
        try {
          const saved = await repository.save(next.library, {
            expectedRevision,
            overwriteUnreadable: next.options.overwriteUnreadable || recoverUnreadable,
          })
          expectedRevision = saved.revision
          recoverUnreadable = false
          if (!pending) callbacks.onSaved(saved)
        } catch (error) {
          if (!pending) {
            callbacks.onError(toPersistenceError(error))
            break
          }
        }
      }
    } finally {
      writing = false
    }
    if (pending) await drain()
    else notifyIdle()
  }

  return {
    applyLoad(result) {
      expectedRevision = result.revision
      recoverUnreadable = result.corrupt && result.recoveredFrom !== 'none'
    },
    revision() {
      return expectedRevision
    },
    persist(library, options = {}) {
      pending = { library, options }
      return drain()
    },
    async persistCommitted(library, options = {}) {
      await whenIdle()
      writing = true
      callbacks.onSaving()
      try {
        const saved = await repository.save(library, {
          expectedRevision,
          overwriteUnreadable: options.overwriteUnreadable || recoverUnreadable,
        })
        expectedRevision = saved.revision
        recoverUnreadable = false
        callbacks.onSaved(saved)
        return saved
      } catch (error) {
        const persistenceError = toPersistenceError(error)
        callbacks.onError(persistenceError)
        throw persistenceError
      } finally {
        writing = false
        if (pending) await drain()
        else notifyIdle()
      }
    },
  }
}

export function createMemoryCharacterLibraryRepository(options?: {
  failNextSaves?: number
  delayMs?: number
  quotaAfterRevision?: number
  failNextSnapshots?: number
}): CharacterLibraryRepository & {
  stored: { library: LocalCharacterLibrary; savedAt: string; revision: number } | null
  corruptRaw: string | null
  snapshot: string | null
  setCorruptRaw: (raw: string | null) => void
  failNextSaves: number
  failNextSnapshots: number
} {
  const adapter: {
    stored: { library: LocalCharacterLibrary; savedAt: string; revision: number } | null
    corruptRaw: string | null
    snapshot: string | null
    failNextSaves: number
    failNextSnapshots: number
    setCorruptRaw: (raw: string | null) => void
    load(): Promise<LibraryLoadResult>
    save(library: LocalCharacterLibrary, saveOptions: LibrarySaveOptions): Promise<SaveLibraryResult>
    readCorruptRaw(): Promise<string | null>
    createSafetySnapshot(
      library: LocalCharacterLibrary,
      savedAt: string,
      revision: number,
    ): Promise<void>
    readSafetySnapshot(): Promise<string | null>
  } = {
    stored: null,
    corruptRaw: null,
    snapshot: null,
    failNextSaves: options?.failNextSaves ?? 0,
    failNextSnapshots: options?.failNextSnapshots ?? 0,
    setCorruptRaw(raw) {
      adapter.corruptRaw = raw
    },
    async load() {
      if (adapter.corruptRaw && !adapter.stored) {
        return {
          library: emptyLibrary(),
          savedAt: null,
          revision: 0,
          corrupt: true,
          migratedFromLegacy: false,
          errors: ['The saved library could not be read.'],
          corruptRaw: adapter.corruptRaw,
          recoveredFrom: 'none',
        }
      }
      if (!adapter.stored) {
        return {
          library: emptyLibrary(),
          savedAt: null,
          revision: 0,
          corrupt: false,
          migratedFromLegacy: false,
          errors: [],
          corruptRaw: adapter.corruptRaw,
          recoveredFrom: 'none',
        }
      }
      return {
        library: adapter.stored.library,
        savedAt: adapter.stored.savedAt,
        revision: adapter.stored.revision,
        corrupt: Boolean(adapter.corruptRaw),
        migratedFromLegacy: false,
        errors: adapter.corruptRaw ? ['The saved library could not be read.'] : [],
        corruptRaw: adapter.corruptRaw,
        recoveredFrom: adapter.corruptRaw ? 'last-good' : 'primary',
      }
    },
    async save(library, saveOptions) {
      if (options?.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs))
      }
      if (adapter.failNextSaves > 0) {
        adapter.failNextSaves -= 1
        throw new PersistenceError('Could not save to this device.', 'failed')
      }
      const currentRevision = adapter.stored?.revision ?? 0
      if (adapter.corruptRaw && !adapter.stored && !saveOptions.overwriteUnreadable) {
        throw new PersistenceError(
          'The saved library on this device is unreadable. Export it before replacing it.',
          'unreadable',
        )
      }
      if (adapter.stored && currentRevision !== saveOptions.expectedRevision) {
        throw new PersistenceError(
          'This library was updated in another tab. Your latest edits were not written over that copy. Export a backup if you need both versions.',
          'stale',
        )
      }
      const revision = currentRevision + 1
      if (options?.quotaAfterRevision != null && revision > options.quotaAfterRevision) {
        throw new PersistenceError(
          'This device is out of storage space. Export a backup before continuing.',
          'quota',
        )
      }
      const savedAt = new Date().toISOString()
      adapter.stored = { library, savedAt, revision }
      if (saveOptions.overwriteUnreadable) adapter.corruptRaw = null
      return { savedAt, revision }
    },
    async readCorruptRaw() {
      return adapter.corruptRaw
    },
    async createSafetySnapshot(library, savedAt, revision) {
      if (adapter.failNextSnapshots > 0) {
        adapter.failNextSnapshots -= 1
        throw new PersistenceError(
          'Could not create a safety copy of the current library. Nothing was replaced.',
          'failed',
        )
      }
      adapter.snapshot = JSON.stringify({ ...library, savedAt, revision })
    },
    async readSafetySnapshot() {
      return adapter.snapshot
    },
  }
  return adapter
}

export function emptyLoadResult(): LibraryLoadResult {
  return {
    library: emptyLibrary(),
    savedAt: null,
    revision: 0,
    corrupt: false,
    migratedFromLegacy: false,
    errors: [],
    corruptRaw: null,
    recoveredFrom: 'none',
  }
}
