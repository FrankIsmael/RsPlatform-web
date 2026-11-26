'use client'

import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { getAsset } from '../api/inventory.api.ts'
import type { PendingRequirementRef } from '../api/requirements-remote.ts'
import { createRequirement, getMatches, listRequirements } from '../requirements/requirements.ts'
import { toRequirementInput, type RequirementFormValues } from '../requirements/requirement-form.ts'
import type { MatchableRequirement } from '../requirements/match.ts'

export function useCreateRequirement() {
  const [pending] = useState<PendingRequirementRef>(() => ({ current: null }))
  return useMutation({
    mutationFn: (values: RequirementFormValues) => createRequirement(toRequirementInput(values), pending),
  })
}

export function useRequirementMatches(requirementId: string | null, requirement?: MatchableRequirement) {
  return useQuery({
    queryKey: ['requirement-matches', requirementId],
    queryFn: () => getMatches(requirementId as string, requirement),
    enabled: requirementId !== null,
  })
}

export function useMatchedAsset(assetId: string) {
  return useQuery({ queryKey: ['asset', assetId], queryFn: () => getAsset(assetId) })
}

export function useMyRequirements() {
  return useQuery({ queryKey: ['my-requirements'], queryFn: listRequirements })
}
