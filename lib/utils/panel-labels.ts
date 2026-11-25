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
  REQUIREMENT_MATCH: 'Coincidencia con requerimiento',
  WHATSAPP: 'WhatsApp',
}

export const ROLE_LABELS: Record<PanelRole, string> = { BROKER: 'Broker', OWNER: 'Propietario' }

export const OUTCOME_ACTIONS: { outcome: AvailabilityOutcome; label: string }[] = [
  { outcome: 'AVAILABLE', label: 'Sigue disponible' },
  { outcome: 'UNAVAILABLE', label: 'Ya no está disponible' },
  { outcome: 'PRICE_CHANGED', label: 'Cambió el precio' },
]
