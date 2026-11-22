import type {
  DuplicateVerdict,
  OpsAction,
  OpsCaseStatus,
  OpsQueue,
  SourceAction,
  SourcePermission,
  SourceStatus,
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
