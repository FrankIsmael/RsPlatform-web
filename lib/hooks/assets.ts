'use client'

import { useQuery } from '@tanstack/react-query'
import { getAsset, getAssets, getSources } from '../api/inventory.api.ts'
import { getCorridors } from '../api/inventory.api.ts'
import type { AssetFilters } from '../api/types.ts'
import { assetKeys, corridorKeys, sourceKeys } from '../query-keys.ts'

export const useAssets = (filters: AssetFilters) =>
  useQuery({ queryKey: assetKeys.list(filters), queryFn: () => getAssets(filters) })

export const useAsset = (id: string) =>
  useQuery({ queryKey: assetKeys.detail(id), queryFn: () => getAsset(id) })

export const useSources = () =>
  useQuery({ queryKey: sourceKeys.list(), queryFn: getSources, staleTime: Infinity })

// Los corredores disponibles salen del inventario completo, no de la búsqueda filtrada.
export const useCorridors = () =>
  useQuery({
    queryKey: corridorKeys.list(),
    queryFn: () => getCorridors(),
    staleTime: Infinity,
  })
