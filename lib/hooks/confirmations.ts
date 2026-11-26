'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { AvailabilityOutcome, ConfirmationInput, ConfirmationResult } from '../api/types.ts'

export interface ConfirmAnswer {
  outcome: AvailabilityOutcome
  newPrice?: number
}

export const useConfirmAvailability = (
  token: string,
  submit: (input: ConfirmationInput) => Promise<ConfirmationResult>,
) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ outcome, newPrice }: ConfirmAnswer) => submit({ token, outcome, newPrice }),
    onSuccess: async (res) => {
      if (res.result !== 'CONFIRMED') return
      const { listing } = res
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
