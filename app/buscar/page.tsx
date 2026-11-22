import type { Metadata } from 'next'
import Link from 'next/link'
import SearchView from '@/components/features/search-view'
import { parseSearchParams } from '@/lib/utils/search-filters'

export const metadata: Metadata = { title: 'Buscar propiedades' }

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const initial = parseSearchParams(await searchParams)
  return (
    <>
      <header className="border-b border-ink/10 bg-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
          <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        </div>
      </header>
      <main id="contenido" className="flex-1">
        <SearchView initial={initial} />
      </main>
    </>
  )
}
