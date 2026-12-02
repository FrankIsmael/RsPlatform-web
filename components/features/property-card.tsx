import Link from 'next/link'
import type { Asset, Source } from '@/lib/api/types'
import { typeLabel, operationLabel } from '@/lib/utils/search-filters'
import { availabilityText, formatArea, formatDate, formatPrice, primaryListing } from '@/lib/utils/listing-format'

interface Props {
  asset: Asset
  sources: Source[]
  position: number
  // Sin onOpen la tarjeta se renderiza en servidor (portada), sin manejadores de evento.
  onOpen?: (asset: Asset, position: number) => void
}

export default function PropertyCard({ asset, sources, position, onOpen }: Props) {
  const listing = primaryListing(asset)
  const source = sources.find((s) => s.id === listing?.sourceId)
  return (
    <li>
      <Link
        href={`/propiedad/${asset.id}`}
        onClick={onOpen ? () => onOpen(asset, position) : undefined}
        className="block rounded-xl border border-ink/15 bg-paper p-4 transition-colors hover:border-forest/60"
      >
        <p className="text-sm text-slate">
          {typeLabel(asset.type)}
          {listing ? ` · ${operationLabel(listing.operation)}` : ''}
        </p>
        <h2 className="mt-1 text-lg font-semibold leading-snug text-ink">{asset.title}</h2>
        <p className="text-sm text-slate">{asset.zone} · {asset.corridor}</p>
        {listing ? (
          <p className="mt-3 font-wide text-2xl font-bold tracking-tight text-forest">{formatPrice(listing)}</p>
        ) : (
          <p className="mt-3 text-sm italic text-slate">Sin publicaciones</p>
        )}
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt className="text-slate">Superficie</dt>
          <dd className="font-semibold text-ink">{formatArea(asset.areaM2)}</dd>
          <dt className="text-slate">Fuente</dt>
          <dd className="text-ink">{listing?.sourceName ?? source?.name ?? 'Por confirmar'}</dd>
          <dt className="text-slate">Última actualización</dt>
          <dd className="text-ink">{listing ? formatDate(listing.updatedAt) : 'No proporcionado'}</dd>
        </dl>
        {listing && <p className="mt-3 text-sm text-slate">{availabilityText(listing)}</p>}
      </Link>
    </li>
  )
}
