import { confirmationTokenFor, findListing, type DemoStore } from './demo-store.ts'
import type {
  DuplicateCaseView,
  DuplicateSide,
  DuplicateVerdict,
  OpsAction,
  OpsCase,
  OpsCaseStatus,
  OpsCaseView,
  OpsQueue,
  SourceAction,
  SourceQueueItem,
  SourceStatus,
} from './types.ts'

export const OPERATOR_NAME = 'Operador de ejemplo'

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

const SOURCE_RULES: Record<SourceAction, { from: readonly SourceStatus[]; to: SourceStatus }> = {
  APPROVE: { from: ['IN_REVIEW', 'PAUSED'], to: 'APPROVED' },
  REJECT: { from: ['IN_REVIEW'], to: 'REJECTED' },
  PAUSE: { from: ['APPROVED'], to: 'PAUSED' },
}

const VERDICTS: readonly DuplicateVerdict[] = ['SAME_PROPERTY', 'DIFFERENT']

const ruleFor = <K extends string, V>(table: Record<K, V>, key: string): V | undefined =>
  Object.hasOwn(table, key) ? table[key as K] : undefined

export function listSourceQueue(store: DemoStore): SourceQueueItem[] {
  const order: Record<SourceStatus, number> = { IN_REVIEW: 0, PAUSED: 1, APPROVED: 2, REJECTED: 3 }
  return store.sources
    .map((s) => ({
      ...s,
      listingCount: store.assets.reduce((n, a) => n + a.listings.filter((l) => l.sourceId === s.id).length, 0),
    }))
    .sort((a, b) => order[a.status] - order[b.status])
}

export function decideSourceCase(store: DemoStore, sourceId: string, action: SourceAction, now = new Date()): SourceQueueItem {
  const rule = ruleFor(SOURCE_RULES, action)
  if (!rule) throw new Error('Acción no válida')
  const source = store.sources.find((s) => s.id === sourceId)
  if (!source) throw new Error('Fuente no encontrada')
  if (!rule.from.includes(source.status)) throw new Error('Esa acción no aplica al estado actual de la fuente')
  source.status = rule.to
  source.reviewedAt = now.toISOString()
  const item = listSourceQueue(store).find((s) => s.id === sourceId)
  if (!item) throw new Error('Fuente no encontrada')
  return item
}

function side(store: DemoStore, listingId: string): DuplicateSide {
  const listing = findListing(store, listingId)
  const asset = listing && store.assets.find((a) => a.id === listing.assetId)
  if (!listing || !asset) throw new Error('Publicación no encontrada')
  return {
    asset: { id: asset.id, title: asset.title, type: asset.type, zone: asset.zone, corridor: asset.corridor, areaM2: asset.areaM2 },
    listing,
    sourceName: store.sources.find((s) => s.id === listing.sourceId)?.name ?? 'Por confirmar',
  }
}

export function listDuplicateQueue(store: DemoStore): DuplicateCaseView[] {
  return store.duplicates.map((d) => ({ ...d, a: side(store, d.listingAId), b: side(store, d.listingBId) }))
}

// Solo registra la decisión: nunca borra ni fusiona publicaciones.
export function decideDuplicateCase(store: DemoStore, caseId: string, verdict: DuplicateVerdict, now = new Date()): DuplicateCaseView {
  if (!VERDICTS.includes(verdict)) throw new Error('Decisión no válida')
  const dup = store.duplicates.find((d) => d.id === caseId)
  if (!dup) throw new Error('Caso no encontrado')
  dup.verdict = verdict
  dup.decidedAt = now.toISOString()
  dup.decidedBy = OPERATOR_NAME
  return { ...dup, a: side(store, dup.listingAId), b: side(store, dup.listingBId) }
}

export function listOpsQueue(store: DemoStore, queue: OpsQueue): OpsCaseView[] {
  if (!OPS_QUEUES.includes(queue)) throw new Error('Cola no válida')
  return store.opsCases
    .filter((c) => c.queue === queue)
    .map((c) => ({ ...c, confirmationToken: confirmationTokenFor(store, c.listingId) }))
}

export function applyOpsCaseAction(store: DemoStore, caseId: string, action: OpsAction, now = new Date()): OpsCase {
  const c = store.opsCases.find((x) => x.id === caseId)
  if (!c) throw new Error('Caso no encontrado')
  const rule = QUEUE_ACTIONS[c.queue].find((r) => r.action === action)
  if (!rule) throw new Error('Esa acción no existe en esta cola')
  if (!rule.from.includes(c.status)) throw new Error('El caso ya tiene una decisión')
  const at = now.toISOString()
  // Efectos sobre la publicación: se marcan, nunca se borran.
  const listing = c.listingId ? findListing(store, c.listingId) : undefined
  if (listing && (action === 'MARK_EXPIRED' || action === 'WITHDRAW')) {
    listing.status = action === 'WITHDRAW' ? 'UNAVAILABLE' : 'UNCONFIRMED'
    listing.updatedAt = at
    listing.version += 1
  }
  const lead = c.leadId ? store.leads.find((l) => l.id === c.leadId) : undefined
  // Solo un lead aún pendiente cambia: si el broker ya lo trabaja, su historial no se toca.
  if (lead && lead.review === 'PENDING' && (action === 'QUALIFY' || action === 'MARK_SPAM')) {
    lead.reviewedAt = at
    if (action === 'QUALIFY') {
      lead.review = 'QUALIFIED'
      lead.stage = 'NEW'
    } else {
      lead.review = 'SPAM'
      lead.stage = 'LOST'
      lead.stageUpdatedAt = at
    }
  }
  c.status = rule.to
  c.decidedAt = at
  c.decidedBy = OPERATOR_NAME
  return c
}
