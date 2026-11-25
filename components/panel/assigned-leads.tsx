'use client'

import { useState } from 'react'
import { useAssignedLeads, useUpdateLeadStage } from '@/lib/hooks/panel'
import { LEAD_TRANSITIONS } from '@/lib/api/panel-store'
import type { LeadStage } from '@/lib/api/types'
import { ORIGIN_LABELS, STAGE_LABELS } from '@/lib/utils/panel-labels'
import { formatDate } from '@/lib/utils/listing-format'

export default function AssignedLeads() {
  const { data: leads, isLoading, isError, refetch } = useAssignedLeads()
  const update = useUpdateLeadStage()
  const [closingId, setClosingId] = useState<string | null>(null)
  const [amount, setAmount] = useState('')

  const changeStage = (leadId: string, stage: LeadStage) => {
    if (stage === 'WON') {
      setClosingId(leadId)
      setAmount('')
      return
    }
    setClosingId(null)
    update.mutate({ leadId, stage })
  }

  const confirmWon = (leadId: string) => {
    const value = Number(amount.replace(/[$,\s]/g, ''))
    if (!(value > 0)) return
    update.mutate({ leadId, stage: 'WON', closing: { amount: value } }, { onSuccess: () => setClosingId(null) })
  }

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
                      disabled={update.isPending && mine}
                      onChange={(e) => changeStage(lead.id, e.target.value as LeadStage)}
                      className="mt-1 w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-base text-ink focus:border-forest focus:outline-none"
                    >
                      {[lead.stage, ...LEAD_TRANSITIONS[lead.stage]].map((s) => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
                    </select>
                    <span className="mt-1 block text-slate" aria-live="polite">
                      {update.isPending && mine ? 'Guardando…' : `Etapa actualizada el ${formatDate(lead.stageUpdatedAt)}`}
                    </span>
                    {update.isError && mine && <span role="alert" className="mt-1 block text-red-800">{update.error.message}</span>}
                  </label>
                  {closingId === lead.id && (
                    <div className="sm:col-span-2 rounded-md border border-ink/15 p-3">
                      <label className="block text-sm text-ink">
                        Monto de cierre
                        <input
                          type="text"
                          inputMode="decimal"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="mt-1 w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-base text-ink focus:border-forest focus:outline-none"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!(Number(amount.replace(/[$,\s]/g, '')) > 0) || update.isPending}
                        onClick={() => confirmWon(lead.id)}
                        className="mt-2 rounded-md bg-forest px-4 py-2 font-semibold text-white disabled:opacity-50"
                      >
                        Confirmar cierre
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
