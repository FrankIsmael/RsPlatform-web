import type { AxiosInstance } from 'axios'
import { http } from './http.ts'
import type { AssetType, Requirement, RequirementInput } from './types.ts'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const API_ASSET_TYPES: Record<AssetType, string> = {
  INDUSTRIAL_WAREHOUSE: 'INDUSTRIAL',
  RETAIL: 'COMMERCIAL',
  LAND: 'LAND',
  OFFICE: 'OFFICE',
}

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

// El API solo guarda el canal, no el correo ni el teléfono.
function toContactChannel(contact: string): 'EMAIL' | 'WHATSAPP' | undefined {
  if (contact === '') return undefined
  return contact.includes('@') ? 'EMAIL' : 'WHATSAPP'
}

// Los campos no respondidos se omiten: el API responde 400 a null.
export function toRequirementBody(input: RequirementInput, now: Date = new Date()): Record<string, unknown> {
  const body: Record<string, unknown> = {
    asset_type: input.type === null ? undefined : API_ASSET_TYPES[input.type],
    operation: input.operation,
    zone: input.zone === null ? undefined : { label: input.zone },
    min_m2: input.minAreaM2,
    max_m2: input.maxAreaM2,
    budget_max: input.budget,
    musts: input.essentials,
    nice_to_have: input.desirables,
    needed_by: toNeededBy(input.timeline, now),
    contact_channel: toContactChannel(input.contactChannel),
    status: 'CAPTURED',
  }
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v !== null && v !== undefined))
}

export async function createRemoteRequirement(
  input: RequirementInput & { consent: boolean },
  client: AxiosInstance = http(),
): Promise<Requirement> {
  if (input.consent !== true) throw new Error('Falta el consentimiento')
  const { consent, ...fields } = input
  // El alta solo registra el permiso y entrega la llave; los datos entran con el PATCH.
  const { data } = await client.post<unknown>('/requirements', { consent, confidential: input.confidential })
  const row = isRecord(data) ? data : {}
  const id = typeof row.id === 'string' ? row.id : ''
  const token = typeof row.edit_token === 'string' ? row.edit_token : ''
  if (!id || !token) throw new Error('El API no devolvió el requerimiento')
  await client.patch(`/requirements/${encodeURIComponent(id)}`, toRequirementBody(fields), {
    headers: { 'x-requirement-token': token },
  })
  return {
    ...fields,
    essentials: [...input.essentials],
    desirables: [...input.desirables],
    id,
    createdAt: new Date().toISOString(),
  }
}
