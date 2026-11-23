import {
  buildBackofficeAssets,
  buildDemoAssets,
  buildDemoDuplicates,
  buildDemoLeads,
  buildDemoOpsCases,
  buildDemoTokens,
  DEMO_SOURCES,
  type ConfirmationToken,
} from './demo-data.ts'
import type {
  Asset,
  AssetFilters,
  Attribute,
  AttributeKey,
  ConfirmationInput,
  ConfirmationResult,
  Criterion,
  DuplicateCase,
  Lead,
  LeadInput,
  Listing,
  Match,
  OpsCase,
  Requirement,
  RequirementInput,
  Source,
  TokenInspection,
} from './types.ts'

const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  CLEAR_HEIGHT_M: 'Altura libre',
  LOADING_DOCKS: 'Andenes',
  POWER_KVA: 'Potencia',
  PARKING_SPACES: 'Estacionamientos',
  ZONING: 'Uso de suelo',
  RAIL_ACCESS: 'Acceso a ferrocarril',
}

const OUTCOMES: readonly string[] = ['AVAILABLE', 'UNAVAILABLE', 'PRICE_CHANGED']

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function filterAssets(assets: Asset[], f: AssetFilters): Asset[] {
  return assets.filter((a) => {
    if (f.type && a.type !== f.type) return false
    if (f.operation && !a.listings.some((l) => l.operation === f.operation)) return false
    if (f.zone && !same(a.zone, f.zone) && !same(a.corridor, f.zone)) return false
    if (f.corridor && !same(a.corridor, f.corridor)) return false
    if (f.minAreaM2 !== undefined || f.maxAreaM2 !== undefined) {
      // Un faltante no se inventa: sin superficie conocida no cabe en ningún rango.
      if (a.areaM2 === null) return false
      if (f.minAreaM2 !== undefined && a.areaM2 < f.minAreaM2) return false
      if (f.maxAreaM2 !== undefined && a.areaM2 > f.maxAreaM2) return false
    }
    return true
  })
}

function attributeVerdict(attr: Attribute | undefined): 'confirmed' | 'unknown' | 'unmet' {
  if (!attr || attr.state !== 'PROVIDED' || attr.value === null) return 'unknown'
  return attr.value === false ? 'unmet' : 'confirmed'
}

export function matchRequirement(req: Requirement, assets: Asset[]): Match[] {
  const matches: Match[] = []
  for (const asset of assets) {
    const listing =
      (req.operation && asset.listings.find((l) => l.operation === req.operation)) ?? asset.listings[0] ?? null
    const confirmed: Criterion[] = []
    const unknown: Criterion[] = []
    const unmet: Criterion[] = []
    const put = (verdict: 'confirmed' | 'unknown' | 'unmet', c: Criterion) =>
      (verdict === 'confirmed' ? confirmed : verdict === 'unknown' ? unknown : unmet).push(c)

    if (req.type) put(asset.type === req.type ? 'confirmed' : 'unmet', { key: 'TYPE', label: 'Tipo de propiedad' })
    if (req.operation)
      put(asset.listings.some((l) => l.operation === req.operation) ? 'confirmed' : 'unmet', {
        key: 'OPERATION',
        label: 'Operación',
      })
    if (req.zone)
      put(same(asset.zone, req.zone) || same(asset.corridor, req.zone) ? 'confirmed' : 'unmet', {
        key: 'ZONE',
        label: 'Zona',
      })
    if (req.minAreaM2 !== null || req.maxAreaM2 !== null) {
      const area = asset.areaM2
      const ok = area !== null && (req.minAreaM2 === null || area >= req.minAreaM2) && (req.maxAreaM2 === null || area <= req.maxAreaM2)
      put(area === null ? 'unknown' : ok ? 'confirmed' : 'unmet', { key: 'AREA', label: 'Superficie' })
    }
    if (req.budget !== null) {
      const price = listing?.price ?? null
      put(price === null ? 'unknown' : price <= req.budget ? 'confirmed' : 'unmet', { key: 'BUDGET', label: 'Presupuesto' })
    }
    for (const key of req.essentials) {
      put(attributeVerdict(asset.attributes.find((a) => a.key === key)), { key, label: ATTRIBUTE_LABELS[key] })
    }

    const totalRequired = confirmed.length + unknown.length + unmet.length
    if (totalRequired === 0 || unmet.length === totalRequired) continue
    matches.push({
      requirementId: req.id,
      assetId: asset.id,
      listingId: listing?.id ?? null,
      totalRequired,
      confirmed,
      unknown,
      unmet,
    })
  }
  return matches.sort((a, b) => b.confirmed.length - a.confirmed.length || a.unmet.length - b.unmet.length)
}

export interface DemoStore {
  assets: Asset[]
  sources: Source[]
  requirements: Requirement[]
  leads: Lead[]
  tokens: ConfirmationToken[]
  duplicates: DuplicateCase[]
  opsCases: OpsCase[]
}

export function createDemoStore(): DemoStore {
  return {
    assets: [...buildDemoAssets(), ...buildBackofficeAssets()],
    sources: structuredClone(DEMO_SOURCES),
    requirements: [],
    leads: buildDemoLeads(),
    tokens: buildDemoTokens(),
    duplicates: buildDemoDuplicates(),
    opsCases: buildDemoOpsCases(),
  }
}

// Lo público solo ve publicaciones de fuentes aprobadas; una propiedad sin ninguna así no aparece.
export function visibleAssets(store: DemoStore): Asset[] {
  const approved = new Set(store.sources.filter((s) => s.status === 'APPROVED').map((s) => s.id))
  return store.assets.flatMap((asset) => {
    const listings = asset.listings.filter((l) => approved.has(l.sourceId))
    return listings.length > 0 ? [{ ...asset, listings }] : []
  })
}

export function findListing(store: DemoStore, listingId: string): Listing | undefined {
  return store.assets.flatMap((a) => a.listings).find((l) => l.id === listingId)
}

export function addRequirement(store: DemoStore, input: RequirementInput, now = new Date()): Requirement {
  const req: Requirement = {
    ...input,
    essentials: [...input.essentials],
    desirables: [...input.desirables],
    id: `r-${store.requirements.length + 1}`, createdAt: now.toISOString() }
  store.requirements.push(req)
  return req
}

export function addLead(store: DemoStore, input: LeadInput, now = new Date()): Lead {
  const listing = findListing(store, input.listingId)
  if (!listing || listing.assetId !== input.assetId) throw new Error('Publicación no encontrada')
  if (!input.name.trim() || !input.channel.trim()) throw new Error('Nombre y canal son obligatorios')
  const lead: Lead = {
    name: input.name,
    channel: input.channel,
    assetId: input.assetId,
    listingId: input.listingId,
    id: `lead-${store.leads.length + 1}`,
    origin: 'CONTACT',
    stage: 'NEW',
    listingVersion: listing.version,
    createdAt: now.toISOString(),
    stageUpdatedAt: now.toISOString(),
  }
  store.leads.push(lead)
  return lead
}

// El token de una publicación, aunque ya no sirva: la cola lo muestra para abrir el ejemplo.
export function confirmationTokenFor(store: DemoStore, listingId: string | null): string | null {
  if (!listingId) return null
  return store.tokens.find((t) => t.listingId === listingId)?.token ?? null
}

// Solo un token vigente: es el que el panel puede ofrecer para confirmar.
export function openConfirmationToken(store: DemoStore, listingId: string, now = new Date()): string | null {
  const token = confirmationTokenFor(store, listingId)
  if (!token) return null
  return inspectToken(store, token, now).status === 'VALID' ? token : null
}

// Revisa un token sin consumirlo: la pantalla explica qué pasa antes de pedir una respuesta.
export function inspectToken(store: DemoStore, token: string, now = new Date()): TokenInspection {
  const entry = store.tokens.find((t) => t.token === token)
  if (!entry) return { status: 'INVALID' }
  const listing = findListing(store, entry.listingId)
  const asset = listing && store.assets.find((a) => a.id === listing.assetId)
  if (!listing || !asset) return { status: 'INVALID' }
  const target = { assetId: asset.id, assetTitle: asset.title, listing }
  if (entry.used) return { status: 'ALREADY_USED', ...target }
  const expiresAt = new Date(entry.expiresAt).getTime()
  if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) return { status: 'EXPIRED', ...target }
  return { status: 'VALID', ...target }
}

export function applyConfirmation(store: DemoStore, input: ConfirmationInput, now = new Date()): ConfirmationResult {
  if (!OUTCOMES.includes(input.outcome)) return { result: 'INVALID' }
  const inspection = inspectToken(store, input.token, now)
  if (inspection.status !== 'VALID') return { result: inspection.status }
  const entry = store.tokens.find((t) => t.token === input.token)
  const listing = inspection.listing
  if (!entry) return { result: 'INVALID' }

  entry.used = true
  listing.status = input.outcome
  listing.confirmedAt = now.toISOString()
  listing.updatedAt = listing.confirmedAt
  listing.confirmedBy = store.sources.find((s) => s.id === listing.sourceId)?.name ?? 'Responsable de la publicación'
  listing.version += 1
  return { result: 'CONFIRMED', listing }
}
