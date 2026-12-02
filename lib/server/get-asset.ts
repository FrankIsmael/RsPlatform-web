import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { getAsset } from '@/lib/api/inventory.api'

export const ASSET_REVALIDATE_SECONDS = 60

// Una sola lectura por request (cache de React) compartida por generateMetadata y la página,
// y entre requests la respuesta se reutiliza hasta que pasa la revalidación por tiempo.
// Un error del API lanza y no se guarda; un 404 (null) sí.
export const getCachedAsset = cache((id: string) =>
  unstable_cache(() => getAsset(id), ['asset', id], { revalidate: ASSET_REVALIDATE_SECONDS })(),
)
