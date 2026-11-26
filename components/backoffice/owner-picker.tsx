'use client'

import { useState } from 'react'
import { useUserSearch } from '@/lib/hooks/users'
import { ROLE_LABELS } from '@/lib/utils/backoffice-labels'
import { isEligibleOwner, ownerConflictWarning } from '@/lib/utils/source-form'
import type { SourceQueueItem, UserSearchResult } from '@/lib/api/types'
import QueueState from './queue-state'

export const SECONDARY_BUTTON = 'rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50'

interface Props {
  id: string
  sources: SourceQueueItem[]
  sourceId?: string
  selected: UserSearchResult | null
  onSelect: (user: UserSearchResult | null) => void
}

// Puede vivir dentro de otro formulario: por eso no usa <form> y Enter solo busca.
export default function OwnerPicker({ id, sources, sourceId, selected, onSelect }: Props) {
  const [draft, setDraft] = useState('')
  const [term, setTerm] = useState('')
  const search = useUserSearch(term)
  const warning = selected ? ownerConflictWarning(sources, selected.id, sourceId) : null

  if (selected) {
    return (
      <div className="space-y-2">
        <p className="break-all text-sm text-ink">
          Dueño elegido: <strong>{selected.email}</strong> ({ROLE_LABELS[selected.role]})
        </p>
        {warning && <p role="alert" className="rounded-md border border-red-800/40 p-2 text-sm text-red-800">{warning}</p>}
        <button type="button" onClick={() => onSelect(null)} className={SECONDARY_BUTTON}>Quitar elección</button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink">
          Correo del dueño (broker o propietario)
          <input
            id={id}
            type="search"
            value={draft}
            maxLength={254}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              setTerm(draft.trim())
            }}
            className="w-full rounded-md border border-ink/20 bg-ivory px-3 py-1.5 text-base"
          />
        </label>
        <button type="button" disabled={draft.trim().length === 0} onClick={() => setTerm(draft.trim())} className={SECONDARY_BUTTON}>Buscar</button>
      </div>
      {term.length > 0 && (
        <>
          <QueueState
            isLoading={search.isLoading}
            isError={search.isError}
            error={search.error}
            isEmpty={search.isSuccess && search.data.length === 0}
            label="los usuarios"
            empty="No hay usuarios con ese correo."
            onRetry={() => void search.refetch()}
          />
          {search.isSuccess && search.data.length > 0 && (
            <ul className="space-y-2">
              {search.data.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ink/10 p-2 text-sm">
                  <span className="break-all text-ink">{u.email} · {ROLE_LABELS[u.role]}</span>
                  {isEligibleOwner(u)
                    ? <button type="button" aria-label={`Elegir ${u.email}`} onClick={() => onSelect(u)} className={SECONDARY_BUTTON}>Elegir</button>
                    : <span className="text-slate">Solo un broker o propietario puede ser dueño</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
