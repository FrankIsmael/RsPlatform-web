import { getAssets } from '../api/inventory.api.ts'
import { createRemoteRequirement, listMyRemoteRequirements, type PendingRequirementRef } from '../api/requirements-remote.ts'
import type { Match, Requirement, RequirementSummary } from '../api/types.ts'
import { matchRequirement, type MatchableRequirement } from './match.ts'
import type { RequirementSubmission } from './requirement-form.ts'

// Sin NEXT_PUBLIC_DATA_SOURCE=api los requerimientos viven en memoria y se cruzan con el catálogo real.
const requirements = new Map<string, Requirement>()
// El API solo calcula coincidencias para operadores: las de quien envía se calculan aquí.
const sent = new Map<string, Requirement>()

const isApiSource = () => process.env.NEXT_PUBLIC_DATA_SOURCE === 'api'

export async function createRequirement(input: RequirementSubmission, pending?: PendingRequirementRef): Promise<Requirement> {
  if (!input.consent) throw new Error('Falta el consentimiento')
  if (isApiSource()) {
    const remote = await createRemoteRequirement(input, undefined, pending)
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

async function findRequirement(requirementId: string): Promise<MatchableRequirement> {
  const local = requirements.get(requirementId) ?? sent.get(requirementId)
  if (local) return local
  if (isApiSource()) {
    const remote = (await listMyRemoteRequirements()).find((r) => r.id === requirementId)
    if (remote) return remote
  }
  throw new Error('Requerimiento no encontrado')
}

export async function getMatches(requirementId: string, known?: MatchableRequirement): Promise<Match[]> {
  const req = known ?? (await findRequirement(requirementId))
  return matchRequirement(req, await getAssets())
}

function summarize(req: Requirement): RequirementSummary {
  return {
    id: req.id,
    status: 'CAPTURED',
    type: req.type,
    operation: req.operation,
    zone: req.zone,
    minAreaM2: req.minAreaM2,
    maxAreaM2: req.maxAreaM2,
    budget: req.budget,
    essentials: [...req.essentials],
    desirables: [...req.desirables],
    createdAt: req.createdAt,
  }
}

export async function listRequirements(): Promise<RequirementSummary[]> {
  if (isApiSource()) return listMyRemoteRequirements()
  return [...requirements.values()].map(summarize)
}
