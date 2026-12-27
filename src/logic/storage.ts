import { createBlankCharacter } from '../data/defaults.ts'
import type { CharacterState, LocalCharacterLibrary, RulesetId } from '../types.ts'
import { ADRIK_LOCAL_ID, RULESET_2014_5E } from '../types.ts'
import { parseRulesetField } from './ruleset.ts'
import {
  emptyLibrary,
  ensureActive,
  libraryFromLegacyPayload,
  parseLibrary,
} from './characterLibrary.ts'
import { migrateCharacter, parseCharacter, toBackup } from './validate.ts'
import {
  PersistenceError,
  type LibraryLoadResult,
  type LibrarySaveOptions,
  type SaveLibraryResult,
} from './characterLibraryRepository.ts'

export const STORAGE_KEY = 'adrik-companion-v1'
export const LIBRARY_STORAGE_KEY = 'adrik-companion-library-v1'
export const LIBRARY_TMP_KEY = 'adrik-companion-library-v1-tmp'
export const LIBRARY_LAST_GOOD_KEY = 'adrik-companion-library-v1-last-good'
export const LIBRARY_CORRUPT_KEY = 'adrik-companion-library-v1-corrupt'
export const LIBRARY_REPLACE_SNAPSHOT_KEY = 'adrik-companion-library-v1-replace-snapshot'

export type LoadResult = {
  character: CharacterState
  savedAt: string | null
  corrupt: boolean
}

export type { LibraryLoadResult }

function readItem(key: string): string | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage.getItem(key)
}

function writeItem(key: string, value: string) {
  localStorage.setItem(key, value)
}

function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22)
}

function blankSheet(ruleset: RulesetId = RULESET_2014_5E): CharacterState {
  return createBlankCharacter({
    name: 'Unnamed character',
    race: '',
    className: '',
    subclass: '',
    level: 1,
    ruleset,
  })
}

export function loadCharacter(): LoadResult {
  if (typeof localStorage === 'undefined') {
    return { character: blankSheet(), savedAt: null, corrupt: false }
  }
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return { character: blankSheet(), savedAt: null, corrupt: false }
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    const errors: string[] = []
    const wrapper = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
    const payload = wrapper.character ?? parsed
    const rulesetResult = parseRulesetField(wrapper.ruleset)
    const ruleset = rulesetResult.ok ? rulesetResult.ruleset : RULESET_2014_5E
    const character = parseCharacter(payload, errors, ruleset)
    if (!character || errors.length) {
      return { character: blankSheet(ruleset), savedAt: null, corrupt: true }
    }
    const savedAt = typeof wrapper.savedAt === 'string' ? wrapper.savedAt : null
    return { character: migrateCharacter(character, ruleset), savedAt, corrupt: false }
  } catch {
    return { character: blankSheet(), savedAt: null, corrupt: true }
  }
}

export function saveCharacter(character: CharacterState): string {
  const savedAt = new Date().toISOString()
  const body = JSON.stringify(toBackup(character, savedAt, RULESET_2014_5E))
  localStorage.setItem(STORAGE_KEY, body)
  return savedAt
}

function parseRevision(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0
}

export function serializeLibraryDocument(
  library: LocalCharacterLibrary,
  savedAt: string,
  revision: number,
): string {
  return JSON.stringify({
    ...ensureActive(library),
    savedAt,
    revision,
  })
}

export function parseLibraryDocument(raw: string): {
  library: LocalCharacterLibrary | null
  savedAt: string | null
  revision: number
  errors: string[]
} {
  const errors: string[] = []
  try {
    const parsed: unknown = JSON.parse(raw)
    const library = parseLibrary(parsed, errors)
    const wrapper = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
    const savedAt = typeof wrapper.savedAt === 'string' ? wrapper.savedAt : null
    const revision = parseRevision(wrapper.revision)
    if (library && errors.length === 0) {
      return { library: ensureActive(library), savedAt, revision, errors: [] }
    }
    return {
      library: null,
      savedAt,
      revision,
      errors: errors.length ? errors : ['The saved library could not be read.'],
    }
  } catch {
    return { library: null, savedAt: null, revision: 0, errors: ['The saved library is not valid JSON.'] }
  }
}

function stashCorrupt(raw: string) {
  try {
    writeItem(LIBRARY_CORRUPT_KEY, raw)
  } catch {
    // Keep going; the on-screen error still tells the user not to overwrite.
  }
}

function recoveredResult(
  parsed: { library: LocalCharacterLibrary; savedAt: string | null; revision: number },
  recoveredFrom: LibraryLoadResult['recoveredFrom'],
  corrupt: boolean,
  errors: string[],
  corruptRaw: string | null,
): LibraryLoadResult {
  return {
    library: parsed.library,
    savedAt: parsed.savedAt,
    revision: parsed.revision,
    corrupt,
    migratedFromLegacy: false,
    errors,
    corruptRaw,
    recoveredFrom,
  }
}

/**
 * Shared recovery for web keys and native files. Returns null when none of the
 * documents exist so the caller can try a legacy source or a genuine empty library.
 */
export function interpretStoredDocuments(
  primaryRaw: string | null,
  tmpRaw: string | null,
  lastGoodRaw: string | null,
): LibraryLoadResult | null {
  if (!primaryRaw && !tmpRaw && !lastGoodRaw) return null

  if (primaryRaw) {
    const primary = parseLibraryDocument(primaryRaw)
    if (primary.library) {
      return recoveredResult(
        { library: primary.library, savedAt: primary.savedAt, revision: primary.revision },
        'primary',
        false,
        [],
        null,
      )
    }
    if (tmpRaw) {
      const tmp = parseLibraryDocument(tmpRaw)
      if (tmp.library) {
        return recoveredResult(
          { library: tmp.library, savedAt: tmp.savedAt, revision: tmp.revision },
          'tmp',
          true,
          primary.errors,
          primaryRaw,
        )
      }
    }
    if (lastGoodRaw) {
      const lastGood = parseLibraryDocument(lastGoodRaw)
      if (lastGood.library) {
        return recoveredResult(
          { library: lastGood.library, savedAt: lastGood.savedAt, revision: lastGood.revision },
          'last-good',
          true,
          primary.errors,
          primaryRaw,
        )
      }
    }
    return {
      library: emptyLibrary(),
      savedAt: null,
      revision: 0,
      corrupt: true,
      migratedFromLegacy: false,
      errors: primary.errors,
      corruptRaw: primaryRaw,
      recoveredFrom: 'none',
    }
  }

  if (tmpRaw) {
    const tmp = parseLibraryDocument(tmpRaw)
    if (tmp.library) {
      return recoveredResult(
        { library: tmp.library, savedAt: tmp.savedAt, revision: tmp.revision },
        'tmp',
        false,
        [],
        null,
      )
    }
    if (lastGoodRaw) {
      const lastGood = parseLibraryDocument(lastGoodRaw)
      if (lastGood.library) {
        return recoveredResult(
          { library: lastGood.library, savedAt: lastGood.savedAt, revision: lastGood.revision },
          'last-good',
          true,
          tmp.errors,
          tmpRaw,
        )
      }
    }
    return {
      library: emptyLibrary(),
      savedAt: null,
      revision: 0,
      corrupt: true,
      migratedFromLegacy: false,
      errors: tmp.errors,
      corruptRaw: tmpRaw,
      recoveredFrom: 'none',
    }
  }

  const lastGood = parseLibraryDocument(lastGoodRaw!)
  if (lastGood.library) {
    return recoveredResult(
      { library: lastGood.library, savedAt: lastGood.savedAt, revision: lastGood.revision },
      'last-good',
      false,
      [],
      null,
    )
  }
  return {
    library: emptyLibrary(),
    savedAt: null,
    revision: 0,
    corrupt: true,
    migratedFromLegacy: false,
    errors: lastGood.errors,
    corruptRaw: lastGoodRaw,
    recoveredFrom: 'none',
  }
}

export function loadLibraryFromStorage(): LibraryLoadResult {
  if (typeof localStorage === 'undefined') {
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

  const interpreted = interpretStoredDocuments(
    readItem(LIBRARY_STORAGE_KEY),
    readItem(LIBRARY_TMP_KEY),
    readItem(LIBRARY_LAST_GOOD_KEY),
  )
  if (interpreted) {
    if (interpreted.corruptRaw) stashCorrupt(interpreted.corruptRaw)
    return interpreted
  }

  const legacy = loadCharacter()
  if (!readItem(STORAGE_KEY)) {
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
  const payload = readLegacyPayload()
  const migrated = libraryFromLegacyPayload(payload, legacy.savedAt ?? undefined, { id: ADRIK_LOCAL_ID })
  return {
    library: migrated.library,
    savedAt: legacy.savedAt,
    revision: 0,
    corrupt: legacy.corrupt || migrated.errors.length > 0,
    migratedFromLegacy: true,
    errors: migrated.errors,
    corruptRaw: legacy.corrupt ? readItem(STORAGE_KEY) : null,
    recoveredFrom: 'legacy',
  }
}

function readLegacyPayload(): unknown {
  try {
    const raw = readItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined
  }
}

function readExpectedRevisionFromDisk(): number {
  const primaryRaw = readItem(LIBRARY_STORAGE_KEY)
  if (!primaryRaw) return 0
  return parseLibraryDocument(primaryRaw).revision
}

export function saveLibraryToStorage(
  library: LocalCharacterLibrary,
  options: LibrarySaveOptions,
): SaveLibraryResult {
  const primaryRaw = readItem(LIBRARY_STORAGE_KEY)
  const tmpRaw = readItem(LIBRARY_TMP_KEY)
  const lastGoodRaw = readItem(LIBRARY_LAST_GOOD_KEY)
  const primary = primaryRaw ? parseLibraryDocument(primaryRaw) : null
  const primaryValid = Boolean(primary?.library)
  const interpreted = interpretStoredDocuments(primaryRaw, tmpRaw, lastGoodRaw)
  const recovered = !primaryValid && interpreted?.library &&
    (interpreted.recoveredFrom === 'tmp' || interpreted.recoveredFrom === 'last-good')

  if (primaryValid) {
    const storedRevision = primary!.revision
    if (storedRevision !== options.expectedRevision) {
      throw new PersistenceError(
        'This library was updated in another tab. Your latest edits were not written over that copy. Export a backup if you need both versions.',
        'stale',
      )
    }
  } else if (recovered) {
    if (interpreted.revision !== options.expectedRevision) {
      throw new PersistenceError(
        'This library was updated in another tab. Your latest edits were not written over that copy. Export a backup if you need both versions.',
        'stale',
      )
    }
    if (primaryRaw) stashCorrupt(primaryRaw)
  } else if ((primaryRaw || tmpRaw || lastGoodRaw) && !options.overwriteUnreadable) {
    throw new PersistenceError(
      'The saved library on this device is unreadable. Export it before replacing it.',
      'unreadable',
    )
  }

  const baseRevision = primaryValid ? primary!.revision : recovered ? interpreted.revision : options.expectedRevision
  const revision = baseRevision + 1
  const savedAt = new Date().toISOString()
  const body = serializeLibraryDocument(library, savedAt, revision)
  try {
    writeItem(LIBRARY_TMP_KEY, body)
    writeItem(LIBRARY_STORAGE_KEY, body)
    writeItem(LIBRARY_LAST_GOOD_KEY, body)
    localStorage.removeItem(LIBRARY_TMP_KEY)
  } catch (error) {
    if (isQuotaError(error)) {
      throw new PersistenceError(
        'This device is out of storage space. Export a backup before continuing.',
        'quota',
      )
    }
    throw toStorageFailure(error)
  }
  return { savedAt, revision }
}

function toStorageFailure(error: unknown): PersistenceError {
  if (error instanceof PersistenceError) return error
  if (error instanceof Error) return new PersistenceError(error.message, 'failed')
  return new PersistenceError('Could not save to this device.', 'failed')
}

/** @deprecated Tests and the web adapter should prefer the repository. */
export function loadLibrary(): LibraryLoadResult {
  return loadLibraryFromStorage()
}

/**
 * Test helper. Reads the current on-disk revision when one is not supplied so
 * existing one-at-a-time tests keep working.
 */
export function saveLibrary(library: LocalCharacterLibrary, expectedRevision?: number): string {
  const revision = expectedRevision ?? readExpectedRevisionFromDisk()
  return saveLibraryToStorage(library, { expectedRevision: revision }).savedAt
}

export function exportBackup(character: CharacterState, savedAt: string, ruleset: RulesetId = RULESET_2014_5E): string {
  return JSON.stringify(toBackup(character, savedAt, ruleset), null, 2)
}

export function exportCorruptRaw(): string | null {
  return readItem(LIBRARY_CORRUPT_KEY)
}

export function assertSafetySnapshotMatches(
  body: string,
  library: LocalCharacterLibrary,
): void {
  const parsed = parseLibraryDocument(body)
  if (!parsed.library) {
    throw new PersistenceError(
      'The safety copy of the current library could not be verified. Nothing was replaced.',
      'failed',
    )
  }
  const expected = new Set(library.characters.map((record) => record.id))
  const got = new Set(parsed.library.characters.map((record) => record.id))
  if (expected.size !== got.size || [...expected].some((id) => !got.has(id))) {
    throw new PersistenceError(
      'The safety copy did not match the current library. Nothing was replaced.',
      'failed',
    )
  }
}

export function writeSafetySnapshotToStorage(
  library: LocalCharacterLibrary,
  savedAt: string,
  revision: number,
) {
  const body = serializeLibraryDocument(library, savedAt, revision)
  writeItem(LIBRARY_REPLACE_SNAPSHOT_KEY, body)
  const readBack = readItem(LIBRARY_REPLACE_SNAPSHOT_KEY)
  if (readBack !== body) {
    throw new PersistenceError(
      'The safety copy of the current library could not be verified. Nothing was replaced.',
      'failed',
    )
  }
  assertSafetySnapshotMatches(readBack, library)
}

export function readSafetySnapshotFromStorage(): string | null {
  return readItem(LIBRARY_REPLACE_SNAPSHOT_KEY)
}

export function clearLibraryForTests() {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(LIBRARY_STORAGE_KEY)
  localStorage.removeItem(LIBRARY_TMP_KEY)
  localStorage.removeItem(LIBRARY_LAST_GOOD_KEY)
  localStorage.removeItem(LIBRARY_CORRUPT_KEY)
  localStorage.removeItem(LIBRARY_REPLACE_SNAPSHOT_KEY)
}
