import type { AxiosInstance } from 'axios'
import { getSession } from './auth.api.ts'
import { http } from './http.ts'
import type {
  AvailabilityStatus,
  DuplicateCaseView,
  DuplicateSide,
  DuplicateVerdict,
  Listing,
  OpsAction,
  OpsCase,
  OpsCaseStatus,
  OpsCaseView,
  OpsQueue,
  SourceAction,
  SourceQueueItem,
  SourceStatus,
} from './types.ts'
import { toAssetType } from './asset-type.ts'
import { toCurrency } from './currency.ts'
import { toOperation } from './operation.ts'

export const MAX_NOTE_LENGTH = 500

const PAGE_LIMIT = 100
const MAX_PAGES = 5
const MISSING = 'Por confirmar'

// Las notas son texto plano: se quitan etiquetas y se aplica el tope antes de enviar.
export function sanitizeNote(raw: string): string {
  return raw.replace(/<[^>]*>?/g, '').replace(/[<>]/g, '').trim().slice(0, MAX_NOTE_LENGTH)
}

// terms_url se pinta como enlace: solo http(s), nunca javascript: u otros esquemas.
function safeUrl(v: unknown): string {
  const value = text(v)
  return /^https?:\/\//i.test(value) ? value : ''
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const textOrNull = (v: unknown): string | null => text(v) || null

function numberOrNull(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

// Las colas del API vienen paginadas como { data, meta: { total } }; se leen hasta MAX_PAGES páginas.
async function getQueue(path: string, client: AxiosInstance): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await client.get(path, { params: { limit: PAGE_LIMIT, offset: page * PAGE_LIMIT } })
    const body: unknown = res.data
    const data = isRecord(body) && Array.isArray(body.data) ? body.data.filter(isRecord) : []
    rows.push(...data)
    const total = isRecord(body) && isRecord(body.meta) ? numberOrNull(body.meta.total) : null
    if (data.length < PAGE_LIMIT || (total !== null && rows.length >= total)) break
  }
  return rows
}

export async function getRemoteOperatorName(client: AxiosInstance = http()): Promise<string> {
  const session = await getSession(client)
  return session?.email ?? 'Operador'
}

// El API distingue BLOCKED y RETIRED; el backoffice solo muestra «Rechazada» para ambos.
const SOURCE_STATUSES: Record<string, SourceStatus> = {
  IN_REVIEW: 'IN_REVIEW',
  APPROVED: 'APPROVED',
  PAUSED: 'PAUSED',
  BLOCKED: 'REJECTED',
  RETIRED: 'REJECTED',
}

const SOURCE_TARGETS: Record<SourceAction, string> = { APPROVE: 'APPROVED', REJECT: 'BLOCKED', PAUSE: 'PAUSED' }

function toSource(row: Record<string, unknown>): SourceQueueItem | null {
  const id = text(row.id)
  if (!id) return null
  return {
    id,
    name: text(row.name) || MISSING,
    url: safeUrl(row.terms_url),
    status: SOURCE_STATUSES[text(row.status)] ?? 'IN_REVIEW',
    permission: row.allowed_media === true ? 'LICENSED' : 'UNDECLARED',
    reviewedAt: textOrNull(row.reviewed_at),
    listingCount: numberOrNull(row.listing_count) ?? 0,
    ownerId: textOrNull(row.owner_id),
    terms: {
      contact: textOrNull(row.contact),
      integrationType: textOrNull(row.integration_type),
      robotsStatus: textOrNull(row.robots_status),
      allowedPaths: textList(row.allowed_paths),
      frequency: textOrNull(row.frequency),
      rateLimits: textOrNull(row.rate_limits),
      allowedFields: textList(row.allowed_fields),
      allowedMedia: row.allowed_media === true,
      withdrawalProcess: textOrNull(row.withdrawal_process),
      notes: textOrNull(row.notes),
    },
  }
}

const textList = (v: unknown): string[] => (Array.isArray(v) ? v.map(text).filter(Boolean) : [])

const SOURCE_ORDER: Record<SourceStatus, number> = { IN_REVIEW: 0, PAUSED: 1, APPROVED: 2, REJECTED: 3 }

// GET /sources no pagina y trae todos los estados; las que esperan revisión van primero.
export async function getRemoteSources(client: AxiosInstance = http()): Promise<SourceQueueItem[]> {
  const res = await client.get('/sources')
  const body: unknown = res.data
  if (!Array.isArray(body)) throw new Error('Respuesta inesperada del servidor')
  return body
    .filter(isRecord)
    .flatMap((r) => toSource(r) ?? [])
    .sort((a, b) => SOURCE_ORDER[a.status] - SOURCE_ORDER[b.status])
}

export async function createRemoteSource(
  payload: Record<string, string | boolean | string[]>,
  client: AxiosInstance = http(),
): Promise<SourceQueueItem> {
  const res = await client.post('/sources', payload)
  const source = isRecord(res.data) ? toSource(res.data) : null
  if (!source) throw new Error('Respuesta inesperada del servidor')
  return source
}

export async function assignRemoteSourceOwner(sourceId: string, ownerId: string, client: AxiosInstance = http()): Promise<void> {
  await client.patch(`/sources/${encodeURIComponent(sourceId)}`, { owner_id: ownerId })
}

export async function decideRemoteSource(
  sourceId: string,
  action: SourceAction,
  client: AxiosInstance = http(),
  note?: string,
): Promise<SourceQueueItem> {
  const to = SOURCE_TARGETS[action]
  if (!to) throw new Error('Acción no válida')
  const clean = note ? sanitizeNote(note) : ''
  const res = await client.post(`/sources/${encodeURIComponent(sourceId)}/transition`, clean ? { to, note: clean } : { to })
  const source = isRecord(res.data) ? toSource(res.data) : null
  if (!source) throw new Error('Respuesta inesperada del servidor')
  return source
}

function availabilityOf(raw: unknown): AvailabilityStatus {
  if (raw === 'CONFIRMED_BY_ADVERTISER') return 'AVAILABLE'
  if (raw === 'LEASED_SOLD') return 'UNAVAILABLE'
  return 'UNCONFIRMED'
}

function toDuplicateSide(raw: unknown, assetFallbackId: string): DuplicateSide {
  const row = isRecord(raw) ? raw : {}
  const asset = isRecord(row.asset) ? row.asset : {}
  const source = isRecord(row.source) ? row.source : {}
  const city = text(asset.city)
  const state = text(asset.state)
  const assetId = text(asset.id) || assetFallbackId
  const listing: Listing = {
    id: text(row.id),
    assetId,
    sourceId: text(source.id),
    sourceName: text(source.name) || undefined,
    operation: toOperation(row.operation),
    price: numberOrNull(row.price),
    currency: toCurrency(row.currency),
    version: 0,
    status: availabilityOf(asset.availability),
    updatedAt: '',
    confirmedAt: null,
    confirmedBy: null,
  }
  return {
    asset: {
      id: assetId,
      title: text(asset.title) || MISSING,
      type: toAssetType(asset.type),
      zone: [city, state].filter(Boolean).join(', ') || MISSING,
      corridor: text(asset.corridor),
      areaM2: numberOrNull(asset.rentable_m2) ?? numberOrNull(asset.built_m2) ?? numberOrNull(asset.land_m2),
    },
    listing,
    sourceName: text(source.name) || MISSING,
  }
}

function duplicateReason(row: Record<string, unknown>): string {
  const score = numberOrNull(row.score)
  const signals = isRecord(row.signals) ? row.signals : {}
  const parts: string[] = []
  const distance = numberOrNull(signals.distance_m)
  if (distance !== null) parts.push(`a ${distance} m de distancia`)
  const area = numberOrNull(signals.area_m2)
  if (area !== null) parts.push(`superficie de ${area} m²`)
  if (parts.length === 0) return score === null ? 'Posible duplicado' : `Posible duplicado (similitud ${Math.round(score * 100)} %)`
  return `Posible duplicado: ${parts.join(' y ')}`
}

const VERDICT_FROM_API: Record<string, DuplicateVerdict> = { SAME_ASSET: 'SAME_PROPERTY', DIFFERENT: 'DIFFERENT' }
const VERDICT_TO_API: Record<DuplicateVerdict, string> = { SAME_PROPERTY: 'SAME_ASSET', DIFFERENT: 'DIFFERENT' }

function toDuplicate(row: Record<string, unknown>): DuplicateCaseView | null {
  const id = text(row.id)
  if (!id) return null
  return {
    id,
    listingAId: text(row.listing_a_id),
    listingBId: text(row.listing_b_id),
    reason: duplicateReason(row),
    verdict: VERDICT_FROM_API[text(row.decision)] ?? null,
    decidedAt: textOrNull(row.decided_at),
    decidedBy: null,
    a: toDuplicateSide(row.listing_a, ''),
    b: toDuplicateSide(row.listing_b, ''),
  }
}

export async function getRemoteDuplicateQueue(client: AxiosInstance = http()): Promise<DuplicateCaseView[]> {
  const rows = await getQueue('/backoffice/queues/pending-duplicates', client)
  return rows.flatMap((r) => toDuplicate(r) ?? [])
}

// La decisión solo se registra; el API no fusiona ni borra publicaciones.
export async function decideRemoteDuplicate(
  caseId: string,
  verdict: DuplicateVerdict,
  client: AxiosInstance = http(),
): Promise<DuplicateCaseView> {
  const decision = VERDICT_TO_API[verdict]
  if (!decision) throw new Error('Decisión no válida')
  const res = await client.post(`/backoffice/duplicates/${encodeURIComponent(caseId)}/decision`, { decision })
  const row = isRecord(res.data) ? res.data : {}
  const done = toDuplicate({ ...row, id: text(row.id) || caseId })
  if (!done) throw new Error('Respuesta inesperada del servidor')
  return { ...done, verdict, decidedAt: done.decidedAt ?? new Date().toISOString() }
}

const QUEUE_PATHS: Record<OpsQueue, string> = {
  IMPORT_ERRORS: '/backoffice/queues/import-errors',
  CONFIRMATIONS: '/backoffice/queues/confirmations',
  LEADS: '/backoffice/queues/leads',
  REPORTS: '/backoffice/queues/reports',
  WITHDRAWALS: '/backoffice/queues/withdrawals',
}

const REPORT_REASONS: Record<string, string> = {
  INCORRECT_PRICE: 'Precio incorrecto',
  UNAVAILABLE: 'Ya no está disponible',
  WRONG_DATA: 'Datos incorrectos',
}

function opsStatus(queue: OpsQueue, row: Record<string, unknown>): OpsCaseStatus {
  switch (queue) {
    case 'IMPORT_ERRORS': {
      const s = text(row.review_status)
      return s === 'FIXED' || s === 'DISMISSED' ? s : 'OPEN'
    }
    case 'CONFIRMATIONS':
      return text(row.state) === 'REMINDED' ? 'REMINDED' : 'PENDING'
    case 'LEADS':
      return 'PENDING'
    case 'REPORTS': {
      const s = text(row.status)
      return s === 'RESOLVED' || s === 'DISMISSED' ? s : 'OPEN'
    }
    case 'WITHDRAWALS': {
      const s = text(row.status)
      return s === 'WITHDRAWN' || s === 'REJECTED' ? s : 'PENDING'
    }
  }
}

function opsCopy(queue: OpsQueue, row: Record<string, unknown>): Pick<OpsCaseView, 'title' | 'detail' | 'listingId' | 'leadId'> {
  const listing = isRecord(row.listing) ? row.listing : {}
  const asset = isRecord(row.asset) ? row.asset : {}
  const source = isRecord(row.source) ? row.source : isRecord(listing.source) ? listing.source : {}
  const sourceName = text(source.name) || MISSING
  switch (queue) {
    case 'IMPORT_ERRORS':
      return {
        title: `Importación de ${sourceName}`,
        detail: `${numberOrNull(row.rows_error) ?? 0} de ${numberOrNull(row.rows_total) ?? 0} filas con error`,
        listingId: null,
        leadId: null,
      }
    case 'CONFIRMATIONS':
      return {
        title: text(asset.title) || MISSING,
        detail: `Enlace enviado a ${text(row.recipient) || MISSING}`,
        listingId: textOrNull(row.listing_id),
        leadId: null,
      }
    case 'LEADS':
    {
      const action = text(row.origin_action) === 'VISIT' ? 'Solicitud de visita' : 'Solicitud de contacto'
      const property = text(asset.title) || text(listing.title) || MISSING
      const version = numberOrNull(row.listing_version)
      return {
        title: text(row.contact_name) || 'Contacto sin nombre',
        detail: [action, property, `Versión ${version !== null && version >= 1 ? version : 'por confirmar'}`].join(' · '),
        listingId: textOrNull(row.listing_id),
        leadId: textOrNull(row.id),
      }
    }
    case 'REPORTS':
      return {
        title: text(asset.title) || MISSING,
        detail: [REPORT_REASONS[text(row.reason)], text(row.message)].filter(Boolean).join(': ') || MISSING,
        listingId: textOrNull(row.listing_id),
        leadId: null,
      }
    case 'WITHDRAWALS':
      return {
        title: `Retiro de publicación de ${sourceName}`,
        detail: [text(row.requester), text(row.reason)].filter(Boolean).join(': ') || MISSING,
        listingId: textOrNull(row.listing_id),
        leadId: null,
      }
  }
}

function decidedAt(queue: OpsQueue, row: Record<string, unknown>): string | null {
  const field = { IMPORT_ERRORS: 'reviewed_at', CONFIRMATIONS: 'reminded_at', LEADS: '', REPORTS: 'resolved_at', WITHDRAWALS: 'decided_at' }[queue]
  return field ? textOrNull(row[field]) : null
}

function toOpsCase(queue: OpsQueue, row: Record<string, unknown>): OpsCaseView | null {
  const id = text(row.id)
  if (!id) return null
  return {
    id,
    queue,
    ...opsCopy(queue, row),
    status: opsStatus(queue, row),
    createdAt: text(row.created_at),
    decidedAt: decidedAt(queue, row),
    decidedBy: null,
    // El API nunca devuelve el token (solo su hash): el enlace se reenvía con «Enviar recordatorio».
    confirmationToken: null,
  }
}

export async function getRemoteOpsQueue(queue: OpsQueue, client: AxiosInstance = http()): Promise<OpsCaseView[]> {
  const path = Object.hasOwn(QUEUE_PATHS, queue) ? QUEUE_PATHS[queue] : undefined
  if (!path) throw new Error('Cola no válida')
  const rows = await getQueue(path, client)
  return rows.flatMap((r) => toOpsCase(queue, r) ?? [])
}

interface RemoteAction {
  path: (id: string) => string
  body: Record<string, string>
  to: OpsCaseStatus
}

const e = encodeURIComponent

const REMOTE_ACTIONS: Record<OpsQueue, Partial<Record<OpsAction, RemoteAction>>> = {
  IMPORT_ERRORS: {
    MARK_FIXED: { path: (id) => `/backoffice/import-errors/${e(id)}/resolve`, body: { status: 'FIXED' }, to: 'FIXED' },
    DISMISS: { path: (id) => `/backoffice/import-errors/${e(id)}/resolve`, body: { status: 'DISMISSED' }, to: 'DISMISSED' },
  },
  CONFIRMATIONS: {
    SEND_REMINDER: { path: (id) => `/backoffice/confirmations/${e(id)}/remind`, body: {}, to: 'REMINDED' },
    MARK_EXPIRED: { path: (id) => `/backoffice/confirmations/${e(id)}/expire`, body: {}, to: 'EXPIRED' },
  },
  LEADS: {
    QUALIFY: { path: (id) => `/backoffice/leads/${e(id)}/qualify`, body: {}, to: 'QUALIFIED' },
    MARK_SPAM: { path: (id) => `/backoffice/leads/${e(id)}/spam`, body: {}, to: 'SPAM' },
  },
  REPORTS: {
    RESOLVE: { path: (id) => `/backoffice/reports/${e(id)}/resolve`, body: { status: 'RESOLVED' }, to: 'RESOLVED' },
    DISMISS: { path: (id) => `/backoffice/reports/${e(id)}/resolve`, body: { status: 'DISMISSED' }, to: 'DISMISSED' },
  },
  WITHDRAWALS: {
    WITHDRAW: { path: (id) => `/backoffice/withdrawals/${e(id)}/decision`, body: { decision: 'WITHDRAW' }, to: 'WITHDRAWN' },
    REJECT: { path: (id) => `/backoffice/withdrawals/${e(id)}/decision`, body: { decision: 'REJECT' }, to: 'REJECTED' },
  },
}

export async function applyRemoteOpsAction(
  queue: OpsQueue,
  caseId: string,
  action: OpsAction,
  client: AxiosInstance = http(),
): Promise<OpsCase> {
  const rules = Object.hasOwn(REMOTE_ACTIONS, queue) ? REMOTE_ACTIONS[queue] : undefined
  const rule = rules && Object.hasOwn(rules, action) ? rules[action] : undefined
  if (!rule) throw new Error('Esa acción no existe en esta cola')
  await client.post(rule.path(caseId), rule.body)
  // La respuesta del API difiere por cola; el estado nuevo es el de la regla y la cola se vuelve a leer.
  return {
    id: caseId,
    queue,
    title: '',
    detail: '',
    listingId: null,
    leadId: null,
    status: rule.to,
    createdAt: '',
    decidedAt: new Date().toISOString(),
    decidedBy: null,
  }
}
