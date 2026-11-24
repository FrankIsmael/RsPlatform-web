'use client'

import type { DuplicateSide, DuplicateVerdict } from '@/lib/api/types'
import { canDecideInBackoffice } from '@/lib/api/backoffice.api'
import { useDecideDuplicate, useDuplicateQueue } from '@/lib/hooks/backoffice'
import { backofficeErrorMessage, VERDICT_LABELS } from '@/lib/utils/backoffice-labels'
import { availabilityText, formatArea, formatDate, formatPrice } from '@/lib/utils/listing-format'
import { TYPE_LABELS } from '@/lib/utils/search-filters'
import QueueState from './queue-state'

const VERDICTS: DuplicateVerdict[] = ['SAME_PROPERTY', 'DIFFERENT']

function Side({ side, label }: { side: DuplicateSide; label: string }) {
  return (
    <div className="rounded-lg border border-ink/10 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate">{label}</p>
      <p className="mt-1 font-semibold text-ink">{side.asset.title}</p>
      <dl className="mt-1 grid grid-cols-[6.5rem_1fr] gap-x-2 gap-y-0.5 text-sm">
        <dt className="text-slate">Tipo</dt><dd className="text-ink">{side.asset.type ? TYPE_LABELS[side.asset.type] : 'Por confirmar'}</dd>
        <dt className="text-slate">Zona</dt><dd className="text-ink">{[side.asset.zone, side.asset.corridor].filter(Boolean).join(' · ') || 'Por confirmar'}</dd>
        <dt className="text-slate">Superficie</dt><dd className="text-ink">{formatArea(side.asset.areaM2)}</dd>
        <dt className="text-slate">Precio</dt><dd className="text-ink">{formatPrice(side.listing)}</dd>
        <dt className="text-slate">Fuente</dt><dd className="text-ink">{side.sourceName}</dd>
        <dt className="text-slate">Actualizada</dt><dd className="text-ink">{formatDate(side.listing.updatedAt)}</dd>
      </dl>
      <p className="mt-1 text-sm text-slate">{availabilityText(side.listing)}</p>
    </div>
  )
}

export default function DuplicateQueue() {
  const { data: cases, isLoading, isError, error, refetch } = useDuplicateQueue()
  const decide = useDecideDuplicate()
  const canDecide = canDecideInBackoffice()
  return (
    <section id="cola-duplicados" aria-labelledby="titulo-duplicados" className="scroll-mt-4">
      <h2 id="titulo-duplicados" className="text-xl font-semibold text-ink">Posibles duplicados</h2>
      <p className="mt-1 text-sm text-slate">Decidir no borra ni fusiona publicaciones: solo deja registro.</p>
      <div className="mt-3">
        <QueueState isLoading={isLoading} isError={isError} error={error} isEmpty={cases?.length === 0} label="los duplicados" empty="Sin posibles duplicados." onRetry={() => refetch()} />
        {cases && cases.length > 0 && (
          <ul className="space-y-3">
            {cases.map((c) => {
              const mine = decide.variables?.caseId === c.id
              return (
                <li key={c.id} data-case-id={c.id} className="rounded-xl border border-ink/15 bg-paper p-4">
                  <p className="text-sm text-ink">{c.reason}</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Side side={c.a} label="Publicación A" />
                    <Side side={c.b} label="Publicación B" />
                  </div>
                  <p className="mt-3 text-sm text-ink" aria-live="polite">
                    {c.verdict
                      ? `Decisión: ${VERDICT_LABELS[c.verdict]}${c.decidedAt ? ` (${c.decidedBy}, ${formatDate(c.decidedAt)})` : ''}`
                      : 'Sin decisión todavía.'}
                  </p>
                  {!canDecide && <p className="mt-2 text-sm text-slate">Decidir duplicados aún no está disponible en el API.</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {canDecide && VERDICTS.map((v) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={c.verdict === v}
                        disabled={decide.isPending && mine}
                        onClick={() => decide.mutate({ caseId: c.id, verdict: v })}
                        className="rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50 aria-pressed:bg-forest aria-pressed:text-paper"
                      >
                        {VERDICT_LABELS[v]}
                      </button>
                    ))}
                  </div>
                  {decide.isError && mine && <p role="alert" className="mt-2 text-sm text-red-800">{backofficeErrorMessage(decide.error)}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
