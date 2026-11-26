'use client'

import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import {
  ASSET_TYPE_OPTIONS,
  ATTRIBUTE_OPTIONS,
  OPERATION_OPTIONS,
  TIMELINE_OPTIONS,
  type RequirementFormValues,
  type RequirementStepId,
} from '@/lib/requirements/requirement-form'

interface StepProps {
  register: UseFormRegister<RequirementFormValues>
  errors: FieldErrors<RequirementFormValues>
}

const inputClass =
  'w-full rounded-lg border border-ink/30 bg-paper px-3 py-2.5 text-base text-ink placeholder:text-slate focus:border-forest'

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1 text-sm text-red-700">
      {message}
    </p>
  )
}

function TextField({
  name,
  label,
  register,
  errors,
  hint,
  type = 'text',
  inputMode,
  placeholder,
}: StepProps & {
  name: 'zone' | 'minArea' | 'maxArea' | 'budget' | 'contactName' | 'contactChannel'
  label: string
  hint?: string
  type?: string
  inputMode?: 'numeric' | 'decimal' | 'tel' | 'email' | 'text'
  placeholder?: string
}) {
  const error = errors[name]?.message
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-semibold text-ink">
        {label}
      </label>
      <input
        id={name}
        type={type}
        inputMode={inputMode}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        className={inputClass}
        {...register(name)}
      />
      {hint && !error && (
        <p id={`${name}-hint`} className="mt-1 text-sm text-slate">
          {hint}
        </p>
      )}
      <FieldError id={`${name}-error`} message={error} />
    </div>
  )
}

function RadioCards({
  name,
  options,
  register,
  legend,
}: {
  name: 'type' | 'operation' | 'timeline'
  options: { value: string; label: string }[]
  register: UseFormRegister<RequirementFormValues>
  legend: string
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-ink/30 bg-paper px-3 py-3 has-[:checked]:border-forest has-[:checked]:ring-2 has-[:checked]:ring-forest"
          >
            <input type="radio" value={o.value} className="h-4 w-4 accent-forest" {...register(name)} />
            <span className="text-base">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function RequirementStepFields({ stepId, register, errors }: StepProps & { stepId: RequirementStepId }) {
  switch (stepId) {
    case 'type':
      return (
        <div className="space-y-6">
          <RadioCards name="type" legend="Tipo de propiedad" options={ASSET_TYPE_OPTIONS} register={register} />
          <RadioCards name="operation" legend="Operación" options={OPERATION_OPTIONS} register={register} />
        </div>
      )
    case 'zone':
      return (
        <TextField
          name="zone"
          label="Zona o corredor"
          hint="Por ejemplo: Cuautitlán Izcalli, Lerma o Corredor Norte."
          placeholder="Escribe una zona"
          register={register}
          errors={errors}
        />
      )
    case 'area':
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="minArea" label="Mínima (m²)" inputMode="decimal" register={register} errors={errors} />
          <TextField name="maxArea" label="Máxima (m²)" inputMode="decimal" register={register} errors={errors} />
          <p className="text-sm text-slate sm:col-span-2">Basta con una de las dos.</p>
        </div>
      )
    case 'budget':
      return (
        <TextField
          name="budget"
          label="Presupuesto máximo (MXN)"
          inputMode="decimal"
          hint="Precio total de la publicación. Lo usamos solo para comparar."
          register={register}
          errors={errors}
        />
      )
    case 'attributes':
      return (
        <div className="space-y-3">
          <p className="text-sm text-slate">
            Los esenciales cuentan como criterios obligatorios al comparar. Los deseables no descartan una propiedad.
          </p>
          {ATTRIBUTE_OPTIONS.map((a) => (
            <fieldset key={a.key} className="rounded-lg border border-ink/20 bg-paper p-3">
              <legend className="px-1 text-sm font-semibold">{a.label}</legend>
              <div className="flex flex-wrap gap-4">
                {(
                  [
                    ['ESSENTIAL', 'Esencial'],
                    ['DESIRABLE', 'Deseable'],
                    ['NONE', 'No importa'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2 text-base">
                    <input type="radio" value={value} className="h-4 w-4 accent-forest" {...register(`attributes.${a.key}`)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      )
    case 'timeline':
      return (
        <RadioCards
          name="timeline"
          legend="Plazo"
          options={TIMELINE_OPTIONS.map((t) => ({ value: t, label: t }))}
          register={register}
        />
      )
    case 'contact':
      return (
        <div className="space-y-4">
          <p className="rounded-lg bg-sand/30 p-3 text-sm text-ink">
            Pedimos tu nombre y un medio de contacto para que, cuando alguien confirme que una propiedad coincide, pueda
            responderte. No se publican y no los necesitas para ver coincidencias.
          </p>
          <TextField name="contactName" label="Nombre" register={register} errors={errors} />
          <TextField
            name="contactChannel"
            label="Correo o teléfono"
            inputMode="text"
            register={register}
            errors={errors}
          />
          <ConsentField register={register} errors={errors} />
        </div>
      )
    case 'consent':
      return (
        <div className="space-y-4">
          <p className="rounded-lg bg-sand/30 p-3 text-sm text-ink">
            Tu requerimiento no aparece en listados públicos; tu nombre y contacto solo se comparten con quien confirme una coincidencia.
          </p>
          <ConsentField register={register} errors={errors} />
        </div>
      )
    case 'privacy':
      return <PrivacyField register={register} />
    default:
      return null
  }
}

function ConsentField({ register, errors }: StepProps) {
  const error = errors.consent?.message
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-ink/30 bg-paper p-4">
        <input
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'consent-error' : undefined}
          className="mt-1 h-5 w-5 accent-forest"
          {...register('consent')}
        />
        <span className="text-base">
          Acepto que guardemos mi requerimiento y compartamos mi nombre y contacto con quien confirme una coincidencia.
        </span>
      </label>
      <FieldError id="consent-error" message={error} />
    </div>
  )
}

function PrivacyField({ register }: Pick<StepProps, 'register'>) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-ink/30 bg-paper p-4">
      <input type="checkbox" className="mt-1 h-5 w-5 accent-forest" {...register('confidential')} />
      <span>
        <span className="block text-base font-semibold">Mantener mi requerimiento confidencial</span>
        <span className="block text-sm text-slate">
          Recomendado. Tu requerimiento no aparece en ningún listado público, esté o no marcada esta opción.
        </span>
      </span>
    </label>
  )
}
