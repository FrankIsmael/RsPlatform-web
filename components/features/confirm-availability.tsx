'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useConfirmAvailability, useConfirmationTarget } from '@/lib/hooks/confirmations'
import type { AvailabilityOutcome, ConfirmationInput, ConfirmationResult, Listing, TokenInspection } from '@/lib/api/types'
import type { RemoteInspection } from '@/lib/api/confirm-remote'
import { parseConfirmedPrice } from '@/lib/utils/confirm-price'
import { submitAvailability } from '@/app/confirmar/[token]/actions'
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

type ViewTarget = TokenInspection | Exclude<RemoteInspection, { status: 'ERROR' }>
type Confirm = ReturnType<typeof useConfirmAvailability>

function LoadingSkeleton() {
  return <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Revisando el enlace">
    <div className="h-8 w-2/3 rounded bg-ink/10" /><div className="h-32 rounded bg-ink/10" /><div className="h-12 rounded bg-ink/10" />
  </div>
}

function LinkError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="text-ink">
      <p>No pudimos revisar el enlace.</p>
      <button type="button" onClick={onRetry} className="mt-2 font-semibold text-forest underline">Reintentar</button>
    </div>
  )
}

function PriceForm({ pending, onSubmit, onCancel }: { pending: boolean; onSubmit: (price: number) => void; onCancel: () => void }) {
  const [raw, setRaw] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      noValidate
      className="mt-6"
      onSubmit={(e) => {
        e.preventDefault()
        const parsed = parseConfirmedPrice(raw)
        if (!parsed.ok) return setError(parsed.error)
        setError(null)
        onSubmit(parsed.price)
      }}
    >
      <label htmlFor="nuevo-precio" className="block text-sm font-semibold text-ink">Precio nuevo</label>
      <input
        id="nuevo-precio"
        inputMode="decimal"
        autoComplete="off"
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        aria-invalid={error !== null}
        aria-describedby={error ? 'nuevo-precio-error' : undefined}
        className="mt-1 w-full rounded-md border border-ink/30 bg-paper px-3 py-3 text-base text-ink"
      />
      {error && <p id="nuevo-precio-error" role="alert" className="mt-1 text-sm text-red-800">{error}</p>}
      <div className="mt-3 flex gap-3">
        <button type="submit" disabled={pending} className="flex-1 rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep disabled:opacity-60">
          Guardar precio
        </button>
        <button type="button" disabled={pending} onClick={onCancel} className="rounded-md border border-forest px-4 py-3 font-semibold text-forest disabled:opacity-60">
          Cancelar
        </button>
      </div>
    </form>
  )
}

function ConfirmView({ target, confirm }: { target: ViewTarget; confirm: Confirm }) {
  const [askingPrice, setAskingPrice] = useState(false)

  const done = confirm.data?.result === 'CONFIRMED' ? confirm.data : null
  if (done) {
    return (
      <div>
        <h1 className="text-2xl font-semibold leading-snug text-ink">Gracias, actualizamos la publicación</h1>
        <p role="status" className="mt-2 text-ink">Así se verá en la ficha a partir de ahora.</p>
        {'assetTitle' in target && <ListingSummary title={target.assetTitle} listing={done.listing} />}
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
        {'assetTitle' in target && (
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

  const answer = (outcome: AvailabilityOutcome) => {
    if (outcome === 'PRICE_CHANGED') return setAskingPrice(true)
    confirm.mutate({ outcome })
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold leading-snug text-ink">¿Sigue disponible esta propiedad?</h1>
      <p className="mt-2 text-sm text-slate">
        Tu respuesta actualiza la publicación con la fecha de hoy y queda a nombre de su responsable. No necesitas cuenta.
      </p>
      <ListingSummary title={target.assetTitle} listing={target.listing} />
      {askingPrice ? (
        <PriceForm pending={confirm.isPending} onCancel={() => setAskingPrice(false)} onSubmit={(newPrice) => confirm.mutate({ outcome: 'PRICE_CHANGED', newPrice })} />
      ) : (
        <div className="mt-6 flex flex-col gap-3" role="group" aria-label="Tu respuesta">
          {OPTIONS.map((o) => (
            <button
              key={o.outcome}
              type="button"
              disabled={confirm.isPending}
              onClick={() => answer(o.outcome)}
              className={o.primary
                ? 'w-full rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep disabled:opacity-60'
                : 'w-full rounded-md border border-forest px-6 py-3 text-base font-semibold text-forest hover:bg-paper disabled:opacity-60'}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {confirm.isError && <p role="alert" className="mt-3 text-sm text-red-800">No pudimos guardar tu respuesta. Intenta de nuevo.</p>}
    </div>
  )
}

function DemoConfirm({ token }: { token: string }) {
  const { data: target, isLoading, isError, refetch } = useConfirmationTarget(token)
  const confirm = useConfirmAvailability(token)
  if (isLoading) return <LoadingSkeleton />
  if (isError || !target) return <LinkError onRetry={() => refetch()} />
  return <ConfirmView target={target} confirm={confirm} />
}

// El token viaja solo a la server action; nunca a analítica ni a la consola.
function remoteSubmit(base: Listing | null) {
  return async ({ token, outcome, newPrice }: ConfirmationInput): Promise<ConfirmationResult> => {
    const res = await submitAvailability(token, outcome, newPrice === undefined ? null : String(newPrice))
    if (res.result === 'INVALID_PRICE' || res.result === 'ERROR') throw new Error(res.result)
    if (res.result !== 'CONFIRMED') return { result: res.result }
    if (!base) throw new Error('ERROR')
    return {
      result: 'CONFIRMED',
      listing: {
        ...base,
        status: outcome,
        price: outcome === 'PRICE_CHANGED' && newPrice !== undefined ? newPrice : base.price,
        version: res.listingVersion ?? base.version + 1,
        confirmedAt: res.confirmedAt,
        updatedAt: res.confirmedAt,
        confirmedBy: 'Responsable de la publicación',
      },
    }
  }
}

function RemoteConfirm({ token, initial }: { token: string; initial: RemoteInspection }) {
  const base = initial.status === 'VALID' && 'listing' in initial ? initial.listing : null
  const confirm = useConfirmAvailability(token, remoteSubmit(base))
  if (initial.status === 'ERROR') return <LinkError onRetry={() => window.location.reload()} />
  return <ConfirmView target={initial} confirm={confirm} />
}

export default function ConfirmAvailability({ token, initialTarget }: { token: string; initialTarget?: RemoteInspection }) {
  return initialTarget ? <RemoteConfirm token={token} initial={initialTarget} /> : <DemoConfirm token={token} />
}
