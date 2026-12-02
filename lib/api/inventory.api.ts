import { createRemoteErrorReport, createRemoteLead, getRemoteAsset, getRemoteAssets } from './inventory-remote.ts'
import type { AxiosInstance } from 'axios'
import type { Asset, AssetFilters, ErrorReportInput, Lead, LeadInput, Source } from './types.ts'

// `client` opcional: el servidor pasa el suyo (sin cookies); el navegador usa el default.
export const getAssets = (filters: AssetFilters = {}, client?: AxiosInstance): Promise<Asset[]> => getRemoteAssets(filters, client)

export const getAsset = (id: string, client?: AxiosInstance): Promise<Asset | null> => getRemoteAsset(id, client)

// El catálogo del API no lista fuentes: el nombre viene en cada publicación del detalle.
export async function getSources(): Promise<Source[]> {
  return []
}

export const createLead = (input: LeadInput): Promise<Lead> => createRemoteLead(input)

export const createErrorReport = (assetId: string, input: ErrorReportInput): Promise<{ id: string }> =>
  createRemoteErrorReport(assetId, input)

// Los corredores disponibles salen del inventario completo, no de la búsqueda filtrada.
export async function getCorridors(client?: AxiosInstance): Promise<string[]> {
  const assets = await getRemoteAssets({}, client)
  return [...new Set(assets.map((a) => a.corridor).filter(Boolean))].sort()
}
