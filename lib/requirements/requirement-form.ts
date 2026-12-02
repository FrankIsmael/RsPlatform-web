import { z } from 'zod'
import { ASSET_TYPE_SPECS, ATTRIBUTE_LABELS, attributesForType } from '../asset-attributes.ts'
import type { AssetType, AttributeKey, Operation, RequirementInput, RequirementStatus } from '../api/types.ts'

export const ASSET_TYPE_OPTIONS: { value: AssetType; label: string }[] = [
  { value: 'INDUSTRIAL', label: 'Nave industrial o bodega' },
  { value: 'COMMERCIAL', label: 'Local comercial' },
  { value: 'LAND', label: 'Terreno' },
  { value: 'OFFICE', label: 'Oficina' },
]

export const OPERATION_OPTIONS: { value: Operation; label: string }[] = [
  { value: 'SALE', label: 'Comprar' },
  { value: 'RENT', label: 'Rentar' },
]

export const ATTRIBUTE_OPTIONS: { key: AttributeKey; label: string }[] = (Object.keys(ATTRIBUTE_LABELS) as AttributeKey[]).map((key) => ({
  key,
  label: ATTRIBUTE_LABELS[key],
}))

// Atributos que se piden para el tipo elegido, los obligatorios primero.
export function attributeOptionsFor(type: AssetType | ''): { key: AttributeKey; label: string; required: boolean }[] {
  const keys = attributesForType(type === '' ? null : type)
  const required = type === '' ? [] : ASSET_TYPE_SPECS[type].required
  return keys.map((key) => ({
    key,
    label: ATTRIBUTE_LABELS[key],
    required: required.includes(key),
  }))
}

export const TIMELINE_OPTIONS = [
  'Lo antes posible',
  'En 1 a 3 meses',
  'En 3 a 6 meses',
  'En más de 6 meses',
] as const

export type AttributePriority = 'ESSENTIAL' | 'DESIRABLE' | 'NONE'

export interface RequirementFormValues {
  type: AssetType | ''
  operation: 'SALE' | 'RENT' | ''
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
  { ...REQUIREMENT_STEPS[0], fields: ['type'] },
  REQUIREMENT_STEPS[1],
  REQUIREMENT_STEPS[2],
  { id: 'consent', title: 'Antes de enviar', fields: ['confidential', 'consent'], skippable: false },
]

export function stepsForMode(mode: RequirementMode): RequirementStep[] {
  return mode === 'rapida' ? QUICK_REQUIREMENT_STEPS : REQUIREMENT_STEPS
}

type QueryParams = Record<string, string | string[] | undefined>

// Solo el valor exacto «1» activa una opción: repetidos, «true» o «0» no cuentan.
export function parseRequirementParams(params: QueryParams): { mode: RequirementMode; confidential: boolean } {
  return {
    mode: params.modo === 'rapido' ? 'rapida' : 'completa',
    confidential: params.privado === '1',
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

// Topes y decimales que acepta el API.
const MAX_AREA_M2 = 10_000_000
const MAX_BUDGET = 999_999_999_999.99

const positiveNumber = (message: string, max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (Number.isFinite(Number(v)) && Number(v) > 0), message)
    .refine((v) => !(Number(v) > max), 'El número es demasiado grande')
    .refine((v) => v === '' || !Number.isFinite(Number(v)) || Number(Number(v).toFixed(2)) === Number(v), 'Usa máximo 2 decimales')

const MAX_CONTACT_LENGTH = 200

const plainText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .regex(/^[^<>\p{Cc}\p{Cs}]*$/u, 'No uses los signos < > ni caracteres especiales de control')

const priority = z.enum(['ESSENTIAL', 'DESIRABLE', 'NONE'])

export const requirementSchema = z
  .object({
    type: z.enum(['INDUSTRIAL', 'COMMERCIAL', 'LAND', 'OFFICE', '']),
    operation: z.enum(['SALE', 'RENT', '']),
    zone: plainText(80),
    minArea: positiveNumber('Escribe una superficie mayor a 0', MAX_AREA_M2),
    maxArea: positiveNumber('Escribe una superficie mayor a 0', MAX_AREA_M2),
    budget: positiveNumber('Escribe un presupuesto mayor a 0', MAX_BUDGET),
    attributes: z.object(Object.fromEntries(ATTRIBUTE_KEYS.map((k) => [k, priority])) as Record<AttributeKey, typeof priority>),
    timeline: z.string(),
    contactName: plainText(120),
    contactChannel: z
      .string()
      .trim()
      .max(MAX_CONTACT_LENGTH, `Máximo ${MAX_CONTACT_LENGTH} caracteres`)
      .refine(isValidContactChannel, 'Escribe un correo o un teléfono válido'),
    confidential: z.boolean(),
    consent: z.boolean().refine((v) => v, 'Necesitamos tu permiso para guardar tu requerimiento'),
  })
  .superRefine((v, ctx) => {
    if (v.minArea !== '' && v.maxArea !== '' && Number(v.minArea) > Number(v.maxArea)) {
      ctx.addIssue({ code: 'custom', path: ['maxArea'], message: 'La superficie máxima debe ser mayor o igual a la mínima' })
    }
  })

// Un correo que el API rechace deja el alta a medias: además del formato se exigen sus límites de longitud y guiones.
function isValidEmail(value: string): boolean {
  if (!z.email().safeParse(value).success) return false
  const [local, domain] = value.split('@')
  return local.length <= 64 && domain.split('.').every((label) => label.length <= 63 && !label.endsWith('-'))
}

export function isValidContactChannel(value: string): boolean {
  const v = value.trim()
  if (v === '') return true
  if (v.length > MAX_CONTACT_LENGTH) return false
  if (v.includes('@')) return isValidEmail(v)
  // Misma forma que valida el API: «+» solo al inicio y hasta 20 caracteres después.
  if (!/^\+?[0-9 ()-]{7,20}$/.test(v)) return false
  return /^\d{8,15}$/.test(v.replace(/\D/g, ''))
}

// Tipo, zona y superficie bastan para enviar; el resto queda por determinar.
export function isReadyToSubmit(values: RequirementFormValues): boolean {
  if (!requirementSchema.safeParse(values).success) return false
  return values.type !== '' && values.zone.trim() !== '' && (values.minArea.trim() !== '' || values.maxArea.trim() !== '')
}

const toNumberOrNull = (v: string): number | null => (v.trim() === '' ? null : Number(v))
const toTextOrNull = (v: string): string | null => (v.trim() === '' ? null : v.trim())

export function toRequirementInput(values: RequirementFormValues): RequirementSubmission {
  const applicable = attributesForType(values.type === '' ? null : values.type)
  const keysWith = (p: AttributePriority) => ATTRIBUTE_KEYS.filter((k) => applicable.includes(k) && values.attributes[k] === p)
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
  if (totalRequired === 0) return 'Sin criterios obligatorios para comparar'
  return `Cumple ${confirmedCount} de ${totalRequired} criterios obligatorios`
}

export const REQUIREMENT_STATUS_LABELS: Record<RequirementStatus, string> = {
  DRAFT: 'Borrador',
  CAPTURED: 'Recibido',
  QUALIFYING: 'En revisión',
  ACTIVE: 'Buscando propiedades',
  MATCHED: 'Con coincidencias',
  VISITS_NEGOTIATION: 'Visitas en curso',
  CLOSED: 'Cerrado',
  CANCELLED: 'Cancelado',
}
