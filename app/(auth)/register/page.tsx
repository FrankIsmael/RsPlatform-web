'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { TextField } from '@/components/ui/text-field'
import { toAuthFormErrors } from '@/lib/auth/auth-errors'
import { resolveAfterLogin } from '@/lib/auth/route-guard'
import { registerSchema, type RegisterValues } from '@/lib/auth/auth-schemas'
import { useRegister } from '@/lib/hooks/session'
import { zodResolver } from '@/lib/utils/zod-resolver'

export default function RegisterPage() {
  const router = useRouter()
  const { mutateAsync, isPending } = useRegister()
  const [general, setGeneral] = useState<string>()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { email: '', password: '', confirmPassword: '' } })

  async function onSubmit({ email, password }: RegisterValues) {
    setGeneral(undefined)
    try {
      const user = await mutateAsync({ email, password })
      router.push(resolveAfterLogin(new URLSearchParams(window.location.search).get('next'), user?.role ?? null))
    } catch (error) {
      const result = toAuthFormErrors(error, 'register')
      for (const [name, message] of Object.entries(result.fields)) setError(name as keyof RegisterValues, { message })
      setGeneral(result.general)
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="rounded-2xl border border-sand bg-paper p-8">
        <h1 className="mb-1 text-xl font-semibold text-forest">Crea tu cuenta</h1>
        <p className="mb-6 text-sm text-slate">Guarda tus requerimientos y recibe coincidencias con sus fuentes y fechas.</p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <TextField id="email" label="Correo electrónico" type="email" autoComplete="email" placeholder="tu@correo.com" error={errors.email?.message} {...register('email')} />
          <TextField id="password" label="Contraseña" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <TextField id="confirmPassword" label="Confirmar contraseña" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />

          {general && (
            <p role="alert" className="text-center text-sm text-red-700">
              {general}
            </p>
          )}

          <button type="submit" disabled={isPending} className="mt-1 w-full rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-forest-deep disabled:cursor-not-allowed disabled:opacity-50">
            {isPending ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </form>
      </div>

      <p className="mt-4 text-center text-sm text-slate">
        ¿Ya tienes cuenta?{' '}
        <Link href="/login" className="font-medium text-forest underline">
          Inicia sesión
        </Link>
      </p>
    </div>
  )
}
