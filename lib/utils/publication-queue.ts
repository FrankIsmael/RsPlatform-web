import { ApiError } from '../api/http.ts'
import type { ApiSourceStatus, IngestedListing, PublishResult } from '../api/types.ts'
import { backofficeErrorMessage } from './backoffice-labels.ts'
import { formatArea, formatDate, formatPrice } from './listing-format.ts'
import { operationLabel, typeLabel } from './search-filters.ts'

const NOT_PROVIDED = 'No proporcionado'

const SOURCE_STATUS_TEXT: Record<ApiSourceStatus, string> = {
  IN_REVIEW: 'En revisión',
  APPROVED: 'Aprobada',
  PAUSED: 'Pausada',
  BLOCKED: 'Bloqueada',
  RETIRED: 'Retirada',
}

const CAPTURE_METHOD_LABELS: Record<string, string> = {
  DIRECT_SUBMISSION_CSV: 'Archivo CSV',
  DIRECT_SUBMISSION_XLSX: 'Archivo Excel',
}

const LISTING_STATUS_TEXT: Record<string, string> = {
  DETECTED: 'detectada',
  VALIDATED: 'validada',
  PUBLISHABLE: 'ya publicada',
  IN_REVIEW: 'en revisión',
  UPDATED: 'actualizada',
  EXPIRED: 'vencida',
  WITHDRAWN: 'retirada',
}

export const publicationTitle = (listing: IngestedListing): string => listing.asset.title ?? `Título: ${NOT_PROVIDED.toLowerCase()}`

const area = (value: number | null): string => (value === null ? NOT_PROVIDED : formatArea(value))

export function publicationFields(listing: IngestedListing): { label: string; value: string }[] {
  const { asset } = listing
  return [
    { label: 'Tipo', value: typeLabel(asset.type) },
    { label: 'Operación', value: operationLabel(listing.operation) },
    { label: 'Ciudad', value: asset.city ?? NOT_PROVIDED },
    { label: 'Estado', value: asset.state ?? NOT_PROVIDED },
    { label: 'Terreno', value: area(asset.landM2) },
    { label: 'Construida', value: area(asset.builtM2) },
    { label: 'Rentable', value: area(asset.rentableM2) },
    { label: 'Precio', value: listing.price === null ? NOT_PROVIDED : formatPrice(listing) },
    { label: 'Moneda', value: listing.currency ?? 'Por confirmar' },
    { label: 'Fuente', value: listing.sourceName ?? NOT_PROVIDED },
    { label: 'Estado de la fuente', value: listing.sourceStatus ? SOURCE_STATUS_TEXT[listing.sourceStatus] : 'Por confirmar' },
    { label: 'Método de captura', value: listing.captureMethod ? (CAPTURE_METHOD_LABELS[listing.captureMethod] ?? listing.captureMethod) : NOT_PROVIDED },
    { label: 'Capturada', value: listing.capturedAt ? formatDate(listing.capturedAt) : NOT_PROVIDED },
  ]
}

function rejectionText(reason: PublishResult['rejected'][number]['reason'], currentStatus: string | null): string {
  switch (reason) {
    case 'SOURCE_NOT_APPROVED':
      return 'La fuente no está aprobada. Revísala en la cola de fuentes.'
    case 'NOT_INGESTED': {
      const status = currentStatus ? LISTING_STATUS_TEXT[currentStatus] : undefined
      return status ? `Ya no está por revisar: está ${status}.` : 'Ya no está por revisar.'
    }
    case 'STATE_CHANGED':
      return 'La publicación o su fuente cambió mientras se publicaba. Revisa la cola e intenta de nuevo.'
    case 'NOT_FOUND':
      return 'La publicación ya no existe.'
    default:
      return 'El servidor la rechazó sin un motivo reconocido.'
  }
}

export interface PublishReport {
  summary: string
  rejected: { listingId: string; title: string; reason: string }[]
}

// Los títulos se toman de lo que se envió: tras refrescar, algunas rechazadas ya no están en la cola.
export function publishReport(result: PublishResult, sent: IngestedListing[]): PublishReport {
  const done = result.publishedIds.length
  const failed = result.rejected.length
  const summary = [
    done === 1 ? '1 publicación publicada.' : `${done} publicaciones publicadas.`,
    ...(failed > 0 ? [failed === 1 ? '1 rechazada:' : `${failed} rechazadas:`] : []),
  ].join(' ')
  return {
    summary,
    rejected: result.rejected.map((r) => {
      const listing = sent.find((l) => l.id === r.listingId)
      return {
        listingId: r.listingId,
        title: listing ? publicationTitle(listing) : 'Publicación sin título',
        reason: rejectionText(r.reason, r.currentStatus),
      }
    }),
  }
}

// Sin respuesta (o con un 5xx) no se sabe si el lote se guardó.
export function publishErrorMessage(error: unknown): string {
  const unknownOutcome = error instanceof ApiError && (error.status === null || error.status >= 500)
  const message = backofficeErrorMessage(error)
  return unknownOutcome ? `${message} No sabemos si se publicaron: revisa la cola antes de volver a intentar.` : message
}

// Solo se envía lo marcado que sigue en la página visible.
export const selectedListings = (items: IngestedListing[], selected: ReadonlySet<string>): IngestedListing[] =>
  items.filter((l) => selected.has(l.id))

export const publishLabel = (count: number): string =>
  count === 1 ? 'Publicar 1 publicación' : `Publicar ${count} publicaciones`

// Al publicar, la cola se acorta: si la página actual quedó fuera de rango, se vuelve a la última.
export const lastPage = (total: number, pageSize: number): number => Math.max(0, Math.ceil(total / pageSize) - 1)
