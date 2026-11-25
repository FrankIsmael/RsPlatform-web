import { ApiError } from '../api/http.ts'
import type {
  DuplicateVerdict,
  OpsAction,
  OpsCaseStatus,
  OpsQueue,
  SourceAction,
  SourcePermission,
  SourceStatus,
  UserRole,
} from '../api/types.ts'

export const SOURCE_STATUS_LABELS: Record<SourceStatus, string> = {
  APPROVED: 'Aprobada',
  IN_REVIEW: 'En revisión',
  PAUSED: 'Pausada',
  REJECTED: 'Rechazada',
}

export const PERMISSION_LABELS: Record<SourcePermission, string> = {
  LICENSED: 'Con licencia para fotos y datos',
  LINK_ONLY: 'Solo enlazar a la fuente',
  UNDECLARED: 'Sin permiso declarado',
}

export const SOURCE_ACTION_LABELS: Record<SourceAction, string> = {
  APPROVE: 'Aprobar',
  REJECT: 'Rechazar',
  PAUSE: 'Pausar',
}

export const SOURCE_ACTIONS_BY_STATUS: Record<SourceStatus, SourceAction[]> = {
  IN_REVIEW: ['APPROVE', 'REJECT'],
  PAUSED: ['APPROVE'],
  APPROVED: ['PAUSE'],
  REJECTED: [],
}

export const VERDICT_LABELS: Record<DuplicateVerdict, string> = {
  SAME_PROPERTY: 'Misma propiedad',
  DIFFERENT: 'Propiedades distintas',
}

export const QUEUE_LABELS: Record<OpsQueue, { title: string; short: string; empty: string }> = {
  IMPORT_ERRORS: { short: 'Importación', title: 'Errores de importación', empty: 'Sin errores de importación pendientes.' },
  CONFIRMATIONS: { short: 'Confirmaciones', title: 'Confirmaciones pendientes', empty: 'Sin confirmaciones pendientes.' },
  LEADS: { short: 'Leads', title: 'Leads sin calificar', empty: 'Sin leads por calificar.' },
  REPORTS: { short: 'Reportes', title: 'Reportes', empty: 'Sin reportes abiertos.' },
  WITHDRAWALS: { short: 'Retiros', title: 'Retiros', empty: 'Sin retiros pedidos.' },
}

export const CASE_STATUS_LABELS: Record<OpsCaseStatus, string> = {
  OPEN: 'Abierto',
  FIXED: 'Corregido',
  DISMISSED: 'Descartado',
  PENDING: 'Pendiente',
  REMINDED: 'Recordatorio enviado',
  EXPIRED: 'Vencido: marcada sin confirmar',
  QUALIFIED: 'Calificado',
  SPAM: 'Marcado como spam',
  RESOLVED: 'Resuelto',
  WITHDRAWN: 'Retirada (no disponible)',
  REJECTED: 'Retiro rechazado',
}

export const OPS_ACTION_LABELS: Record<OpsAction, string> = {
  MARK_FIXED: 'Marcar corregido',
  DISMISS: 'Descartar',
  SEND_REMINDER: 'Enviar recordatorio',
  MARK_EXPIRED: 'Marcar vencida',
  QUALIFY: 'Calificar',
  MARK_SPAM: 'Es spam',
  RESOLVE: 'Resolver',
  WITHDRAW: 'Retirar publicación',
  REJECT: 'Rechazar retiro',
}

export const FORBIDDEN_MESSAGE = 'Sin permiso'
export const CONFLICT_MESSAGE = 'Otro operador ya resolvió este caso. Actualizamos la cola.'

export const isForbidden = (error: unknown): boolean => error instanceof ApiError && error.status === 403

// Un 403 nunca se presenta como cola vacía ni como falla genérica; un 409 explica el choque con otro operador.
export function backofficeErrorMessage(error: unknown): string {
  if (isForbidden(error)) return FORBIDDEN_MESSAGE
  if (error instanceof ApiError && error.status === 409) return CONFLICT_MESSAGE
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

// Acciones que quitan una fuente o descartan un caso: la UI pide confirmar antes de enviarlas.
export const DESTRUCTIVE_SOURCE_ACTIONS: readonly SourceAction[] = ['REJECT']
export const DESTRUCTIVE_OPS_ACTIONS: readonly OpsAction[] = ['DISMISS', 'MARK_SPAM', 'WITHDRAW', 'REJECT', 'MARK_EXPIRED']

export const OPS_QUEUES: readonly OpsQueue[] = ['IMPORT_ERRORS', 'CONFIRMATIONS', 'LEADS', 'REPORTS', 'WITHDRAWALS']

interface ActionRule {
  action: OpsAction
  from: readonly OpsCaseStatus[]
  to: OpsCaseStatus
}

// Qué acción vale en cada cola y desde qué estado. La cola propone; la persona decide.
export const QUEUE_ACTIONS: Record<OpsQueue, readonly ActionRule[]> = {
  IMPORT_ERRORS: [
    { action: 'MARK_FIXED', from: ['OPEN'], to: 'FIXED' },
    { action: 'DISMISS', from: ['OPEN'], to: 'DISMISSED' },
  ],
  CONFIRMATIONS: [
    { action: 'SEND_REMINDER', from: ['PENDING'], to: 'REMINDED' },
    { action: 'MARK_EXPIRED', from: ['PENDING', 'REMINDED'], to: 'EXPIRED' },
  ],
  LEADS: [
    { action: 'QUALIFY', from: ['PENDING'], to: 'QUALIFIED' },
    { action: 'MARK_SPAM', from: ['PENDING'], to: 'SPAM' },
  ],
  REPORTS: [
    { action: 'RESOLVE', from: ['OPEN'], to: 'RESOLVED' },
    { action: 'DISMISS', from: ['OPEN'], to: 'DISMISSED' },
  ],
  WITHDRAWALS: [
    { action: 'WITHDRAW', from: ['PENDING'], to: 'WITHDRAWN' },
    { action: 'REJECT', from: ['PENDING'], to: 'REJECTED' },
  ],
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SEEKER: 'Buscador',
  CORPORATE: 'Corporativo',
  BROKER: 'Corredor',
  OWNER: 'Propietario',
  OPERATOR: 'Operador',
  ADMIN: 'Administrador',
}

// El API responde en inglés: se reconoce el motivo del 409 y se muestra un mensaje propio.
export function roleChangeErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Ocurrió un error inesperado.'
  if (error.status === 403) return 'Solo un administrador puede asignar roles.'
  if (error.status === 404) return 'Ese usuario ya no existe.'
  if (error.status === 409) {
    const detail = error.detail.toLowerCase()
    if (detail.includes('own role')) return 'No puedes cambiar tu propio rol.'
    if (detail.includes('last administrator')) return 'No se puede degradar al último administrador.'
    if (detail.includes('concurrent')) return 'Otro cambio se cruzó con este. Intenta de nuevo.'
    return 'El cambio choca con el estado actual del usuario.'
  }
  return error.message
}
