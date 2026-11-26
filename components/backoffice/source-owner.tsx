'use client'

import { useState } from 'react'
import { useAssignSourceOwner } from '@/lib/hooks/backoffice'
import { backofficeErrorMessage } from '@/lib/utils/backoffice-labels'
import { canAssignOwner, OWNER_ADMIN_ONLY_MESSAGE } from '@/lib/utils/source-form'
import type { SourceQueueItem, UserRole, UserSearchResult } from '@/lib/api/types'
import OwnerPicker, { SECONDARY_BUTTON } from './owner-picker'

interface Props {
  source: SourceQueueItem
  sources: SourceQueueItem[]
  role: UserRole | undefined
}

export default function SourceOwner({ source, sources, role }: Props) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<UserSearchResult | null>(null)
  const assign = useAssignSourceOwner()

  if (!role) return null
  if (!canAssignOwner(role)) return <p className="mt-2 text-sm text-slate">{OWNER_ADMIN_ONLY_MESSAGE}</p>

  const close = () => {
    setOpen(false)
    setSelected(null)
  }

  return (
    <div className="mt-2 space-y-2">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            assign.reset()
            setOpen(true)
          }}
          className={SECONDARY_BUTTON}
        >
          {source.ownerId ? 'Cambiar dueño' : 'Asignar dueño'}
        </button>
      ) : (
        <div className="space-y-2 rounded-md border border-ink/15 p-3">
          <OwnerPicker id={`dueno-${source.id}`} sources={sources} sourceId={source.id} selected={selected} onSelect={setSelected} />
          {selected && source.ownerId && selected.id !== source.ownerId && (
            <p className="text-sm text-ink">Reemplazará al dueño actual de esta fuente.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {selected && (
              <button
                type="button"
                disabled={assign.isPending}
                onClick={() => assign.mutate({ sourceId: source.id, ownerId: selected.id }, { onSuccess: close })}
                className={SECONDARY_BUTTON}
              >
                {assign.isPending ? 'Guardando…' : 'Guardar dueño'}
              </button>
            )}
            <button type="button" disabled={assign.isPending} onClick={close} className={SECONDARY_BUTTON}>Cancelar</button>
          </div>
        </div>
      )}
      {assign.isSuccess && <p role="status" className="text-sm text-forest">Dueño guardado.</p>}
      {assign.isError && <p role="alert" className="text-sm text-red-800">{backofficeErrorMessage(assign.error)}</p>}
    </div>
  )
}
