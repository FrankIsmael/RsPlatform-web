import { getAssets } from '../api/inventory.api.ts'
import type { Match, Requirement, RequirementInput } from '../api/types.ts'
import { matchRequirement } from './match.ts'

// El API aún no guarda requerimientos (#8, #11): viven en memoria y se cruzan con el catálogo real.
const requirements = new Map<string, Requirement>()

export async function createRequirement(input: RequirementInput): Promise<Requirement> {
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
  const req = requirements.get(requirementId)
  if (!req) throw new Error('Requerimiento no encontrado')
  return matchRequirement(req, await getAssets())
}

export async function listRequirements(): Promise<Requirement[]> {
  return structuredClone([...requirements.values()])
}
