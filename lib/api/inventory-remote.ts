import type { AxiosInstance } from 'axios'
import { http, ApiError } from './http.ts'
import type {
  Asset,
  AssetFilters,
  AssetType,
  Attribute,
  AttributeKey,
  AttributeState,
  AvailabilityStatus,
  ErrorReportInput,
  Lead,
  LeadInput,
  LeadStage,
  Listing,
} from './types.ts'

const ASSET_TYPES: readonly string[] = ['INDUSTRIAL_WAREHOUSE', 'RETAIL', 'LAND', 'OFFICE']
const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  CLEAR_HEIGHT_M: 'Altura libre',
  LOADING_DOCKS: 'Andenes',
  POWER_KVA: 'Potencia',
  PARKING_SPACES: 'Estacionamientos',
  ZONING: 'Uso de suelo',
  RAIL_ACCESS: 'Acceso a ferrocarril',
}
const ATTRIBUTE_STATES: readonly string[] = ['PROVIDED', 'NOT_PROVIDED', 'TO_CONFIRM']
const MISSING = 'Por confirmar'
const PAGE_LIMIT = 100
const MAX_PAGES = 5
const MAX_NUMERIC_FILTER = 1e9
const MAX_CORRIDOR_LENGTH = 100

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const records = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : [])

function numberOrNull(v: unknown): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

const nonNegative = (n: number | null): number | null => (n !== null && n >= 0 ? n : null)
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
// Postgres rechaza caracteres de control; el API respondería 400 y la búsqueda se rompería.
const hasControlChars = (s: string) => /\p{Cc}/u.test(s)

function validArea(v: number | undefined): number | undefined {
  return v !== undefined && Number.isFinite(v) && v >= 0 && v <= MAX_NUMERIC_FILTER ? v : undefined
}

// Solo viajan filtros válidos: un valor fuera de rango se descarta en vez de provocar un 400.
export function toSearchParams(filters: AssetFilters, page: number): Record<string, string | number> {
  const params: Record<string, string | number> = { sort: 'relevance', page, limit: PAGE_LIMIT }
  if (filters.type && ASSET_TYPES.includes(filters.type)) params.type = filters.type
  if (filters.operation === 'SALE' || filters.operation === 'RENT') params.operation = filters.operation
  const corridor = filters.corridor?.trim()
  if (corridor && corridor.length <= MAX_CORRIDOR_LENGTH && !hasControlChars(corridor)) params.corridor = corridor
  const min = validArea(filters.minAreaM2)
  const max = validArea(filters.maxAreaM2)
  if (min !== undefined) params.min_m2 = min
  if (max !== undefined) params.max_m2 = max
  return params
}

function availabilityOf(raw: unknown): AvailabilityStatus {
  if (raw === 'CONFIRMED_BY_ADVERTISER') return 'AVAILABLE'
  if (raw === 'LEASED_SOLD') return 'UNAVAILABLE'
  return 'UNCONFIRMED'
}

function toListing(row: Record<string, unknown>, assetId: string, assetFields: Pick<Listing, 'status' | 'confirmedAt' | 'confirmedBy' | 'updatedAt'>): Listing {
  const source = isRecord(row.source) ? row.source : null
  const version = numberOrNull(row.version)
  return {
    id: text(row.id),
    assetId,
    sourceId: text(row.source_id) || text(source?.id),
    sourceName: text(source?.name) || undefined,
    operation: row.operation === 'RENT' ? 'RENT' : 'SALE',
    price: nonNegative(numberOrNull(row.price)),
    currency: row.currency === 'USD' ? 'USD' : 'MXN',
    // El catálogo aún no expone la versión: 0 significa «desconocida» y el API la fija al registrar un lead.
    version: version !== null && version >= 1 ? version : 0,
    ...assetFields,
    updatedAt: text(row.updated_at_source) || text(row.captured_at) || assetFields.updatedAt,
  }
}

function toAttributes(raw: unknown): Attribute[] {
  if (!isRecord(raw)) return []
  return Object.entries(raw).flatMap(([name, value]) => {
    const key = name.toUpperCase()
    if (!Object.hasOwn(ATTRIBUTE_LABELS, key) || !isRecord(value)) return []
    const state: AttributeState = ATTRIBUTE_STATES.includes(text(value.status)) ? (value.status as AttributeState) : 'NOT_PROVIDED'
    const v = value.value
    const known = typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
    return [{ key: key as AttributeKey, label: ATTRIBUTE_LABELS[key as AttributeKey], state, value: state === 'PROVIDED' && known ? v : null }]
  })
}

export function toAsset(row: Record<string, unknown>): Asset | null {
  const id = text(row.id)
  if (!id) return null
  const type = text(row.type)
  const availability = isRecord(row.availability) ? row.availability : null
  const confirmedAt = text(availability?.last_confirmed_at) || text(row.last_confirmed_at) || null
  const fields = {
    status: availabilityOf(availability ? availability.status : row.availability),
    confirmedAt,
    confirmedBy: text(availability?.responsible) || null,
    updatedAt: text(row.updated_at),
  }
  const city = text(row.city)
  const state = text(row.state)
  return {
    id,
    type: (ASSET_TYPES.includes(type) ? type : 'INDUSTRIAL_WAREHOUSE') as AssetType,
    title: text(row.title) || MISSING,
    zone: [city, state].filter(Boolean).join(', ') || MISSING,
    corridor: text(row.corridor),
    areaM2: numberOrNull(row.rentable_m2) ?? numberOrNull(row.built_m2) ?? numberOrNull(row.land_m2),
    attributes: toAttributes(row.attributes),
    listings: records(row.listings).map((l) => toListing(l, id, fields)).filter((l) => l.id !== ''),
    photoUrl: null,
  }
}

const matchesZone = (asset: Asset, zone: string | undefined): boolean => {
  const wanted = zone?.trim()
  if (!wanted) return true
  return same(asset.zone, wanted) || same(asset.corridor, wanted) || asset.zone.toLowerCase().includes(wanted.toLowerCase())
}

export async function getRemoteAssets(filters: AssetFilters = {}, client: AxiosInstance = http()): Promise<Asset[]> {
  const assets: Asset[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data } = await client.get<unknown>('/assets', { params: toSearchParams(filters, page) })
    const body = isRecord(data) ? data : {}
    for (const row of records(body.data)) {
      const asset = toAsset(row)
      if (asset) assets.push(asset)
    }
    const meta = isRecord(body.meta) ? body.meta : {}
    if (page >= (numberOrNull(meta.total_pages) ?? 1)) break
  }
  return assets.filter((a) => matchesZone(a, filters.zone))
}

// Un 404 (o un id mal formado, 400) significa «no existe»; el resto de errores sube al estado de error.
export async function getRemoteAsset(id: string, client: AxiosInstance = http()): Promise<Asset | null> {
  try {
    const { data } = await client.get<unknown>(`/assets/${encodeURIComponent(id)}`)
    return isRecord(data) ? toAsset(data) : null
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null
    throw error
  }
}

const LEAD_STAGES: Record<string, LeadStage> = { NEW: 'NEW', CONTACTED: 'CONTACTED', VISIT: 'VISIT' }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const LEAD_PURPOSE: Record<NonNullable<LeadInput['action']>, string> = {
  CONTACT: 'Solicitud de contacto desde la ficha de la propiedad',
  VISIT: 'Solicitud de visita desde la ficha de la propiedad',
}

// El nombre y el medio de contacto solo viajan en el cuerpo: nunca a analítica ni a logs.
export function toLeadBody(input: LeadInput): Record<string, unknown> {
  const contact = input.channel.trim()
  const action = input.action ?? 'CONTACT'
  return {
    origin_action: action,
    asset_id: input.assetId,
    listing_id: input.listingId,
    ...(input.listingVersion !== undefined && input.listingVersion >= 1 ? { listing_version: input.listingVersion } : {}),
    contact_name: input.name.trim(),
    ...(EMAIL.test(contact) ? { contact_email: contact } : { contact_phone: contact }),
    channel: 'web',
    purpose: LEAD_PURPOSE[action],
    consent: true,
  }
}

export async function createRemoteLead(input: LeadInput, client: AxiosInstance = http()): Promise<Lead> {
  const { data } = await client.post<unknown>('/leads', toLeadBody(input))
  const row = isRecord(data) ? data : {}
  const at = text(row.created_at) || new Date().toISOString()
  return {
    ...input,
    id: text(row.id),
    origin: input.action === 'VISIT' ? 'VISIT' : 'CONTACT',
    stage: LEAD_STAGES[text(row.status)] ?? 'NEW',
    listingVersion: input.listingVersion ?? 0,
    createdAt: at,
    stageUpdatedAt: at,
  }
}

// El API rechaza saltos de línea: el mensaje se compacta a una sola línea.
export const toErrorReportBody = (input: ErrorReportInput) => ({
  reason: input.reason,
  message: input.message.replace(/\s+/g, ' ').trim(),
  ...(input.listingId ? { listing_id: input.listingId } : {}),
  ...(input.reporterContact ? { reporter_contact: input.reporterContact } : {}),
})

export async function createRemoteErrorReport(assetId: string, input: ErrorReportInput, client: AxiosInstance = http()): Promise<{ id: string }> {
  const { data } = await client.post<unknown>(`/assets/${encodeURIComponent(assetId)}/error-reports`, toErrorReportBody(input))
  return { id: text(isRecord(data) ? data.id : undefined) }
}
