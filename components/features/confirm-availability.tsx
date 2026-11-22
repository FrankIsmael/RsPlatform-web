'use client'

import Link from 'next/link'
import { useConfirmAvailability, useConfirmationTarget } from '@/lib/hooks/confirmations'
import type { AvailabilityOutcome, Listing } from '@/lib/api/types'
import { OPERATION_LABELS } from '@/lib/utils/search-filters'
import {
  availabilityText, confirmedByText, formatPrice, TOKEN_PROBLEM_TEXT,
} from '@/lib/utils/listing-format'
import AvailabilityBadge from './availability-badge'

const OPTIONS: { outcome: AvailabilityOutcome; label: string; primary: boolean }[] = [
  { outcome: 'AVAILABLE', label: 'Sí, sigue disponible', primary: true },
  { outcome: 'UNAVAILABLE', label: 'Ya no está', primary: false },
  { outcome: 'PRICE_CHANGED', label: 'Cambió el precio', primary: false },
]

function ListingSummary({ title, listing }: { title: string; listing: Listing }) {
  const by = confirmedByText(listing)
  return (
    <div className="mt-4 rounded-xl border border-ink/15 bg-paper p-4">
      <p className="font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-ink">{OPERATION_LABELS[listing.operation]} · {formatPrice(listing)}</p>
      <div className="mt-3"><AvailabilityBadge status={listing.status} /></div>
      <p className="mt-2 text-sm text-slate">{availabilityText(listing)}</p>
      {by && <p className="text-sm text-slate">{by}</p>}
    </div>
  )
}

export default function ConfirmAvailability({ token }: { token: string }) {
  const { data: target, isLoading, isError, refetch } = useConfirmationTarget(token)
  const confirm = useConfirmAvailability(token)

  if (isLoading) {
    return <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Revisando el enlace">
      <div className="h-8 w-2/3 rounded bg-ink/10" /><div className="h-32 rounded bg-ink/10" /><div className="h-12 rounded bg-ink/10" />
    </div>
  }
  if (isError || !target) {
    return (
      <div role="alert" className="text-ink">
        <p>No pudimos revisar el enlace.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">Reintentar</button>
      </div>
    )
  }

  const done = confirm.data?.result === 'CONFIRMED' ? confirm.data : null
  if (done) {
    return (
      <div>
        <h1 className="text-2xl font-semibold leading-snug text-ink">Gracias, actualizamos la publicación</h1>
        <p role="status" className="mt-2 text-ink">Así se verá en la ficha a partir de ahora.</p>
        {target.status !== 'INVALID' && <ListingSummary title={target.assetTitle} listing={done.listing} />}
        <Link
          href={`/propiedad/${encodeURIComponent(done.listing.assetId)}`}
          className="mt-6 block w-full rounded-md bg-forest px-6 py-3 text-center text-base font-semibold text-paper hover:bg-forest-deep"
        >
          Ver la ficha
        </Link>
      </div>
    )
  }

  // Un resultado del clic que no confirmó (por ejemplo, el enlace se usó en otra pestaña) manda sobre la consulta previa.
  const lateProblem = confirm.data && confirm.data.result !== 'CONFIRMED' ? confirm.data.result : null
  const problem = lateProblem ?? (target.status === 'VALID' ? null : target.status)
  if (problem) {
    const text = TOKEN_PROBLEM_TEXT[problem]
    return (
      <div role="alert">
        <h1 className="text-2xl font-semibold leading-snug text-ink">{text.title}</h1>
        <p className="mt-2 text-ink">{text.body}</p>
        {target.status !== 'INVALID' && (
          <>
            <p className="mt-4 text-sm text-slate">Así sigue la publicación:</p>
            <ListingSummary title={target.assetTitle} listing={target.listing} />
            <Link href={`/propiedad/${encodeURIComponent(target.assetId)}`} className="mt-4 inline-block font-semibold text-forest underline">
              Ver la ficha
            </Link>
          </>
        )}
      </div>
    )
  }
  if (target.status !== 'VALID') return null

  return (
    <div>
      <h1 className="text-2xl font-semibold leading-snug text-ink">¿Sigue disponible esta propiedad?</h1>
      <p className="mt-2 text-sm text-slate">
        Tu respuesta actualiza la publicación con la fecha de hoy y queda a nombre de su responsable. No necesitas cuenta.
      </p>
      <ListingSummary title={target.assetTitle} listing={target.listing} />
      <div className="mt-6 flex flex-col gap-3" role="group" aria-label="Tu respuesta">
        {OPTIONS.map((o) => (
          <button
            key={o.outcome}
            type="button"
            disabled={confirm.isPending}
            onClick={() => confirm.mutate(o.outcome)}
            className={o.primary
              ? 'w-full rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep disabled:opacity-60'
              : 'w-full rounded-md border border-forest px-6 py-3 text-base font-semibold text-forest hover:bg-paper disabled:opacity-60'}
          >
            {o.label}
          </button>
        ))}
      </div>
      {confirm.isError && <p role="alert" className="mt-3 text-sm text-red-800">No pudimos guardar tu respuesta. Intenta de nuevo.</p>}
    </div>
  )
}
