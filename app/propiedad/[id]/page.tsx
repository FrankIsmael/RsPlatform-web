import type { Metadata } from 'next'
import SiteHeader from '@/components/features/site-header'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import PropertyDetail from '@/components/features/property-detail'
import { getSources } from '@/lib/api/inventory.api'
import { assetKeys, sourceKeys } from '@/lib/query-keys'
import { getCachedAsset } from '@/lib/server/get-asset'
import { makeServerQueryClient } from '@/lib/query-client'
import { buildPropertyJsonLd, serializeJsonLd } from '@/lib/utils/property-jsonld'
import { buildPropertyMetadata, siteOriginFrom } from '@/lib/utils/property-share'

async function currentOrigin() {
  const requestHeaders = await headers()
  return siteOriginFrom(requestHeaders.get('host'), requestHeaders.get('x-forwarded-proto'))
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const asset = await getCachedAsset(id).catch(() => undefined)
  if (asset === null) notFound()
  if (!asset) return { title: 'Propiedad' }
  return buildPropertyMetadata(asset, await currentOrigin())
}

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // Si el API falla no se hidrata nada: el cliente reintenta y muestra su propio estado de error.
  const asset = await getCachedAsset(id).catch(() => undefined)
  if (asset === null) notFound()

  const queryClient = makeServerQueryClient()
  if (asset) {
    queryClient.setQueryData(assetKeys.detail(id), asset)
    await queryClient.prefetchQuery({ queryKey: sourceKeys.list(), queryFn: () => getSources(), staleTime: Infinity })
  }
  const jsonLd = asset ? serializeJsonLd(buildPropertyJsonLd(asset, `${await currentOrigin()}/propiedad/${encodeURIComponent(id)}`)) : null

  return (
    <>
      <SiteHeader />
      <main id="contenido" className="flex-1">
        {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
        <HydrationBoundary state={dehydrate(queryClient)}>
          <PropertyDetail id={id} />
        </HydrationBoundary>
      </main>
    </>
  )
}
