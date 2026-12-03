'use client'

import { controlClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/control'
import { useState } from 'react'
import Link from 'next/link'
import { useSession } from '@/lib/hooks/session'
import { isLimitError, useCreateSavedSearch, useSavedSearches } from '@/lib/hooks/saved-searches'
import { MAX_SAVED_SEARCHES, MAX_NAME_LENGTH, checkSave, defaultName } from '@/lib/saved-searches/saved-searches'
import { toAssetFilters, type SearchState, type SortKey } from '@/lib/utils/search-filters'

// Guardar pide cuenta (AGENTS.md: «save alert»); ver resultados nunca.
export default function SaveSearchButton({ state, orden }: { state: SearchState; orden: SortKey }) {
  const { user } = useSession()
  const saved = useSavedSearches(user !== null)
  const create = useCreateSavedSearch()
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!user) {
    return <Link href="/login?next=/buscar" className="text-sm font-medium text-forest underline">Entra para guardar esta búsqueda y recibir avisos</Link>
  }
  const count = saved.data?.length ?? 0

  const submit = () => {
    const check = checkSave(name, count)
    if (!check.ok) return setError(check.reason === 'LIMIT' ? `Ya tienes ${MAX_SAVED_SEARCHES} búsquedas guardadas: borra una para guardar otra.` : 'Ponle un nombre a la búsqueda.')
    setError(null)
    create.mutate(
      { name: check.name, sort: orden, filters: toAssetFilters(state) },
      {
        onSuccess: () => setOpen(false),
        onError: (e) => setError(isLimitError(e) ? `Ya tienes ${MAX_SAVED_SEARCHES} búsquedas guardadas: borra una para guardar otra.` : 'No pudimos guardar la búsqueda. Intenta de nuevo.'),
      },
    )
  }

  if (!open) {
    return (
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => { setName(defaultName(state)); setError(null); setOpen(true) }}
          className={`${secondaryButtonClass} text-sm`}
        >
          Guardar esta búsqueda
        </button>
        {create.isSuccess && <p role="status" className="text-sm text-slate">Guardada. <Link href="/cuenta" className="font-medium text-forest underline">Verla en mi cuenta</Link></p>}
      </div>
    )
  }
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit() }} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Nombre de la búsqueda
        <input value={name} maxLength={MAX_NAME_LENGTH} onChange={(e) => setName(e.target.value)} className={`${controlClass} w-72 max-w-full`} />
      </label>
      <button type="submit" disabled={create.isPending} className={primaryButtonClass}>Guardar y avisarme</button>
      <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>Cancelar</button>
      {error && <p role="alert" className="w-full text-sm text-red-800">{error}</p>}
    </form>
  )
}
