import type { Asset, AttributeKey } from '../api/types.ts'
import { availabilityLight, formatArea, formatAttributeValue, formatDate, formatPrice, primaryListing } from '../utils/listing-format.ts'
import { operationLabel, typeLabel } from '../utils/search-filters.ts'

// Con más columnas la tabla deja de leerse a 390 px.
export const MAX_SHORTLIST = 10
const MISSING = 'Por confirmar'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface Shortlist {
  assetIds: string[]
  // Token de la liga compartida; null mientras no se comparte o tras revocarla.
  shareToken: string | null
}

// Lo único que ve quien abre la liga: ids de propiedades. Nunca el requerimiento ni a quien la armó.
export interface SharedShortlist {
  assetIds: string[]
  sharedAt: string
}

export type AddResult = { ok: true; list: Shortlist } | { ok: false; reason: 'FULL' | 'DUPLICATE'; list: Shortlist }

const EMPTY: Shortlist = { assetIds: [], shareToken: null }
const listKey = (userId: string) => `rsp:shortlist:${userId}`
const shareKey = (token: string) => `rsp:shortlist-share:${token}`
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{32}$/

function parseList(raw: string | null): Shortlist {
  if (!raw) return EMPTY
  try {
    const data: unknown = JSON.parse(raw)
    const ids = typeof data === 'object' && data !== null ? (data as { assetIds?: unknown }).assetIds : null
    const token = typeof data === 'object' && data !== null ? (data as { shareToken?: unknown }).shareToken : null
    return {
      assetIds: Array.isArray(ids) ? [...new Set(ids.filter((id): id is string => typeof id === 'string'))].slice(0, MAX_SHORTLIST) : [],
      shareToken: typeof token === 'string' && TOKEN_FORMAT.test(token) ? token : null,
    }
  } catch {
    return EMPTY
  }
}

// 24 bytes aleatorios: no es secuencial ni adivinable.
export function newShareToken(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(24))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_')
}

export function addToList(list: Shortlist, assetId: string): AddResult {
  if (list.assetIds.includes(assetId)) return { ok: false, reason: 'DUPLICATE', list }
  if (list.assetIds.length >= MAX_SHORTLIST) return { ok: false, reason: 'FULL', list }
  return { ok: true, list: { ...list, assetIds: [...list.assetIds, assetId] } }
}

export const removeFromList = (list: Shortlist, assetId: string): Shortlist => ({
  ...list,
  assetIds: list.assetIds.filter((id) => id !== assetId),
})

// Store de demostración sobre un storage inyectado (localStorage en el navegador): la lista es por usuario.
// Cuando el API exponga Shortlist (RsPlatform-api#64) se cambia este archivo por llamadas en lib/api/.
export function createShortlistStore(storage: StorageLike, userId: string) {
  const read = (): Shortlist => parseList(storage.getItem(listKey(userId)))
  const write = (list: Shortlist) => storage.setItem(listKey(userId), JSON.stringify(list))
  // La liga compartida guarda una copia con los ids vigentes: sólo lectura y sin datos del requerimiento.
  const publish = (list: Shortlist) => {
    if (!list.shareToken) return
    const snapshot: SharedShortlist = { assetIds: list.assetIds, sharedAt: new Date().toISOString() }
    storage.setItem(shareKey(list.shareToken), JSON.stringify(snapshot))
  }
  return {
    get: read,
    add(assetId: string): AddResult {
      const result = addToList(read(), assetId)
      if (result.ok) {
        write(result.list)
        publish(result.list)
      }
      return result
    },
    remove(assetId: string): Shortlist {
      const list = removeFromList(read(), assetId)
      write(list)
      publish(list)
      return list
    },
    share(): string {
      const list = read()
      const token = list.shareToken ?? newShareToken()
      const next = { ...list, shareToken: token }
      write(next)
      publish(next)
      return token
    },
    revoke(): void {
      const list = read()
      if (list.shareToken) storage.removeItem(shareKey(list.shareToken))
      write({ ...list, shareToken: null })
    },
  }
}

// null = la liga no existe o fue revocada.
export function resolveShare(storage: StorageLike, token: string): SharedShortlist | null {
  if (!TOKEN_FORMAT.test(token)) return null
  try {
    const data: unknown = JSON.parse(storage.getItem(shareKey(token)) ?? 'null')
    if (typeof data !== 'object' || data === null) return null
    const { assetIds, sharedAt } = data as Partial<SharedShortlist>
    if (!Array.isArray(assetIds) || typeof sharedAt !== 'string') return null
    return { assetIds: assetIds.filter((id): id is string => typeof id === 'string'), sharedAt }
  } catch {
    return null
  }
}

const ATTRIBUTE_ROWS: ReadonlyArray<[AttributeKey, string]> = [
  ['CLEAR_HEIGHT_M', 'Altura libre'],
  ['LOADING_DOCKS', 'Andenes'],
  ['POWER_KVA', 'Potencia'],
  ['PARKING_SPACES', 'Estacionamientos'],
  ['ZONING', 'Uso de suelo'],
  ['RAIL_ACCESS', 'Acceso a ferrocarril'],
]

export interface ComparisonColumn {
  assetId: string
  title: string
  // Ya no está disponible (o ya no existe): se marca en la tabla, no desaparece.
  unavailable: boolean
}

export interface Comparison {
  columns: ComparisonColumn[]
  rows: { label: string; values: string[] }[]
}

// Mismas filas para todas las propiedades; lo que falta dice «Por confirmar». `assets` puede no traer un id
// (la propiedad se retiró): su columna queda marcada con todo «Por confirmar».
export function buildComparison(assetIds: string[], assets: Asset[]): Comparison {
  const byId = new Map(assets.map((a) => [a.id, a]))
  const items = assetIds.map((id) => ({ id, asset: byId.get(id) ?? null }))
  const listingOf = (a: Asset | null) => (a ? primaryListing(a) : undefined)
  const columns = items.map(({ id, asset }) => {
    const listing = listingOf(asset)
    return {
      assetId: id,
      title: asset?.title ?? 'Propiedad retirada',
      unavailable: !asset || listing?.status === 'UNAVAILABLE',
    }
  })
  const row = (label: string, pick: (a: Asset, l: ReturnType<typeof listingOf>) => string) => ({
    label,
    values: items.map(({ asset }) => (asset ? pick(asset, listingOf(asset)) || MISSING : MISSING)),
  })
  return {
    columns,
    rows: [
      row('Tipo', (a) => typeLabel(a.type)),
      row('Zona', (a) => a.zone),
      row('Superficie', (a) => formatArea(a.areaM2)),
      row('Operación', (_, l) => (l ? operationLabel(l.operation) : '')),
      row('Precio', (_, l) => (l ? formatPrice(l) : '')),
      row('Fuente', (_, l) => l?.sourceName ?? ''),
      row('Última actualización', (_, l) => (l ? formatDate(l.updatedAt) : '')),
      row('Disponibilidad', (_, l) => (l ? availabilityLight(l.status).label : '')),
      ...ATTRIBUTE_ROWS.map(([key, label]) =>
        row(label, (a) => {
          const attr = a.attributes.find((x) => x.key === key)
          return attr ? formatAttributeValue(attr.state, attr.value) : ''
        }),
      ),
    ],
  }
}
