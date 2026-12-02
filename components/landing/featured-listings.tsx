import { getAssets } from '@/lib/api/inventory.api'
import { serverHttp } from '@/lib/api/http-server'
import type { Asset } from '@/lib/api/types'
import PropertyCard from '@/components/features/property-card'
import { sortAssets } from '@/lib/utils/search-filters'

const LIMIT = 6

async function recentAssets(): Promise<Asset[] | null> {
  try {
    return sortAssets(await getAssets({}, serverHttp()), 'actualizacion').slice(0, LIMIT)
  } catch {
    return null
  }
}

export default async function FeaturedListings() {
  const assets = await recentAssets()
  return (
    <section aria-labelledby="recientes-titulo" className="px-5 pb-16">
      <div className="mx-auto max-w-6xl">
        <h2 id="recientes-titulo" className="font-wide text-2xl font-bold text-forest">Publicaciones recientes</h2>
        {assets === null && <p className="mt-4 text-ink">No pudimos cargar las publicaciones ahora. Usa el buscador de arriba.</p>}
        {assets?.length === 0 && <p className="mt-4 text-ink">Todavía no hay publicaciones. Usa el buscador o describe lo que necesitas.</p>}
        {assets && assets.length > 0 && (
          <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {assets.map((a, i) => <PropertyCard key={a.id} asset={a} sources={[]} position={i + 1} />)}
          </ul>
        )}
      </div>
    </section>
  )
}
