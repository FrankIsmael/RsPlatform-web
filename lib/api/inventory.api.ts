import {
  addLead,
  addRequirement,
  applyConfirmation,
  filterAssets,
  inspectToken,
  matchRequirement,
  visibleAssets,
} from './demo-store.ts'
import { assertMockSource, demoStore } from './demo-instance.ts'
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

export { resetDemoStore } from './demo-instance.ts'

export async function getAssets(filters: AssetFilters = {}): Promise<Asset[]> {
  assertMockSource()
  const store = demoStore()
  return structuredClone(filterAssets(visibleAssets(store), filters))
}

export async function getAsset(id: string): Promise<Asset | null> {
  assertMockSource()
  const store = demoStore()
  const asset = visibleAssets(store).find((a) => a.id === id)
  return asset ? structuredClone(asset) : null
}

export async function getSources(): Promise<Source[]> {
  assertMockSource()
  const store = demoStore()
  return structuredClone(store.sources)
}

export async function createRequirement(input: RequirementInput): Promise<Requirement> {
  assertMockSource()
  const store = demoStore()
  return structuredClone(addRequirement(store, input))
}

export async function getMatches(requirementId: string): Promise<Match[]> {
  assertMockSource()
  const store = demoStore()
  const req = store.requirements.find((r) => r.id === requirementId)
  if (!req) throw new Error('Requerimiento no encontrado')
  return structuredClone(matchRequirement(req, visibleAssets(store)))
}

export async function createLead(input: LeadInput): Promise<Lead> {
  assertMockSource()
  const store = demoStore()
  return structuredClone(addLead(store, input))
}

export async function confirmAvailability(input: ConfirmationInput): Promise<ConfirmationResult> {
  assertMockSource()
  const store = demoStore()
  return structuredClone(applyConfirmation(store, input))
}

export async function getConfirmationTarget(token: string): Promise<TokenInspection> {
  assertMockSource()
  return structuredClone(inspectToken(demoStore(), token))
}
