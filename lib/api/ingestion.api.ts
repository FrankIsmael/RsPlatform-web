import type { AxiosInstance } from 'axios'
import { ApiError, http } from './http.ts'
import { displayFileName } from '../utils/import-file.ts'
import type { ImportPreview, ImportResult, ImportRow, ImportRowData, ImportRowStatus, Source, SourceOption } from './types.ts'
import { toAssetType } from './asset-type.ts'
import { toCurrency } from './currency.ts'
import { toOperation } from './operation.ts'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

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

function toRowData(d: unknown): ImportRowData | null {
  if (!isRecord(d)) return null
  const type = toAssetType(d.type)
  if (!type) return null
  const place = [text(d.city), text(d.state)].filter(Boolean).join(', ')
  return {
    title: text(d.title),
    type,
    operation: toOperation(d.operation),
    zone: place,
    corridor: text(d.corridor),
    areaM2: numberOrNull(d.built_m2) ?? numberOrNull(d.rentable_m2) ?? numberOrNull(d.land_m2),
    price: numberOrNull(d.price),
    currency: toCurrency(d.currency),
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

const NO_SOURCE_MESSAGE = 'Tu cuenta aún no tiene una fuente asignada. Contacta al operador para que te asigne una y puedas importar.'
const SOURCE_FORBIDDEN_MESSAGE = 'No tienes permiso para importar con la fuente elegida. Recarga la página y revisa la fuente, o contacta al operador.'

export async function commitRemoteImport(file: File, sourceId?: string, client: AxiosInstance = http()): Promise<ImportResult> {
  let data: unknown
  try {
    ;({ data } = await client.post<unknown>('/ingestion/commit', uploadForm(file, sourceId)))
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) throw new ApiError(403, sourceId ? SOURCE_FORBIDDEN_MESSAGE : NO_SOURCE_MESSAGE)
    throw error
  }
  const imported = isRecord(data) && typeof data.imported === 'number' ? data.imported : 0
  return { published: imported, assetIds: [] }
}

export async function downloadRemoteImportTemplate(client: AxiosInstance = http()): Promise<Blob> {
  const { data } = await client.get<Blob>('/ingestion/template.csv', { responseType: 'blob' })
  return data
}

export async function getRemoteOwnSources(client: AxiosInstance = http()): Promise<SourceOption[]> {
  const { data } = await client.get<unknown>('/ingestion/sources')
  const rows = Array.isArray(data) ? data : []
  return rows.flatMap((r): SourceOption[] =>
    isRecord(r) && typeof r.id === 'string' ? [{ id: r.id, name: text(r.name) || 'Sin nombre' }] : [],
  )
}

// Solo OPERATOR/ADMIN pueden listar fuentes; el API responde 403 a los demás.
export async function getRemoteApprovedSources(client: AxiosInstance = http()): Promise<Source[]> {
  const { data } = await client.get<unknown>('/sources', { params: { status: 'APPROVED' } })
  const rows = Array.isArray(data) ? data : []
  return rows.flatMap((r): Source[] => {
    if (!isRecord(r) || typeof r.id !== 'string') return []
    return [
      {
        id: r.id,
        name: text(r.name) || 'Sin nombre',
        url: text(r.terms_url),
        status: 'APPROVED',
        permission: r.allowed_media === true ? 'LICENSED' : 'UNDECLARED',
        reviewedAt: typeof r.reviewed_at === 'string' ? r.reviewed_at : null,
      },
    ]
  })
}
