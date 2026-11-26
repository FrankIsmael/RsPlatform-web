import { commitRemoteImport, downloadRemoteImportTemplate, getRemoteApprovedSources, getRemoteOwnSources, previewRemoteImport } from './ingestion.api.ts'
import { confirmRemoteAvailability, getRemoteLeads, getRemoteListings, getRemoteProfile, transitionRemoteLead } from './panel-remote.ts'
import type { LeadClosing } from './panel-remote.ts'
import type { AssignedLead, AvailabilityOutcome, ImportPreview, ImportResult, LeadStage, PanelListing, PanelProfile, Source, SourceOption } from './types.ts'

export const getPanelProfile = (): Promise<PanelProfile> => getRemoteProfile()

export const getMyListings = (): Promise<PanelListing[]> => getRemoteListings()

export async function confirmMyListing(listingId: string, outcome: AvailabilityOutcome, newPrice?: number): Promise<PanelListing> {
  const rows = await getRemoteListings()
  const row = rows.find((r) => r.listing.id === listingId)
  if (!row) throw new Error('Esta publicación no es tuya')
  const done = await confirmRemoteAvailability({ assetId: row.asset.id, listingId }, outcome, newPrice)
  return { ...row, listing: { ...row.listing, status: outcome, confirmedAt: done.confirmedAt } }
}

export const getAssignedLeads = (): Promise<AssignedLead[]> => getRemoteLeads()

export async function updateLeadStage(leadId: string, stage: LeadStage, closing?: LeadClosing): Promise<AssignedLead> {
  const lead = (await getRemoteLeads()).find((l) => l.id === leadId)
  if (!lead) throw new Error('Lead no encontrado')
  const done = await transitionRemoteLead(leadId, stage, closing)
  return { ...lead, stage: done, stageUpdatedAt: new Date().toISOString() }
}

export const previewImport = (file: File): Promise<ImportPreview> => previewRemoteImport(file)

export const confirmImport = (file: File, sourceId?: string): Promise<ImportResult> => commitRemoteImport(file, sourceId)

export const getImportTemplate = (): Promise<Blob> => downloadRemoteImportTemplate()

export const getApprovedSources = (): Promise<Source[]> => getRemoteApprovedSources()

export const getOwnSources = (): Promise<SourceOption[]> => getRemoteOwnSources()
