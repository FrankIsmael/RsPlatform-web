import { getAssets } from '../api/inventory.api.ts'
import { createRemoteRequirement } from '../api/requirements-remote.ts'
import type { Match, Requirement } from '../api/types.ts'
import { matchRequirement } from './match.ts'
import type { RequirementSubmission } from './requirement-form.ts'

// Sin NEXT_PUBLIC_DATA_SOURCE=api los requerimientos viven en memoria y se cruzan con el catálogo real.
const requirements = new Map<string, Requirement>()
// El API solo calcula coincidencias para operadores: las de quien envía se calculan aquí.
const sent = new Map<string, Requirement>()

export async function createRequirement(input: RequirementSubmission): Promise<Requirement> {
  if (!input.consent) throw new Error('Falta el consentimiento')
  if (process.env.NEXT_PUBLIC_DATA_SOURCE === 'api') {
    const remote = await createRemoteRequirement(input)
    sent.set(remote.id, remote)
    return structuredClone(remote)
  }
  const req: Requirement = {
    ...input,
    essentials: [...input.essentials],
    desirables: [...input.desirables],
    id: `r-${requirements.size + 1}`,
    createdAt: new Date().toISOString(),
  }
  requirements.set(req.id, req)
  return structuredClone(req)
}

export async function getMatches(requirementId: string): Promise<Match[]> {
  const req = requirements.get(requirementId) ?? sent.get(requirementId)
  if (!req) throw new Error('Requerimiento no encontrado')
  return matchRequirement(req, await getAssets())
}

export async function listRequirements(): Promise<Requirement[]> {
  return structuredClone([...requirements.values()])
}
