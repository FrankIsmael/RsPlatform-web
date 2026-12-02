import type { Metadata } from 'next'
import Link from 'next/link'
import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import SearchView from '@/components/features/search-view'
import { getAssets } from '@/lib/api/inventory.api'
import { serverHttp } from '@/lib/api/http-server'
import { assetKeys } from '@/lib/query-keys'
import { makeServerQueryClient } from '@/lib/query-client'
import { filtersFromState, parseSearchParams, parseSort } from '@/lib/utils/search-filters'

export const metadata: Metadata = { title: 'Buscar propiedades' }

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const initial = parseSearchParams(params)
  const orden = parseSort(params.orden)
  // Los resultados llegan ya en el HTML; si el API falla, el cliente reintenta con su estado de error.
  const filters = filtersFromState(initial)
  const queryClient = makeServerQueryClient()
  await queryClient.prefetchQuery({ queryKey: assetKeys.list(filters), queryFn: () => getAssets(filters, serverHttp()) })
  return (
    <>
      <header className="border-b border-ink/10 bg-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
          <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        </div>
      </header>
      <main id="contenido" className="flex-1">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SearchView initial={initial} orden={orden} />
        </HydrationBoundary>
      </main>
    </>
  )
}
