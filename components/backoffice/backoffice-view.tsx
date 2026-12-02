'use client'

import { useOperatorName } from '@/lib/hooks/backoffice'
import { OPS_QUEUES, QUEUE_LABELS } from '@/lib/utils/backoffice-labels'
import CsvImport from '@/components/panel/csv-import'
import DuplicateQueue from './duplicate-queue'
import OpsQueueSection from './ops-queue'
import PublicationQueue from './publication-queue'
import RoleAssignment from './role-assignment'
import SourceQueue from './source-queue'

export default function BackofficeView() {
  const { data: operator } = useOperatorName()
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-6">
      <p className="text-sm text-slate">Sesión: <strong>{operator ?? 'operador'}</strong>. Las colas proponen; tú decides.</p>
      <h1 className="font-wide text-2xl font-bold text-forest">Backoffice</h1>
      <nav aria-label="Colas" className="flex flex-wrap gap-2 text-sm">
        <a href="#cola-fuentes" className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">Fuentes</a>
        <a href="#cola-publicaciones" className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">Por publicar</a>
        <a href="#cola-duplicados" className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">Duplicados</a>
        <a href="#importar-inventario" className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">Importar inventario</a>
        {OPS_QUEUES.map((q) => (
          <a key={q} href={`#cola-${q.toLowerCase()}`} className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-forest">
            {QUEUE_LABELS[q].short}
          </a>
        ))}
      </nav>
      <SourceQueue />
      <PublicationQueue />
      <DuplicateQueue />
      <div id="importar-inventario" className="scroll-mt-4">
        <CsvImport />
      </div>
      {OPS_QUEUES.map((q) => <OpsQueueSection key={q} queue={q} />)}
      <RoleAssignment />
    </div>
  )
}
