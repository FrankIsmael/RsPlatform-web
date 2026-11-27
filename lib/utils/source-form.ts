import { z } from 'zod'
import type { SourceQueueItem, SourceStatus, UserRole, UserSearchResult } from '../api/types.ts'

export const SOURCE_CHANNELS = ['API_FEED', 'PARTNER', 'DIRECT_SUBMISSION', 'ASSISTED_IMPORT', 'OPEN_DATA', 'CRAWLER'] as const

export const SOURCE_CHANNEL_LABELS: Record<(typeof SOURCE_CHANNELS)[number], string> = {
  API_FEED: 'API o feed XML/CSV',
  PARTNER: 'Alianza con portal, CRM o red',
  DIRECT_SUBMISSION: 'Envío directo de broker o propietario',
  ASSISTED_IMPORT: 'Importación asistida',
  OPEN_DATA: 'Datos abiertos',
  CRAWLER: 'Araña (solo donde esté permitido)',
}

const optionalText = z.string().trim()

// El API valida con IsUrl: exige un dominio con punto y no admite espacios.
function isPublicUrl(value: string): boolean {
  if (/\s/.test(value) || !/^https?:\/\//i.test(value)) return false
  try {
    return /\.[^.]{2,}$/.test(new URL(value).hostname)
  } catch {
    return false
  }
}

export const sourceSchema = z.object({
  name: z.string().trim().min(2, 'Escribe el nombre de la fuente (mínimo 2 caracteres).'),
  channel: z.enum(SOURCE_CHANNELS, { error: 'Elige el canal.' }),
  contact: optionalText,
  integrationType: optionalText,
  termsUrl: optionalText.refine((v) => v === '' || isPublicUrl(v), 'Escribe un enlace completo, con http:// o https://.'),
  robotsStatus: optionalText,
  allowedPaths: optionalText,
  frequency: optionalText,
  rateLimits: optionalText,
  allowedFields: optionalText,
  allowedMedia: z.boolean(),
  withdrawalProcess: optionalText,
  notes: optionalText,
})

export type SourceFormValues = z.infer<typeof sourceSchema>

export const EMPTY_SOURCE_FORM = {
  name: '', channel: undefined, contact: '', integrationType: '', termsUrl: '', robotsStatus: '', allowedPaths: '',
  frequency: '', rateLimits: '', allowedFields: '', allowedMedia: false, withdrawalProcess: '', notes: '',
} satisfies Omit<SourceFormValues, 'channel'> & { channel: undefined }

// Nombre del campo en el API → campo del formulario, para pintar los 400 junto a su campo.
export const SOURCE_FIELD_BY_API_NAME: Record<string, keyof SourceFormValues> = {
  name: 'name', channel: 'channel', contact: 'contact', integration_type: 'integrationType', terms_url: 'termsUrl',
  robots_status: 'robotsStatus', allowed_paths: 'allowedPaths', frequency: 'frequency', rate_limits: 'rateLimits',
  allowed_fields: 'allowedFields', allowed_media: 'allowedMedia', withdrawal_process: 'withdrawalProcess', notes: 'notes',
}

const toList = (value: string, separator: RegExp): string[] => value.split(separator).map((v) => v.trim()).filter(Boolean)

// Lo que queda vacío no se envía: el API lo guarda como no proporcionado.
export function toSourcePayload(values: SourceFormValues, ownerId?: string): Record<string, string | boolean | string[]> {
  const entries: [string, string | boolean | string[] | undefined][] = [
    ['name', values.name],
    ['channel', values.channel],
    ['contact', values.contact],
    ['integration_type', values.integrationType],
    ['terms_url', values.termsUrl],
    ['robots_status', values.robotsStatus],
    ['allowed_paths', toList(values.allowedPaths, /\n/)],
    ['frequency', values.frequency],
    ['rate_limits', values.rateLimits],
    ['allowed_fields', toList(values.allowedFields, /[\n,]/)],
    ['allowed_media', values.allowedMedia],
    ['withdrawal_process', values.withdrawalProcess],
    ['notes', values.notes],
    ['owner_id', ownerId],
  ]
  return Object.fromEntries(
    entries.filter((e): e is [string, string | boolean | string[]] => e[1] !== undefined && e[1] !== '' && !(Array.isArray(e[1]) && e[1].length === 0)),
  )
}

// GET /users?email= es solo ADMIN.
export const canAssignOwner = (role: UserRole | undefined): boolean => role === 'ADMIN'

export const isEligibleOwner = (user: UserSearchResult): boolean => user.role === 'BROKER' || user.role === 'OWNER'

export const OWNER_ADMIN_ONLY_MESSAGE = 'Solo un ADMIN puede buscar usuarios y asignar dueño. Pide a un ADMIN que lo asigne.'

// Cuentan todos los estados: el API considera cualquier fuente del dueño al importar desde /panel.
export function ownerConflictWarning(sources: SourceQueueItem[], userId: string, sourceId?: string): string | null {
  const others = sources.filter((s) => s.ownerId === userId && s.id !== sourceId)
  if (others.length === 0) return null
  const names = others.map((s) => `«${s.name}»`).join(', ')
  return `Este usuario ya tiene ${others.length === 1 ? 'una fuente' : `${others.length} fuentes`} (${names}). Con más de una, la importación desde /panel deja de funcionar.`
}

// Campos de texto libre que el API no restringe: se sugieren valores ya usados, nunca se fuerza una lista.
export const SUGGESTABLE_FIELDS = ['integrationType', 'robotsStatus', 'frequency', 'rateLimits'] as const
export type SuggestableField = (typeof SUGGESTABLE_FIELDS)[number]

export function sourceSuggestions(sources: SourceQueueItem[], field: SuggestableField): string[] {
  const values = new Set(sources.map((s) => s.terms[field]).filter((v): v is string => v !== null))
  return [...values].sort((a, b) => a.localeCompare(b, 'es'))
}

// Solo términos de uso: contacto y notas son de una fuente concreta y no se copian.
export function termsToCopy(source: SourceQueueItem): Partial<SourceFormValues> {
  const { terms } = source
  return {
    termsUrl: source.url,
    integrationType: terms.integrationType ?? '',
    robotsStatus: terms.robotsStatus ?? '',
    allowedPaths: terms.allowedPaths.join('\n'),
    frequency: terms.frequency ?? '',
    rateLimits: terms.rateLimits ?? '',
    allowedFields: terms.allowedFields.join('\n'),
    allowedMedia: terms.allowedMedia,
    withdrawalProcess: terms.withdrawalProcess ?? '',
  }
}

export interface NoteDraft {
  status: SourceStatus
  text: string
}

// La nota es el motivo de una transición desde el estado en que se escribió: si la fuente cambió, ya no aplica.
export const noteFor = (draft: NoteDraft | undefined, status: SourceStatus): string =>
  draft?.status === status ? draft.text : ''

// Una decisión guardada consume su nota: no debe reaparecer cuando la fuente vuelva a ese estado.
export function withoutNote(drafts: Record<string, NoteDraft>, sourceId: string): Record<string, NoteDraft> {
  return Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== sourceId))
}
