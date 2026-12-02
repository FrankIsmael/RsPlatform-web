'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useCreateSource } from '@/lib/hooks/backoffice'
import { ApiError } from '@/lib/api/http'
import { backofficeErrorMessage } from '@/lib/utils/backoffice-labels'
import {
  canAssignOwner, EMPTY_SOURCE_FORM, OWNER_ADMIN_ONLY_MESSAGE, SOURCE_CHANNEL_LABELS, SOURCE_CHANNELS,
  SOURCE_FIELD_BY_API_NAME, SUGGESTABLE_FIELDS, sourceSchema, sourceSuggestions, termsToCopy, toSourcePayload,
  type SourceFormValues, type SuggestableField,
} from '@/lib/utils/source-form'
import { zodResolver } from '@/lib/utils/zod-resolver'
import type { SourceQueueItem, UserRole, UserSearchResult } from '@/lib/api/types'
import OwnerPicker, { SECONDARY_BUTTON } from './owner-picker'

const INPUT = 'mt-1 w-full rounded-md border border-ink/20 bg-paper px-3 py-2 text-base text-ink focus:border-forest focus:outline-none'

const TEXT_FIELDS = [
  { name: 'contact', label: 'Responsable o contacto', multiline: false },
  { name: 'integrationType', label: 'Tipo de integración', multiline: false },
  { name: 'termsUrl', label: 'Enlace a los términos', multiline: false },
  { name: 'robotsStatus', label: 'Estado de robots.txt', multiline: false },
  { name: 'allowedPaths', label: 'Rutas autorizadas (una por línea)', multiline: true },
  { name: 'frequency', label: 'Frecuencia', multiline: false },
  { name: 'rateLimits', label: 'Límites de uso', multiline: false },
  { name: 'allowedFields', label: 'Campos permitidos (separados por coma o línea)', multiline: true },
  { name: 'withdrawalProcess', label: 'Proceso de retiro', multiline: true },
  { name: 'notes', label: 'Notas', multiline: true },
] as const

interface Props {
  // undefined mientras no se conocen: sin la lista no se puede avisar de un dueño repetido.
  sources: SourceQueueItem[] | undefined
  role: UserRole | undefined
}

export default function SourceForm({ sources, role }: Props) {
  const [open, setOpen] = useState(false)
  const [owner, setOwner] = useState<UserSearchResult | null>(null)
  const create = useCreateSource()
  const { register, handleSubmit, reset, getValues, setError, formState: { errors } } = useForm<SourceFormValues>({
    resolver: zodResolver(sourceSchema),
    defaultValues: EMPTY_SOURCE_FORM,
  })

  const submit = (values: SourceFormValues) => {
    create.mutate(toSourcePayload(values, owner?.id), {
      onSuccess: () => {
        reset(EMPTY_SOURCE_FORM)
        setOwner(null)
        setOpen(false)
      },
      onError: (error) => {
        if (!(error instanceof ApiError)) return
        for (const apiName of error.fields) {
          const field = SOURCE_FIELD_BY_API_NAME[apiName]
          if (field) setError(field, { type: 'server', message: 'El servidor no aceptó este dato. Revísalo.' })
        }
      },
    })
  }

  // Reemplaza solo los términos: nombre, canal, dueño, contacto y notas se conservan.
  const copyFromSource = (sourceId: string) => {
    const source = sources?.find((s) => s.id === sourceId)
    if (source) reset({ ...getValues(), ...termsToCopy(source) })
  }

  const isSuggestable = (name: string): name is SuggestableField => (SUGGESTABLE_FIELDS as readonly string[]).includes(name)

  const fieldError = (name: keyof SourceFormValues) =>
    errors[name] && <span id={`fuente-${name}-error`} role="alert" className="mt-1 block text-sm text-red-800">{errors[name]?.message}</span>

  const fieldProps = (name: keyof SourceFormValues) => ({
    ...register(name),
    'aria-invalid': !!errors[name],
    'aria-describedby': errors[name] ? `fuente-${name}-error` : undefined,
  })

  return (
    <div className="mt-3 space-y-2">
      {create.isSuccess && !open && <p role="status" className="text-sm text-forest">Fuente «{create.data.name}» registrada. Queda en revisión.</p>}
      {!open ? (
        <button
          type="button"
          disabled={!sources}
          onClick={() => {
            create.reset()
            setOpen(true)
          }}
          className={SECONDARY_BUTTON}
        >
          Registrar fuente
        </button>
      ) : (
        <form onSubmit={handleSubmit(submit)} noValidate aria-label="Registrar fuente" className="space-y-3 rounded-xl border border-ink/15 bg-paper p-4">
          <p className="text-sm text-slate">La fuente nace en revisión: nada se publica hasta aprobarla. Deja vacío lo que no sepas.</p>
          {sources && sources.length > 0 && (
            <label className="block text-sm text-ink">
              Copiar términos de una fuente existente
              <select value="" onChange={(e) => copyFromSource(e.target.value)} className={INPUT}>
                <option value="">Elige una fuente</option>
                {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <span className="mt-1 block text-sm text-slate">Reemplaza los términos de abajo. Nombre, canal, dueño, contacto y notas no cambian.</span>
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-ink">
              Nombre
              <input {...fieldProps('name')} className={INPUT} />
              {fieldError('name')}
            </label>
            <label className="block text-sm text-ink">
              Canal
              <select {...fieldProps('channel')} className={INPUT}>
                <option value="">Elige un canal</option>
                {SOURCE_CHANNELS.map((c) => <option key={c} value={c}>{SOURCE_CHANNEL_LABELS[c]}</option>)}
              </select>
              {fieldError('channel')}
            </label>
            {TEXT_FIELDS.map(({ name, label, multiline }) => (
              <label key={name} className="block text-sm text-ink">
                {label}
                {multiline
                  ? <textarea {...fieldProps(name)} rows={2} className={INPUT} />
                  : <input {...fieldProps(name)} type={name === 'termsUrl' ? 'url' : 'text'} list={isSuggestable(name) ? `fuente-sugerencias-${name}` : undefined} className={INPUT} />}
                {isSuggestable(name) && (
                  <datalist id={`fuente-sugerencias-${name}`}>
                    {sourceSuggestions(sources ?? [], name).map((v) => <option key={v} value={v} />)}
                  </datalist>
                )}
                {fieldError(name)}
              </label>
            ))}
          </div>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input {...register('allowedMedia')} type="checkbox" className="mt-1" />
            La licencia permite publicar sus fotos y textos
          </label>
          {canAssignOwner(role)
            ? <OwnerPicker id="fuente-nueva-dueno" sources={sources ?? []} selected={owner} onSelect={setOwner} />
            : <p className="text-sm text-slate">{OWNER_ADMIN_ONLY_MESSAGE}</p>}
          {create.isError && <p role="alert" className="text-sm text-red-800">{backofficeErrorMessage(create.error)}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={create.isPending || !sources} className="rounded-md bg-forest px-4 py-2 text-sm font-semibold text-paper disabled:opacity-60">
              {create.isPending ? 'Guardando…' : 'Guardar fuente'}
            </button>
            <button type="button" disabled={create.isPending} onClick={() => setOpen(false)} className={SECONDARY_BUTTON}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  )
}
