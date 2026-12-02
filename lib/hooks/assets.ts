'use client'

import { useQuery } from '@tanstack/react-query'
import { getAsset, getAssets, getSources } from '../api/inventory.api.ts'
import type { AssetFilters } from '../api/types.ts'
import { SOURCES_KEY, assetKey, assetKeys } from '../queries/asset-keys.ts'

export const useAssets = (filters: AssetFilters) =>
  useQuery({ queryKey: assetKeys.list(filters), queryFn: () => getAssets(filters) })

export const useAsset = (id: string) =>
  useQuery({ queryKey: assetKey(id), queryFn: () => getAsset(id) })

export const useSources = () =>
  useQuery({ queryKey: SOURCES_KEY, queryFn: getSources, staleTime: Infinity })

// Los corredores disponibles salen del inventario completo, no de la búsqueda filtrada.
export const useCorridors = () =>
  useQuery({
    queryKey: ['corridors'],
    queryFn: async () => [...new Set((await getAssets()).map((a) => a.corridor).filter(Boolean))].sort(),
    staleTime: Infinity,
  })
