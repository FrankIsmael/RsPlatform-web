import type { Metadata } from 'next'
import SiteHeader from '@/components/features/site-header'
import { SharedShortlistView } from '@/components/features/shortlist-view'

// Liga secreta: ni se indexa ni filtra el token por Referer.
export const metadata: Metadata = {
  title: 'Lista corta compartida',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function SharedShortlistPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="flex-1"><SharedShortlistView token={token} /></main>
    </>
  )
}
