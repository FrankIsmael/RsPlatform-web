'use client'

import { useForm } from 'react-hook-form'
import { useCreateLead } from '@/lib/hooks/leads'
import { contactSchema, type ContactValues } from '@/lib/utils/forms'
import { LEAD_CONFIRMATION } from '@/lib/utils/lead-confirmation'
import { zodResolver } from '@/lib/utils/zod-resolver'

const input = 'mt-1 w-full rounded-md border border-ink/15 bg-paper px-3 py-2.5 text-base text-ink focus:border-forest focus:outline-none'

export default function ContactForm({ assetId, listingId, listingVersion, action = 'CONTACT' }: { assetId: string; listingId: string; listingVersion?: number; action?: 'CONTACT' | 'VISIT' }) {
  const { register, handleSubmit, formState: { errors } } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', channel: '' },
  })
  const { mutate, isPending, isError, isSuccess } = useCreateLead()

  if (isSuccess) {
    return (
      <p role="status" className="rounded-lg bg-ivory p-4 text-ink">
        {LEAD_CONFIRMATION[action]}
      </p>
    )
  }

  return (
    <form
      onSubmit={handleSubmit((v) => mutate({ name: v.name, channel: v.channel, assetId, listingId, action, listingVersion }))}
      noValidate
      className="space-y-3"
    >
      <p className="text-sm text-slate">
        Pedimos tu nombre y un medio de contacto solo para que quien publica esta propiedad pueda responderte. No necesitas cuenta.
      </p>
      <label className="block text-sm text-ink">
        Nombre
        <input {...register('name')} autoComplete="name" aria-invalid={!!errors.name} className={input} />
        {errors.name && <span role="alert" className="mt-1 block text-sm text-red-800">{errors.name.message}</span>}
      </label>
      <label className="block text-sm text-ink">
        Correo o teléfono
        <input {...register('channel')} autoComplete="email" aria-invalid={!!errors.channel} className={input} />
        {errors.channel && <span role="alert" className="mt-1 block text-sm text-red-800">{errors.channel.message}</span>}
      </label>
      {isError && <p role="alert" className="text-sm text-red-800">No pudimos enviar tu solicitud. Intenta de nuevo.</p>}
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep disabled:opacity-60"
      >
        {isPending ? 'Enviando…' : action === 'VISIT' ? 'Solicitar visita' : 'Enviar solicitud de contacto'}
      </button>
    </form>
  )
}
