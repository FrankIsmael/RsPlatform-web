import type { Metadata } from 'next'
import type { Asset } from '../api/types.ts'
import { formatArea, formatPrice, primaryListing } from './listing-format.ts'
import { TYPE_LABELS } from './search-filters.ts'

export const DEFAULT_OG_IMAGE = '/og-propiedad.png'
const FALLBACK_ORIGIN = 'http://localhost:3000'

export function describeProperty(asset: Asset): string {
  const listing = primaryListing(asset)
  const parts = [TYPE_LABELS[asset.type], asset.zone, formatArea(asset.areaM2)]
  if (listing) parts.push(formatPrice(listing))
  return parts.join(' · ')
}

export function buildWhatsappShareUrl(message: string, pageUrl: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${message} ${pageUrl}`)}`
}

const SAFE_HOST = /^[a-z0-9.-]+(:\d{1,5})?$/i
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:|$)/

// El Host llega del cliente: solo un host con forma válida entra a og:url y og:image.
export function siteOriginFrom(host: string | null, proto: string | null): string {
  if (!host || !SAFE_HOST.test(host)) return FALLBACK_ORIGIN
  const scheme = proto === 'http' || proto === 'https' ? proto : LOCAL_HOST.test(host) ? 'http' : 'https'
  try {
    return new URL(`${scheme}://${host}`).origin
  } catch {
    return FALLBACK_ORIGIN
  }
}

// Solo una foto con licencia va como imagen: sin ella, la imagen genérica del sitio.
export function buildPropertyMetadata(asset: Asset, origin: string): Metadata {
  const description = describeProperty(asset)
  return {
    metadataBase: new URL(origin),
    title: asset.title,
    description,
    openGraph: {
      title: asset.title,
      description,
      images: [{ url: asset.photoUrl ?? DEFAULT_OG_IMAGE, alt: asset.title }],
    },
  }
}
