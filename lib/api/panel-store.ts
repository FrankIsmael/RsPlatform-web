import { parseCsv } from '../utils/csv.ts'
import { openConfirmationToken, type DemoStore } from './demo-store.ts'
import type {
  AssetType,
  AssignedLead,
  AvailabilityOutcome,
  ImportPreview,
  ImportResult,
  ImportRow,
  ImportRowData,
  Lead,
  LeadStage,
  Operation,
  PanelListing,
  PanelProfile,
} from './types.ts'

export const LEAD_STAGES: readonly LeadStage[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST', 'NOT_VIABLE']

// Espejo de LEAD_TRANSITIONS del API: solo ofrece lo que el API aceptaría; el API sigue siendo quien decide.
export const LEAD_TRANSITIONS: Record<LeadStage, readonly LeadStage[]> = {
  NEW: ['CONTACTED', 'QUALIFIED', 'LOST', 'NOT_VIABLE'],
  CONTACTED: ['QUALIFIED', 'LOST', 'NOT_VIABLE'],
  QUALIFIED: ['VISIT', 'PROPOSAL', 'LOST', 'NOT_VIABLE'],
  VISIT: ['PROPOSAL', 'NEGOTIATION', 'LOST', 'NOT_VIABLE'],
  PROPOSAL: ['NEGOTIATION', 'WON', 'LOST', 'NOT_VIABLE'],
  NEGOTIATION: ['WON', 'LOST', 'NOT_VIABLE'],
  WON: [],
  LOST: [],
  NOT_VIABLE: [],
}
const OUTCOMES: readonly AvailabilityOutcome[] = ['AVAILABLE', 'UNAVAILABLE', 'PRICE_CHANGED']

export const IMPORT_COLUMNS = ['titulo', 'tipo', 'operacion', 'zona', 'corredor', 'm2', 'precio', 'moneda'] as const
export const MAX_IMPORT_ROWS = 500
export const MAX_IMPORT_BYTES = 200_000

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

const TYPE_ALIASES: Record<string, AssetType | 'RESIDENTIAL'> = {
  nave: 'INDUSTRIAL_WAREHOUSE', 'nave industrial': 'INDUSTRIAL_WAREHOUSE', bodega: 'INDUSTRIAL_WAREHOUSE', industrial: 'INDUSTRIAL_WAREHOUSE',
  local: 'RETAIL', 'local comercial': 'RETAIL', comercial: 'RETAIL',
  terreno: 'LAND',
  oficina: 'OFFICE',
  residencial: 'RESIDENTIAL', casa: 'RESIDENTIAL', departamento: 'RESIDENTIAL', depa: 'RESIDENTIAL', vivienda: 'RESIDENTIAL',
}
const OPERATION_ALIASES: Record<string, Operation> = { renta: 'RENT', venta: 'SALE' }

// Solo llaves propias: «constructor» o «__proto__» no son un tipo válido.
const lookup = <T>(table: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined

function ownListing(store: DemoStore, profile: PanelProfile, listingId: string) {
  for (const asset of store.assets) {
    const listing = asset.listings.find((l) => l.id === listingId)
    if (listing) return listing.sourceId === profile.sourceId ? { asset, listing } : null
  }
  return null
}

export function listMyListings(store: DemoStore, profile: PanelProfile): PanelListing[] {
  const sourceName = store.sources.find((s) => s.id === profile.sourceId)?.name ?? profile.name
  return store.assets.flatMap((asset) =>
    asset.listings
      .filter((l) => l.sourceId === profile.sourceId)
      .map((listing) => ({
        asset: { id: asset.id, title: asset.title, type: asset.type, zone: asset.zone, areaM2: asset.areaM2 },
        listing,
        sourceName,
        confirmationToken: openConfirmationToken(store, listing.id),
      })),
  )
}

export function confirmOwnListing(
  store: DemoStore, profile: PanelProfile, listingId: string, outcome: AvailabilityOutcome, now = new Date(),
): PanelListing {
  if (!OUTCOMES.includes(outcome)) throw new Error('Resultado de confirmación no válido')
  const own = ownListing(store, profile, listingId)
  if (!own) throw new Error('Esta publicación no es tuya')
  const { listing } = own
  listing.status = outcome
  listing.confirmedAt = now.toISOString()
  listing.updatedAt = listing.confirmedAt
  listing.confirmedBy = profile.name
  listing.version += 1
  const row = listMyListings(store, profile).find((r) => r.listing.id === listingId)
  if (!row) throw new Error('Publicación no encontrada')
  return row
}

// Pendiente de calificar o marcado como spam: el broker aún no lo ve.
const isAwaitingReview = (lead: Lead) => lead.review === 'PENDING' || lead.review === 'SPAM'

export function listAssignedLeads(store: DemoStore, profile: PanelProfile): AssignedLead[] {
  return store.leads
    .flatMap((lead) => {
      if (isAwaitingReview(lead)) return []
      const own = ownListing(store, profile, lead.listingId)
      return own ? [{ ...lead, assetTitle: own.asset.title }] : []
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function setLeadStage(store: DemoStore, profile: PanelProfile, leadId: string, stage: LeadStage, now = new Date()): AssignedLead {
  if (!LEAD_STAGES.includes(stage)) throw new Error('Etapa no válida')
  const lead = store.leads.find((l) => l.id === leadId)
  const own = lead && !isAwaitingReview(lead) && ownListing(store, profile, lead.listingId)
  if (!lead || !own) throw new Error('Lead no encontrado')
  lead.stage = stage
  lead.stageUpdatedAt = now.toISOString()
  return { ...lead, assetTitle: own.asset.title }
}

function parseNumber(value: string, label: string, errors: string[]): number | null {
  const v = value.trim().replace(/[$\s]/g, '').replace(/,/g, '')
  if (v === '') return null
  if (!/^\d+(\.\d+)?$/.test(v)) {
    errors.push(`${label} no es un número: «${value.trim()}»`)
    return null
  }
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0 || n > 1e12) {
    errors.push(`${label} debe ser mayor que cero`)
    return null
  }
  return n
}

function parseRow(fields: string[]): { status: ImportRow['status']; errors: string[]; data: ImportRowData | null } {
  const errors: string[] = []
  const get = (i: number) => (fields[i] ?? '').trim()
  if (fields.length !== IMPORT_COLUMNS.length) {
    errors.push(`Se esperaban ${IMPORT_COLUMNS.length} columnas y llegaron ${fields.length}`)
  }
  const typeRaw = fold(get(1))
  const type = lookup(TYPE_ALIASES, typeRaw)
  if (type === 'RESIDENTIAL') return { status: 'DISCARDED', errors: ['Residencial: la plataforma no publica vivienda'], data: null }

  const title = get(0)
  if (!title) errors.push('Falta el título')
  else if (title.length > 160) errors.push('El título pasa de 160 caracteres')
  if (!type) errors.push(typeRaw ? `Tipo desconocido: «${get(1)}»` : 'Falta el tipo')
  const operation = lookup(OPERATION_ALIASES, fold(get(2)))
  if (!operation) errors.push(get(2) ? `Operación desconocida: «${get(2)}» (usa renta o venta)` : 'Falta la operación')
  const zone = get(3)
  if (!zone) errors.push('Falta la zona')
  const corridor = get(4)
  const areaM2 = parseNumber(get(5), 'm²', errors)
  const price = parseNumber(get(6), 'Precio', errors)
  const currencyRaw = get(7).toUpperCase() || 'MXN'
  if (currencyRaw !== 'MXN' && currencyRaw !== 'USD') errors.push(`Moneda no válida: «${get(7)}» (usa MXN o USD)`)

  if (errors.length > 0 || !type || !operation) return { status: 'ERROR', errors, data: null }
  return {
    status: 'VALID',
    errors: [],
    data: {
      title, type, operation, zone,
      corridor: corridor || 'Por confirmar',
      areaM2, price,
      currency: currencyRaw as 'MXN' | 'USD',
    },
  }
}

// Solo lee: la vista previa nunca publica.
export function previewCsvImport(csv: string): ImportPreview {
  if (csv.length > MAX_IMPORT_BYTES) throw new Error(`El archivo pasa de ${MAX_IMPORT_BYTES / 1000} KB`)
  const records = parseCsv(csv)
  if (records.length === 0) throw new Error('El archivo está vacío')
  const header = records[0].fields.map(fold)
  const missing = IMPORT_COLUMNS.filter((c, i) => header[i] !== c)
  if (missing.length > 0) throw new Error(`El encabezado debe ser: ${IMPORT_COLUMNS.join(',')}`)
  const body = records.slice(1)
  if (body.length === 0) throw new Error('El archivo no trae filas después del encabezado')
  if (body.length > MAX_IMPORT_ROWS) throw new Error(`Máximo ${MAX_IMPORT_ROWS} filas por importación`)

  const rows: ImportRow[] = body.map((r) => ({ line: r.line, raw: r.raw, ...parseRow(r.fields) }))
  return {
    rows,
    validCount: rows.filter((r) => r.status === 'VALID').length,
    errorCount: rows.filter((r) => r.status === 'ERROR').length,
    discardedCount: rows.filter((r) => r.status === 'DISCARDED').length,
  }
}

// Publica solo las filas válidas, y solo cuando la persona confirma. Se vuelve a validar el archivo completo.
export function commitCsvImport(store: DemoStore, profile: PanelProfile, csv: string, now = new Date()): ImportResult {
  const preview = previewCsvImport(csv)
  const assetIds: string[] = []
  const at = now.toISOString()
  for (const row of preview.rows) {
    if (row.status !== 'VALID' || !row.data) continue
    const d = row.data
    const n = store.assets.length + 1
    const id = `a-import-${n}`
    store.assets.push({
      id, type: d.type, title: d.title, zone: d.zone, corridor: d.corridor, areaM2: d.areaM2, photoUrl: null,
      attributes: [],
      listings: [{
        id: `l-import-${n}`, assetId: id, sourceId: profile.sourceId,
        operation: d.operation, price: d.price, currency: d.currency, version: 1,
        status: 'UNCONFIRMED', updatedAt: at, confirmedAt: null, confirmedBy: null,
      }],
    })
    assetIds.push(id)
  }
  return { published: assetIds.length, assetIds }
}
