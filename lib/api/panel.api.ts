import { DEMO_IMPORT_CSV, DEMO_PANEL_PROFILE } from './demo-data.ts'
import { assertMockSource, demoStore } from './demo-instance.ts'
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
  assertMockSource()
  return structuredClone(DEMO_PANEL_PROFILE)
}

export async function getMyListings(): Promise<PanelListing[]> {
  assertMockSource()
  return structuredClone(listMyListings(demoStore(), DEMO_PANEL_PROFILE))
}

export async function confirmMyListing(listingId: string, outcome: AvailabilityOutcome): Promise<PanelListing> {
  assertMockSource()
  return structuredClone(confirmOwnListing(demoStore(), DEMO_PANEL_PROFILE, listingId, outcome))
}

export async function getAssignedLeads(): Promise<AssignedLead[]> {
  assertMockSource()
  return structuredClone(listAssignedLeads(demoStore(), DEMO_PANEL_PROFILE))
}

export async function updateLeadStage(leadId: string, stage: LeadStage): Promise<AssignedLead> {
  assertMockSource()
  return structuredClone(setLeadStage(demoStore(), DEMO_PANEL_PROFILE, leadId, stage))
}

export async function getSampleImportCsv(): Promise<string> {
  assertMockSource()
  return DEMO_IMPORT_CSV
}

export async function previewImport(csv: string): Promise<ImportPreview> {
  assertMockSource()
  return previewCsvImport(csv)
}

export async function confirmImport(csv: string): Promise<ImportResult> {
  assertMockSource()
  return commitCsvImport(demoStore(), DEMO_PANEL_PROFILE, csv)
}
