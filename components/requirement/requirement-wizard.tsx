'use client'

import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { track } from '@/lib/analytics'
import type { Requirement } from '@/lib/api/types'
import { useCreateRequirement } from '@/lib/hooks/requirements'
import {
  clearStepValues,
  defaultFormValues,
  isReadyToSubmit,
  requirementSchema,
  stepsForMode,
  type RequirementFormValues,
  type RequirementMode,
} from '@/lib/requirements/requirement-form'
import { zodResolver } from '@/lib/requirements/zod-resolver'
import { MatchResults } from './match-results'
import { RequirementStepFields } from './requirement-steps'

const PROGRESS_WIDTHS: Record<number, string[]> = {
  4: ['w-1/4', 'w-1/2', 'w-3/4', 'w-full'],
  8: ['w-[12.5%]', 'w-1/4', 'w-[37.5%]', 'w-1/2', 'w-[62.5%]', 'w-3/4', 'w-[87.5%]', 'w-full'],
}

const buttonBase = 'rounded-lg px-4 py-2.5 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-50'

const usesApi = process.env.NEXT_PUBLIC_DATA_SOURCE === 'api'

function privacyMessage(confidential: boolean): string {
  if (usesApi) return 'Es privado: solo nuestro equipo puede consultarlo y cada acceso queda registrado.'
  return confidential ? 'Quedó confidencial: solo tú lo ves.' : 'Lo dejaste sin marcar como confidencial.'
}

function Confirmation({ requirement }: { requirement: Requirement }) {
  const hasContact = requirement.contactName !== '' || requirement.contactChannel !== ''
  return (
    <div className="space-y-6">
      <section aria-live="polite" className="rounded-xl border border-forest bg-paper p-5">
        <h2 className="text-xl font-bold text-forest">Recibimos tu requerimiento</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink">
          <li>{privacyMessage(requirement.confidential)}</li>
          <li>No aparece en ningún listado público.</li>
          {usesApi && hasContact && <li>Todavía no guardamos tu nombre ni tu correo o teléfono.</li>}
          <li>
            Abajo ves las coincidencias del inventario {usesApi ? 'publicado' : 'de ejemplo'}, con lo que cumple y lo que
            falta confirmar.
          </li>
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold text-forest">Coincidencias</h2>
        <MatchResults requirementId={requirement.id} />
      </section>
    </div>
  )
}

interface RequirementWizardProps {
  mode: RequirementMode
  initialConfidential: boolean
}

export function RequirementWizard({ mode, initialConfidential }: RequirementWizardProps) {
  const steps = stepsForMode(mode)
  const [stepIndex, setStepIndex] = useState(0)
  const mutation = useCreateRequirement()
  const { register, control, handleSubmit, trigger, reset, getValues, formState } = useForm<RequirementFormValues>({
    defaultValues: defaultFormValues({ confidential: initialConfidential }),
    resolver: zodResolver(requirementSchema),
  })
  const values = useWatch({ control })
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    track('requirement_started', { mode })
  }, [mode])

  const step = steps[stepIndex]
  const isLast = stepIndex === steps.length - 1
  const canSubmit = isReadyToSubmit(values as RequirementFormValues)

  if (mutation.isSuccess) {
    return <Confirmation requirement={mutation.data} />
  }

  const goNext = async () => {
    if (await trigger(step.fields)) setStepIndex((i) => Math.min(i + 1, steps.length - 1))
  }

  const skip = () => {
    reset(clearStepValues(getValues(), step.id))
    if (!isLast) setStepIndex((i) => i + 1)
  }

  const submit = handleSubmit((data) =>
    mutation.mutate(data, {
      onSuccess: (req) =>
        track('requirement_completed', {
          requirement_id: req.id,
          confidential: req.confidential,
          essentials_count: req.essentials.length,
          mode,
        }),
    }),
  )

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (isLast) void submit()
        else void goNext()
      }}
      className="space-y-6"
    >
      <div>
        <p className="text-sm font-semibold text-slate">
          Paso {stepIndex + 1} de {steps.length}
        </p>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={stepIndex + 1}
          aria-label="Progreso del requerimiento"
          className="mt-1 h-2 overflow-hidden rounded-full bg-ink/10"
        >
          <div className={`h-full bg-forest ${PROGRESS_WIDTHS[steps.length][stepIndex]}`} />
        </div>
      </div>

      <h2 className="text-2xl font-bold text-forest">{step.title}</h2>
      <RequirementStepFields step={step} register={register} errors={formState.errors} type={values.type ?? ''} />

      {mutation.isError && (
        <p role="alert" className="text-red-700">
          No pudimos enviar tu requerimiento. Intenta de nuevo.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {stepIndex > 0 && (
          <button
            type="button"
            onClick={() => setStepIndex((i) => i - 1)}
            className={`${buttonBase} border border-ink/30 text-ink`}
          >
            Atrás
          </button>
        )}
        {step.skippable && (
          <button type="button" onClick={skip} className={`${buttonBase} border border-ink/30 text-ink`}>
            Todavía no lo sé
          </button>
        )}
        {!isLast && (
          <button type="submit" className={`${buttonBase} bg-forest text-paper`}>
            Siguiente
          </button>
        )}
        <button
          type="button"
          disabled={!canSubmit || mutation.isPending}
          onClick={() => void submit()}
          className={`${buttonBase} ${isLast ? 'bg-forest text-paper' : 'border border-forest text-forest'}`}
        >
          {mutation.isPending ? 'Enviando…' : 'Enviar requerimiento'}
        </button>
      </div>
      {!canSubmit && (
        <p className="text-sm text-slate">
          {values.consent === true
            ? 'Con tipo de propiedad, zona y superficie ya puedes enviar; lo demás queda por determinar.'
            : mode === 'rapida'
              ? 'Marca el permiso en el último paso para poder enviar.'
              : 'Marca el permiso en el paso de contacto para poder enviar.'}
        </p>
      )}
    </form>
  )
}
