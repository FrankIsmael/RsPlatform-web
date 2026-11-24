'use client'

import Link from 'next/link'
import { useState } from 'react'
import { dataSource } from '@/lib/api/demo-instance'
import type { AvailabilityOutcome } from '@/lib/api/types'
import { useConfirmMyListing, useMyListings } from '@/lib/hooks/panel'
import { parseConfirmedPrice } from '@/lib/utils/confirm-price'
import { OUTCOME_ACTIONS } from '@/lib/utils/panel-labels'
import { availabilityText, formatArea, formatDate, formatPrice } from '@/lib/utils/listing-format'
import { TYPE_LABELS } from '@/lib/utils/search-filters'

export default function MyListings() {
  const { data: rows, isLoading, isError, refetch } = useMyListings()
  const confirm = useConfirmMyListing()
  const [newPrices, setNewPrices] = useState<Record<string, string>>({})
  const [priceErrors, setPriceErrors] = useState<Record<string, string>>({})
  const apiMode = dataSource() === 'api'

  const submit = (listingId: string, outcome: AvailabilityOutcome) => {
    if (!apiMode || outcome !== 'PRICE_CHANGED') return confirm.mutate({ listingId, outcome })
    const parsed = parseConfirmedPrice(newPrices[listingId])
    setPriceErrors((prev) => ({ ...prev, [listingId]: parsed.ok ? '' : parsed.error }))
    if (parsed.ok) confirm.mutate({ listingId, outcome, newPrice: parsed.price })
  }

  return (
    <section aria-labelledby="mis-publicaciones">
      <h2 id="mis-publicaciones" className="text-xl font-semibold text-ink">Mis publicaciones</h2>
      <p className="mt-1 text-sm text-slate">Confirma la disponibilidad para que quien busca vea una fecha reciente.</p>
      <div className="mt-3">
        {isLoading && (
          <ul className="space-y-3" aria-busy="true" aria-label="Cargando publicaciones">
            {[0, 1].map((i) => <li key={i} className="h-36 animate-pulse rounded-xl border border-ink/10 bg-paper" />)}
          </ul>
        )}
        {isError && (
          <div role="alert" className="rounded-xl border border-red-800/40 bg-paper p-4 text-ink">
            <p>No pudimos cargar tus publicaciones.</p>
            <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">Reintentar</button>
          </div>
        )}
        {rows && rows.length === 0 && (
          <p className="rounded-xl border border-ink/15 bg-paper p-4 text-ink">Todavía no tienes publicaciones. Importa un CSV para empezar.</p>
        )}
        {rows && rows.length > 0 && (
          <ul className="space-y-3">
            {rows.map(({ asset, listing, sourceName, confirmationToken }) => {
              const pending = confirm.isPending && confirm.variables?.listingId === listing.id
              const failed = confirm.isError && confirm.variables?.listingId === listing.id
              return (
                <li key={listing.id} data-listing-id={listing.id} className="rounded-xl border border-ink/15 bg-paper p-4">
                  <p className="text-sm text-slate">{asset.type ? TYPE_LABELS[asset.type] : 'Propiedad'} · {asset.zone}{asset.areaM2 !== null && <> · {formatArea(asset.areaM2)}</>}</p>
                  <h3 className="mt-1 font-semibold text-ink">{asset.title}</h3>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                    <dt className="text-slate">Precio</dt>
                    <dd className="text-ink">{formatPrice(listing)}</dd>
                    <dt className="text-slate">Fuente</dt>
                    <dd className="text-ink">{sourceName}</dd>
                    <dt className="text-slate">Última actualización</dt>
                    <dd className="text-ink">{formatDate(listing.updatedAt)}</dd>
                    <dt className="text-slate">Disponibilidad</dt>
                    <dd className="text-ink">{availabilityText(listing)}</dd>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Confirmar ${asset.title}`}>
                    {OUTCOME_ACTIONS.map((a) => (
                      <button
                        key={a.outcome}
                        type="button"
                        disabled={pending}
                        onClick={() => submit(listing.id, a.outcome)}
                        className="rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50"
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                  {apiMode && (
                    <label className="mt-2 block text-sm text-ink">
                      Precio nuevo (solo si cambió)
                      <input
                        type="text"
                        inputMode="decimal"
                        value={newPrices[listing.id] ?? ''}
                        onChange={(e) => setNewPrices((prev) => ({ ...prev, [listing.id]: e.target.value }))}
                        aria-invalid={!!priceErrors[listing.id]}
                        className="mt-1 w-48 rounded-md border border-ink/15 bg-paper px-3 py-2 text-base text-ink focus:border-forest focus:outline-none"
                      />
                      {priceErrors[listing.id] && <span role="alert" className="mt-1 block text-red-800">{priceErrors[listing.id]}</span>}
                    </label>
                  )}
                  {confirmationToken && (
                    <Link
                      href={`/confirmar/${encodeURIComponent(confirmationToken)}`}
                      className="mt-3 inline-block text-sm font-semibold text-forest underline underline-offset-4"
                    >
                      Abrir enlace de confirmación
                    </Link>
                  )}
                  {pending && <p className="mt-2 text-sm text-slate" aria-live="polite">Guardando…</p>}
                  {failed && <p role="alert" className="mt-2 text-sm text-red-800">{confirm.error.message}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
