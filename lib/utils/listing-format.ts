import type { Asset, AttributeState, Listing } from '../api/types.ts'

const dateFormat = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})

export function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? 'Por confirmar' : dateFormat.format(date).replace(/\./g, '')
}

export function formatDecisionStamp(decidedBy: string | null, decidedAt: string): string {
  const date = formatDate(decidedAt)
  return decidedBy ? `${decidedBy}, ${date}` : date
}

export function formatPrice(listing: Pick<Listing, 'price' | 'currency' | 'operation'>): string {
  if (listing.price === null) return 'Por confirmar'
  const amount = `$ ${listing.price.toLocaleString('es-MX')} ${listing.currency ?? '(moneda por confirmar)'}`
  return listing.operation === 'RENT' ? `${amount} al mes` : amount
}

export const formatArea = (areaM2: number | null): string =>
  areaM2 === null ? 'Por confirmar' : `${areaM2.toLocaleString('es-MX')} m²`

export function formatAttributeValue(state: AttributeState, value: string | number | boolean | null): string {
  if (state === 'TO_CONFIRM') return 'Por confirmar'
  if (state === 'NOT_PROVIDED' || value === null) return 'No proporcionado'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  return String(value)
}

// La publicación más reciente es la que se muestra primero.
export function sortListings(listings: Listing[]): Listing[] {
  return [...listings].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export const primaryListing = (asset: Asset): Listing | undefined => sortListings(asset.listings)[0]

// Nunca afirma «disponible» o «verificado» sin la fecha que lo respalda.
export function availabilityText(listing: Listing): string {
  const updated = formatDate(listing.updatedAt)
  const confirmed = listing.confirmedAt ? formatDate(listing.confirmedAt) : null
  switch (listing.status) {
    case 'AVAILABLE':
      return confirmed
        ? `Disponibilidad confirmada el ${confirmed}`
        : `Sin confirmar. Última actualización: ${updated}`
    case 'UNAVAILABLE':
      return `Marcada como no disponible. Última actualización: ${updated}`
    case 'PRICE_CHANGED':
      return `Precio cambió. Última actualización: ${updated}`
    default:
      return `Disponibilidad sin confirmar. Última actualización: ${updated}`
  }
}

export interface ListingDifference {
  priceDelta: number | null
  sameSource: boolean
  newerListingId: string
}

// Compara dos publicaciones de la misma propiedad; el delta es de la más reciente frente a la anterior.
export function compareListings(a: Listing, b: Listing): ListingDifference {
  const [newer, older] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  const priceDelta = newer.price !== null && older.price !== null && newer.currency !== null && newer.currency === older.currency
    ? newer.price - older.price
    : null
  return { priceDelta, sameSource: newer.sourceId === older.sourceId, newerListingId: newer.id }
}

const ATTRIBUTE_GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Dimensiones', keys: ['CLEAR_HEIGHT_M'] },
  { title: 'Operación', keys: ['LOADING_DOCKS', 'RAIL_ACCESS', 'PARKING_SPACES'] },
  { title: 'Servicios y normativa', keys: ['POWER_KVA', 'ZONING'] },
]

export function groupAttributes(attributes: Asset['attributes']) {
  return ATTRIBUTE_GROUPS.map((g) => ({
    title: g.title,
    items: attributes.filter((a) => g.keys.includes(a.key)),
  })).filter((g) => g.items.length > 0)
}

export type AvailabilityTone = 'green' | 'amber' | 'red' | 'gray'

// El semáforo resume; nunca va solo: siempre lleva texto, fecha y responsable al lado.
export function availabilityLight(status: Listing['status']): { label: string; tone: AvailabilityTone } {
  switch (status) {
    case 'AVAILABLE':
      return { label: 'Disponible', tone: 'green' }
    case 'PRICE_CHANGED':
      return { label: 'Precio cambió', tone: 'amber' }
    case 'UNAVAILABLE':
      return { label: 'Ya no está disponible', tone: 'red' }
    default:
      return { label: 'Sin confirmar', tone: 'gray' }
  }
}

export const confirmedByText = (listing: Listing): string | null =>
  listing.confirmedAt && listing.confirmedBy
    ? `Confirmó: ${listing.confirmedBy}, el ${formatDate(listing.confirmedAt)}`
    : null

export const TOKEN_PROBLEM_TEXT = {
  ALREADY_USED: {
    title: 'Este enlace ya se usó',
    body: 'Alguien ya respondió con este enlace. Cada enlace sirve una sola vez, así que no cambiamos nada en la publicación.',
  },
  EXPIRED: {
    title: 'Este enlace venció',
    body: 'El plazo para responder con este enlace terminó, así que no cambiamos nada en la publicación. Pide un enlace nuevo a quien te lo envió.',
  },
  INVALID: {
    title: 'No reconocemos este enlace',
    body: 'Revisa que lo hayas copiado completo. No cambiamos nada en ninguna publicación.',
  },
} as const
