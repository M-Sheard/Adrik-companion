import { createDefaultAdrik } from '../data/defaults.ts'
import type { CharacterState } from '../types.ts'
import { migrateCharacter, parseCharacter, toBackup } from './validate.ts'

export const STORAGE_KEY = 'adrik-companion-v1'

export type LoadResult = {
  character: CharacterState
  savedAt: string | null
  corrupt: boolean
}

export function loadCharacter(): LoadResult {
  if (typeof localStorage === 'undefined') {
    return { character: createDefaultAdrik(), savedAt: null, corrupt: false }
  }
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return { character: createDefaultAdrik(), savedAt: null, corrupt: false }
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    const errors: string[] = []
    const wrapper = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
    const payload = wrapper.character ?? parsed
    const character = parseCharacter(payload, errors)
    if (!character || errors.length) {
      return { character: createDefaultAdrik(), savedAt: null, corrupt: true }
    }
    const savedAt = typeof wrapper.savedAt === 'string' ? wrapper.savedAt : null
    return { character: migrateCharacter(character), savedAt, corrupt: false }
  } catch {
    return { character: createDefaultAdrik(), savedAt: null, corrupt: true }
  }
}

export function saveCharacter(character: CharacterState): string {
  const savedAt = new Date().toISOString()
  const body = JSON.stringify(toBackup(character, savedAt))
  localStorage.setItem(STORAGE_KEY, body)
  return savedAt
}

export function exportBackup(character: CharacterState, savedAt: string): string {
  return JSON.stringify(toBackup(character, savedAt), null, 2)
}
