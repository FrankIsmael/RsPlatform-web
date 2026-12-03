import type { Metadata } from 'next'
import SiteHeader from '@/components/features/site-header'
import ConfirmAvailability from '@/components/features/confirm-availability'
import { inspectRemoteToken } from '@/lib/api/confirm-remote'

export const metadata: Metadata = { title: 'Confirmar disponibilidad', robots: { index: false } }

// Enlace público: no pide sesión.
export default async function ConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const initialTarget = await inspectRemoteToken(token)
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="mx-auto w-full max-w-md flex-1 px-5 py-6">
        <ConfirmAvailability token={token} initialTarget={initialTarget} />
      </main>
    </>
  )
}
