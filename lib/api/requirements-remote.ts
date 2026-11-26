import type { AxiosInstance } from 'axios'
import { http } from './http.ts'
import type { Requirement, RequirementInput } from './types.ts'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// Los campos no respondidos se omiten: el API distingue «no enviado» de null.
export function toRequirementBody(input: RequirementInput & { consent: boolean }): Record<string, unknown> {
  const body: Record<string, unknown> = {
    consent: input.consent,
    confidential: input.confidential,
    asset_type: input.type,
    operation: input.operation,
    zone: input.zone === null ? undefined : { label: input.zone },
    min_m2: input.minAreaM2,
    max_m2: input.maxAreaM2,
    budget_max: input.budget,
    musts: input.essentials,
    nice_to_have: input.desirables,
    needed_by: input.timeline,
    contact_name: input.contactName || undefined,
    contact_channel: input.contactChannel || undefined,
  }
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v !== null && v !== undefined))
}

export async function createRemoteRequirement(
  input: RequirementInput & { consent: boolean },
  client: AxiosInstance = http(),
): Promise<Requirement> {
  if (!input.consent) throw new Error('Falta el consentimiento')
  const { data } = await client.post<unknown>('/requirements', toRequirementBody(input))
  const row = isRecord(data) ? data : {}
  const id = typeof row.id === 'string' ? row.id : ''
  if (!id) throw new Error('El API no devolvió el requerimiento')
  const createdAt = typeof row.created_at === 'string' ? row.created_at : new Date().toISOString()
  return {
    ...input,
    essentials: [...input.essentials],
    desirables: [...input.desirables],
    id,
    createdAt,
  }
}
