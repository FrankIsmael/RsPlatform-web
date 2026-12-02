import type { Asset, Attribute, AttributeKey, Criterion, Match, Requirement } from '../api/types.ts'

export type MatchableRequirement = Pick<Requirement, 'id' | 'type' | 'operation' | 'zone' | 'minAreaM2' | 'maxAreaM2' | 'budget' | 'essentials'>

export type MatchVerdictLabel = 'Cumple' | 'Por confirmar' | 'No cumple'

const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  CLEAR_HEIGHT_M: 'Altura libre',
  LOADING_DOCKS: 'Andenes',
  POWER_KVA: 'Potencia',
  PARKING_SPACES: 'Estacionamientos',
  ZONING: 'Uso de suelo',
  RAIL_ACCESS: 'Acceso a ferrocarril',
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function isZero(value: Attribute['value']): boolean {
  if (typeof value === 'number') return value === 0
  return typeof value === 'string' && value.trim() !== '' && Number(value) === 0
}

function attributeVerdict(attr: Attribute | undefined): 'confirmed' | 'unknown' | 'unmet' {
  if (!attr || attr.state !== 'PROVIDED' || attr.value === null) return 'unknown'
  if (attr.value === false) return 'unmet'
  // El API puede enviar el cero como número o como texto; ninguno confirma un criterio esencial.
  return isZero(attr.value) ? 'unknown' : 'confirmed'
}

export function matchRequirement(req: MatchableRequirement, assets: Asset[]): Match[] {
  const matches: Match[] = []
  for (const asset of assets) {
    const listing = (req.operation ? asset.listings.find((l) => l.operation === req.operation) : asset.listings[0]) ?? null
    const confirmed: Criterion[] = []
    const unknown: Criterion[] = []
    const unmet: Criterion[] = []
    const put = (verdict: 'confirmed' | 'unknown' | 'unmet', c: Criterion) =>
      (verdict === 'confirmed' ? confirmed : verdict === 'unknown' ? unknown : unmet).push(c)

    if (req.type) put(asset.type === null ? 'unknown' : asset.type === req.type ? 'confirmed' : 'unmet', { key: 'TYPE', label: 'Tipo de propiedad' })
    let operationUnmet = false
    if (req.operation) {
      const verdict = asset.listings.some((l) => l.operation === req.operation)
        ? 'confirmed'
        : asset.listings.some((l) => l.operation === null)
          ? 'unknown'
          : 'unmet'
      operationUnmet = verdict === 'unmet'
      put(verdict, { key: 'OPERATION', label: 'Operación' })
    }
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
    // Si todas las publicaciones son de otra operación conocida, no hay precio que comparar: el presupuesto no suma como «por confirmar».
    if (req.budget !== null && !operationUnmet) {
      // El presupuesto está en pesos: sin conversión, otra moneda no confirma ni descarta.
      const price = listing?.currency === 'MXN' ? listing.price : null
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

export function matchVerdict(match: Match): { label: MatchVerdictLabel; reason: string } {
  const names = (items: Criterion[]) => items.map((c) => c.label).join(', ')
  if (match.unmet.length > 0) return { label: 'No cumple', reason: `No cumple: ${names(match.unmet)}` }
  if (match.unknown.length > 0) return { label: 'Por confirmar', reason: `Falta confirmar: ${names(match.unknown)}` }
  return { label: 'Cumple', reason: 'Cumple todos los criterios obligatorios' }
}
