'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { confirmAvailability, getConfirmationTarget } from '../api/inventory.api.ts'
import { track } from '../analytics.ts'
import type { AvailabilityOutcome } from '../api/types.ts'

export const useConfirmationTarget = (token: string) =>
  useQuery({ queryKey: ['confirmation', token], queryFn: () => getConfirmationTarget(token) })

export const useConfirmAvailability = (token: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (outcome: AvailabilityOutcome) => confirmAvailability({ token, outcome }),
    onSuccess: async (res, outcome) => {
      if (res.result !== 'CONFIRMED') return
      const { listing } = res
      track('availability_confirmed', { listingId: listing.id, assetId: listing.assetId, outcome })
      track('listing_updated', {
        listingId: listing.id,
        assetId: listing.assetId,
        status: listing.status,
        version: listing.version,
      })
      // La ficha y la búsqueda deben ver el cambio al volver.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['asset', listing.assetId] }),
        queryClient.invalidateQueries({ queryKey: ['assets'] }),
        queryClient.invalidateQueries({ queryKey: ['confirmation', token] }),
        queryClient.invalidateQueries({ queryKey: ['panel', 'listings'] }),
      ])
    },
  })
}
