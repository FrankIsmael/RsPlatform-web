import type { AxiosInstance } from 'axios'
import { http } from './http.ts'
import type { AssetType, AttributeKey, Requirement, RequirementInput, RequirementStatus, RequirementSummary } from './types.ts'
import { toOperation } from './operation.ts'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// El API exige una fecha: se manda el final de cada plazo; «más de 6 meses» se toma como un año.
const TIMELINE_MONTHS: Record<string, number> = {
  'Lo antes posible': 0,
  'En 1 a 3 meses': 3,
  'En 3 a 6 meses': 6,
  'En más de 6 meses': 12,
}

function toNeededBy(timeline: string | null, now: Date): string | undefined {
  if (timeline === null || !Object.hasOwn(TIMELINE_MONTHS, timeline)) return undefined
  const date = new Date(now)
  date.setUTCMonth(date.getUTCMonth() + TIMELINE_MONTHS[timeline])
  return date.toISOString().slice(0, 10)
}

// El API exige canal y valor juntos; WhatsApp y teléfono viajan como PHONE.
function toContact(contact: string): { contact_channel?: 'EMAIL' | 'PHONE'; contact_value?: string } {
  const value = contact.trim()
  if (value === '') return {}
  return { contact_channel: value.includes('@') ? 'EMAIL' : 'PHONE', contact_value: value }
}

// Los campos no respondidos se omiten: el API responde 400 a null.
export function toRequirementBody(input: RequirementInput, now: Date = new Date()): Record<string, unknown> {
  const body: Record<string, unknown> = {
    asset_type: input.type ?? undefined,
    operation: input.operation,
    zone: input.zone === null ? undefined : { label: input.zone },
    min_m2: input.minAreaM2,
    max_m2: input.maxAreaM2,
    budget_max: input.budget,
    musts: input.essentials,
    nice_to_have: input.desirables,
    needed_by: toNeededBy(input.timeline, now),
    ...toContact(input.contactChannel),
    status: 'CAPTURED',
  }
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v !== null && v !== undefined))
}

export type PendingRequirement = { id: string; token: string; confidential: boolean }
export type PendingRequirementRef = { current: PendingRequirement | null }

async function postRequirementDraft(consent: boolean, confidential: boolean, client: AxiosInstance): Promise<PendingRequirement> {
  // El alta solo registra el permiso y entrega la llave; los datos entran con el PATCH.
  const { data } = await client.post<unknown>('/requirements', { consent, confidential })
  const row = isRecord(data) ? data : {}
  const id = typeof row.id === 'string' ? row.id : ''
  const token = typeof row.edit_token === 'string' ? row.edit_token : ''
  if (!id || !token) throw new Error('El API no devolvió el requerimiento')
  return { id, token, confidential }
}

// `pending` lo guarda quien llama (el formulario), no el módulo: así no pasa entre sesiones ni usuarios.
export async function createRemoteRequirement(
  input: RequirementInput & { consent: boolean },
  client: AxiosInstance = http(),
  pending: PendingRequirementRef = { current: null },
): Promise<Requirement> {
  if (input.consent !== true) throw new Error('Falta el consentimiento')
  const { consent, ...fields } = input
  const earlier = pending.current
  const draft =
    earlier !== null && earlier.confidential === input.confidential ? earlier : await postRequirementDraft(consent, input.confidential, client)
  pending.current = draft
  const { id, token } = draft
  await client.patch(`/requirements/${encodeURIComponent(id)}`, toRequirementBody(fields), {
    headers: { 'x-requirement-token': token },
  })
  pending.current = null
  return {
    ...fields,
    essentials: [...input.essentials],
    desirables: [...input.desirables],
    id,
    createdAt: new Date().toISOString(),
  }
}

const ATTRIBUTE_KEY_VALUES: readonly string[] = ['CLEAR_HEIGHT_M', 'LOADING_DOCKS', 'POWER_KVA', 'PARKING_SPACES', 'ZONING', 'RAIL_ACCESS']

const attributeKeys = (v: unknown): AttributeKey[] =>
  Array.isArray(v) ? v.filter((k): k is AttributeKey => typeof k === 'string' && ATTRIBUTE_KEY_VALUES.includes(k)) : []

const numberOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

// El API guarda la zona como JSON `{ label }` (así la escribe toRequirementBody).
function zoneLabel(v: unknown): string | null {
  if (!isRecord(v) || typeof v.label !== 'string' || v.label === '') return null
  return v.label
}

export function fromRequirementView(row: Record<string, unknown>): RequirementSummary {
  return {
    id: typeof row.id === 'string' ? row.id : '',
    status: typeof row.status === 'string' ? (row.status as RequirementStatus) : 'DRAFT',
    type: typeof row.asset_type === 'string' ? (row.asset_type as AssetType) : null,
    operation: toOperation(row.operation),
    zone: zoneLabel(row.zone),
    minAreaM2: numberOrNull(row.min_m2),
    maxAreaM2: numberOrNull(row.max_m2),
    budget: numberOrNull(row.budget_max),
    essentials: attributeKeys(row.musts),
    desirables: attributeKeys(row.nice_to_have),
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
  }
}

const MAX_REQUIREMENT_PAGES = 50

// Sigue el cursor hasta agotar las páginas; el API solo devuelve los del usuario de la sesión.
export async function listMyRemoteRequirements(client: AxiosInstance = http()): Promise<RequirementSummary[]> {
  const items: RequirementSummary[] = []
  let cursor: string | null = null
  for (let pages = 1; ; pages++) {
    if (pages > MAX_REQUIREMENT_PAGES) throw new Error('La lista de requerimientos tiene demasiadas páginas')
    const response: { data: unknown } = await client.get<unknown>('/me/requirements', { params: cursor ? { cursor } : undefined })
    const page: Record<string, unknown> = isRecord(response.data) ? response.data : {}
    const rows: unknown[] = Array.isArray(page.items) ? page.items : []
    items.push(...rows.filter(isRecord).map(fromRequirementView))
    cursor = typeof page.next_cursor === 'string' ? page.next_cursor : null
    if (cursor === null) return items
  }
}
