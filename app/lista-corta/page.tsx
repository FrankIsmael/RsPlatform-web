import type { Metadata } from 'next'
import AppHeader from '@/components/features/app-header'
import { ShortlistView } from '@/components/features/shortlist-view'

// La lista es privada de quien la arma: no se indexa.
export const metadata: Metadata = { title: 'Mi lista corta', robots: { index: false, follow: false } }

export default function ShortlistPage() {
  return (
    <>
      <AppHeader />
      <main id="contenido" className="flex-1"><ShortlistView /></main>
    </>
  )
}
