import { ApiError } from '../api/http.ts'

export type AuthField = 'email' | 'password'
export interface AuthFormErrors {
  fields: Partial<Record<AuthField, string>>
  general?: string
}

const FIELD_MESSAGES: Record<'login' | 'register', Record<AuthField, string>> = {
  login: { email: 'Escribe un correo válido', password: 'Revisa tu contraseña' },
  register: { email: 'Escribe un correo válido', password: 'La contraseña debe tener al menos 8 caracteres' },
}

// En login, 400 y 401 dan el mismo mensaje: no se revela si el correo existe.
export function toAuthFormErrors(error: unknown, mode: 'login' | 'register'): AuthFormErrors {
  if (!(error instanceof ApiError)) return { fields: {}, general: 'Ocurrió un error inesperado. Intenta de nuevo.' }

  if (error.status === 401) return { fields: {}, general: 'Correo o contraseña incorrectos.' }

  if (error.status === 409) return { fields: { email: 'Ese correo ya tiene una cuenta. Inicia sesión.' } }

  if (error.status === 400) {
    if (mode === 'login') return { fields: {}, general: 'Correo o contraseña incorrectos.' }
    const fields: Partial<Record<AuthField, string>> = {}
    for (const name of error.fields) {
      if (name === 'email' || name === 'password') fields[name] = FIELD_MESSAGES[mode][name]
    }
    return Object.keys(fields).length > 0 ? { fields } : { fields: {}, general: 'Revisa los datos e intenta de nuevo.' }
  }

  return { fields: {}, general: error.message }
}
