'use client'

import Link from 'next/link'
import { useDeleteSavedSearch, usePauseSavedSearch, useSavedSearches } from '@/lib/hooks/saved-searches'
import { MAX_SAVED_SEARCHES, describe, droppedText, toView } from '@/lib/saved-searches/saved-searches'

export default function SavedSearches() {
  const { data, isLoading, isError, refetch } = useSavedSearches()
  const pause = usePauseSavedSearch()
  const remove = useDeleteSavedSearch()

  if (isLoading) return <div aria-busy="true" aria-label="Cargando tus búsquedas guardadas" className="h-20 animate-pulse rounded-xl bg-ink/10" />
  if (isError) {
    return (
      <div role="alert" className="rounded-xl border border-red-700/40 bg-paper p-4">
        <p className="text-red-700">No pudimos cargar tus búsquedas guardadas.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">Reintentar</button>
      </div>
    )
  }
  const views = (data ?? []).map(toView)
  if (views.length === 0) {
    return (
      <div className="rounded-xl border border-ink/20 bg-paper p-4 text-ink">
        <p>Todavía no guardas búsquedas. Guarda una desde la búsqueda y te avisamos cuando aparezca una propiedad nueva.</p>
        <Link href="/buscar" className="mt-2 inline-block font-semibold text-forest underline">Ir a buscar</Link>
      </div>
    )
  }
  return (
    <div>
      <p className="mb-3 text-sm text-slate">{views.length} de {MAX_SAVED_SEARCHES} búsquedas guardadas</p>
      <ul className="space-y-3">
        {views.map((v) => {
          const warning = droppedText(v)
          return (
            <li key={v.id} className="rounded-xl border border-ink/15 bg-paper p-4">
              <p className="font-semibold text-ink">{v.name}</p>
              <p className="mt-1 text-sm text-slate">{describe(v)}</p>
              <p className="mt-1 text-sm text-ink">{v.paused ? 'Avisos en pausa' : 'Avisos activos'}</p>
              {warning && <p role="status" className="mt-1 text-sm text-slate">{warning}</p>}
              <div className="mt-3 flex flex-wrap gap-3">
                <Link href={v.href} className="font-semibold text-forest underline">Ver resultados</Link>
                <button
                  type="button"
                  disabled={pause.isPending}
                  onClick={() => pause.mutate({ id: v.id, paused: !v.paused })}
                  className="font-semibold text-forest underline disabled:opacity-60"
                >
                  {v.paused ? 'Reanudar avisos' : 'Pausar avisos'}
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(v.id)}
                  aria-label={`Borrar la búsqueda ${v.name}`}
                  className="font-semibold text-red-800 underline disabled:opacity-60"
                >
                  Borrar
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {(pause.isError || remove.isError) && <p role="alert" className="mt-3 text-sm text-red-800">No pudimos completar el cambio. Intenta de nuevo.</p>}
    </div>
  )
}
