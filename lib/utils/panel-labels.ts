import type { AvailabilityOutcome, LeadOrigin, LeadStage, PanelRole } from '../api/types.ts'

export const STAGE_LABELS: Record<LeadStage, string> = {
  NEW: 'Nuevo',
  CONTACTED: 'Contactado',
  QUALIFIED: 'Calificado',
  VISIT: 'Visita',
  PROPOSAL: 'Propuesta',
  NEGOTIATION: 'En negociación',
  WON: 'Ganado',
  LOST: 'Perdido',
  NOT_VIABLE: 'No viable',
}

export const ORIGIN_LABELS: Record<LeadOrigin, string> = {
  CONTACT: 'Formulario de contacto',
  VISIT: 'Solicitud de visita',
  REQUIREMENT_MATCH: 'Coincidencia con requerimiento',
  WHATSAPP: 'WhatsApp',
}

export const ROLE_LABELS: Record<PanelRole, string> = { BROKER: 'Broker', OWNER: 'Propietario' }

export const OUTCOME_ACTIONS: { outcome: AvailabilityOutcome; label: string }[] = [
  { outcome: 'AVAILABLE', label: 'Sigue disponible' },
  { outcome: 'UNAVAILABLE', label: 'Ya no está disponible' },
  { outcome: 'PRICE_CHANGED', label: 'Cambió el precio' },
]

// Espejo de LEAD_TRANSITIONS del API: solo ofrece lo que el API aceptaría; el API sigue siendo quien decide.
export const LEAD_TRANSITIONS: Record<LeadStage, readonly LeadStage[]> = {
  NEW: ['CONTACTED', 'QUALIFIED', 'LOST', 'NOT_VIABLE'],
  CONTACTED: ['QUALIFIED', 'LOST', 'NOT_VIABLE'],
  QUALIFIED: ['VISIT', 'PROPOSAL', 'LOST', 'NOT_VIABLE'],
  VISIT: ['PROPOSAL', 'NEGOTIATION', 'LOST', 'NOT_VIABLE'],
  PROPOSAL: ['NEGOTIATION', 'WON', 'LOST', 'NOT_VIABLE'],
  NEGOTIATION: ['WON', 'LOST', 'NOT_VIABLE'],
  WON: [],
  LOST: [],
  NOT_VIABLE: [],
}
