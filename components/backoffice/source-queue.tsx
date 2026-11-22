'use client'

import { useDecideSource, useSourceQueue } from '@/lib/hooks/backoffice'
import { PERMISSION_LABELS, SOURCE_ACTION_LABELS, SOURCE_ACTIONS_BY_STATUS, SOURCE_STATUS_LABELS } from '@/lib/utils/backoffice-labels'
import { formatDate } from '@/lib/utils/listing-format'
import QueueState from './queue-state'

export default function SourceQueue() {
  const { data: sources, isLoading, isError, refetch } = useSourceQueue()
  const decide = useDecideSource()
  return (
    <section id="cola-fuentes" aria-labelledby="titulo-fuentes" className="scroll-mt-4">
      <h2 id="titulo-fuentes" className="text-xl font-semibold text-ink">Fuentes</h2>
      <p className="mt-1 text-sm text-slate">Solo las publicaciones de fuentes aprobadas salen en la búsqueda.</p>
      <div className="mt-3">
        <QueueState isLoading={isLoading} isError={isError} isEmpty={sources?.length === 0} label="las fuentes" empty="No hay fuentes registradas." onRetry={() => refetch()} />
        {sources && sources.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {sources.map((s) => {
              const mine = decide.variables?.sourceId === s.id
              return (
                <li key={s.id} data-source-id={s.id} className="rounded-xl border border-ink/15 bg-paper p-4">
                  <h3 className="font-semibold text-ink">{s.name}</h3>
                  <dl className="mt-2 grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1 text-sm">
                    <dt className="text-slate">Estado</dt>
                    <dd className="font-semibold text-ink">{SOURCE_STATUS_LABELS[s.status]}</dd>
                    <dt className="text-slate">Permiso</dt>
                    <dd className="text-ink">{PERMISSION_LABELS[s.permission]}</dd>
                    <dt className="text-slate">Publicaciones</dt>
                    <dd className="text-ink">{s.listingCount}</dd>
                    <dt className="text-slate">Revisada</dt>
                    <dd className="text-ink">{s.reviewedAt ? formatDate(s.reviewedAt) : 'Nunca'}</dd>
                    <dt className="text-slate">Sitio</dt>
                    <dd className="truncate"><a href={s.url} target="_blank" rel="noreferrer noopener" className="text-forest underline">{s.url}</a></dd>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SOURCE_ACTIONS_BY_STATUS[s.status].map((action) => (
                      <button
                        key={action}
                        type="button"
                        disabled={decide.isPending && mine}
                        onClick={() => decide.mutate({ sourceId: s.id, action })}
                        className="rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50"
                      >
                        {SOURCE_ACTION_LABELS[action]}
                      </button>
                    ))}
                  </div>
                  {decide.isError && mine && <p role="alert" className="mt-2 text-sm text-red-800">{decide.error.message}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
