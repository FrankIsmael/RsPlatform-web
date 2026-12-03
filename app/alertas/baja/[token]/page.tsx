import type { Metadata } from 'next'
import SiteHeader from '@/components/features/site-header'
import UnsubscribeForm from './unsubscribe-form'

export const metadata: Metadata = { title: 'Baja de avisos', robots: { index: false } }

// Enlace público del aviso: no pide sesión.
export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="mx-auto w-full max-w-md flex-1 px-5 py-6">
        <UnsubscribeForm token={token} />
      </main>
    </>
  )
}
