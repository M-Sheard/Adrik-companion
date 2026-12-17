import type { CharacterRecord, CharacterState, LocalCharacterLibrary, RulesetId } from '../types.ts'
import {
  APP_VERSION,
  DATA_VERSION,
  LIBRARY_FORMAT,
  LIBRARY_FORMAT_VERSION,
} from '../types.ts'
import { parseLibrary } from './characterLibrary.ts'
import { validateBackup } from './validate.ts'

export type LibraryBackupFile = {
  format: typeof LIBRARY_FORMAT
  formatVersion: typeof LIBRARY_FORMAT_VERSION
  version: number
  appVersion: string
  savedAt: string
  app: 'adrik-companion'
  activeCharacterId: string
  characters: CharacterRecord[]
}

export type LibraryBackupSummary = {
  characterCount: number
  archivedCount: number
  activeName: string
  names: string[]
  savedAt: string | null
  appVersion: string | null
  duplicateIds: string[]
}

export type InspectResult =
  | { kind: 'library'; backup: LibraryBackupFile; summary: LibraryBackupSummary }
  | { kind: 'character'; character: CharacterState; ruleset: RulesetId }
  | { kind: 'invalid'; errors: string[] }

export function toLibraryBackup(library: LocalCharacterLibrary, savedAt: string): LibraryBackupFile {
  return {
    format: LIBRARY_FORMAT,
    formatVersion: LIBRARY_FORMAT_VERSION,
    version: DATA_VERSION,
    appVersion: APP_VERSION,
    savedAt,
    app: 'adrik-companion',
    activeCharacterId: library.activeCharacterId,
    characters: library.characters.map((record) => ({
      ...record,
      state: structuredClone(record.state),
    })),
  }
}

export function exportLibraryBackup(library: LocalCharacterLibrary, savedAt: string): string {
  return JSON.stringify(toLibraryBackup(library, savedAt), null, 2)
}

export function summariseLibrary(library: LocalCharacterLibrary, savedAt: string | null): LibraryBackupSummary {
  const active = library.characters.find((record) => record.id === library.activeCharacterId)
  return {
    characterCount: library.characters.length,
    archivedCount: library.characters.filter((record) => record.archived).length,
    activeName: active?.state.identity.name ?? (library.characters.length ? 'Unknown' : 'None'),
    names: library.characters.map((record) => record.state.identity.name),
    savedAt,
    appVersion: APP_VERSION,
    duplicateIds: [],
  }
}

export function validateLibraryBackup(
  raw: unknown,
): { ok: true; library: LocalCharacterLibrary } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const library = parseLibrary(raw, errors)
  if (!library || errors.length) {
    return { ok: false, errors: errors.length ? errors : ['Could not read the character library.'] }
  }
  return { ok: true, library }
}

export function inspectBackupText(text: string): InspectResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { kind: 'invalid', errors: ['That file is not valid JSON.'] }
  }
  const looksLikeLibrary =
    typeof parsed === 'object' &&
    parsed !== null &&
    'format' in parsed &&
    (parsed.format === LIBRARY_FORMAT || parsed.format === 'adrik-table-library')
  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'format' in parsed &&
    parsed.format != null &&
    parsed.format !== LIBRARY_FORMAT &&
    parsed.format !== 'adrik-table-library'
  ) {
    return { kind: 'invalid', errors: ['This file is not an Adrik Companion character library.'] }
  }
  if (looksLikeLibrary) {
    const libraryResult = validateLibraryBackup(parsed)
    if (!libraryResult.ok) return { kind: 'invalid', errors: libraryResult.errors }
    const wrapper = parsed as Record<string, unknown>
    const savedAt = typeof wrapper.savedAt === 'string' ? wrapper.savedAt : null
    const appVersion = typeof wrapper.appVersion === 'string' ? wrapper.appVersion : null
    const summary = summariseLibrary(libraryResult.library, savedAt)
    summary.appVersion = appVersion
    return {
      kind: 'library',
      backup: toLibraryBackup(libraryResult.library, savedAt ?? new Date().toISOString()),
      summary,
    }
  }
  const characterResult = validateBackup(parsed)
  if (characterResult.ok) {
    return { kind: 'character', character: characterResult.character, ruleset: characterResult.ruleset }
  }
  return {
    kind: 'invalid',
    errors: characterResult.errors.length ? characterResult.errors : ['Could not read that backup.'],
  }
}

export function mergeLibraries(
  current: LocalCharacterLibrary,
  incoming: LocalCharacterLibrary,
): LocalCharacterLibrary {
  const used = new Set(current.characters.map((record) => record.id))
  const characters = [...current.characters]
  for (const record of incoming.characters) {
    let id = record.id
    if (used.has(id)) {
      id = crypto.randomUUID()
    }
    used.add(id)
    characters.push({ ...record, id, state: structuredClone(record.state) })
  }
  return {
    ...current,
    characters,
  }
}
