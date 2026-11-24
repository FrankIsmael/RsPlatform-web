'use client'

import { OPS_QUEUES } from '@/lib/api/backoffice-store'
import { isRemoteBackoffice } from '@/lib/api/backoffice.api'
import { useOperatorName } from '@/lib/hooks/backoffice'
import { QUEUE_LABELS } from '@/lib/utils/backoffice-labels'
import DuplicateQueue from './duplicate-queue'
import OpsQueueSection from './ops-queue'
import SourceQueue from './source-queue'

export default function BackofficeView() {
  const { data: operator } = useOperatorName()
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-6">
      {isRemoteBackoffice() ? (
        <p className="text-sm text-slate">Sesión: <strong>{operator ?? 'operador'}</strong>. Las colas proponen; tú decides.</p>
      ) : (
        <section role="note" aria-label="Aviso de demo" className="rounded-xl border-2 border-sand bg-sand/30 p-4 text-ink">
          <p className="font-semibold">Estás en la demo del backoffice del operador.</p>
          <p className="mt-1">
            Entras como <strong>{operator ?? 'operador de ejemplo'}</strong>, sin cuenta. Las colas proponen; tú decides.
          </p>
          <p className="mt-1 text-sm text-slate">Los datos son de ejemplo: lo que decidas se guarda solo en esta pestaña y se pierde al recargar.</p>
        </section>
      )}
      <h1 className="font-wide text-2xl font-bold text-forest">Backoffice</h1>
      <nav aria-label="Colas" className="flex flex-wrap gap-2 text-sm">
        <a href="#cola-fuentes" className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">Fuentes</a>
        <a href="#cola-duplicados" className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">Duplicados</a>
        {OPS_QUEUES.map((q) => (
          <a key={q} href={`#cola-${q.toLowerCase()}`} className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">
            {QUEUE_LABELS[q].short}
          </a>
        ))}
      </nav>
      <SourceQueue />
      <DuplicateQueue />
      {OPS_QUEUES.map((q) => <OpsQueueSection key={q} queue={q} />)}
    </div>
  )
}
