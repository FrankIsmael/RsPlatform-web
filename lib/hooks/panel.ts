'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  confirmImport,
  confirmMyListing,
  getAssignedLeads,
  getMyListings,
  getPanelProfile,
  previewImport,
  updateLeadStage,
} from '../api/panel.api.ts'
import { track } from '../analytics.ts'
import type { LeadClosing } from '../api/panel-remote.ts'
import type { AvailabilityOutcome, LeadStage } from '../api/types.ts'

export const usePanelProfile = () =>
  useQuery({ queryKey: ['panel', 'profile'], queryFn: getPanelProfile, staleTime: Infinity })

export const useMyListings = () => useQuery({ queryKey: ['panel', 'listings'], queryFn: getMyListings })

export const useAssignedLeads = () => useQuery({ queryKey: ['panel', 'leads'], queryFn: getAssignedLeads })

export function useConfirmMyListing() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ listingId, outcome, newPrice }: { listingId: string; outcome: AvailabilityOutcome; newPrice?: number }) =>
      confirmMyListing(listingId, outcome, newPrice),
    onSuccess: (row) => {
      track('availability_confirmed', {
        listingId: row.listing.id,
        outcome: row.listing.status,
        listingVersion: row.listing.version,
        via: 'panel',
      })
      void qc.invalidateQueries({ queryKey: ['panel', 'listings'] })
      void qc.invalidateQueries({ queryKey: ['assets'] })
      void qc.invalidateQueries({ queryKey: ['asset', row.asset.id] })
    },
  })
}

export function useUpdateLeadStage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ leadId, stage, closing }: { leadId: string; stage: LeadStage; closing?: LeadClosing }) => updateLeadStage(leadId, stage, closing),
    onSuccess: (lead) => {
      if (lead.stage === 'CONTACTED') track('lead_contacted', { leadId: lead.id, listingId: lead.listingId })
      void qc.invalidateQueries({ queryKey: ['panel', 'leads'] })
    },
  })
}

export const usePreviewImport = () => useMutation({ mutationFn: (file: File) => previewImport(file) })

export function useConfirmImport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => confirmImport(file),
    onSuccess: (result) => {
      for (const assetId of result.assetIds) track('listing_updated', { assetId, via: 'csv_import' })
      void qc.invalidateQueries({ queryKey: ['panel', 'listings'] })
      void qc.invalidateQueries({ queryKey: ['assets'] })
      void qc.invalidateQueries({ queryKey: ['corridors'] })
    },
  })
}
