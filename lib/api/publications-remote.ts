import type { AxiosInstance } from 'axios'
import { http } from './http.ts'
import type {
  ApiSourceStatus,
  IngestedListing,
  IngestedListingsPage,
  PublicationRejectionReason,
  PublishResult,
} from './types.ts'
import { toAssetType } from './asset-type.ts'
import { toCurrency } from './currency.ts'
import { toOperation } from './operation.ts'

// Igual al tope por petición del API (MAX_PUBLISH_BATCH): una página completa se publica de una vez.
export const PUBLICATION_PAGE_SIZE = 50

// El API recalcula coincidencias antes de responder: un lote tarda más que una petición normal.
const PUBLISH_TIMEOUT_MS = 60_000

const SOURCE_STATUSES: readonly ApiSourceStatus[] = ['IN_REVIEW', 'APPROVED', 'PAUSED', 'BLOCKED', 'RETIRED']
const REJECTION_REASONS: readonly PublicationRejectionReason[] = ['NOT_FOUND', 'NOT_INGESTED', 'SOURCE_NOT_APPROVED', 'STATE_CHANGED']

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const textOrNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

// Prisma serializa Decimal como texto; una cadena vacía o negativa queda como dato ausente.
function amountOrNull(v: unknown): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null
}

function toIngestedListing(row: Record<string, unknown>): IngestedListing | null {
  const id = textOrNull(row.id)
  if (!id) return null
  const source = isRecord(row.source) ? row.source : {}
  const asset = isRecord(row.asset) ? row.asset : {}
  const url = textOrNull(row.external_url)
  return {
    id,
    operation: toOperation(row.operation),
    price: amountOrNull(row.price),
    currency: toCurrency(row.currency),
    // Se pinta como enlace: solo http(s).
    externalUrl: url && /^https?:\/\//i.test(url) ? url : null,
    captureMethod: textOrNull(row.capture_method),
    capturedAt: textOrNull(row.captured_at),
    sourceName: textOrNull(source.name),
    sourceStatus: SOURCE_STATUSES.find((s) => s === source.status) ?? null,
    asset: {
      title: textOrNull(asset.title),
      type: toAssetType(asset.type),
      city: textOrNull(asset.city),
      state: textOrNull(asset.state),
      landM2: amountOrNull(asset.land_m2),
      builtM2: amountOrNull(asset.built_m2),
      rentableM2: amountOrNull(asset.rentable_m2),
    },
  }
}

// Una respuesta con otra forma es un error: nunca se presenta como cola vacía.
export async function getRemoteIngestedListings(offset: number, client: AxiosInstance = http()): Promise<IngestedListingsPage> {
  const res = await client.get('/publications/ingested', { params: { limit: PUBLICATION_PAGE_SIZE, offset } })
  const body: unknown = res.data
  if (!isRecord(body) || !Array.isArray(body.data) || !isRecord(body.meta) || typeof body.meta.total !== 'number') {
    throw new Error('Respuesta inesperada del servidor')
  }
  return { items: body.data.filter(isRecord).flatMap((r) => toIngestedListing(r) ?? []), total: body.meta.total }
}

export async function publishRemoteListings(listingIds: string[], client: AxiosInstance = http()): Promise<PublishResult> {
  const res = await client.post('/publications/publish', { listing_ids: listingIds }, { timeout: PUBLISH_TIMEOUT_MS })
  const body: unknown = res.data
  if (!isRecord(body) || !Array.isArray(body.published) || !Array.isArray(body.rejected)) {
    throw new Error('Respuesta inesperada del servidor')
  }
  return {
    publishedIds: body.published.filter(isRecord).flatMap((r) => textOrNull(r.listing_id) ?? []),
    rejected: body.rejected.filter(isRecord).map((r) => ({
      listingId: textOrNull(r.listing_id) ?? '',
      reason: REJECTION_REASONS.find((x) => x === r.reason) ?? null,
      currentStatus: textOrNull(r.current_status),
    })),
  }
}
