import { DEMO_IMPORT_CSV, DEMO_PANEL_PROFILE } from './demo-data.ts'
import { assertMockSource, dataSource, demoStore } from './demo-instance.ts'
import { commitRemoteImport, previewRemoteImport } from './ingestion.api.ts'
import { confirmRemoteAvailability, getRemoteLeads, getRemoteListings, getRemoteProfile, transitionRemoteLead } from './panel-remote.ts'
import type { LeadClosing } from './panel-remote.ts'
import {
  commitCsvImport,
  confirmOwnListing,
  listAssignedLeads,
  listMyListings,
  previewCsvImport,
  setLeadStage,
} from './panel-store.ts'
import type {
  AssignedLead,
  AvailabilityOutcome,
  ImportPreview,
  ImportResult,
  LeadStage,
  PanelListing,
  PanelProfile,
} from './types.ts'

// Panel demo de broker/propietario (#30). Sin sesión: el perfil es el de ejemplo.
export async function getPanelProfile(): Promise<PanelProfile> {
  if (dataSource() === 'api') return getRemoteProfile()
  return structuredClone(DEMO_PANEL_PROFILE)
}

export async function getMyListings(): Promise<PanelListing[]> {
  if (dataSource() === 'api') return getRemoteListings()
  return structuredClone(listMyListings(demoStore(), DEMO_PANEL_PROFILE))
}

export async function confirmMyListing(listingId: string, outcome: AvailabilityOutcome, newPrice?: number): Promise<PanelListing> {
  if (dataSource() === 'api') {
    const rows = await getRemoteListings()
    const row = rows.find((r) => r.listing.id === listingId)
    if (!row) throw new Error('Esta publicación no es tuya')
    const done = await confirmRemoteAvailability({ assetId: row.asset.id, listingId }, outcome, newPrice)
    return { ...row, listing: { ...row.listing, status: outcome, confirmedAt: done.confirmedAt } }
  }
  return structuredClone(confirmOwnListing(demoStore(), DEMO_PANEL_PROFILE, listingId, outcome))
}

export async function getAssignedLeads(): Promise<AssignedLead[]> {
  if (dataSource() === 'api') return getRemoteLeads()
  return structuredClone(listAssignedLeads(demoStore(), DEMO_PANEL_PROFILE))
}

export async function updateLeadStage(leadId: string, stage: LeadStage, closing?: LeadClosing): Promise<AssignedLead> {
  if (dataSource() === 'api') {
    const lead = (await getRemoteLeads()).find((l) => l.id === leadId)
    if (!lead) throw new Error('Lead no encontrado')
    const done = await transitionRemoteLead(leadId, stage, closing)
    return { ...lead, stage: done, stageUpdatedAt: new Date().toISOString() }
  }
  return structuredClone(setLeadStage(demoStore(), DEMO_PANEL_PROFILE, leadId, stage))
}

export async function getSampleImportCsv(): Promise<string> {
  assertMockSource()
  return DEMO_IMPORT_CSV
}

// En `api` el archivo viaja tal cual al API; en `mock` se trabaja con el texto del CSV.
export type ImportInput = string | File

function requireFile(input: ImportInput): File {
  if (typeof input === 'string') throw new Error('Sube un archivo .csv o .xlsx.')
  return input
}

export async function previewImport(input: ImportInput): Promise<ImportPreview> {
  if (dataSource() === 'api') return previewRemoteImport(requireFile(input))
  return previewCsvImport(String(input))
}

export async function confirmImport(input: ImportInput): Promise<ImportResult> {
  if (dataSource() === 'api') return commitRemoteImport(requireFile(input))
  return commitCsvImport(demoStore(), DEMO_PANEL_PROFILE, String(input))
}
