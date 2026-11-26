// Mismo tope que el API (MAX_FILE_BYTES de RsPlatform-api): se rechaza antes de subir.
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024

const ACCEPTED_EXTENSION = /\.(csv|xlsx)$/i

export function validateImportFile(file: { name: string; size: number }): string | null {
  if (file.size === 0) return 'El archivo está vacío.'
  if (file.size > MAX_IMPORT_BYTES) return 'El archivo pasa de 5 MB.'
  if (!ACCEPTED_EXTENSION.test(file.name)) return 'Solo se aceptan archivos .csv o .xlsx.'
  return null
}

// El API cuenta todas las fuentes propias, aprobadas o no: aun con una sola aprobada hay que mandar source_id.
export function resolveImportSourceId(state: { isStaff: boolean; sources: readonly { id: string }[]; selected: string }): string {
  if (state.sources.some((s) => s.id === state.selected)) return state.selected
  return !state.isStaff && state.sources.length === 1 ? state.sources[0].id : ''
}

export function canConfirmImport(state: { validCount: number; committing: boolean; previewed: boolean; sourceId: string }): boolean {
  if (state.validCount === 0 || state.committing || !state.previewed) return false
  return state.sourceId !== ''
}

// Solo para mostrar: sin ruta (`../`, `C:\`), sin caracteres de control y con largo acotado.
export function displayFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? ''
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  if (!clean) return 'archivo'
  if (clean.length <= 80) return clean
  // El API detecta el formato por la extensión: se acorta el nombre base, nunca el final.
  const ext = clean.match(/\.(csv|xlsx)$/i)?.[0] ?? ''
  return `${clean.slice(0, 79 - ext.length)}…${ext}`
}
