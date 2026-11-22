import {
  addLead,
  addRequirement,
  applyConfirmation,
  createDemoStore,
  filterAssets,
  inspectToken,
  matchRequirement,
  type DemoStore,
} from './demo-store.ts'
import type {
  Asset,
  AssetFilters,
  ConfirmationInput,
  ConfirmationResult,
  Lead,
  LeadInput,
  Match,
  Requirement,
  RequirementInput,
  Source,
  TokenInspection,
} from './types.ts'

// El origen de datos se decide solo aquí: al integrar el API se reemplaza la rama no-mock.
function assertMockSource(): void {
  const source = process.env.NEXT_PUBLIC_DATA_SOURCE || 'mock'
  if (source !== 'mock') throw new Error(`NEXT_PUBLIC_DATA_SOURCE=${source} aún no está integrado`)
}

let store: DemoStore = createDemoStore()

export function resetDemoStore(): void {
  store = createDemoStore()
}

export async function getAssets(filters: AssetFilters = {}): Promise<Asset[]> {
  assertMockSource()
  return structuredClone(filterAssets(store.assets, filters))
}

export async function getAsset(id: string): Promise<Asset | null> {
  assertMockSource()
  const asset = store.assets.find((a) => a.id === id)
  return asset ? structuredClone(asset) : null
}

export async function getSources(): Promise<Source[]> {
  assertMockSource()
  return structuredClone(store.sources)
}

export async function createRequirement(input: RequirementInput): Promise<Requirement> {
  assertMockSource()
  return structuredClone(addRequirement(store, input))
}

export async function getMatches(requirementId: string): Promise<Match[]> {
  assertMockSource()
  const req = store.requirements.find((r) => r.id === requirementId)
  if (!req) throw new Error('Requerimiento no encontrado')
  return structuredClone(matchRequirement(req, store.assets))
}

export async function createLead(input: LeadInput): Promise<Lead> {
  assertMockSource()
  return structuredClone(addLead(store, input))
}

export async function confirmAvailability(input: ConfirmationInput): Promise<ConfirmationResult> {
  assertMockSource()
  return structuredClone(applyConfirmation(store, input))
}

export async function getConfirmationTarget(token: string): Promise<TokenInspection> {
  assertMockSource()
  return structuredClone(inspectToken(store, token))
}
