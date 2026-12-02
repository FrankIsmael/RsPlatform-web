export type AssetType = 'INDUSTRIAL' | 'COMMERCIAL' | 'LAND' | 'OFFICE'
export type Operation = 'SALE' | 'RENT' | 'BTS' | 'SUBLEASE'
export type Currency = 'MXN' | 'USD'
export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'PRICE_CHANGED' | 'UNCONFIRMED'
export type AttributeState = 'PROVIDED' | 'NOT_PROVIDED' | 'TO_CONFIRM'
export type AttributeKey =
  | 'CLEAR_HEIGHT_M'
  | 'LOADING_DOCKS'
  | 'POWER_KVA'
  | 'PARKING_SPACES'
  | 'ZONING'
  | 'RAIL_ACCESS'

export interface Attribute {
  key: AttributeKey
  label: string
  state: AttributeState
  // Solo tiene valor cuando state es PROVIDED; nunca se rellena por inferencia.
  value: string | number | boolean | null
}

export type SourceStatus = 'APPROVED' | 'IN_REVIEW' | 'PAUSED' | 'REJECTED'
// Qué permite la fuente: republicar con fotos, solo enlazar, o nada aún declarado.
export type SourcePermission = 'LICENSED' | 'LINK_ONLY' | 'UNDECLARED'

export interface SourceOption {
  id: string
  name: string
}

export interface Source {
  id: string
  name: string
  url: string
  status: SourceStatus
  permission: SourcePermission
  reviewedAt: string | null
}

export interface Listing {
  id: string
  assetId: string
  sourceId: string
  // Solo el detalle del API trae el nombre.
  sourceName?: string
  operation: Operation | null
  price: number | null
  currency: Currency | null
  version: number
  status: AvailabilityStatus
  updatedAt: string
  confirmedAt: string | null
  confirmedBy: string | null
}

export interface Asset {
  id: string
  type: AssetType | null
  title: string
  zone: string
  corridor: string
  areaM2: number | null
  attributes: Attribute[]
  listings: Listing[]
  // Sin foto con licencia el ejemplo enlaza a la fuente.
  photoUrl: string | null
}

export interface AssetFilters {
  type?: AssetType
  operation?: Operation
  zone?: string
  corridor?: string
  minAreaM2?: number
  maxAreaM2?: number
}

// null en un campo significa «todavía no lo sé».
export interface Requirement {
  id: string
  type: AssetType | null
  operation: Operation | null
  zone: string | null
  minAreaM2: number | null
  maxAreaM2: number | null
  budget: number | null
  essentials: AttributeKey[]
  desirables: AttributeKey[]
  timeline: string | null
  contactName: string
  contactChannel: string
  confidential: boolean
  createdAt: string
}

export type RequirementInput = Omit<Requirement, 'id' | 'createdAt'>

export type RequirementStatus =
  | 'DRAFT'
  | 'CAPTURED'
  | 'QUALIFYING'
  | 'ACTIVE'
  | 'MATCHED'
  | 'VISITS_NEGOTIATION'
  | 'CLOSED'
  | 'CANCELLED'

export interface RequirementSummary {
  id: string
  status: RequirementStatus
  type: AssetType | null
  operation: Operation | null
  zone: string | null
  minAreaM2: number | null
  maxAreaM2: number | null
  budget: number | null
  essentials: AttributeKey[]
  desirables: AttributeKey[]
  createdAt: string
}

export type CriterionKey = 'TYPE' | 'OPERATION' | 'ZONE' | 'AREA' | 'BUDGET' | AttributeKey

export interface Criterion {
  key: CriterionKey
  label: string
}

export interface Match {
  requirementId: string
  assetId: string
  listingId: string | null
  totalRequired: number
  confirmed: Criterion[]
  unknown: Criterion[]
  unmet: Criterion[]
}

export type LeadOrigin = 'CONTACT' | 'VISIT' | 'REQUIREMENT_MATCH' | 'WHATSAPP'

export type LeadStage =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'VISIT'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST'
  | 'NOT_VIABLE'

export interface LeadInput {
  name: string
  channel: string
  assetId: string
  listingId: string
  action?: 'CONTACT' | 'VISIT'
  listingVersion?: number
}

export interface Lead extends LeadInput {
  id: string
  origin: LeadOrigin
  stage: LeadStage
  listingVersion: number
  createdAt: string
  stageUpdatedAt: string
}

export type ErrorReportReason = 'WRONG_DATA' | 'WRONG_PRICE' | 'UNAVAILABLE' | 'DUPLICATE' | 'OTHER'

export interface ErrorReportInput {
  reason: ErrorReportReason
  message: string
  listingId?: string
  reporterContact?: string
}

export type AvailabilityOutcome = 'AVAILABLE' | 'UNAVAILABLE' | 'PRICE_CHANGED'

export interface ConfirmationInput {
  token: string
  outcome: AvailabilityOutcome
  newPrice?: number
}

export type ConfirmationResult =
  | { result: 'CONFIRMED'; listing: Listing }
  | { result: 'ALREADY_USED' | 'EXPIRED' | 'INVALID' }

export interface ConfirmationTarget {
  assetId: string
  assetTitle: string
  listing: Listing
}

export type TokenInspection =
  | ({ status: 'VALID' | 'ALREADY_USED' | 'EXPIRED' } & ConfirmationTarget)
  | { status: 'INVALID' }

export type PanelRole = 'BROKER' | 'OWNER'

// Perfil del panel; sale del JWT.
export interface PanelProfile {
  id: string
  name: string
  role: PanelRole
  sourceId: string
}

export interface PanelListing {
  asset: Pick<Asset, 'id' | 'title' | 'zone'> & { type: AssetType | null; areaM2: number | null }
  listing: Listing
  sourceName: string
  // Token vigente para /confirmar. Null si no hay enlace que todavía confirme.
  confirmationToken: string | null
}

export interface AssignedLead extends Lead {
  assetTitle: string
}

export type ImportRowStatus = 'VALID' | 'ERROR' | 'DISCARDED' | 'DUPLICATE'

export interface ImportRowData {
  title: string
  type: AssetType
  operation: Operation | null
  zone: string
  corridor: string
  areaM2: number | null
  price: number | null
  currency: Currency | null
}

export interface ImportRow {
  // Renglón del archivo, contando el encabezado como 1.
  line: number
  status: ImportRowStatus
  errors: string[]
  data: ImportRowData | null
  raw: string
}

export interface ImportPreview {
  rows: ImportRow[]
  validCount: number
  errorCount: number
  discardedCount: number
  duplicateCount?: number
  ignoredColumns?: string[]
}

export interface ImportResult {
  published: number
  assetIds: string[]
}

export type DuplicateVerdict = 'SAME_PROPERTY' | 'DIFFERENT'

export interface DuplicateCase {
  id: string
  listingAId: string
  listingBId: string
  reason: string
  verdict: DuplicateVerdict | null
  decidedAt: string | null
  decidedBy: string | null
}

export interface DuplicateSide {
  asset: Pick<Asset, 'id' | 'title' | 'zone' | 'corridor' | 'areaM2'> & { type: AssetType | null }
  listing: Listing
  sourceName: string
}

export interface DuplicateCaseView extends DuplicateCase {
  a: DuplicateSide
  b: DuplicateSide
}

export type SourceAction = 'APPROVE' | 'REJECT' | 'PAUSE'

// Lo que el admin registró de la fuente; null o lista vacía cuando no se conoce.
export interface SourceTerms {
  contact: string | null
  integrationType: string | null
  robotsStatus: string | null
  allowedPaths: string[]
  frequency: string | null
  rateLimits: string | null
  allowedFields: string[]
  allowedMedia: boolean
  withdrawalProcess: string | null
  notes: string | null
}

export interface SourceQueueItem extends Source {
  listingCount: number | null
  // El API solo entrega el id del dueño, no su correo.
  ownerId: string | null
  terms: SourceTerms
}

export type OpsQueue = 'IMPORT_ERRORS' | 'CONFIRMATIONS' | 'LEADS' | 'REPORTS' | 'WITHDRAWALS'

export type OpsCaseStatus =
  | 'OPEN'
  | 'FIXED'
  | 'DISMISSED'
  | 'PENDING'
  | 'REMINDED'
  | 'EXPIRED'
  | 'QUALIFIED'
  | 'SPAM'
  | 'RESOLVED'
  | 'WITHDRAWN'
  | 'REJECTED'

export type OpsAction =
  | 'MARK_FIXED'
  | 'DISMISS'
  | 'SEND_REMINDER'
  | 'MARK_EXPIRED'
  | 'QUALIFY'
  | 'MARK_SPAM'
  | 'RESOLVE'
  | 'WITHDRAW'
  | 'REJECT'

export interface OpsCase {
  id: string
  queue: OpsQueue
  title: string
  detail: string
  listingId: string | null
  leadId: string | null
  status: OpsCaseStatus
  createdAt: string
  decidedAt: string | null
  decidedBy: string | null
}

export interface OpsCaseView extends OpsCase {
  confirmationToken: string | null
}

export type UserRole = 'SEEKER' | 'CORPORATE' | 'BROKER' | 'OWNER' | 'OPERATOR' | 'ADMIN'
export const USER_ROLES: readonly UserRole[] = ['SEEKER', 'CORPORATE', 'BROKER', 'OWNER', 'OPERATOR', 'ADMIN']

// Solo lo que la app necesita de la sesión; cualquier otro campo del API se descarta.
export interface SessionUser {
  id: string
  email: string
  role: UserRole
}

export interface UserSearchResult {
  id: string
  email: string
  role: UserRole
}

// Estado de la fuente tal como lo devuelve el API, sin agrupar BLOCKED y RETIRED.
export type ApiSourceStatus = 'IN_REVIEW' | 'APPROVED' | 'PAUSED' | 'BLOCKED' | 'RETIRED'

export interface IngestedListing {
  id: string
  operation: Operation | null
  price: number | null
  currency: Currency | null
  externalUrl: string | null
  captureMethod: string | null
  capturedAt: string | null
  sourceName: string | null
  sourceStatus: ApiSourceStatus | null
  asset: {
    title: string | null
    type: AssetType | null
    city: string | null
    state: string | null
    landM2: number | null
    builtM2: number | null
    rentableM2: number | null
  }
}

export interface IngestedListingsPage {
  items: IngestedListing[]
  total: number
}

export type PublicationRejectionReason = 'NOT_FOUND' | 'NOT_INGESTED' | 'SOURCE_NOT_APPROVED' | 'STATE_CHANGED'

export interface RejectedPublication {
  listingId: string
  reason: PublicationRejectionReason | null
  currentStatus: string | null
}

export interface PublishResult {
  publishedIds: string[]
  rejected: RejectedPublication[]
}

// Búsqueda guardada (RsPlatform-api#18 envía los avisos). `type`/`operation` llegan como texto: un valor
// que ya no existe (tipo eliminado) no debe romper la cuenta.
export interface SavedSearchFilters {
  type?: string | null
  operation?: string | null
  zone?: string
  corridor?: string
  minAreaM2?: number
  maxAreaM2?: number
}

export interface SavedSearch {
  id: string
  name: string
  paused: boolean
  sort: string | null
  filters: SavedSearchFilters
}

export interface SavedSearchInput {
  name: string
  sort: string
  filters: AssetFilters
}
