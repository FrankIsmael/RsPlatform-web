'use client'

import { useState } from 'react'
import { useApprovedSources, useConfirmImport, useImportTemplate, usePreviewImport } from '@/lib/hooks/panel'
import { useSession } from '@/lib/hooks/session'
import type { ImportRow } from '@/lib/api/types'
import { canConfirmImport, displayFileName, validateImportFile } from '@/lib/utils/import-file'
import { formatArea, formatPrice } from '@/lib/utils/listing-format'
import { operationLabel, TYPE_LABELS } from '@/lib/utils/search-filters'

const STATUS_TEXT: Record<ImportRow['status'], string> = {
  VALID: 'Válida',
  ERROR: 'Con errores',
  DISCARDED: 'Descartada',
  DUPLICATE: 'Repetida',
}

const STATUS_STYLE: Record<ImportRow['status'], string> = {
  VALID: 'border-forest/40',
  ERROR: 'border-red-800/50',
  DISCARDED: 'border-sand',
  DUPLICATE: 'border-sand',
}

const TEMPLATE_FILE_NAME = 'plantilla-inventario.csv'

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default function CsvImport() {
  const session = useSession()
  const preview = usePreviewImport()
  const commit = useConfirmImport()
  const template = useImportTemplate()
  const needsSource = session.role === 'ADMIN' || session.role === 'OPERATOR'
  const sources = useApprovedSources(needsSource)
  const [sourceId, setSourceId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [previewedFile, setPreviewedFile] = useState<File | null>(null)

  const onPickFile = (picked: File | undefined) => {
    setPreviewedFile(null)
    preview.reset()
    commit.reset()
    const problem = picked ? validateImportFile(picked) : null
    setFileError(problem)
    setFile(picked && !problem ? picked : null)
  }

  const onPreviewFile = () => {
    if (!file) return
    commit.reset()
    preview.mutate(file, { onSuccess: () => setPreviewedFile(file), onError: () => setPreviewedFile(null) })
  }

  const confirmReady = canConfirmImport({
    validCount: preview.data?.validCount ?? 0,
    committing: commit.isPending,
    previewed: previewedFile !== null,
    needsSource,
    sourceId,
  })

  const confirmFile = () => {
    if (!previewedFile || commit.isSuccess || !confirmReady) return
    commit.mutate({ file: previewedFile, sourceId: needsSource ? sourceId : undefined })
  }

  const onDownloadTemplate = () => {
    template.mutate(undefined, { onSuccess: (blob) => saveBlob(blob, TEMPLATE_FILE_NAME) })
  }

  const data = preview.data
  const done = commit.isSuccess
  const sourceMissing = needsSource && !sourceId

  return (
    <section aria-labelledby="importar-csv">
      <h2 id="importar-csv" className="text-xl font-semibold text-ink">Importar publicaciones (CSV)</h2>
      <p className="mt-1 text-sm text-slate">
        Obligatorias: tipo, operacion, titulo, ciudad, estado. Opcionales: superficie_terreno, superficie_construida, superficie_rentable, precio, moneda, corredor, direccion, mantenimiento, id_externo, url_externa, publicado_por.
        La plantilla trae todas las columnas.
      </p>
      <p className="mt-1 text-sm text-slate">Primero ves la vista previa; nada se importa hasta que confirmas. Las propiedades residenciales se descartan.</p>

      <div className="mt-3 space-y-3 rounded-xl border border-ink/10 bg-paper p-4">
        <button
          type="button"
          onClick={onDownloadTemplate}
          disabled={template.isPending}
          className="rounded-md border border-forest px-4 py-2 text-sm font-semibold text-forest hover:bg-forest/5 disabled:opacity-50"
        >
          {template.isPending ? 'Preparando plantilla…' : 'Descargar plantilla CSV'}
        </button>
        {template.isError && <p role="alert" className="text-sm text-red-800">{template.error.message}</p>}

        <label className="block text-sm text-ink">
          Archivo .csv o .xlsx (máximo 5 MB)
          <input
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            aria-invalid={!!fileError}
            onChange={(e) => onPickFile(e.target.files?.[0])}
            className="mt-1 block w-full text-sm text-ink"
          />
        </label>
        {fileError && <p role="alert" className="text-sm text-red-800">{fileError}</p>}
        {file && !fileError && <p className="text-sm text-slate">Archivo: {displayFileName(file.name)}</p>}
        <button type="button" onClick={onPreviewFile} disabled={!file || preview.isPending} className="rounded-md bg-forest px-4 py-2.5 font-semibold text-paper hover:bg-forest-deep disabled:opacity-50">
          {preview.isPending ? 'Revisando…' : 'Ver vista previa'}
        </button>
        {preview.isError && <p role="alert" className="text-sm text-red-800">{preview.error.message}</p>}
      </div>

      {data && (
        <div className="mt-4 space-y-3" aria-live="polite">
          <p className="text-ink">
            <strong>{data.validCount}</strong> válidas · <strong>{data.errorCount}</strong> con errores · <strong>{data.discardedCount}</strong> descartadas (residencial)
            {data.duplicateCount ? <> · <strong>{data.duplicateCount}</strong> repetidas</> : null}
          </p>
          {data.ignoredColumns && data.ignoredColumns.length > 0 && (
            <p className="text-sm text-slate">Columnas ignoradas: {data.ignoredColumns.join(', ')}</p>
          )}
          {!done && <p className="text-sm text-slate">Vista previa: todavía no se ha importado nada.</p>}
          <ul className="space-y-2">
            {data.rows.map((row) => (
              <li key={row.line} data-status={row.status} className={`rounded-lg border-l-4 border bg-paper p-3 text-sm ${STATUS_STYLE[row.status]}`}>
                <p className="font-semibold text-ink">Fila {row.line} · {STATUS_TEXT[row.status]}</p>
                {row.data ? (
                  <p className="text-ink">
                    {row.data.title} — {TYPE_LABELS[row.data.type]} · {operationLabel(row.data.operation)} · {row.data.zone} · {formatArea(row.data.areaM2)} · {formatPrice(row.data)}
                  </p>
                ) : (
                  <p className="truncate font-mono text-slate">{row.raw}</p>
                )}
                {row.errors.length > 0 && (
                  <ul className="mt-1 list-disc pl-5 text-red-800">
                    {row.errors.map((e) => <li key={e}>{e}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          {!done && needsSource && (
            <div className="space-y-1 rounded-xl border border-ink/10 bg-paper p-4">
              <label htmlFor="fuente-importacion" className="block text-sm font-semibold text-ink">Fuente aprobada</label>
              {sources.isPending && <p className="text-sm text-slate">Cargando fuentes…</p>}
              {sources.isError && <p role="alert" className="text-sm text-red-800">{sources.error.message}</p>}
              {sources.isSuccess && sources.data.length === 0 && (
                <p className="text-sm text-slate">No hay fuentes aprobadas. Apruébala en Backoffice antes de importar.</p>
              )}
              {sources.isSuccess && sources.data.length > 0 && (
                <select
                  id="fuente-importacion"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-ink/20 bg-paper px-3 py-2 text-sm text-ink"
                >
                  <option value="">Elige una fuente</option>
                  {sources.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}
              {sourceMissing && sources.isSuccess && sources.data.length > 0 && (
                <p className="text-sm text-slate">Elige la fuente aprobada antes de confirmar.</p>
              )}
            </div>
          )}
          {!done && (
            <button
              type="button"
              disabled={!confirmReady}
              onClick={confirmFile}
              className="rounded-md bg-forest px-4 py-2.5 font-semibold text-paper hover:bg-forest-deep disabled:opacity-50"
            >
              {commit.isPending ? 'Importando…' : `Confirmar importación de ${data.validCount} ${data.validCount === 1 ? 'fila válida' : 'filas válidas'}`}
            </button>
          )}
          {commit.isError && <p role="alert" className="text-sm text-red-800">{commit.error.message}</p>}
          {done && (
            <p role="status" className="rounded-lg border border-forest/40 bg-paper p-3 text-ink">
              Se importaron {commit.data.published} {commit.data.published === 1 ? 'propiedad' : 'propiedades'}. Quedan pendientes de revisión.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
