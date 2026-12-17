import {
  LIBRARY_LAST_GOOD_KEY,
  LIBRARY_STORAGE_KEY,
  LIBRARY_TMP_KEY,
  exportCorruptRaw,
  loadLibraryFromStorage,
  saveLibraryToStorage,
} from './storage.ts'
import type {
  CharacterLibraryRepository,
  LibrarySaveOptions,
  SaveLibraryResult,
} from './characterLibraryRepository.ts'
import type { LocalCharacterLibrary } from '../types.ts'

/**
 * Interim web adapter. Character JSON still lives in localStorage.
 * A future Capacitor adapter must implement `CharacterLibraryRepository`
 * with app-private files or SQLite and must not call these keys.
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
