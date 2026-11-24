// Mismo tope que el API (MAX_FILE_BYTES de RsPlatform-api): se rechaza antes de subir.
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024

const ACCEPTED_EXTENSION = /\.(csv|xlsx)$/i

export function validateImportFile(file: { name: string; size: number }): string | null {
  if (file.size === 0) return 'El archivo está vacío.'
  if (file.size > MAX_IMPORT_BYTES) return 'El archivo pasa de 5 MB.'
  if (!ACCEPTED_EXTENSION.test(file.name)) return 'Solo se aceptan archivos .csv o .xlsx.'
  return null
}

// Solo para mostrar: sin ruta (`../`, `C:\`), sin caracteres de control y con largo acotado.
export function displayFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? ''
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  if (!clean) return 'archivo'
  return clean.length > 80 ? `${clean.slice(0, 77)}…` : clean
}
