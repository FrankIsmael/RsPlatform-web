'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useConfirmImport, useLoadSampleCsv, usePreviewImport } from '@/lib/hooks/panel'
import type { ImportRow } from '@/lib/api/types'
import { dataSource } from '@/lib/api/demo-instance'
import { getImportSourceId } from '@/lib/api/ingestion.api'
import { csvImportSchema, type CsvImportValues } from '@/lib/utils/forms'
import { displayFileName, validateImportFile } from '@/lib/utils/import-file'
import { formatArea, formatPrice } from '@/lib/utils/listing-format'
import { OPERATION_LABELS, TYPE_LABELS } from '@/lib/utils/search-filters'
import { zodResolver } from '@/lib/utils/zod-resolver'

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

export default function CsvImport() {
  const preview = usePreviewImport()
  const commit = useConfirmImport()
  const sample = useLoadSampleCsv()
  // El CSV exacto de la vista previa: confirmar publica eso, no lo que se haya editado después.
  const [previewedCsv, setPreviewedCsv] = useState<string | null>(null)
  const apiMode = dataSource() === 'api'
  const sourceId = apiMode ? getImportSourceId() : null
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [previewedFile, setPreviewedFile] = useState<File | null>(null)

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<CsvImportValues>({
    resolver: zodResolver(csvImportSchema),
    defaultValues: { csv: '' },
  })

  const csvField = register('csv', {
    onChange: () => {
      setPreviewedCsv(null)
      preview.reset()
      commit.reset()
    },
  })

  const onPreview = handleSubmit(({ csv }) => {
    commit.reset()
    preview.mutate(csv, { onSuccess: () => setPreviewedCsv(csv), onError: () => setPreviewedCsv(null) })
  })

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

  const confirmFile = () => {
    if (previewedFile && !commit.isPending && !commit.isSuccess) commit.mutate(previewedFile)
  }

  const loadSample = () =>
    sample.mutate(undefined, {
      onSuccess: (csv) => {
        setValue('csv', csv, { shouldValidate: true })
        setPreviewedCsv(null)
        preview.reset()
        commit.reset()
      },
    })

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setValue('csv', await file.text(), { shouldValidate: true })
    setPreviewedCsv(null)
    preview.reset()
    commit.reset()
  }

  const data = preview.data
  const done = commit.isSuccess

  return (
    <section aria-labelledby="importar-csv">
      <h2 id="importar-csv" className="text-xl font-semibold text-ink">Importar publicaciones (CSV)</h2>
      <p className="mt-1 text-sm text-slate">
        Columnas: titulo, tipo, operacion, zona, corredor, m2, precio, moneda. Primero ves la vista previa; nada se publica hasta que confirmas.
        Las propiedades residenciales se descartan.
      </p>

      {apiMode ? (
        <div className="mt-3 space-y-3 rounded-xl border border-ink/10 bg-paper p-4">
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
      ) : (
      <form onSubmit={onPreview} noValidate className="mt-3 space-y-3 rounded-xl border border-ink/10 bg-paper p-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadSample} disabled={sample.isPending} className="rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50">
            Usar CSV de ejemplo
          </button>
          <label className="rounded-md border border-ink/20 px-3 py-1.5 text-sm text-ink hover:border-forest">
            Subir archivo .csv
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
        </div>
        {sample.isError && <p role="alert" className="text-sm text-red-800">No pudimos cargar el CSV de ejemplo.</p>}
        <label className="block text-sm text-ink">
          Contenido del CSV
          <textarea
            {...csvField}
            rows={8}
            spellCheck={false}
            aria-invalid={!!errors.csv}
            className="mt-1 w-full rounded-md border border-ink/15 bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-forest focus:outline-none"
          />
          {errors.csv && <span role="alert" className="mt-1 block text-sm text-red-800">{errors.csv.message}</span>}
        </label>
        <button type="submit" disabled={preview.isPending} className="rounded-md bg-forest px-4 py-2.5 font-semibold text-paper hover:bg-forest-deep disabled:opacity-50">
          {preview.isPending ? 'Revisando…' : 'Ver vista previa'}
        </button>
        {preview.isError && <p role="alert" className="text-sm text-red-800">{preview.error.message}</p>}
      </form>
      )}

      {data && (
        <div className="mt-4 space-y-3" aria-live="polite">
          <p className="text-ink">
            <strong>{data.validCount}</strong> válidas · <strong>{data.errorCount}</strong> con errores · <strong>{data.discardedCount}</strong> descartadas (residencial)
            {data.duplicateCount ? <> · <strong>{data.duplicateCount}</strong> repetidas</> : null}
          </p>
          {data.ignoredColumns && data.ignoredColumns.length > 0 && (
            <p className="text-sm text-slate">Columnas ignoradas: {data.ignoredColumns.join(', ')}</p>
          )}
          {!done && <p className="text-sm text-slate">Vista previa: todavía no se ha publicado nada.</p>}
          <ul className="space-y-2">
            {data.rows.map((row) => (
              <li key={row.line} data-status={row.status} className={`rounded-lg border-l-4 border bg-paper p-3 text-sm ${STATUS_STYLE[row.status]}`}>
                <p className="font-semibold text-ink">Fila {row.line} · {STATUS_TEXT[row.status]}</p>
                {row.data ? (
                  <p className="text-ink">
                    {row.data.title} — {TYPE_LABELS[row.data.type]} · {OPERATION_LABELS[row.data.operation]} · {row.data.zone} · {formatArea(row.data.areaM2)} · {formatPrice(row.data)}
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
          {!done && (
            <button
              type="button"
              disabled={data.validCount === 0 || commit.isPending || (apiMode ? previewedFile === null || sourceId === null : previewedCsv === null)}
              onClick={() => (apiMode ? confirmFile() : previewedCsv !== null && commit.mutate(previewedCsv))}
              className="rounded-md bg-forest px-4 py-2.5 font-semibold text-paper hover:bg-forest-deep disabled:opacity-50"
            >
              {commit.isPending ? 'Publicando…' : `Confirmar carga de ${data.validCount} ${data.validCount === 1 ? 'fila válida' : 'filas válidas'}`}
            </button>
          )}
          {!done && apiMode && sourceId === null && data.validCount > 0 && (
            <p className="text-sm text-slate">Confirmar la carga aún no está disponible: falta asociar tu cuenta a una fuente. La vista previa sí funciona.</p>
          )}
          {commit.isError && <p role="alert" className="text-sm text-red-800">{commit.error.message}</p>}
          {done && (
            <p role="status" className="rounded-lg border border-forest/40 bg-paper p-3 text-ink">
              Se publicaron {commit.data.published} {commit.data.published === 1 ? 'propiedad' : 'propiedades'} con disponibilidad sin confirmar. Ya aparecen en Mis publicaciones.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
