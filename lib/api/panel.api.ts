import { DEMO_IMPORT_CSV, DEMO_PANEL_PROFILE } from './demo-data.ts'
import { assertMockSource, dataSource, demoStore } from './demo-instance.ts'
import { commitRemoteImport, previewRemoteImport } from './ingestion.api.ts'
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

export async function confirmImport(input: ImportInput, sourceId: string | null = null): Promise<ImportResult> {
  if (dataSource() === 'api') {
    if (!sourceId) throw new Error('Todavía no podemos confirmar la carga: falta la fuente asociada a tu cuenta.')
    return commitRemoteImport(requireFile(input), sourceId)
  }
  return commitCsvImport(demoStore(), DEMO_PANEL_PROFILE, String(input))
}
