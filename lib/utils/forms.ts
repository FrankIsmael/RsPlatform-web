import { z } from 'zod'

const isEmail = (v: string) => z.email().safeParse(v).success
const isPhone = (v: string) => /^\+?[\d\s().-]{8,}$/.test(v) && v.replace(/\D/g, '').length >= 8

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre').max(100, 'El nombre no puede superar 100 caracteres').refine((v) => !/[<>]/.test(v), 'Quita las etiquetas HTML'),
  channel: z
    .string()
    .trim()
    .max(254, 'El medio de contacto no puede superar 254 caracteres')
    .min(1, 'Indica cómo contactarte')
    .refine((v) => (isEmail(v) && !/[<>]/.test(v)) || (isPhone(v) && !/[<>]/.test(v)), 'Escribe un correo o un teléfono válido'),
})

export type ContactValues = z.infer<typeof contactSchema>

// Campos de números opcionales del filtro; vacío significa «sin límite».
const optionalNumber = z.string().trim().refine((v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0), 'Escribe un número válido')

export const filterSchema = z
  .object({ zone: z.string().trim().default(''), corridor: z.string(), minAreaM2: optionalNumber, maxAreaM2: optionalNumber })
  .refine((v) => v.minAreaM2 === '' || v.maxAreaM2 === '' || Number(v.minAreaM2) <= Number(v.maxAreaM2), {
    message: 'El mínimo no puede ser mayor que el máximo',
    path: ['maxAreaM2'],
  })

export type FilterValues = z.infer<typeof filterSchema>

export const ERROR_REPORT_REASONS = ['WRONG_DATA', 'WRONG_PRICE', 'UNAVAILABLE', 'DUPLICATE', 'OTHER'] as const

export const ERROR_REPORT_REASON_LABELS: Record<(typeof ERROR_REPORT_REASONS)[number], string> = {
  WRONG_DATA: 'Datos incorrectos',
  WRONG_PRICE: 'Precio incorrecto',
  UNAVAILABLE: 'Ya no está disponible',
  DUPLICATE: 'Es una propiedad repetida',
  OTHER: 'Otro motivo',
}

// Los saltos de línea se permiten: el cliente de la API los compacta antes de enviar.
const HTML_OR_CONTROL = /[<>\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/

export const errorReportSchema = z.object({
  reason: z.enum(ERROR_REPORT_REASONS, { message: 'Elige un motivo' }),
  listingId: z.string(),
  message: z
    .string()
    .trim()
    .min(5, 'Describe qué está mal con al menos 5 caracteres')
    .max(1000, 'El mensaje no puede superar 1000 caracteres')
    .refine((v) => !HTML_OR_CONTROL.test(v), 'Quita las etiquetas HTML y caracteres no válidos'),
  reporterContact: z
    .string()
    .trim()
    .max(254, 'El correo no puede superar 254 caracteres')
    .refine((v) => v === '' || (isEmail(v) && !/[<>]/.test(v)), 'Escribe un correo válido'),
})

export type ErrorReportValues = z.infer<typeof errorReportSchema>

