import type { Asset, AssetFilters, AssetType, Operation } from '../api/types.ts'
import { primaryListing } from './listing-format.ts'
import { filterAppliesTo } from '../asset-attributes.ts'

export interface SearchState {
  type?: AssetType
  operation?: Operation
  zone?: string
  corridor?: string
  minAreaM2?: number
  maxAreaM2?: number
}

export type FilterKey = keyof SearchState

export interface FilterChip {
  key: FilterKey
  label: string
}

// Los valores de la URL coinciden con los del formulario del inicio.
// Object.hasOwn evita resolver claves heredadas como «constructor» desde la URL.
function lookup<T>(map: Record<string, T>, raw: string | undefined): T | undefined {
  const key = raw?.trim().toLowerCase() ?? ''
  return Object.hasOwn(map, key) ? map[key] : undefined
}

export const TYPE_PARAMS: Record<string, AssetType> = {
  industrial: 'INDUSTRIAL',
  comercial: 'COMMERCIAL',
  terreno: 'LAND',
  oficina: 'OFFICE',
}

export const OPERATION_PARAMS: Record<string, Operation> = {
  renta: 'RENT',
  compra: 'SALE',
}

export const TYPE_LABELS: Record<AssetType, string> = {
  INDUSTRIAL: 'Nave o bodega',
  COMMERCIAL: 'Local comercial',
  LAND: 'Terreno',
  OFFICE: 'Oficina',
}

export const typeLabel = (type: AssetType | null): string => (type ? TYPE_LABELS[type] : 'Tipo por confirmar')

export const OPERATION_LABELS: Record<Operation, string> = {
  RENT: 'Renta',
  SALE: 'Compra',
  BTS: 'Construcción a la medida (BTS)',
  SUBLEASE: 'Subarriendo',
}

export const operationLabel = (operation: Operation | null): string =>
  operation ? OPERATION_LABELS[operation] : 'Operación: Por confirmar'

type RawParams = Record<string, string | string[] | undefined>

const first = (v: string | string[] | undefined): string | undefined => {
  const s = Array.isArray(v) ? v[0] : v
  const t = s?.trim()
  return t ? t : undefined
}

const positiveNumber = (v: string | undefined): number | undefined => {
  if (v === undefined) return undefined
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

const keyOf = <T extends string>(map: Record<string, T>, value: T | undefined) =>
  Object.keys(map).find((k) => map[k] === value)

export function parseSearchParams(params: RawParams): SearchState {
  const state: SearchState = {}
  const type = lookup(TYPE_PARAMS, first(params.tipo))
  const operation = lookup(OPERATION_PARAMS, first(params.operacion))
  const zone = first(params.ubicacion)
  const corridor = first(params.corredor)
  const min = positiveNumber(first(params.m2))
  const max = positiveNumber(first(params.m2max))
  if (type) state.type = type
  if (operation) state.operation = operation
  if (zone) state.zone = zone
  if (corridor) state.corridor = corridor
  if (min !== undefined) state.minAreaM2 = min
  if (max !== undefined) state.maxAreaM2 = max
  return state
}

export function toQueryString(state: SearchState, orden: SortKey = DEFAULT_SORT): string {
  const p = new URLSearchParams()
  const type = keyOf(TYPE_PARAMS, state.type)
  const operation = keyOf(OPERATION_PARAMS, state.operation)
  if (type) p.set('tipo', type)
  if (operation) p.set('operacion', operation)
  if (state.zone) p.set('ubicacion', state.zone)
  if (state.corridor) p.set('corredor', state.corridor)
  if (state.minAreaM2 !== undefined) p.set('m2', String(state.minAreaM2))
  if (state.maxAreaM2 !== undefined) p.set('m2max', String(state.maxAreaM2))
  if (orden !== DEFAULT_SORT) p.set('orden', orden)
  return p.toString()
}

export type SortKey = 'relevancia' | 'precio' | 'superficie' | 'actualizacion'
export const DEFAULT_SORT: SortKey = 'relevancia'

export const SORT_LABELS: Record<SortKey, string> = {
  relevancia: 'Relevancia',
  precio: 'Precio: de menor a mayor',
  superficie: 'Superficie: de mayor a menor',
  actualizacion: 'Más recientes primero',
}

// Un `orden` desconocido o repetido en la URL cae a relevancia.
export function parseSort(raw: string | string[] | undefined): SortKey {
  if (typeof raw !== 'string') return DEFAULT_SORT
  const key = raw.trim().toLowerCase()
  return Object.hasOwn(SORT_LABELS, key) ? (key as SortKey) : DEFAULT_SORT
}

// Valor por el que se ordena; null = dato faltante (va al final, nunca como 0).
function sortValue(asset: Asset, orden: SortKey): number | null {
  if (orden === 'superficie') return asset.areaM2
  const listing = primaryListing(asset)
  if (!listing) return null
  if (orden === 'precio') return listing.price
  const t = Date.parse(listing.updatedAt)
  return Number.isNaN(t) ? null : t
}

// relevancia conserva el orden del API; los empates conservan el orden de entrada.
export function sortAssets(assets: Asset[], orden: SortKey): Asset[] {
  if (orden === DEFAULT_SORT) return [...assets]
  const dir = orden === 'precio' ? 1 : -1
  return assets
    .map((asset, index) => ({ asset, index, value: sortValue(asset, orden) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value === b.value) return a.index - b.index
        return a.value === null ? 1 : -1
      }
      return (a.value - b.value) * dir || a.index - b.index
    })
    .map((x) => x.asset)
}

// Liga a /requerimiento con lo que la persona ya buscó (valores codificados por URLSearchParams).
export function requirementLink(state: SearchState): string {
  const { type, operation, zone, minAreaM2, maxAreaM2 } = state
  const qs = toQueryString({ type, operation, zone, minAreaM2, maxAreaM2 })
  return qs ? `/requerimiento?${qs}` : '/requerimiento'
}

export type SearchStatus = 'cargando' | 'error' | 'vacio' | 'resultados'

// Sin datos y sin error es «cargando» (primer render): el vacío sólo existe con una respuesta.
export function searchStatus(q: { isError: boolean; data: unknown[] | undefined }): SearchStatus {
  if (q.isError) return 'error'
  if (q.data === undefined) return 'cargando'
  return q.data.length === 0 ? 'vacio' : 'resultados'
}

export function toAssetFilters(state: SearchState): AssetFilters {
  return { ...state }
}

// Los filtros que realmente se consultan para una URL: el servidor (prefetch) y el cliente deben coincidir.
export const filtersFromState = (state: SearchState): AssetFilters => toAssetFilters(normalizeForType(state).state)

const m2 = (n: number) => `${n.toLocaleString('es-MX')} m²`

export function buildChips(state: SearchState): FilterChip[] {
  const chips: FilterChip[] = []
  if (state.type) chips.push({ key: 'type', label: TYPE_LABELS[state.type] })
  if (state.operation) chips.push({ key: 'operation', label: OPERATION_LABELS[state.operation] })
  if (state.zone) chips.push({ key: 'zone', label: `Zona: ${state.zone}` })
  if (state.corridor) chips.push({ key: 'corridor', label: state.corridor })
  if (state.minAreaM2 !== undefined) chips.push({ key: 'minAreaM2', label: `Desde ${m2(state.minAreaM2)}` })
  if (state.maxAreaM2 !== undefined) chips.push({ key: 'maxAreaM2', label: `Hasta ${m2(state.maxAreaM2)}` })
  return chips
}

export function removeFilter(state: SearchState, key: FilterKey): SearchState {
  const next = { ...state }
  delete next[key]
  return next
}

// Quita los filtros que no aplican al tipo (p. ej. uno que quedó en la URL de otro tipo) y dice cuáles.
export function normalizeForType(state: SearchState): { state: SearchState; dropped: FilterChip[] } {
  const next = { ...state }
  const dropped: FilterChip[] = []
  if (next.corridor && !filterAppliesTo('corridor', next.type)) {
    dropped.push({ key: 'corridor', label: next.corridor })
    delete next.corridor
  }
  return { state: next, dropped }
}

// Al cambiar de tipo se quitan los filtros del tipo anterior.
export function changeType(state: SearchState, type: AssetType | undefined): SearchState {
  const next = { ...state }
  if (type) next.type = type
  else delete next.type
  return normalizeForType(next).state
}

// Con zonas en el inventario (y la zona activa, si hay, entre ellas): selector. Si no, texto libre: nunca un selector vacío
// ni uno que oculte la zona aplicada. El llamador maneja aparte el estado de carga.
export function corridorControl(options: string[], current?: string): 'select' | 'text' {
  return options.length > 0 && (!current || options.includes(current)) ? 'select' : 'text'
}
