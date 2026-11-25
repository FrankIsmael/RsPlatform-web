'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { getAsset } from '../api/inventory.api.ts'
import { createRequirement, getMatches } from '../requirements/requirements.ts'
import { toRequirementInput, type RequirementFormValues } from '../requirements/requirement-form.ts'

export function useCreateRequirement() {
  return useMutation({
    mutationFn: (values: RequirementFormValues) => createRequirement(toRequirementInput(values)),
  })
}

export function useRequirementMatches(requirementId: string | null) {
  return useQuery({
    queryKey: ['requirement-matches', requirementId],
    queryFn: () => getMatches(requirementId as string),
    enabled: requirementId !== null,
  })
}

export function useMatchedAsset(assetId: string) {
  return useQuery({ queryKey: ['asset', assetId], queryFn: () => getAsset(assetId) })
}
