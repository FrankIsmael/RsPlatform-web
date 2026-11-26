'use client'

import { useEffect, useRef } from 'react'
import { track } from '@/lib/analytics'
import { useMatchedAsset, useRequirementMatches } from '@/lib/hooks/requirements'
import { matchVerdict, type MatchableRequirement } from '@/lib/requirements/match'
import { matchSummary } from '@/lib/requirements/requirement-form'
import type { Criterion, Match } from '@/lib/api/types'

function CriteriaList({ title, marker, items }: { title: string; marker: string; items: Criterion[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <h4 className="text-sm font-semibold text-ink">{title}</h4>
      <ul className="mt-1 space-y-0.5 text-sm text-ink">
        {items.map((c) => (
          <li key={c.key}>
            <span aria-hidden="true" className="mr-1.5 font-bold">
              {marker}
            </span>
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

function MatchCard({ match }: { match: Match }) {
  const { data: asset } = useMatchedAsset(match.assetId)
  const verdict = matchVerdict(match)
  return (
    <li className="rounded-xl border border-ink/20 bg-paper p-4">
      <h3 className="text-lg font-semibold text-forest">{asset?.title ?? 'Propiedad'}</h3>
      {asset && (
        <p className="text-sm text-slate">
          {asset.zone} · {asset.areaM2 === null ? 'Superficie por confirmar' : `${asset.areaM2.toLocaleString('es-MX')} m²`}
        </p>
      )}
      <p className="mt-2 font-semibold text-ink">{matchSummary(match.confirmed.length, match.totalRequired)}</p>
      <p className="mt-1 text-sm text-ink">
        <span className="font-semibold">{verdict.label}.</span> {verdict.reason}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <CriteriaList title="Confirmado" marker="✓" items={match.confirmed} />
        <CriteriaList title="Por confirmar" marker="?" items={match.unknown} />
        <CriteriaList title="No cumple" marker="✗" items={match.unmet} />
      </div>
    </li>
  )
}

export function MatchResults({
  requirementId,
  requirement,
}: {
  requirementId: string
  requirement?: MatchableRequirement
}) {
  const { data, isLoading, isError, refetch } = useRequirementMatches(requirementId, requirement)
  const tracked = useRef(false)

  useEffect(() => {
    if (!data || tracked.current) return
    tracked.current = true
    track('match_shown', { requirement_id: requirementId, match_count: data.length })
  }, [data, requirementId])

  if (isLoading) {
    return (
      <div aria-busy="true" aria-label="Buscando coincidencias" className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-ink/10" />
        ))}
      </div>
    )
  }
  if (isError) {
    return (
      <div role="alert" className="rounded-xl border border-red-700/40 bg-paper p-4">
        <p className="text-red-700">No pudimos cargar las coincidencias.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">
          Reintentar
        </button>
      </div>
    )
  }
  if (!data || data.length === 0) {
    return (
      <p className="rounded-xl border border-ink/20 bg-paper p-4 text-ink">
        Por ahora no hay propiedades del inventario{process.env.NEXT_PUBLIC_DATA_SOURCE === 'api' ? ' publicado' : ' de ejemplo'} que
        coincidan con tu requerimiento.
      </p>
    )
  }
  return (
    <ul className="space-y-3">
      {data.map((m) => (
        <MatchCard key={m.assetId} match={m} />
      ))}
    </ul>
  )
}
