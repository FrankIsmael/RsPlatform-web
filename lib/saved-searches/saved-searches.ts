import type { AssetType, Operation, SavedSearch } from '../api/types.ts'
import { DEFAULT_SORT, OPERATION_PARAMS, SORT_LABELS, TYPE_LABELS, TYPE_PARAMS, buildChips, parseSort, toQueryString, type SearchState, type SortKey } from '../utils/search-filters.ts'

// Tope por persona; el API lo vuelve a aplicar (409) y la pantalla lo avisa antes de intentar.
export const MAX_SAVED_SEARCHES = 10
export const MAX_NAME_LENGTH = 80

const TYPES = Object.values(TYPE_PARAMS)
const OPERATIONS = Object.values(OPERATION_PARAMS)

export const hasFilters = (state: SearchState): boolean => buildChips(state).length > 0

// Nombre sugerido a partir de los filtros: «Nave o bodega · Renta · Zona: Tultitlán».
export function defaultName(state: SearchState): string {
  const name = buildChips(state).map((c) => c.label).join(' · ')
  return (name || 'Todas las propiedades').slice(0, MAX_NAME_LENGTH)
}

export type SaveCheck = { ok: true; name: string } | { ok: false; reason: 'EMPTY_NAME' | 'LIMIT' }

export function checkSave(name: string, currentCount: number): SaveCheck {
  if (currentCount >= MAX_SAVED_SEARCHES) return { ok: false, reason: 'LIMIT' }
  const clean = name.trim().slice(0, MAX_NAME_LENGTH)
  return clean ? { ok: true, name: clean } : { ok: false, reason: 'EMPTY_NAME' }
}

export interface SavedSearchView {
  id: string
  name: string
  paused: boolean
  state: SearchState
  sort: SortKey
  // Filtros guardados que ya no existen (p. ej. un tipo eliminado): se ignoran al buscar y se avisan.
  dropped: string[]
  href: string
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// Tolerante: un valor que ya no existe se descarta y se anota; nunca lanza.
export function toView(saved: SavedSearch): SavedSearchView {
  const f: Record<string, unknown> = isRecord(saved.filters) ? saved.filters : {}
  const state: SearchState = {}
  const dropped: string[] = []
  if (f.type !== undefined && f.type !== null) {
    if (TYPES.includes(f.type as AssetType)) state.type = f.type as AssetType
    else dropped.push(typeof f.type === 'string' ? f.type : 'Tipo')
  }
  if (f.operation !== undefined && f.operation !== null) {
    if (OPERATIONS.includes(f.operation as Operation)) state.operation = f.operation as Operation
    else dropped.push(typeof f.operation === 'string' ? f.operation : 'Operación')
  }
  if (typeof f.zone === 'string' && f.zone) state.zone = f.zone
  if (typeof f.corridor === 'string' && f.corridor) state.corridor = f.corridor
  if (typeof f.minAreaM2 === 'number' && Number.isFinite(f.minAreaM2)) state.minAreaM2 = f.minAreaM2
  if (typeof f.maxAreaM2 === 'number' && Number.isFinite(f.maxAreaM2)) state.maxAreaM2 = f.maxAreaM2
  const sort = parseSort(typeof saved.sort === 'string' ? saved.sort : undefined)
  const qs = toQueryString(state, sort)
  return { id: saved.id, name: saved.name, paused: saved.paused, state, sort, dropped, href: qs ? `/buscar?${qs}` : '/buscar' }
}

export function describe(view: SavedSearchView): string {
  const parts = buildChips(view.state).map((c) => c.label)
  if (view.sort !== DEFAULT_SORT) parts.push(`Orden: ${SORT_LABELS[view.sort]}`)
  return parts.join(' · ') || 'Sin filtros'
}

export const droppedText = (view: SavedSearchView): string | null =>
  view.dropped.length === 0
    ? null
    : `Esta búsqueda tenía filtros que ya no existen (${view.dropped.map((d) => TYPE_LABELS[d as AssetType] ?? d).join(', ')}); se ignoran.`
