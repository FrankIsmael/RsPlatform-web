import type { AssetFilters } from '../api/types.ts'

// Keys compartidas entre el prefetch del servidor y los hooks del cliente: deben coincidir para hidratar.
export const assetKey = (id: string) => ['asset', id] as const
export const SOURCES_KEY = ['sources'] as const

// Un filtro sin valor equivale a omitirlo: ambos dan la misma key (y el mismo caché/hidratación).
export function normalizeFilters(filters: AssetFilters = {}): AssetFilters {
  const out: AssetFilters = {}
  if (filters.type) out.type = filters.type
  if (filters.operation) out.operation = filters.operation
  const zone = filters.zone?.trim()
  if (zone) out.zone = zone
  const corridor = filters.corridor?.trim()
  if (corridor) out.corridor = corridor
  if (filters.minAreaM2 !== undefined && Number.isFinite(filters.minAreaM2)) out.minAreaM2 = filters.minAreaM2
  if (filters.maxAreaM2 !== undefined && Number.isFinite(filters.maxAreaM2)) out.maxAreaM2 = filters.maxAreaM2
  return out
}

// Sin 'use client': la usan el servidor (prefetch) y el cliente (useAssets) para la misma key.
export const assetKeys = {
  all: ['assets'] as const,
  list: (filters: AssetFilters = {}) => ['assets', normalizeFilters(filters)] as const,
}
