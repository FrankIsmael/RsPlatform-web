'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { register } from '@/lib/api/auth.api'

interface FormState {
  email: string
  password: string
  confirmPassword: string
}

interface FormErrors {
  email?: string
  password?: string
  confirmPassword?: string
  general?: string
}

export default function RegisterPage() {
  const router = useRouter()

  const [form, setForm] = useState<FormState>({ email: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState<FormErrors>({})
  const [loading, setLoading] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  function validate(): FormErrors {
    const next: FormErrors = {}
    if (!form.email.trim()) next.email = 'El correo es obligatorio'
    if (!form.password) next.password = 'La contraseña es obligatoria'
    if (!form.confirmPassword) {
      next.confirmPassword = 'Confirma tu contraseña'
    } else if (form.password && form.confirmPassword !== form.password) {
      next.confirmPassword = 'Las contraseñas no coinciden'
    }
    return next
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validation = validate()
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }
    setErrors({})
    setLoading(true)
    try {
      await register({ email: form.email, password: form.password })
      router.push('/dashboard')
    } catch {
      setErrors({ general: 'No se pudo crear la cuenta. Inténtalo de nuevo.' })
    } finally {
      setLoading(false)
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (errors[name as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }))
    }
  }

  if (!mounted) return null

  return (
    <div className="w-full max-w-sm">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8">
        <h1 className="text-xl font-semibold text-white mb-1">Crea tu cuenta</h1>
        <p className="text-sm text-zinc-400 mb-6">Únete a Inmobiliaria y empieza a ganar comisiones</p>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-zinc-300 mb-1">
              Correo electrónico
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              placeholder="tu@correo.com"
              className={`w-full rounded-lg bg-zinc-800 border px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none transition-colors focus:border-emerald-500 ${
                errors.email ? 'border-red-500' : 'border-zinc-700'
              }`}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-400">{errors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-zinc-300 mb-1">
              Contraseña
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              className={`w-full rounded-lg bg-zinc-800 border px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none transition-colors focus:border-emerald-500 ${
                errors.password ? 'border-red-500' : 'border-zinc-700'
              }`}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-400">{errors.password}</p>
            )}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-zinc-300 mb-1">
              Confirmar contraseña
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="••••••••"
              className={`w-full rounded-lg bg-zinc-800 border px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none transition-colors focus:border-emerald-500 ${
                errors.confirmPassword ? 'border-red-500' : 'border-zinc-700'
              }`}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-red-400">{errors.confirmPassword}</p>
            )}
          </div>

          {errors.general && (
            <p className="text-sm text-red-400 text-center">{errors.general}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </form>
      </div>

      <p className="mt-4 text-center text-sm text-zinc-500">
        ¿Ya tienes cuenta?{' '}
        <Link href="/login" className="text-emerald-500 hover:text-emerald-400 transition-colors">
          Inicia sesión
        </Link>
      </p>
    </div>
  )
}
