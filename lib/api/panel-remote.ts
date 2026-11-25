import type { AxiosInstance } from 'axios'
import { getSession } from './auth.api.ts'
import { ApiError, http, toApiError } from './http.ts'
import type {
  AssetType,
  AssignedLead,
  AvailabilityOutcome,
  LeadOrigin,
  LeadStage,
  PanelListing,
  PanelProfile,
  PanelRole,
} from './types.ts'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const text = (v: unknown): string => (typeof v === 'string' ? v : '')
const ASSET_TYPES: readonly string[] = ['INDUSTRIAL_WAREHOUSE', 'RETAIL', 'LAND', 'OFFICE']

function numberOrNull(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

// Los listados del API traen el estado de ciclo de vida, no la disponibilidad: sin dato se dice «sin confirmar».
function toListing(row: Record<string, unknown>): PanelListing | null {
  const asset = isRecord(row.asset) ? row.asset : null
  if (!asset || typeof asset.id !== 'string' || typeof row.id !== 'string') return null
  const type = text(asset.type)
  return {
    asset: {
      id: asset.id,
      title: text(asset.title),
      type: ASSET_TYPES.includes(type) ? (type as AssetType) : null,
      zone: [text(asset.city), text(asset.state)].filter(Boolean).join(', '),
      areaM2: null,
    },
    listing: {
      id: row.id,
      assetId: asset.id,
      sourceId: text(row.source_id),
      operation: row.operation === 'RENT' ? 'RENT' : 'SALE',
      price: numberOrNull(row.price),
      currency: row.currency === 'USD' ? 'USD' : 'MXN',
      version: typeof row.version === 'number' ? row.version : 0,
      status: 'UNCONFIRMED',
      updatedAt: text(row.updated_at),
      confirmedAt: null,
      confirmedBy: null,
    },
    sourceName: text(row.publisher_name) || 'Mi fuente',
    confirmationToken: null,
  }
}

const STAGES: Record<string, LeadStage> = {
  NEW: 'NEW',
  CONTACTED: 'CONTACTED',
  QUALIFIED: 'QUALIFIED',
  VISIT: 'VISIT',
  PROPOSAL: 'PROPOSAL',
  NEGOTIATION: 'NEGOTIATION',
  WON: 'WON',
  LOST: 'LOST',
  NOT_VIABLE: 'NOT_VIABLE',
}

const ORIGINS: Record<string, LeadOrigin> = {
  VISIT: 'VISIT',
  REQUIREMENT: 'REQUIREMENT_MATCH',
  MATCH: 'REQUIREMENT_MATCH',
  WHATSAPP: 'WHATSAPP',
}

function toLead(row: unknown): AssignedLead | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null
  const created = text(row.created_at)
  return {
    id: row.id,
    name: text(row.contact_name),
    channel: text(row.channel),
    assetId: text(row.asset_id),
    listingId: text(row.listing_id),
    origin: ORIGINS[text(row.origin_action)] ?? 'CONTACT',
    stage: STAGES[text(row.status)] ?? 'NEW',
    listingVersion: typeof row.listing_version === 'number' ? row.listing_version : 0,
    createdAt: created,
    stageUpdatedAt: text(row.updated_at) || created,
    assetTitle: 'Propiedad consultada',
  }
}

function collect<T>(data: unknown, map: (row: Record<string, unknown>) => T | null): T[] {
  if (!Array.isArray(data)) return []
  return data.flatMap((r) => {
    const mapped = isRecord(r) ? map(r) : null
    return mapped ? [mapped] : []
  })
}

export async function getRemoteListings(client: AxiosInstance = http()): Promise<PanelListing[]> {
  const { data } = await client.get<unknown>('/panel/listings')
  return collect(data, toListing)
}

export async function getRemoteLeads(client: AxiosInstance = http()): Promise<AssignedLead[]> {
  const { data } = await client.get<unknown>('/panel/leads')
  return collect(data, toLead)
}

export interface LeadClosing {
  amount: number
  closedAt?: string
}

export async function transitionRemoteLead(
  leadId: string,
  stage: LeadStage,
  closing?: LeadClosing,
  client: AxiosInstance = http(),
): Promise<LeadStage> {
  const body: Record<string, unknown> = { to: stage }
  if (stage === 'WON') {
    if (!closing || !(closing.amount > 0)) throw new Error('Indica el monto de cierre.')
    body.closed_amount = closing.amount
    body.closed_at = closing.closedAt ?? new Date().toISOString()
  }
  try {
    const { data } = await client.post<unknown>(`/leads/${encodeURIComponent(leadId)}/transition`, body)
    return isRecord(data) && typeof data.status === 'string' ? (STAGES[data.status] ?? stage) : stage
  } catch (error) {
    const apiError = toApiError(error)
    if (apiError.status === 409) throw new ApiError(409, 'Ese cambio de etapa no es válido o el lead ya cambió. Actualiza e intenta de nuevo.')
    throw apiError
  }
}

export interface RemoteAvailability {
  assetId: string
  listingId: string
  confirmedAt: string
}

export async function confirmRemoteAvailability(
  listing: { assetId: string; listingId: string },
  outcome: AvailabilityOutcome,
  newPrice?: number,
  client: AxiosInstance = http(),
): Promise<RemoteAvailability> {
  const body: Record<string, unknown> = { listing_id: listing.listingId, answer: outcome }
  if (outcome === 'PRICE_CHANGED' && newPrice !== undefined) body.new_price = newPrice
  const { data } = await client.post<unknown>(`/assets/${encodeURIComponent(listing.assetId)}/availability`, body)
  const confirmedAt = isRecord(data) && typeof data.last_confirmed_at === 'string' ? data.last_confirmed_at : new Date().toISOString()
  return { assetId: listing.assetId, listingId: listing.listingId, confirmedAt }
}

export async function getRemoteProfile(client: AxiosInstance = http()): Promise<PanelProfile> {
  const user = await getSession(client)
  if (!user) throw new Error('Necesitas iniciar sesión.')
  const role: PanelRole = user.role === 'OWNER' ? 'OWNER' : 'BROKER'
  return { id: user.id, name: user.email, role, sourceId: '' }
}
