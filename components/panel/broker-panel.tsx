'use client'

import { dataSource } from '@/lib/api/demo-instance'
import { usePanelProfile } from '@/lib/hooks/panel'
import { ROLE_LABELS } from '@/lib/utils/panel-labels'
import AssignedLeads from './assigned-leads'
import CsvImport from './csv-import'
import MyListings from './my-listings'

export default function BrokerPanel() {
  const { data: profile, isLoading, isError, refetch } = usePanelProfile()
  const demo = dataSource() === 'mock'
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-6">
      {demo && <section role="note" aria-label="Aviso de demo" className="rounded-xl border-2 border-sand bg-sand/30 p-4 text-ink">
        <p className="font-semibold">Estás en la demo del panel de broker y propietario.</p>
        {isLoading && <p className="mt-1 h-5 w-64 animate-pulse rounded bg-paper" aria-busy="true" />}
        {isError && (
          <p role="alert" className="mt-1">
            No pudimos cargar el perfil de ejemplo.{' '}
            <button type="button" onClick={() => refetch()} className="font-semibold text-forest underline">Reintentar</button>
          </p>
        )}
        {profile && (
          <p className="mt-1">
            Perfil de ejemplo: <strong>{profile.name}</strong> ({ROLE_LABELS[profile.role]}).
          </p>
        )}
        <p className="mt-1 text-sm text-slate">
          No necesitas cuenta. Los datos son de ejemplo: lo que cambies se guarda solo en esta pestaña y se pierde al recargar.
        </p>
      </section>}
      <h1 className="font-wide text-2xl font-bold text-forest">Mi panel</h1>
      <MyListings />
      <AssignedLeads />
      <CsvImport />
    </div>
  )
}
