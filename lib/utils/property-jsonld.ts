import type { Asset } from '../api/types.ts'
import { describeProperty } from './property-share.ts'
import { primaryListing } from './listing-format.ts'

type JsonLd = Record<string, unknown>

// Quita null, undefined, cadenas vacías, objetos y listas vacíos (a cualquier profundidad).
function prune(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((v) => v !== undefined)
    return items.length ? items : undefined
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).flatMap(([k, v]) => {
      const pruned = prune(v)
      return pruned === undefined ? [] : [[k, pruned] as const]
    })
    return entries.length ? Object.fromEntries(entries) : undefined
  }
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string' && value.trim() === '') return undefined
  return value
}

// schema.org RealEstateListing con la ubicación como Place; solo lo que la propiedad sí tiene.
export function buildPropertyJsonLd(asset: Asset, url: string): JsonLd {
  const listing = primaryListing(asset)
  const place = [asset.zone, asset.corridor].map((s) => s?.trim()).filter(Boolean).join(', ')
  const doc = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: asset.title,
    description: describeProperty(asset),
    url,
    image: asset.photoUrl,
    datePosted: listing?.updatedAt,
    contentLocation: { '@type': 'Place', name: place },
    offers: listing && listing.price !== null
      ? { '@type': 'Offer', price: listing.price, priceCurrency: listing.currency }
      : null,
  }
  return (prune(doc) ?? {}) as JsonLd
}

// Dentro de <script> un `</script>` cerraría la etiqueta: se escapa < (y los separadores de línea de JS).
export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}
