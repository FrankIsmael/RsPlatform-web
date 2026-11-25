'use client'

import Link from 'next/link'
import { QUEUE_ACTIONS } from '@/lib/api/backoffice-store'
import type { OpsQueue } from '@/lib/api/types'
import { useApplyOpsAction, useOpsQueue } from '@/lib/hooks/backoffice'
import { CASE_STATUS_LABELS, OPS_ACTION_LABELS, QUEUE_LABELS } from '@/lib/utils/backoffice-labels'
import { formatDate } from '@/lib/utils/listing-format'
import QueueState from './queue-state'

export default function OpsQueueSection({ queue }: { queue: OpsQueue }) {
  const { data: cases, isLoading, isError, refetch } = useOpsQueue(queue)
  const apply = useApplyOpsAction()
  const { title, empty } = QUEUE_LABELS[queue]
  const headingId = `titulo-${queue.toLowerCase()}`
  return (
    <section id={`cola-${queue.toLowerCase()}`} aria-labelledby={headingId} className="scroll-mt-4">
      <h2 id={headingId} className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-3">
        <QueueState isLoading={isLoading} isError={isError} isEmpty={cases?.length === 0} label={title.toLowerCase()} empty={empty} onRetry={() => refetch()} />
        {cases && cases.length > 0 && (
          <ul className="space-y-3">
            {cases.map((c) => {
              const mine = apply.variables?.caseId === c.id
              const actions = QUEUE_ACTIONS[queue].filter((r) => r.from.includes(c.status))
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
                        <button
                          key={r.action}
                          type="button"
                          disabled={apply.isPending && mine}
                          onClick={() => apply.mutate({ caseId: c.id, action: r.action, queue })}
                          className="rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50"
                        >
                          {OPS_ACTION_LABELS[r.action]}
                        </button>
                      ))}
                    </div>
                  )}
                  {apply.isError && mine && <p role="alert" className="mt-2 text-sm text-red-800">{apply.error.message}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
