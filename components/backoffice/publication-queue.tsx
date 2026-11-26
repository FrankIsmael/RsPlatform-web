'use client'

import { useState } from 'react'
import { PUBLICATION_PAGE_SIZE } from '@/lib/api/publications-remote'
import { useIngestedListings, usePublishListings } from '@/lib/hooks/backoffice'
import {
  lastPage,
  publicationFields,
  publicationTitle,
  publishErrorMessage,
  publishLabel,
  publishReport,
  selectedListings,
  type PublishReport,
} from '@/lib/utils/publication-queue'
import ConfirmButton from './confirm-button'
import QueueState from './queue-state'

const PAGE_BUTTON = 'rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest disabled:opacity-50'

export default function PublicationQueue() {
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [report, setReport] = useState<PublishReport | null>(null)
  const { data, isLoading, isError, error, refetch } = useIngestedListings(page * PUBLICATION_PAGE_SIZE)
  const publish = usePublishListings()

  const last = data ? lastPage(data.total, PUBLICATION_PAGE_SIZE) : 0
  if (data && page > last) setPage(last)

  const items = data?.items ?? []
  const chosen = selectedListings(items, selected)

  const goTo = (next: number) => {
    setSelected(new Set())
    setPage(next)
  }

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const send = () => {
    const sent = chosen
    setReport(null)
    publish.mutate(sent.map((l) => l.id), {
      onSuccess: (result) => {
        setReport(publishReport(result, sent))
        setSelected(new Set())
      },
    })
  }

  return (
    <section id="cola-publicaciones" aria-labelledby="titulo-publicaciones" className="scroll-mt-4">
      <h2 id="titulo-publicaciones" className="text-xl font-semibold text-ink">Publicaciones por revisar</h2>
      <p className="mt-1 text-sm text-slate">Publicar las muestra en la búsqueda. No confirma su disponibilidad ni las marca como verificadas.</p>
      <div className="mt-3 space-y-3">
        {report && (
          <div role="status" className="rounded-xl border border-forest/40 bg-paper p-4 text-ink">
            <p className="font-semibold">{report.summary}</p>
            {report.rejected.length > 0 && (
              <ul className="mt-2 space-y-1 text-sm">
                {report.rejected.map((r) => (
                  <li key={r.listingId} className="break-words"><strong>{r.title}:</strong> {r.reason}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {publish.isError && <p role="alert" className="text-sm text-red-800">{publishErrorMessage(publish.error)}</p>}
        <QueueState isLoading={isLoading} isError={isError} error={error} isEmpty={data?.total === 0} label="las publicaciones por revisar" empty="No hay publicaciones por revisar." onRetry={() => refetch()} />
        {!isError && data && data.total > 0 && (
          <>
            <p className="text-sm text-ink">{data.total} por revisar. Página {page + 1} de {last + 1}.</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 py-1 text-sm text-ink">
                <input
                  type="checkbox"
                  className="size-5 accent-forest"
                  checked={items.length > 0 && chosen.length === items.length}
                  disabled={publish.isPending}
                  onChange={(e) => setSelected(new Set(e.target.checked ? items.map((l) => l.id) : []))}
                />
                Seleccionar todas las de esta página
              </label>
              {publish.isPending ? (
                <p role="status" className="text-sm font-semibold text-ink">Publicando…</p>
              ) : chosen.length > 0 ? (
                <ConfirmButton key={chosen.map((l) => l.id).join()} label={publishLabel(chosen.length)} confirm onConfirm={send} />
              ) : (
                <p className="text-sm text-slate">Marca al menos una para publicar.</p>
              )}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((l) => (
                <li key={l.id} data-listing-id={l.id} className="min-w-0 rounded-xl border border-ink/15 bg-paper p-4">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-5 shrink-0 accent-forest"
                      checked={selected.has(l.id)}
                      disabled={publish.isPending}
                      onChange={() => toggle(l.id)}
                    />
                    <span className="min-w-0 break-words font-semibold text-ink">{publicationTitle(l)}</span>
                  </label>
                  <dl className="mt-2 grid grid-cols-[8.5rem_1fr] gap-x-3 gap-y-1 text-sm">
                    {publicationFields(l).map((f) => (
                      <div key={f.label} className="contents">
                        <dt className="text-slate">{f.label}</dt>
                        <dd className="min-w-0 break-words text-ink">{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                  {l.externalUrl && (
                    <a href={l.externalUrl} target="_blank" rel="noreferrer noopener" className="mt-2 inline-block text-sm text-forest underline">Ver en la fuente</a>
                  )}
                </li>
              ))}
            </ul>
            {last > 0 && (
              <nav aria-label="Páginas de publicaciones" className="flex gap-2">
                <button type="button" className={PAGE_BUTTON} disabled={page === 0 || publish.isPending} onClick={() => goTo(page - 1)}>Anterior</button>
                <button type="button" className={PAGE_BUTTON} disabled={page >= last || publish.isPending} onClick={() => goTo(page + 1)}>Siguiente</button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  )
}
