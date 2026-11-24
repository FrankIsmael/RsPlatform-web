import type { AxiosInstance } from 'axios'
import { http } from './http.ts'
import { displayFileName } from '../utils/import-file.ts'
import type { AssetType, ImportPreview, ImportResult, ImportRow, ImportRowData, ImportRowStatus } from './types.ts'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const ASSET_TYPES: readonly string[] = ['INDUSTRIAL_WAREHOUSE', 'RETAIL', 'LAND', 'OFFICE']

const ROW_STATUS: Record<string, ImportRowStatus> = {
  OK: 'VALID',
  ERROR: 'ERROR',
  DISCARDED_RESIDENTIAL: 'DISCARDED',
  DUPLICATE_EXTERNAL_ID: 'DUPLICATE',
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '')

function numberOrNull(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

// Pendiente del API (#115): hoy un broker no puede conocer el UUID de su fuente, que commit exige.
export function getImportSourceId(): string | null {
  return null
}

function toRowData(d: unknown): ImportRowData | null {
  if (!isRecord(d)) return null
  const type = text(d.type)
  if (!ASSET_TYPES.includes(type)) return null
  const place = [text(d.city), text(d.state)].filter(Boolean).join(', ')
  return {
    title: text(d.title),
    type: type as AssetType,
    operation: d.operation === 'RENT' ? 'RENT' : 'SALE',
    zone: place,
    corridor: text(d.corridor),
    areaM2: numberOrNull(d.built_m2) ?? numberOrNull(d.rentable_m2) ?? numberOrNull(d.land_m2),
    price: numberOrNull(d.price),
    currency: d.currency === 'USD' ? 'USD' : 'MXN',
  }
}

function toRow(r: unknown): ImportRow | null {
  if (!isRecord(r) || typeof r.row !== 'number') return null
  const errors = Array.isArray(r.errors) ? r.errors.filter((e): e is string => typeof e === 'string') : []
  return { line: r.row, status: ROW_STATUS[text(r.status)] ?? 'ERROR', errors, data: toRowData(r.data), raw: '' }
}

function toRows(body: Record<string, unknown>): ImportRow[] {
  const list = Array.isArray(body.rows) ? body.rows : []
  return list.flatMap((r) => {
    const row = toRow(r)
    return row ? [row] : []
  })
}

function uploadForm(file: File, sourceId?: string): FormData {
  const form = new FormData()
  form.append('file', file, displayFileName(file.name))
  if (sourceId) form.append('source_id', sourceId)
  return form
}

export async function previewRemoteImport(file: File, client: AxiosInstance = http()): Promise<ImportPreview> {
  const { data } = await client.post<unknown>('/ingestion/preview', uploadForm(file))
  const body = isRecord(data) ? data : {}
  const rows = toRows(body)
  const count = (s: ImportRowStatus) => rows.filter((r) => r.status === s).length
  const ignored = Array.isArray(body.ignored_columns) ? body.ignored_columns.filter((c): c is string => typeof c === 'string') : []
  return {
    rows,
    validCount: count('VALID'),
    errorCount: count('ERROR'),
    discardedCount: count('DISCARDED'),
    duplicateCount: count('DUPLICATE'),
    ignoredColumns: ignored,
  }
}

export async function commitRemoteImport(file: File, sourceId: string, client: AxiosInstance = http()): Promise<ImportResult> {
  const { data } = await client.post<unknown>('/ingestion/commit', uploadForm(file, sourceId))
  const imported = isRecord(data) && typeof data.imported === 'number' ? data.imported : 0
  return { published: imported, assetIds: [] }
}
