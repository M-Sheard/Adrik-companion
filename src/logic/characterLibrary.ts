import { createDefaultAdrik } from '../data/defaults.ts'
import type { CharacterRecord, CharacterState, LocalCharacterLibrary } from '../types.ts'
import {
  ADRIK_LOCAL_ID,
  LIBRARY_FORMAT,
  LIBRARY_FORMAT_VERSION,
  RULESET_2014_5E,
} from '../types.ts'
import { migrateCharacter, parseCharacter } from './validate.ts'

export type WrapOptions = {
  id?: string
  ownerUserId?: string | null
  createdAt?: string
  updatedAt?: string
  archived?: boolean
}

function cloneState(state: CharacterState): CharacterState {
  return structuredClone(state)
}

export function wrapCharacter(state: CharacterState, options: WrapOptions = {}): CharacterRecord {
  const snapshot = cloneState(state)
  const now = options.updatedAt ?? options.createdAt ?? new Date().toISOString()
  return {
    id: options.id ?? crypto.randomUUID(),
    ownerUserId: options.ownerUserId ?? null,
    ruleset: RULESET_2014_5E,
    schemaVersion: snapshot.version,
    createdAt: options.createdAt ?? now,
    updatedAt: options.updatedAt ?? now,
    archived: options.archived ?? false,
    state: snapshot,
  }
}

export function unwrapCharacter(record: CharacterRecord): CharacterState {
  return record.state
}

export function activeCharacter(library: LocalCharacterLibrary): CharacterRecord | undefined {
  return library.characters.find((record) => record.id === library.activeCharacterId)
}

export function activeCharacterState(library: LocalCharacterLibrary): CharacterState | undefined {
  const record = activeCharacter(library)
  return record ? unwrapCharacter(record) : undefined
}

/**
 * Convert the current single-character backup into a library without writing storage.
 * Existing localStorage stays untouched until a later phase opts in.
 */
export function libraryFromLegacyPayload(raw: unknown, savedAt?: string): {
  library: LocalCharacterLibrary
  fromLegacy: boolean
  errors: string[]
} {
  const errors: string[] = []
  const wrapper = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  if (wrapper.format === LIBRARY_FORMAT && Array.isArray(wrapper.characters)) {
    const library = wrapper as unknown as LocalCharacterLibrary
    return { library, fromLegacy: false, errors }
  }
  const payload = wrapper.character ?? raw
  const character = parseCharacter(payload, errors)
  const state = character ? migrateCharacter(character) : createDefaultAdrik()
  const timestamp =
    typeof wrapper.savedAt === 'string' ? wrapper.savedAt : savedAt ?? new Date().toISOString()
  const record = wrapCharacter(state, {
    id: ADRIK_LOCAL_ID,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  return {
    library: {
      format: LIBRARY_FORMAT,
      formatVersion: LIBRARY_FORMAT_VERSION,
      activeCharacterId: record.id,
      characters: [record],
    },
    fromLegacy: true,
    errors,
  }
}

export function replaceActiveState(
  library: LocalCharacterLibrary,
  next: CharacterState,
  updatedAt = new Date().toISOString(),
): LocalCharacterLibrary {
  const snapshot = cloneState(next)
  return {
    ...library,
    characters: library.characters.map((record) =>
      record.id === library.activeCharacterId
        ? { ...record, updatedAt, schemaVersion: snapshot.version, state: snapshot }
        : { ...record, state: cloneState(record.state) },
    ),
  }
}
