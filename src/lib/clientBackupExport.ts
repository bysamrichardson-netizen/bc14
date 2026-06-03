export const clientBackupVersion = 'bc14-client-backup-v1'

export type ClientBackupType = 'diagnostic' | 'client-cockpit' | 'sam-cockpit' | 'sam-client-dossier'

export type ClientBackupPayload<TData, TType extends ClientBackupType = ClientBackupType> = {
  version: typeof clientBackupVersion
  exportedAt: string
  type: TType
  data: TData
}

export function createClientBackup<TType extends ClientBackupType, TData>(
  type: TType,
  data: TData,
  exportedAt = new Date().toISOString(),
): ClientBackupPayload<TData, TType> {
  return {
    version: clientBackupVersion,
    exportedAt,
    type,
    data,
  }
}

export function downloadJsonBackup(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export function createBackupFilename(prefix: string, clientName: string, exportedAt: string): string {
  const datePart = exportedAt.slice(0, 10)
  const namePart = slugify(clientName) || 'client'
  return `${prefix}-${namePart}-${datePart}.json`
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
