import type { AxiosInstance } from 'axios'
import { getSession } from './auth.api.ts'
import { http } from './http.ts'
import type {
  AssetType,
  DuplicateCaseView,
  DuplicateSide,
  OpsCaseView,
  OpsQueue,
  SourceAction,
  SourceQueueItem,
  SourceStatus,
} from './types.ts'

export const MAX_NOTE_LENGTH = 500
// El API solo expone estas colas de lectura; el resto sigue pendiente de endpoint.
export const REMOTE_OPS_QUEUES: readonly OpsQueue[] = ['IMPORT_ERRORS']

const PAGE_LIMIT = 100
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const text = (v: unknown): string => (typeof v === 'string' ? v : '')
const ASSET_TYPES: readonly string[] = ['INDUSTRIAL_WAREHOUSE', 'RETAIL', 'LAND', 'OFFICE']

// Las notas son texto plano: se quitan etiquetas y se aplica el tope antes de enviar.
export function sanitizeNote(raw: string): string {
  return raw.replace(/<[^>]*>?/g, '').replace(/[<>]/g, '').trim().slice(0, MAX_NOTE_LENGTH)
}

function safeUrl(v: unknown): string {
  const value = text(v).trim()
  return /^https?:\/\//i.test(value) ? value : ''
}

const SOURCE_STATUSES: Record<string, SourceStatus> = {
  IN_REVIEW: 'IN_REVIEW',
  APPROVED: 'APPROVED',
  PAUSED: 'PAUSED',
  BLOCKED: 'REJECTED',
  RETIRED: 'REJECTED',
}

function rows(data: unknown): Record<string, unknown>[] {
  const list = isRecord(data) ? data.data : null
  return Array.isArray(list) ? list.filter(isRecord) : []
}

function toSource(row: Record<string, unknown>): SourceQueueItem | null {
  if (typeof row.id !== 'string') return null
  const url = safeUrl(row.terms_url)
  return {
    id: row.id,
    name: text(row.name) || 'Por confirmar',
    url,
    status: SOURCE_STATUSES[text(row.status)] ?? 'IN_REVIEW',
    permission: row.allowed_media === true ? 'LICENSED' : url ? 'LINK_ONLY' : 'UNDECLARED',
    reviewedAt: typeof row.reviewed_at === 'string' ? row.reviewed_at : null,
    listingCount: null,
  }
}

export async function getRemoteSourceQueue(client: AxiosInstance = http()): Promise<SourceQueueItem[]> {
  const { data } = await client.get<unknown>('/backoffice/queues/sources-in-review', { params: { limit: PAGE_LIMIT, offset: 0 } })
  return rows(data).flatMap((r) => toSource(r) ?? [])
}

const TARGETS: Partial<Record<SourceAction, string>> = { APPROVE: 'APPROVED', REJECT: 'BLOCKED' }

export async function decideRemoteSource(
  sourceId: string,
  action: SourceAction,
  note?: string,
  client: AxiosInstance = http(),
): Promise<void> {
  const to = TARGETS[action]
  if (!to) throw new Error('Esa acción aún no está disponible.')
  const clean = note ? sanitizeNote(note) : ''
  await client.post(`/sources/${encodeURIComponent(sourceId)}/transition`, clean ? { to, note: clean } : { to })
}

function toSide(listing: unknown, createdAt: string): DuplicateSide | null {
  if (!isRecord(listing) || typeof listing.id !== 'string') return null
  const asset = isRecord(listing.asset) ? listing.asset : null
  const type = text(asset?.type)
  return {
    asset: {
      id: text(asset?.id),
      title: text(asset?.title) || 'Por confirmar',
      type: ASSET_TYPES.includes(type) ? (type as AssetType) : null,
      zone: '',
      corridor: '',
      areaM2: null,
    },
    listing: {
      id: listing.id,
      assetId: text(asset?.id),
      sourceId: '',
      operation: 'SALE',
      price: null,
      currency: 'MXN',
      version: 0,
      status: 'UNCONFIRMED',
      updatedAt: createdAt,
      confirmedAt: null,
      confirmedBy: null,
    },
    sourceName: 'Por confirmar',
  }
}

function toDuplicate(row: Record<string, unknown>): DuplicateCaseView | null {
  const createdAt = text(row.created_at)
  const a = toSide(row.listing_a, createdAt)
  const b = toSide(row.listing_b, createdAt)
  if (typeof row.id !== 'string' || !a || !b) return null
  const score = typeof row.score === 'number' ? ` (similitud ${Math.round(row.score * 100)} %)` : ''
  return {
    id: row.id,
    listingAId: a.listing.id,
    listingBId: b.listing.id,
    reason: `Posible duplicado detectado por el sistema${score}.`,
    verdict: null,
    decidedAt: null,
    decidedBy: null,
    a,
    b,
  }
}

export async function getRemoteDuplicateQueue(client: AxiosInstance = http()): Promise<DuplicateCaseView[]> {
  const { data } = await client.get<unknown>('/backoffice/queues/pending-duplicates', { params: { limit: PAGE_LIMIT, offset: 0 } })
  return rows(data).flatMap((r) => toDuplicate(r) ?? [])
}

function toImportError(row: Record<string, unknown>): OpsCaseView | null {
  if (typeof row.id !== 'string') return null
  const source = isRecord(row.source) ? text(row.source.name) : ''
  const failed = typeof row.rows_error === 'number' ? row.rows_error : 0
  const total = typeof row.rows_total === 'number' ? row.rows_total : 0
  return {
    id: row.id,
    queue: 'IMPORT_ERRORS',
    title: `Importación de ${source || 'una fuente'}`,
    detail: `${failed} de ${total} filas con error.`,
    listingId: null,
    leadId: null,
    status: 'OPEN',
    createdAt: text(row.created_at),
    decidedAt: null,
    decidedBy: null,
    confirmationToken: null,
  }
}

export async function getRemoteOpsQueue(queue: OpsQueue, client: AxiosInstance = http()): Promise<OpsCaseView[]> {
  if (!REMOTE_OPS_QUEUES.includes(queue)) throw new Error('Esta cola aún no está disponible en el API.')
  const { data } = await client.get<unknown>('/backoffice/queues/import-errors', { params: { limit: PAGE_LIMIT, offset: 0 } })
  return rows(data).flatMap((r) => toImportError(r) ?? [])
}

export async function getRemoteOperatorName(client: AxiosInstance = http()): Promise<string> {
  const user = await getSession(client)
  if (!user) throw new Error('Necesitas iniciar sesión.')
  return user.email
}
