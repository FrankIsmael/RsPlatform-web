import { createRemoteErrorReport, createRemoteLead, getRemoteAsset, getRemoteAssets } from './inventory-remote.ts'
import type { Asset, AssetFilters, ErrorReportInput, Lead, LeadInput, Source } from './types.ts'

export const getAssets = (filters: AssetFilters = {}): Promise<Asset[]> => getRemoteAssets(filters)

export const getAsset = (id: string): Promise<Asset | null> => getRemoteAsset(id)

// El catálogo del API no lista fuentes: el nombre viene en cada publicación del detalle.
export async function getSources(): Promise<Source[]> {
  return []
}

export const createLead = (input: LeadInput): Promise<Lead> => createRemoteLead(input)

export const createErrorReport = (assetId: string, input: ErrorReportInput): Promise<{ id: string }> =>
  createRemoteErrorReport(assetId, input)
