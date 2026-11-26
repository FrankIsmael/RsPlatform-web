import type { AssetType } from './types.ts'

const ASSET_TYPES: readonly string[] = ['INDUSTRIAL', 'COMMERCIAL', 'LAND', 'OFFICE'] satisfies AssetType[]

export const isAssetType = (v: unknown): v is AssetType => typeof v === 'string' && ASSET_TYPES.includes(v)

// Un tipo desconocido queda sin dato: nunca se asume uno por omisión.
export const toAssetType = (v: unknown): AssetType | null => {
  const type = typeof v === 'string' ? v.trim() : ''
  return isAssetType(type) ? type : null
}
