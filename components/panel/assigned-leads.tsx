'use client'

import { dataSource } from '@/lib/api/demo-instance'
import { useAssignedLeads, useUpdateLeadStage } from '@/lib/hooks/panel'
import { LEAD_STAGES } from '@/lib/api/panel-store'
import type { LeadStage } from '@/lib/api/types'
import { ORIGIN_LABELS, STAGE_LABELS } from '@/lib/utils/panel-labels'
import { formatDate } from '@/lib/utils/listing-format'

export default function AssignedLeads() {
  const { data: leads, isLoading, isError, refetch } = useAssignedLeads()
  const update = useUpdateLeadStage()
  const stageEditable = dataSource() !== 'api'

  return (
    <section aria-labelledby="leads-asignados">
      <h2 id="leads-asignados" className="text-xl font-semibold text-ink">Leads asignados</h2>
      <div className="mt-3">
        {isLoading && <div className="h-32 animate-pulse rounded-xl border border-ink/10 bg-paper" aria-busy="true" aria-label="Cargando leads" />}
        {isError && (
          <div role="alert" className="rounded-xl border border-red-800/40 bg-paper p-4 text-ink">
            <p>No pudimos cargar tus leads.</p>
            <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">Reintentar</button>
          </div>
        )}
        {leads && leads.length === 0 && (
          <p className="rounded-xl border border-ink/15 bg-paper p-4 text-ink">Todavía no tienes leads asignados.</p>
        )}
        {leads && leads.length > 0 && (
          <ul className="space-y-3">
            {leads.map((lead) => {
              const mine = update.variables?.leadId === lead.id
              return (
                <li key={lead.id} data-lead-id={lead.id} className="grid gap-2 rounded-xl border border-ink/15 bg-paper p-4 sm:grid-cols-[1fr_14rem]">
                  <div>
                    <p className="font-semibold text-ink">{lead.name}</p>
                    <dl className="mt-1 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-0.5 text-sm">
                      <dt className="text-slate">Origen</dt>
                      <dd className="text-ink">{ORIGIN_LABELS[lead.origin]}</dd>
                      <dt className="text-slate">Propiedad</dt>
                      <dd className="text-ink">{lead.assetTitle}</dd>
                      <dt className="text-slate">Recibido</dt>
                      <dd className="text-ink">{formatDate(lead.createdAt)}</dd>
                    </dl>
                  </div>
                  <label className="block text-sm text-ink">
                    Etapa
                    <select
                      value={lead.stage}
                      disabled={!stageEditable || (update.isPending && mine)}
                      onChange={(e) => update.mutate({ leadId: lead.id, stage: e.target.value as LeadStage })}
                      className="mt-1 w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-base text-ink focus:border-forest focus:outline-none"
                    >
                      {LEAD_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
                    </select>
                    <span className="mt-1 block text-slate" aria-live="polite">
                      {!stageEditable ? 'Cambiar la etapa estará disponible pronto.' : update.isPending && mine ? 'Guardando…' : `Etapa actualizada el ${formatDate(lead.stageUpdatedAt)}`}
                    </span>
                    {update.isError && mine && <span role="alert" className="mt-1 block text-red-800">{update.error.message}</span>}
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
