import { z } from 'zod'

const isEmail = (v: string) => z.email().safeParse(v).success
const isPhone = (v: string) => /^\+?[\d\s().-]{8,}$/.test(v) && v.replace(/\D/g, '').length >= 8

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre'),
  channel: z
    .string()
    .trim()
    .min(1, 'Indica cómo contactarte')
    .refine((v) => isEmail(v) || isPhone(v), 'Escribe un correo o un teléfono válido'),
})

export type ContactValues = z.infer<typeof contactSchema>

// Campos de números opcionales del filtro; vacío significa «sin límite».
const optionalNumber = z.string().trim().refine((v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0), 'Escribe un número válido')

export const filterSchema = z
  .object({ corridor: z.string(), minAreaM2: optionalNumber, maxAreaM2: optionalNumber })
  .refine((v) => v.minAreaM2 === '' || v.maxAreaM2 === '' || Number(v.minAreaM2) <= Number(v.maxAreaM2), {
    message: 'El mínimo no puede ser mayor que el máximo',
    path: ['maxAreaM2'],
  })

export type FilterValues = z.infer<typeof filterSchema>

export const csvImportSchema = z.object({
  csv: z.string().trim().min(1, 'Pega el CSV o carga el de ejemplo').max(200_000, 'El archivo pasa de 200 KB'),
})

export type CsvImportValues = z.infer<typeof csvImportSchema>
