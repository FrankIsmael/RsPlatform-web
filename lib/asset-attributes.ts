import type { Asset, AssetType, AttributeKey } from './api/types.ts'

// Filtros de /buscar que dependen del tipo; zona, operación y superficie aplican a todos.
export type TypedFilterKey = 'corridor'

export interface AssetTypeSpec {
  // Atributos que toda publicación de este tipo debe traer; si faltan se muestran «Por confirmar».
  required: readonly AttributeKey[]
  // Atributos que se ofrecen además, sin ser obligatorios.
  optional: readonly AttributeKey[]
  // Filtros de /buscar propios del tipo.
  searchFilters: readonly TypedFilterKey[]
}

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  CLEAR_HEIGHT_M: 'Altura libre',
  LOADING_DOCKS: 'Andenes',
  POWER_KVA: 'Potencia eléctrica',
  PARKING_SPACES: 'Estacionamientos',
  ZONING: 'Uso de suelo',
  RAIL_ACCESS: 'Acceso a ferrocarril',
}

// Fuente única para /buscar y /requerimiento.
// Los obligatorios son una propuesta mientras Tami confirma la decisión 7 del Planteamiento.
export const ASSET_TYPE_SPECS: Record<AssetType, AssetTypeSpec> = {
  INDUSTRIAL: {
    required: ['CLEAR_HEIGHT_M', 'LOADING_DOCKS', 'POWER_KVA'],
    optional: ['PARKING_SPACES', 'ZONING', 'RAIL_ACCESS'],
    searchFilters: ['corridor'],
  },
  COMMERCIAL: {
    required: ['PARKING_SPACES', 'ZONING'],
    optional: ['POWER_KVA'],
    searchFilters: [],
  },
  LAND: {
    required: ['ZONING'],
    optional: ['POWER_KVA', 'RAIL_ACCESS'],
    searchFilters: ['corridor'],
  },
  OFFICE: {
    required: ['PARKING_SPACES'],
    optional: ['ZONING', 'POWER_KVA'],
    searchFilters: [],
  },
}

export const attributesForType = (type: AssetType | null | undefined): AttributeKey[] =>
  type ? [...ASSET_TYPE_SPECS[type].required, ...ASSET_TYPE_SPECS[type].optional] : (Object.keys(ATTRIBUTE_LABELS) as AttributeKey[])

// Sin tipo elegido todavía no se descarta ningún filtro.
export const filterAppliesTo = (key: TypedFilterKey, type: AssetType | null | undefined): boolean =>
  !type || ASSET_TYPE_SPECS[type].searchFilters.includes(key)

// Los obligatorios del tipo que la publicación no trae aparecen «Por confirmar»; nunca se inventa su valor.
export function withRequiredAttributes(type: AssetType | null, attributes: Asset['attributes']): Asset['attributes'] {
  if (!type) return attributes
  const missing = ASSET_TYPE_SPECS[type].required
    .filter((key) => !attributes.some((a) => a.key === key))
    .map((key) => ({ key, label: ATTRIBUTE_LABELS[key], state: 'TO_CONFIRM' as const, value: null }))
  return [...attributes, ...missing]
}
