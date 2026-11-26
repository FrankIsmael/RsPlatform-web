import { resolveApiBaseUrl } from './http.ts'
import { parseConfirmedPrice } from '../utils/confirm-price.ts'
import type { AvailabilityOutcome, Listing, TokenInspection } from './types.ts'
import { toCurrency } from './currency.ts'
import { toOperation } from './operation.ts'

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

// Un 410 no trae datos de la publicación: solo se sabe que el enlace ya no sirve.
export type RemoteInspection = TokenInspection | { status: 'ALREADY_USED' | 'EXPIRED' } | { status: 'ERROR' }

export type RemoteSubmit =
  | { result: 'CONFIRMED'; listingVersion: number | null; confirmedAt: string }
  | { result: 'ALREADY_USED' | 'EXPIRED' | 'INVALID' | 'INVALID_PRICE' | 'ERROR' }

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{1,200}$/
const OUTCOMES: readonly string[] = ['AVAILABLE', 'UNAVAILABLE', 'PRICE_CHANGED']
const REQUEST_TIMEOUT_MS = 5_000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

// El API responde 410 igual para «usado» y «vencido»; solo se distingue si manda `reason`.
async function goneStatus(res: Response): Promise<'ALREADY_USED' | 'EXPIRED'> {
  const body: unknown = await res.json().catch(() => null)
  return isRecord(body) && body.reason === 'ALREADY_USED' ? 'ALREADY_USED' : 'EXPIRED'
}

async function call(path: string, init: RequestInit, fetchImpl: FetchLike): Promise<Response | null> {
  try {
    return await fetchImpl(`${resolveApiBaseUrl()}${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    return null
  }
}

// Solo los campos que la pantalla necesita; el resto de la respuesta nunca llega al navegador.
function toInspection(body: unknown, status: 'VALID'): TokenInspection | null {
  if (!isRecord(body) || !isRecord(body.asset)) return null
  const { asset, listing } = body
  if (typeof asset.id !== 'string' || typeof asset.title !== 'string') return null
  const l = isRecord(listing) ? listing : null
  const price = l && typeof l.price === 'string' ? Number(l.price) : null
  const built: Listing = {
    id: l && typeof l.id === 'string' ? l.id : '',
    assetId: asset.id,
    sourceId: '',
    operation: toOperation(l?.operation),
    price: price !== null && Number.isFinite(price) ? price : null,
    currency: toCurrency(l?.currency),
    version: 0,
    status: 'UNCONFIRMED',
    updatedAt: '',
    confirmedAt: null,
    confirmedBy: null,
  }
  return { status, assetId: asset.id, assetTitle: asset.title, listing: built }
}

export async function inspectRemoteToken(token: string, fetchImpl: FetchLike = fetch): Promise<RemoteInspection> {
  if (!TOKEN_SHAPE.test(token)) return { status: 'INVALID' }
  const res = await call(`/confirm/${encodeURIComponent(token)}`, { method: 'GET' }, fetchImpl)
  if (!res) return { status: 'ERROR' }
  if (res.status === 404 || res.status === 400) return { status: 'INVALID' }
  if (res.status === 410) return { status: await goneStatus(res) }
  if (!res.ok) return { status: 'ERROR' }
  return toInspection(await res.json().catch(() => null), 'VALID') ?? { status: 'ERROR' }
}

export async function submitRemoteConfirmation(
  token: string,
  outcome: unknown,
  rawPrice: unknown,
  fetchImpl: FetchLike = fetch,
): Promise<RemoteSubmit> {
  if (!TOKEN_SHAPE.test(token) || typeof outcome !== 'string' || !OUTCOMES.includes(outcome)) return { result: 'INVALID' }
  const answer = outcome as AvailabilityOutcome
  const body: Record<string, unknown> = { answer }
  if (answer === 'PRICE_CHANGED') {
    const parsed = parseConfirmedPrice(rawPrice)
    if (!parsed.ok) return { result: 'INVALID_PRICE' }
    body.new_price = parsed.price
  }
  const res = await call(
    `/confirm/${encodeURIComponent(token)}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
    fetchImpl,
  )
  if (!res) return { result: 'ERROR' }
  if (res.status === 404) return { result: 'INVALID' }
  if (res.status === 410) return { result: await goneStatus(res) }
  if (res.status === 400) return { result: 'INVALID_PRICE' }
  if (!res.ok) return { result: 'ERROR' }
  const data: unknown = await res.json().catch(() => null)
  if (!isRecord(data)) return { result: 'ERROR' }
  return {
    result: 'CONFIRMED',
    listingVersion: typeof data.listing_version === 'number' ? data.listing_version : null,
    confirmedAt: typeof data.last_confirmed_at === 'string' ? data.last_confirmed_at : new Date().toISOString(),
  }
}
