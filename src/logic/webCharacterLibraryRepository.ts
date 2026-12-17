import {
  LIBRARY_LAST_GOOD_KEY,
  LIBRARY_STORAGE_KEY,
  LIBRARY_TMP_KEY,
  exportCorruptRaw,
  loadLibraryFromStorage,
  readSafetySnapshotFromStorage,
  saveLibraryToStorage,
  writeSafetySnapshotToStorage,
} from './storage.ts'
import type {
  CharacterLibraryRepository,
  LibrarySaveOptions,
  SaveLibraryResult,
} from './characterLibraryRepository.ts'
import type { LocalCharacterLibrary } from '../types.ts'

/**
 * Browser / PWA adapter. Character JSON lives in localStorage.
 * The Capacitor Android app uses `nativeCharacterLibraryRepository` instead.
 */
export function createWebCharacterLibraryRepository(): CharacterLibraryRepository {
  return {
    load() {
      return Promise.resolve(loadLibraryFromStorage())
    },
    loadSync() {
      return loadLibraryFromStorage()
    },
    save(library: LocalCharacterLibrary, options: LibrarySaveOptions): Promise<SaveLibraryResult> {
      try {
        return Promise.resolve(saveLibraryToStorage(library, options))
      } catch (error) {
        return Promise.reject(error)
      }
    },
    readCorruptRaw() {
      return Promise.resolve(exportCorruptRaw())
    },
    createSafetySnapshot(library, savedAt, revision) {
      try {
        writeSafetySnapshotToStorage(library, savedAt, revision)
        return Promise.resolve()
      } catch (error) {
        return Promise.reject(error)
      }
    },
    readSafetySnapshot() {
      return Promise.resolve(readSafetySnapshotFromStorage())
    },
    subscribeToExternalWrites(onChange) {
      if (typeof window === 'undefined') return () => {}
      const handler = (event: StorageEvent) => {
        if (event.storageArea && event.storageArea !== localStorage) return
        if (
          event.key &&
          event.key !== LIBRARY_STORAGE_KEY &&
          event.key !== LIBRARY_TMP_KEY &&
          event.key !== LIBRARY_LAST_GOOD_KEY
        ) {
          return
        }
        onChange()
      }
      window.addEventListener('storage', handler)
      return () => window.removeEventListener('storage', handler)
    },
  }
}

export const webCharacterLibraryRepository = createWebCharacterLibraryRepository()
