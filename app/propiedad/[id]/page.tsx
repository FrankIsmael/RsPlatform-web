import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PropertyDetail from '@/components/features/property-detail'
import { getAsset } from '@/lib/api/inventory.api'
import { buildPropertyMetadata, siteOriginFrom } from '@/lib/utils/property-share'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const asset = await getAsset(id).catch(() => undefined)
  if (asset === null) notFound()
  if (!asset) return { title: 'Propiedad' }
  const requestHeaders = await headers()
  return buildPropertyMetadata(asset, siteOriginFrom(requestHeaders.get('host'), requestHeaders.get('x-forwarded-proto')))
}

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <>
      <header className="border-b border-ink/10 bg-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
          <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        </div>
      </header>
      <main id="contenido" className="flex-1">
        <PropertyDetail id={id} />
      </main>
    </>
  )
}
