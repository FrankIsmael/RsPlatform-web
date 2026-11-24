'use client'

import Link from 'next/link'
import { canDecideInBackoffice, isOpsQueueAvailable } from '@/lib/api/backoffice.api'
import { QUEUE_ACTIONS } from '@/lib/api/backoffice-store'
import type { OpsQueue } from '@/lib/api/types'
import { useApplyOpsAction, useOpsQueue } from '@/lib/hooks/backoffice'
import {
  backofficeErrorMessage,
  CASE_STATUS_LABELS,
  DESTRUCTIVE_OPS_ACTIONS,
  OPS_ACTION_LABELS,
  QUEUE_LABELS,
} from '@/lib/utils/backoffice-labels'
import { formatDate } from '@/lib/utils/listing-format'
import ConfirmButton from './confirm-button'
import QueueState from './queue-state'

export default function OpsQueueSection({ queue }: { queue: OpsQueue }) {
  const available = isOpsQueueAvailable(queue)
  const { data: cases, isLoading, isError, error, refetch } = useOpsQueue(queue, available)
  const apply = useApplyOpsAction()
  const canDecide = canDecideInBackoffice()
  const { title, empty } = QUEUE_LABELS[queue]
  const headingId = `titulo-${queue.toLowerCase()}`
  return (
    <section id={`cola-${queue.toLowerCase()}`} aria-labelledby={headingId} className="scroll-mt-4">
      <h2 id={headingId} className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-3">
        {!available && (
          <p data-unavailable className="rounded-xl border border-ink/15 bg-paper p-4 text-ink">
            Esta cola aún no está disponible en el API: no es que esté vacía.
          </p>
        )}
        {available && (
        <>
        <QueueState isLoading={isLoading} isError={isError} error={error} isEmpty={cases?.length === 0} label={title.toLowerCase()} empty={empty} onRetry={() => refetch()} />
        {cases && cases.length > 0 && (
          <ul className="space-y-3">
            {cases.map((c) => {
              const mine = apply.variables?.caseId === c.id
              const actions = !canDecide ? [] : QUEUE_ACTIONS[queue].filter((r) => r.from.includes(c.status))
              return (
                <li key={c.id} data-case-id={c.id} className="rounded-xl border border-ink/15 bg-paper p-4">
                  <p className="font-semibold text-ink">{c.title}</p>
                  <p className="mt-1 text-sm text-ink">{c.detail}</p>
                  <p className="mt-2 text-sm" aria-live="polite">
                    <span className="text-slate">Estado: </span>
                    <strong className="text-ink">{CASE_STATUS_LABELS[c.status]}</strong>
                    {c.decidedAt && <span className="text-slate"> · {c.decidedBy}, {formatDate(c.decidedAt)}</span>}
                  </p>
                  {queue === 'CONFIRMATIONS' && c.confirmationToken && (
                    <Link
                      href={`/confirmar/${encodeURIComponent(c.confirmationToken)}`}
                      className="mt-3 inline-block text-sm font-semibold text-forest underline underline-offset-4"
                    >
                      Abrir enlace de confirmación
                    </Link>
                  )}
                  {actions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {actions.map((r) => (
                        <ConfirmButton
                          key={r.action}
                          label={OPS_ACTION_LABELS[r.action]}
                          confirm={DESTRUCTIVE_OPS_ACTIONS.includes(r.action)}
                          disabled={apply.isPending && mine}
                          onConfirm={() => apply.mutate({ caseId: c.id, action: r.action })}
                        />
                      ))}
                    </div>
                  )}
                  {apply.isError && mine && <p role="alert" className="mt-2 text-sm text-red-800">{backofficeErrorMessage(apply.error)}</p>}
                </li>
              )
            })}
          </ul>
        )}
        </>
        )}
      </div>
    </section>
  )
}
