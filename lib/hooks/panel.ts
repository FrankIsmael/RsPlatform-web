'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  confirmImport,
  confirmMyListing,
  getApprovedSources,
  getAssignedLeads,
  getImportTemplate,
  getMyListings,
  getOwnSources,
  getPanelProfile,
  previewImport,
  updateLeadStage,
} from '../api/panel.api.ts'
import { assetKeys, corridorKeys, panelKeys } from '../query-keys.ts'
import type { LeadClosing } from '../api/panel-remote.ts'
import type { AvailabilityOutcome, LeadStage, SourceOption, UserRole } from '../api/types.ts'

export const usePanelProfile = () =>
  useQuery({ queryKey: panelKeys.profile(), queryFn: getPanelProfile, staleTime: Infinity })

export const useMyListings = () => useQuery({ queryKey: panelKeys.listings(), queryFn: getMyListings })

export const useAssignedLeads = () => useQuery({ queryKey: panelKeys.leads(), queryFn: getAssignedLeads })

export function useConfirmMyListing() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ listingId, outcome, newPrice }: { listingId: string; outcome: AvailabilityOutcome; newPrice?: number }) =>
      confirmMyListing(listingId, outcome, newPrice),
    onSuccess: (row) => {
      void qc.invalidateQueries({ queryKey: panelKeys.listings() })
      void qc.invalidateQueries({ queryKey: assetKeys.lists() })
      void qc.invalidateQueries({ queryKey: assetKeys.detail(row.asset.id) })
    },
  })
}

export function useUpdateLeadStage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ leadId, stage, closing }: { leadId: string; stage: LeadStage; closing?: LeadClosing }) => updateLeadStage(leadId, stage, closing),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: panelKeys.leads() })
    },
  })
}

export const usePreviewImport = () => useMutation({ mutationFn: (file: File) => previewImport(file) })

// Staff elige entre todas las aprobadas; broker u owner, solo entre las suyas.
export function useImportSources(role: UserRole | null, userId: string | undefined) {
  const isStaff = role === 'ADMIN' || role === 'OPERATOR'
  const query = useQuery({
    queryKey: panelKeys.importSources(userId, isStaff),
    queryFn: (): Promise<SourceOption[]> => (isStaff ? getApprovedSources() : getOwnSources()),
    enabled: role !== null,
    staleTime: 60_000,
  })
  return { query, isStaff }
}

export const useImportTemplate = () => useMutation({ mutationFn: () => getImportTemplate() })

export function useConfirmImport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ file, sourceId }: { file: File; sourceId?: string }) => confirmImport(file, sourceId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: panelKeys.listings() })
      void qc.invalidateQueries({ queryKey: assetKeys.lists() })
      void qc.invalidateQueries({ queryKey: corridorKeys.all })
    },
  })
}
