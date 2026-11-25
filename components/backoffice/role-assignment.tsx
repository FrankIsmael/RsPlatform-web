'use client'

import { useState, type FormEvent } from 'react'
import { useSession } from '@/lib/hooks/session'
import { useUpdateUserRole, useUserSearch } from '@/lib/hooks/users'
import { ROLE_LABELS, roleChangeErrorMessage } from '@/lib/utils/backoffice-labels'
import { USER_ROLES, type UserRole, type UserSearchResult } from '@/lib/api/types'
import QueueState from './queue-state'

const BUTTON = 'rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50'

function UserRow({ user, isSelf }: { user: UserSearchResult; isSelf: boolean }) {
  const [role, setRole] = useState<UserRole>(user.role)
  const [asking, setAsking] = useState(false)
  const update = useUpdateUserRole()
  const changed = role !== user.role

  return (
    <li className="space-y-2 rounded-xl border border-ink/10 bg-paper p-4">
      <p className="font-semibold text-ink">{user.email}</p>
      <p className="text-sm text-slate">Rol actual: <strong>{ROLE_LABELS[user.role]}</strong>{isSelf ? ' (tú)' : ''}</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm text-ink" htmlFor={`rol-${user.id}`}>Nuevo rol</label>
        <select
          id={`rol-${user.id}`}
          value={role}
          disabled={isSelf || update.isPending}
          onChange={(e) => {
            setRole(e.target.value as UserRole)
            setAsking(false)
            update.reset()
          }}
          className="rounded-md border border-ink/20 bg-ivory px-2 py-1.5 text-sm"
        >
          {USER_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
        {!asking && <button type="button" disabled={!changed || isSelf || update.isPending} onClick={() => setAsking(true)} className={BUTTON}>Guardar</button>}
      </div>
      {isSelf && <p className="text-sm text-slate">No puedes cambiar tu propio rol.</p>}
      {asking && (
        <div role="group" aria-label="Confirmar cambio de rol" className="flex flex-wrap items-center gap-2 rounded-md border border-red-800/40 px-2 py-1">
          <span className="text-sm text-ink">¿Cambiar el rol de {user.email} a {ROLE_LABELS[role]}?</span>
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => {
              setAsking(false)
              update.mutate({ id: user.id, role })
            }}
            className="rounded-md bg-red-800 px-3 py-1.5 text-sm font-semibold text-paper disabled:opacity-50"
          >
            Sí, cambiar rol
          </button>
          <button type="button" onClick={() => setAsking(false)} className={BUTTON}>Cancelar</button>
        </div>
      )}
      {update.isPending && <p role="status" className="text-sm text-slate">Guardando…</p>}
      {update.isSuccess && <p role="status" className="text-sm text-forest">Rol actualizado.</p>}
      {update.isError && <p role="alert" className="text-sm text-red-800">{roleChangeErrorMessage(update.error)}</p>}
    </li>
  )
}

export default function RoleAssignment() {
  const { user: session } = useSession()
  const [draft, setDraft] = useState('')
  const [term, setTerm] = useState('')
  const search = useUserSearch(term)

  if (session?.role !== 'ADMIN') return null

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setTerm(draft.trim())
  }

  return (
    <section id="roles" aria-labelledby="roles-titulo" className="space-y-3">
      <h2 id="roles-titulo" className="font-wide text-xl font-bold text-forest">Asignar roles</h2>
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2" role="search">
        <div className="flex flex-col gap-1">
          <label htmlFor="roles-correo" className="text-sm text-ink">Correo del usuario</label>
          <input
            id="roles-correo"
            type="search"
            value={draft}
            maxLength={254}
            onChange={(e) => setDraft(e.target.value)}
            className="w-72 max-w-full rounded-md border border-ink/20 bg-ivory px-3 py-1.5 text-sm"
          />
        </div>
        <button type="submit" disabled={draft.trim().length === 0} className={BUTTON}>Buscar</button>
      </form>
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
            <ul className="space-y-3">
              {search.data.map((u) => <UserRow key={`${u.id}-${u.role}`} user={u} isSelf={u.id === session.id} />)}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
