import { isNativeApp } from '../platform/nativeShell.ts'
import type { CharacterLibraryRepository } from './characterLibraryRepository.ts'
import { createNativeCharacterLibraryRepository } from './nativeCharacterLibraryRepository.ts'
import { webCharacterLibraryRepository } from './webCharacterLibraryRepository.ts'

let cached: CharacterLibraryRepository | null = null

/**
 * Android Capacitor: native JSON files. Browser / PWA: existing localStorage adapter.
 * Cached so React default-args do not create a new adapter every render.
 */
export function getCharacterLibraryRepository(): CharacterLibraryRepository {
  if (!cached) {
    cached = isNativeApp()
      ? createNativeCharacterLibraryRepository()
      : webCharacterLibraryRepository
  }
  return cached
}
