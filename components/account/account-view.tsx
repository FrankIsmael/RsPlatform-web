'use client'

import Link from 'next/link'
import SavedSearches from './saved-searches'
import { MatchResults } from '@/components/requirement/match-results'
import { useMyRequirements } from '@/lib/hooks/requirements'
import { useSession } from '@/lib/hooks/session'
import { ASSET_TYPE_OPTIONS, OPERATION_OPTIONS, REQUIREMENT_STATUS_LABELS } from '@/lib/requirements/requirement-form'
import { operationLabel } from '@/lib/utils/search-filters'
import type { RequirementSummary } from '@/lib/api/types'

const ROLE_LABELS = { SEEKER: 'Buscador', CORPORATE: 'Empresa' } as const

function requirementTitle(req: RequirementSummary): string {
  const type = ASSET_TYPE_OPTIONS.find((o) => o.value === req.type)?.label ?? 'Propiedad por definir'
  const operation =
    OPERATION_OPTIONS.find((o) => o.value === req.operation)?.label ?? (req.operation ? operationLabel(req.operation) : undefined)
  return [type, operation, req.zone].filter(Boolean).join(' · ')
}

function Requirements() {
  const { data, isLoading, isError, refetch } = useMyRequirements()

  if (isLoading) {
    return <div aria-busy="true" aria-label="Cargando tus requerimientos" className="h-28 animate-pulse rounded-xl bg-ink/10" />
  }
  if (isError) {
    return (
      <div role="alert" className="rounded-xl border border-red-700/40 bg-paper p-4">
        <p className="text-red-700">No pudimos cargar tus requerimientos.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">
          Reintentar
        </button>
      </div>
    )
  }
  if (!data || data.length === 0) {
    return (
      <div className="rounded-xl border border-ink/20 bg-paper p-4 text-ink">
        <p>Todavía no tienes requerimientos.</p>
        <Link href="/requerimiento" className="mt-2 inline-block font-semibold text-forest underline">
          Crear mi primer requerimiento
        </Link>
      </div>
    )
  }
  return (
    <ul className="space-y-8">
      {data.map((req) => (
        <li key={req.id}>
          <h3 className="text-lg font-semibold text-forest">{requirementTitle(req)}</h3>
          <p className="mb-3 text-sm text-slate">Estado: {REQUIREMENT_STATUS_LABELS[req.status]}</p>
          <MatchResults requirementId={req.id} requirement={req} />
        </li>
      ))}
    </ul>
  )
}

export default function AccountView() {
  const { user, isLoading } = useSession()

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-6">
      <header>
        <h1 className="font-wide text-2xl font-bold text-forest">Mi cuenta</h1>
        {isLoading ? (
          <div aria-busy="true" className="mt-2 h-5 w-64 animate-pulse rounded bg-ink/10" />
        ) : (
          user && (
            <p className="mt-1 text-sm text-slate">
              {user.email} · {user.role === 'SEEKER' || user.role === 'CORPORATE' ? ROLE_LABELS[user.role] : user.role}
            </p>
          )
        )}
      </header>
      <section aria-labelledby="mis-requerimientos" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="mis-requerimientos" className="text-xl font-semibold text-ink">Mis requerimientos y coincidencias</h2>
          <Link href="/requerimiento" className="text-sm font-semibold text-forest underline">Nuevo requerimiento</Link>
        </div>
        <Requirements />
      </section>
      <section aria-labelledby="mis-busquedas" className="space-y-4">
        <h2 id="mis-busquedas" className="text-xl font-semibold text-ink">Mis búsquedas guardadas</h2>
        <SavedSearches />
      </section>
    </div>
  )
}
