import { z } from 'zod'
import type { AssetType, AttributeKey, Operation, RequirementInput } from '../api/types.ts'

export const ASSET_TYPE_OPTIONS: { value: AssetType; label: string }[] = [
  { value: 'INDUSTRIAL_WAREHOUSE', label: 'Nave industrial o bodega' },
  { value: 'RETAIL', label: 'Local comercial' },
  { value: 'LAND', label: 'Terreno' },
  { value: 'OFFICE', label: 'Oficina' },
]

export const OPERATION_OPTIONS: { value: Operation; label: string }[] = [
  { value: 'SALE', label: 'Comprar' },
  { value: 'RENT', label: 'Rentar' },
]

export const ATTRIBUTE_OPTIONS: { key: AttributeKey; label: string }[] = [
  { key: 'CLEAR_HEIGHT_M', label: 'Altura libre' },
  { key: 'LOADING_DOCKS', label: 'Andenes' },
  { key: 'POWER_KVA', label: 'Potencia eléctrica' },
  { key: 'PARKING_SPACES', label: 'Estacionamientos' },
  { key: 'ZONING', label: 'Uso de suelo' },
  { key: 'RAIL_ACCESS', label: 'Acceso a ferrocarril' },
]

export const TIMELINE_OPTIONS = [
  'Lo antes posible',
  'En 1 a 3 meses',
  'En 3 a 6 meses',
  'En más de 6 meses',
] as const

export type AttributePriority = 'ESSENTIAL' | 'DESIRABLE' | 'NONE'

export interface RequirementFormValues {
  type: AssetType | ''
  operation: Operation | ''
  zone: string
  minArea: string
  maxArea: string
  budget: string
  attributes: Record<AttributeKey, AttributePriority>
  timeline: string
  contactName: string
  contactChannel: string
  confidential: boolean
  consent: boolean
}

export type RequirementMode = 'completa' | 'rapida'

export type RequirementSubmission = RequirementInput & { consent: boolean }

export type RequirementStepId =
  | 'type'
  | 'zone'
  | 'area'
  | 'budget'
  | 'attributes'
  | 'timeline'
  | 'contact'
  | 'privacy'
  | 'consent'

export interface RequirementStep {
  id: RequirementStepId
  title: string
  fields: (keyof RequirementFormValues)[]
  // El contacto es el único paso donde no se ofrece «Todavía no lo sé».
  skippable: boolean
}

export const REQUIREMENT_STEPS: RequirementStep[] = [
  { id: 'type', title: '¿Qué tipo de propiedad buscas?', fields: ['type', 'operation'], skippable: true },
  { id: 'zone', title: '¿En qué zona la necesitas?', fields: ['zone'], skippable: true },
  { id: 'area', title: '¿Qué superficie necesitas?', fields: ['minArea', 'maxArea'], skippable: true },
  { id: 'budget', title: '¿Cuál es tu presupuesto?', fields: ['budget'], skippable: true },
  { id: 'attributes', title: '¿Qué es esencial y qué es deseable?', fields: ['attributes'], skippable: true },
  { id: 'timeline', title: '¿Para cuándo la necesitas?', fields: ['timeline'], skippable: true },
  { id: 'contact', title: '¿Cómo te contactamos?', fields: ['contactName', 'contactChannel', 'consent'], skippable: false },
  { id: 'privacy', title: '¿Quieres que tu requerimiento sea confidencial?', fields: ['confidential'], skippable: true },
]

// Modo rápido: solo tipo, zona y superficie; el último paso junta privacidad y permiso.
export const QUICK_REQUIREMENT_STEPS: RequirementStep[] = [
  REQUIREMENT_STEPS[0],
  REQUIREMENT_STEPS[1],
  REQUIREMENT_STEPS[2],
  { id: 'consent', title: 'Antes de enviar', fields: ['consent'], skippable: false },
]

export function stepsForMode(mode: RequirementMode): RequirementStep[] {
  return mode === 'rapida' ? QUICK_REQUIREMENT_STEPS : REQUIREMENT_STEPS
}

type QueryParams = Record<string, string | string[] | undefined>

// Solo el valor exacto «1» activa una opción: repetidos, «true» o «0» no cuentan.
// El modo rápido no tiene casilla de privacidad, así que siempre queda confidencial.
export function parseRequirementParams(params: QueryParams): { mode: RequirementMode; confidential: boolean } {
  const mode: RequirementMode = params.modo === 'rapido' ? 'rapida' : 'completa'
  return {
    mode,
    confidential: mode === 'rapida' || params.privado === '1',
  }
}

const ATTRIBUTE_KEYS = ATTRIBUTE_OPTIONS.map((a) => a.key)

export function emptyAttributes(): Record<AttributeKey, AttributePriority> {
  return Object.fromEntries(ATTRIBUTE_KEYS.map((k) => [k, 'NONE'])) as Record<AttributeKey, AttributePriority>
}

export function defaultFormValues(options: { confidential?: boolean } = {}): RequirementFormValues {
  return {
    type: '',
    operation: '',
    zone: '',
    minArea: '',
    maxArea: '',
    budget: '',
    attributes: emptyAttributes(),
    timeline: '',
    contactName: '',
    contactChannel: '',
    confidential: options.confidential ?? false,
    consent: false,
  }
}

const positiveNumber = (message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (Number.isFinite(Number(v)) && Number(v) > 0), message)

const priority = z.enum(['ESSENTIAL', 'DESIRABLE', 'NONE'])

export const requirementSchema = z
  .object({
    type: z.enum(['INDUSTRIAL_WAREHOUSE', 'RETAIL', 'LAND', 'OFFICE', '']),
    operation: z.enum(['SALE', 'RENT', '']),
    zone: z.string().trim().max(80, 'Máximo 80 caracteres'),
    minArea: positiveNumber('Escribe una superficie mayor a 0'),
    maxArea: positiveNumber('Escribe una superficie mayor a 0'),
    budget: positiveNumber('Escribe un presupuesto mayor a 0'),
    attributes: z.object(Object.fromEntries(ATTRIBUTE_KEYS.map((k) => [k, priority])) as Record<AttributeKey, typeof priority>),
    timeline: z.string(),
    contactName: z.string().trim().max(120, 'Máximo 120 caracteres'),
    contactChannel: z
      .string()
      .trim()
      .max(254, 'Máximo 254 caracteres')
      .refine(isValidContactChannel, 'Escribe un correo o un teléfono válido'),
    confidential: z.boolean(),
    consent: z.boolean().refine((v) => v, 'Necesitamos tu permiso para guardar tu requerimiento'),
  })
  .superRefine((v, ctx) => {
    if (v.minArea !== '' && v.maxArea !== '' && Number(v.minArea) > Number(v.maxArea)) {
      ctx.addIssue({ code: 'custom', path: ['maxArea'], message: 'La superficie máxima debe ser mayor o igual a la mínima' })
    }
  })

export function isValidContactChannel(value: string): boolean {
  const v = value.trim()
  if (v === '') return true
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return true
  const digits = v.replace(/[\s()+-]/g, '')
  return /^\d{8,15}$/.test(digits)
}

// Tipo, zona y superficie bastan para enviar; el resto queda por determinar.
export function isReadyToSubmit(values: RequirementFormValues): boolean {
  if (!requirementSchema.safeParse(values).success) return false
  return values.type !== '' && values.zone.trim() !== '' && (values.minArea.trim() !== '' || values.maxArea.trim() !== '')
}

const toNumberOrNull = (v: string): number | null => (v.trim() === '' ? null : Number(v))
const toTextOrNull = (v: string): string | null => (v.trim() === '' ? null : v.trim())

export function toRequirementInput(values: RequirementFormValues): RequirementSubmission {
  const keysWith = (p: AttributePriority) => ATTRIBUTE_KEYS.filter((k) => values.attributes[k] === p)
  return {
    consent: values.consent,
    type: values.type === '' ? null : values.type,
    operation: values.operation === '' ? null : values.operation,
    zone: toTextOrNull(values.zone),
    minAreaM2: toNumberOrNull(values.minArea),
    maxAreaM2: toNumberOrNull(values.maxArea),
    budget: toNumberOrNull(values.budget),
    essentials: keysWith('ESSENTIAL'),
    desirables: keysWith('DESIRABLE'),
    timeline: toTextOrNull(values.timeline),
    contactName: values.contactName.trim(),
    contactChannel: values.contactChannel.trim(),
    confidential: values.confidential,
  }
}

// Campos de un paso que se vacían al responder «Todavía no lo sé».
export function clearStepValues(values: RequirementFormValues, stepId: RequirementStepId): RequirementFormValues {
  const blank = defaultFormValues()
  const step = REQUIREMENT_STEPS.find((s) => s.id === stepId)
  if (!step) return values
  const next = { ...values }
  for (const field of step.fields) (next as Record<string, unknown>)[field] = blank[field]
  // Omitir la privacidad nunca deja el requerimiento público.
  if (stepId === 'privacy') next.confidential = true
  return next
}

export function matchSummary(confirmedCount: number, totalRequired: number): string {
  return `Cumple ${confirmedCount} de ${totalRequired} criterios obligatorios`
}
