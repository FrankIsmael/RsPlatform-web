'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { confirmAvailability, getConfirmationTarget } from '../api/inventory.api.ts'
import { track } from '../analytics.ts'
import type { AvailabilityOutcome, ConfirmationInput, ConfirmationResult } from '../api/types.ts'

export interface ConfirmAnswer {
  outcome: AvailabilityOutcome
  newPrice?: number
}

export const useConfirmationTarget = (token: string) =>
  useQuery({ queryKey: ['confirmation', token], queryFn: () => getConfirmationTarget(token) })

export const useConfirmAvailability = (
  token: string,
  submit: (input: ConfirmationInput) => Promise<ConfirmationResult> = confirmAvailability,
) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ outcome, newPrice }: ConfirmAnswer) => submit({ token, outcome, newPrice }),
    onSuccess: async (res, { outcome }) => {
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
