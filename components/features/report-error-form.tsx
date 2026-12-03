'use client'

import { Select, controlClass, textareaClass } from '@/components/ui/control'
import { useSyncExternalStore } from 'react'
import { useForm } from 'react-hook-form'
import { useCreateErrorReport } from '@/lib/hooks/reports'
import type { Listing } from '@/lib/api/types'
import { ERROR_REPORT_REASONS, ERROR_REPORT_REASON_LABELS, errorReportSchema, type ErrorReportValues } from '@/lib/utils/forms'
import { formatPrice } from '@/lib/utils/listing-format'
import { isReportCoolingDown, markReportSent, readLastReportAt } from '@/lib/utils/report-cooldown'
import { zodResolver } from '@/lib/utils/zod-resolver'

// Safari privado o cookies bloqueadas lanzan al acceder a sessionStorage: el formulario sigue funcionando sin cooldown.
function sessionStore(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

const input = controlClass
const area = textareaClass

export default function ReportErrorForm({ assetId, listings }: { assetId: string; listings: Listing[] }) {
  const { register, handleSubmit, formState: { errors } } = useForm<ErrorReportValues>({
    resolver: zodResolver(errorReportSchema),
    defaultValues: { reason: undefined, listingId: listings[0]?.id ?? '', message: '', reporterContact: '' },
  })
  const { mutate, isPending, isError, isSuccess } = useCreateErrorReport(assetId)
  const coolingDown = useSyncExternalStore(
    () => () => undefined,
    () => {
      const store = sessionStore()
      return !!store && isReportCoolingDown(readLastReportAt(store, assetId), Date.now())
    },
    () => false,
  )

  if (isSuccess || coolingDown) {
    return (
      <p role="status" className="rounded-lg bg-ivory p-4 text-ink">
        {isSuccess ? 'Gracias. Revisaremos tu reporte.' : 'Ya recibimos un reporte de esta propiedad hace poco. Lo revisaremos.'}
      </p>
    )
  }

  const submit = (values: ErrorReportValues) => {
    mutate(
      {
        reason: values.reason,
        message: values.message,
        listingId: values.listingId || undefined,
        reporterContact: values.reporterContact || undefined,
      },
      {
        onSuccess: () => {
          const store = sessionStore()
          if (store) markReportSent(store, assetId, Date.now())
        },
      },
    )
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-3">
      <p className="text-sm text-slate">Cuéntanos qué está mal en esta propiedad. Tu reporte lo revisa el equipo antes de cambiar nada.</p>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Motivo
        <Select {...register('reason')} aria-invalid={!!errors.reason}>
          <option value="" disabled>Elige un motivo</option>
          {ERROR_REPORT_REASONS.map((reason) => (
            <option key={reason} value={reason}>{ERROR_REPORT_REASON_LABELS[reason]}</option>
          ))}
        </Select>
        {errors.reason && <span role="alert" className="mt-1 block text-sm text-red-800">{errors.reason.message}</span>}
      </label>
      {listings.length > 0 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          Publicación
          <Select {...register('listingId')} aria-invalid={!!errors.listingId}>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>{(l.sourceName ?? 'Fuente por confirmar')} · {formatPrice(l)}</option>
            ))}
          </Select>
          {errors.listingId && <span role="alert" className="mt-1 block text-sm text-red-800">{errors.listingId.message}</span>}
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Qué está mal
        <textarea {...register('message')} rows={4} aria-invalid={!!errors.message} className={area} />
        {errors.message && <span role="alert" className="mt-1 block text-sm text-red-800">{errors.message.message}</span>}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Correo para responderte (opcional)
        <input {...register('reporterContact')} type="email" autoComplete="email" aria-invalid={!!errors.reporterContact} className={input} />
        {errors.reporterContact && <span role="alert" className="mt-1 block text-sm text-red-800">{errors.reporterContact.message}</span>}
      </label>
      {isError && <p role="alert" className="text-sm text-red-800">No pudimos enviar tu reporte. Intenta de nuevo.</p>}
      <button type="submit" disabled={isPending} className="w-full rounded-md border border-forest px-6 py-3 text-base font-semibold text-forest disabled:opacity-60">
        {isPending ? 'Enviando…' : 'Enviar reporte'}
      </button>
    </form>
  )
}
