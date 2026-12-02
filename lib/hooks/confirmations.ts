'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { assetKeys, confirmationKeys, panelKeys } from '../query-keys.ts'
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
        queryClient.invalidateQueries({ queryKey: assetKeys.detail(listing.assetId) }),
        queryClient.invalidateQueries({ queryKey: assetKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: confirmationKeys.detail(token) }),
        queryClient.invalidateQueries({ queryKey: panelKeys.listings() }),
      ])
    },
  })
}
