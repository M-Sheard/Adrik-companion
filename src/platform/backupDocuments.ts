import { registerPlugin } from '@capacitor/core'
import { isNativeApp } from './nativeShell.ts'

export type DocumentSaveResult =
  | { status: 'saved'; uri?: string }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string }

export type DocumentOpenResult =
  | { status: 'opened'; text: string; name?: string }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string }

export type BackupDocuments = {
  saveJson(fileName: string, contents: string): Promise<DocumentSaveResult>
  openJson(): Promise<DocumentOpenResult>
}

type BackupDocumentsNativePlugin = {
  createJsonDocument(options: { fileName: string; contents: string }): Promise<{
    cancelled: boolean
    uri?: string
  }>
  openJsonDocument(): Promise<{
    cancelled: boolean
    contents?: string
    name?: string
  }>
}

let nativePluginInstance: BackupDocumentsNativePlugin | null = null

function nativePlugin(): BackupDocumentsNativePlugin {
  if (!nativePluginInstance) {
    nativePluginInstance = registerPlugin<BackupDocumentsNativePlugin>('BackupDocuments')
  }
  return nativePluginInstance
}

function nativeFailureMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  if (error instanceof Error) return error.message
  return fallback
}

export function createWebBackupDocuments(): BackupDocuments {
  return {
    async saveJson(fileName, contents) {
      try {
        const blob = new Blob([contents], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = fileName
        link.click()
        URL.revokeObjectURL(url)
        return { status: 'saved' }
      } catch {
        return { status: 'failed', message: 'Could not download the library backup in this browser.' }
      }
    },
    openJson() {
      return new Promise((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = 'application/json,.json,text/plain'
        const settle = (result: DocumentOpenResult) => {
          input.remove()
          resolve(result)
        }
        input.addEventListener('change', () => {
          const file = input.files?.[0]
          if (!file) {
            settle({ status: 'cancelled' })
            return
          }
          void file
            .text()
            .then((text) => settle({ status: 'opened', text, name: file.name }))
            .catch(() =>
              settle({ status: 'failed', message: 'Could not read the selected file.' }),
            )
        })
        input.addEventListener('cancel', () => settle({ status: 'cancelled' }))
        input.click()
      })
    },
  }
}

export function createNativeBackupDocuments(): BackupDocuments {
  return {
    async saveJson(fileName, contents) {
      try {
        const result = await nativePlugin().createJsonDocument({ fileName, contents })
        if (result.cancelled) return { status: 'cancelled' }
        return { status: 'saved', uri: result.uri }
      } catch (error) {
        return {
          status: 'failed',
          message: nativeFailureMessage(
            error,
            'Could not save the backup to the selected location.',
          ),
        }
      }
    },
    async openJson() {
      try {
        const result = await nativePlugin().openJsonDocument()
        if (result.cancelled) return { status: 'cancelled' }
        if (typeof result.contents !== 'string') {
          return { status: 'failed', message: 'The selected file could not be read.' }
        }
        return { status: 'opened', text: result.contents, name: result.name }
      } catch (error) {
        return {
          status: 'failed',
          message: nativeFailureMessage(error, 'Could not open a backup from this device.'),
        }
      }
    },
  }
}

export function createMemoryBackupDocuments(options?: {
  nextSave?: DocumentSaveResult
  nextOpen?: DocumentOpenResult
}): BackupDocuments & {
  saved: { fileName: string; contents: string }[]
  setNextSave: (result: DocumentSaveResult) => void
  setNextOpen: (result: DocumentOpenResult) => void
} {
  const saved: { fileName: string; contents: string }[] = []
  let nextSave: DocumentSaveResult = options?.nextSave ?? { status: 'saved', uri: 'memory://backup.json' }
  let nextOpen: DocumentOpenResult = options?.nextOpen ?? { status: 'cancelled' }
  return {
    saved,
    setNextSave(result) {
      nextSave = result
    },
    setNextOpen(result) {
      nextOpen = result
    },
    async saveJson(fileName, contents) {
      if (nextSave.status === 'saved') {
        saved.push({ fileName, contents })
      }
      return nextSave
    },
    async openJson() {
      return nextOpen
    },
  }
}

let cached: BackupDocuments | null = null

export function getBackupDocuments(): BackupDocuments {
  if (!cached) {
    cached = isNativeApp() ? createNativeBackupDocuments() : createWebBackupDocuments()
  }
  return cached
}
