'use client'

import { useMutation } from '@tanstack/react-query'
import { createLead } from '../api/inventory.api.ts'
import { track } from '../analytics.ts'
import type { LeadInput } from '../api/types.ts'

export const useCreateLead = () =>
  useMutation({
    mutationFn: (input: LeadInput) => createLead(input),
    onSuccess: (lead) =>
      track(lead.action === 'VISIT' ? 'visit_requested' : 'contact_requested', {
        assetId: lead.assetId,
        listingId: lead.listingId,
        listingVersion: lead.listingVersion,
        origin: lead.origin,
      }),
  })
