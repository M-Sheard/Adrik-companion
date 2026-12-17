import {
  exportLibraryBackup,
  inspectBackupText,
  libraryBackupFileName,
  mergeLibrariesWithReport,
  validateLibraryBackup,
  type InspectResult,
  type LibraryBackupSummary,
  type MergeLibrariesResult,
} from './backup.ts'
import {
  PersistenceError,
  isPersistenceError,
  type CharacterLibraryRepository,
  type SaveLibraryResult,
} from './characterLibraryRepository.ts'
import type { LocalCharacterLibrary } from '../types.ts'
import type { BackupDocuments, DocumentOpenResult, DocumentSaveResult } from '../platform/backupDocuments.ts'

export type PickedLibraryBackup =
  | { status: 'cancelled' }
  | { status: 'invalid'; errors: string[] }
  | {
      status: 'ready'
      text: string
      summary: LibraryBackupSummary
      inspected: Extract<InspectResult, { kind: 'library' }>
    }

export type LibraryReplaceResult =
  | { ok: true; library: LocalCharacterLibrary; saved: SaveLibraryResult }
  | { ok: false; errors: string[]; preserved: true }

export type LibraryMergeResult =
  | { ok: true; library: LocalCharacterLibrary; saved: SaveLibraryResult; report: MergeLibrariesResult }
  | { ok: false; errors: string[]; preserved: true }

export async function exportFullLibraryBackup(
  documents: BackupDocuments,
  library: LocalCharacterLibrary,
  savedAt: string,
  now = new Date(),
): Promise<DocumentSaveResult> {
  const contents = exportLibraryBackup(library, savedAt)
  return documents.saveJson(libraryBackupFileName(now), contents)
}

export async function pickLibraryBackup(documents: BackupDocuments): Promise<PickedLibraryBackup> {
  const opened: DocumentOpenResult = await documents.openJson()
  if (opened.status === 'cancelled') return { status: 'cancelled' }
  if (opened.status === 'failed') return { status: 'invalid', errors: [opened.message] }
  const inspected = inspectBackupText(opened.text)
  if (inspected.kind !== 'library') {
    return {
      status: 'invalid',
      errors:
        inspected.kind === 'invalid'
          ? inspected.errors
          : ['That file is not a full library backup. Import a single character from Import JSON instead.'],
    }
  }
  return { status: 'ready', text: opened.text, summary: inspected.summary, inspected }
}

function failureMessage(error: unknown, fallback: string): string {
  if (isPersistenceError(error) || error instanceof PersistenceError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export async function replaceLibraryFromBackup(args: {
  repository: CharacterLibraryRepository
  persistCommitted: (
    library: LocalCharacterLibrary,
    options?: { overwriteUnreadable?: boolean },
  ) => Promise<SaveLibraryResult>
  current: LocalCharacterLibrary
  currentSavedAt: string
  currentRevision: number
  backupText: string
}): Promise<LibraryReplaceResult> {
  const inspected = inspectBackupText(args.backupText)
  if (inspected.kind !== 'library') {
    return {
      ok: false,
      preserved: true,
      errors:
        inspected.kind === 'invalid'
          ? inspected.errors
          : ['That file is not a full library backup.'],
    }
  }
  const validated = validateLibraryBackup(inspected.backup)
  if (!validated.ok) return { ok: false, preserved: true, errors: validated.errors }

  try {
    await args.repository.createSafetySnapshot(args.current, args.currentSavedAt, args.currentRevision)
  } catch (error) {
    return {
      ok: false,
      preserved: true,
      errors: [
        failureMessage(
          error,
          'Could not create a safety copy of the current library. Nothing was replaced.',
        ),
      ],
    }
  }

  try {
    const saved = await args.persistCommitted(validated.library, { overwriteUnreadable: true })
    return { ok: true, library: validated.library, saved }
  } catch (error) {
    return {
      ok: false,
      preserved: true,
      errors: [
        failureMessage(error, 'The backup could not be saved on this device.'),
        'The current library was not replaced.',
      ],
    }
  }
}

export async function mergeLibraryFromBackup(args: {
  persistCommitted: (
    library: LocalCharacterLibrary,
    options?: { overwriteUnreadable?: boolean },
  ) => Promise<SaveLibraryResult>
  current: LocalCharacterLibrary
  backupText: string
}): Promise<LibraryMergeResult> {
  const inspected = inspectBackupText(args.backupText)
  if (inspected.kind !== 'library') {
    return {
      ok: false,
      preserved: true,
      errors:
        inspected.kind === 'invalid'
          ? inspected.errors
          : ['That file is not a full library backup.'],
    }
  }
  const validated = validateLibraryBackup(inspected.backup)
  if (!validated.ok) return { ok: false, preserved: true, errors: validated.errors }
  const report = mergeLibrariesWithReport(args.current, validated.library)
  try {
    const saved = await args.persistCommitted(report.library, { overwriteUnreadable: true })
    return { ok: true, library: report.library, saved, report }
  } catch (error) {
    return {
      ok: false,
      preserved: true,
      errors: [
        failureMessage(error, 'The merged library could not be saved on this device.'),
        'The current library was not changed.',
      ],
    }
  }
}
