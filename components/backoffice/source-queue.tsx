'use client'

import { useState } from 'react'
import { MAX_NOTE_LENGTH } from '@/lib/api/backoffice-remote'
import { useSession } from '@/lib/hooks/session'
import { useBackofficeSources, useDecideSource } from '@/lib/hooks/backoffice'
import {
  backofficeErrorMessage,
  DESTRUCTIVE_SOURCE_ACTIONS,
  PERMISSION_LABELS, SOURCE_ACTION_LABELS,
  SOURCE_ACTIONS_BY_STATUS,
  SOURCE_STATUS_LABELS,
} from '@/lib/utils/backoffice-labels'
import { noteFor, withoutNote, type NoteDraft } from '@/lib/utils/source-form'
import { formatDate } from '@/lib/utils/listing-format'
import ConfirmButton from './confirm-button'
import QueueState from './queue-state'
import SourceForm from './source-form'
import SourceOwner from './source-owner'

export default function SourceQueue() {
  const { data: sources, isLoading, isError, error, refetch } = useBackofficeSources()
  const { user: session } = useSession()
  const decide = useDecideSource()
  const [notes, setNotes] = useState<Record<string, NoteDraft>>({})
  return (
    <section id="cola-fuentes" aria-labelledby="titulo-fuentes" className="scroll-mt-4">
      <h2 id="titulo-fuentes" className="text-xl font-semibold text-ink">Fuentes</h2>
      <p className="mt-1 text-sm text-slate">Solo las publicaciones de fuentes aprobadas salen en la búsqueda.</p>
      <SourceForm sources={sources} role={session?.role} />
      <div className="mt-3">
        <QueueState isLoading={isLoading} isError={isError} error={error} isEmpty={sources?.length === 0} label="las fuentes" empty="No hay fuentes registradas." onRetry={() => refetch()} />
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
                    <dd className="text-ink">{s.listingCount ?? 'Por confirmar'}</dd>
                    <dt className="text-slate">Revisada</dt>
                    <dd className="text-ink">{s.reviewedAt ? formatDate(s.reviewedAt) : 'Nunca'}</dd>
                    <dt className="text-slate">Términos</dt>
                    <dd className="truncate">
                      {s.url ? <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-forest underline">{s.url}</a> : 'No proporcionado'}
                    </dd>
                    <dt className="text-slate">Dueño</dt>
                    <dd className="break-all text-ink">{s.ownerId ? `Con dueño (ID ${s.ownerId})` : 'Sin dueño'}</dd>
                  </dl>
                  <SourceOwner source={s} sources={sources} role={session?.role} />
                  {SOURCE_ACTIONS_BY_STATUS[s.status].length > 0 && (
                    <label className="mt-3 block text-sm text-ink">
                      Nota del operador (opcional, texto plano, hasta {MAX_NOTE_LENGTH} caracteres)
                      <textarea
                        value={noteFor(notes[s.id], s.status)}
                        maxLength={MAX_NOTE_LENGTH}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [s.id]: { status: s.status, text: e.target.value } }))}
                        className="mt-1 block w-full rounded-md border border-ink/30 bg-paper p-2"
                        rows={2}
                      />
                    </label>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SOURCE_ACTIONS_BY_STATUS[s.status].map((action) => (
                      <ConfirmButton
                        key={action}
                        label={SOURCE_ACTION_LABELS[action]}
                        confirm={DESTRUCTIVE_SOURCE_ACTIONS.includes(action)}
                        disabled={decide.isPending && mine}
                        onConfirm={() => {
                          // mutateAsync: los callbacks de mutate() se pierden si se decide otra tarjeta antes de que responda.
                          void decide
                            .mutateAsync({ sourceId: s.id, action, note: noteFor(notes[s.id], s.status) })
                            .then(() => setNotes((prev) => withoutNote(prev, s.id)), () => undefined)
                        }}
                      />
                    ))}
                  </div>
                  {decide.isError && mine && <p role="alert" className="mt-2 text-sm text-red-800">{backofficeErrorMessage(decide.error)}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
