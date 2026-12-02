import type { AxiosInstance } from 'axios'
import { http, resolveApiBaseUrl } from './http.ts'
import type { SavedSearch, SavedSearchInput } from './types.ts'
import type { FetchLike } from './confirm-remote.ts'

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{1,200}$/
const REQUEST_TIMEOUT_MS = 5_000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// El API usa snake_case; aquí se convierte y se descarta lo que no tenga forma de búsqueda guardada.
export function toSavedSearch(row: unknown): SavedSearch | null {
  if (!isRecord(row) || typeof row.id !== 'string' || typeof row.name !== 'string') return null
  const f = isRecord(row.filters) ? row.filters : {}
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
  return {
    id: row.id,
    name: row.name,
    paused: row.paused === true,
    sort: typeof row.sort === 'string' ? row.sort : null,
    filters: {
      type: typeof f.type === 'string' ? f.type : null,
      operation: typeof f.operation === 'string' ? f.operation : null,
      zone: typeof f.zone === 'string' ? f.zone : undefined,
      corridor: typeof f.corridor === 'string' ? f.corridor : undefined,
      minAreaM2: num(f.min_area_m2),
      maxAreaM2: num(f.max_area_m2),
    },
  }
}

export async function listRemoteSavedSearches(client: AxiosInstance = http()): Promise<SavedSearch[]> {
  const res = await client.get('/saved-searches')
  const body: unknown = res.data
  const rows: unknown[] = Array.isArray(body) ? body : isRecord(body) && Array.isArray(body.data) ? body.data : []
  return rows.flatMap((row) => { const s = toSavedSearch(row); return s ? [s] : [] })
}

export async function createRemoteSavedSearch(input: SavedSearchInput, client: AxiosInstance = http()): Promise<SavedSearch | null> {
  const { filters } = input
  const res = await client.post('/saved-searches', {
    name: input.name,
    sort: input.sort,
    filters: {
      type: filters.type,
      operation: filters.operation,
      zone: filters.zone,
      corridor: filters.corridor,
      min_area_m2: filters.minAreaM2,
      max_area_m2: filters.maxAreaM2,
    },
  })
  return toSavedSearch(res.data)
}

export async function setRemoteSavedSearchPaused(id: string, paused: boolean, client: AxiosInstance = http()): Promise<void> {
  await client.patch(`/saved-searches/${encodeURIComponent(id)}`, { paused })
}

export async function deleteRemoteSavedSearch(id: string, client: AxiosInstance = http()): Promise<void> {
  await client.delete(`/saved-searches/${encodeURIComponent(id)}`)
}

export type UnsubscribeResult = 'DONE' | 'INVALID' | 'ERROR'

// Baja desde el aviso: pública, sin cookie ni sesión; el token del aviso es la única credencial.
export async function unsubscribeWithToken(token: string, fetchImpl: FetchLike = fetch): Promise<UnsubscribeResult> {
  if (!TOKEN_SHAPE.test(token)) return 'INVALID'
  try {
    const res = await fetchImpl(`${resolveApiBaseUrl()}/saved-searches/unsubscribe/${encodeURIComponent(token)}`, {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (res.ok) return 'DONE'
    return res.status === 404 || res.status === 400 || res.status === 410 ? 'INVALID' : 'ERROR'
  } catch {
    return 'ERROR'
  }
}
