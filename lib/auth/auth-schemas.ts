import { z } from 'zod'

// El DTO del API no fija máximos; estos topes evitan cuerpos enormes (RFC 5321: 254) y coinciden con el mínimo de 8 del API.
export const EMAIL_MAX = 254
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

const email = z
  .string()
  .trim()
  .min(1, 'Escribe tu correo')
  .max(EMAIL_MAX, `El correo no puede superar ${EMAIL_MAX} caracteres`)
  .pipe(z.email('Escribe un correo válido'))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Escribe tu contraseña').max(PASSWORD_MAX, `La contraseña no puede superar ${PASSWORD_MAX} caracteres`),
})

export const registerSchema = z
  .object({
    email,
    password: z
      .string()
      .min(PASSWORD_MIN, `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`)
      .max(PASSWORD_MAX, `La contraseña no puede superar ${PASSWORD_MAX} caracteres`),
    confirmPassword: z.string().min(1, 'Confirma tu contraseña'),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Las contraseñas no coinciden' })

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>
