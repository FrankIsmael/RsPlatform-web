import type { Metadata } from 'next'
import Link from 'next/link'
import ConfirmAvailability from '@/components/features/confirm-availability'
import { inspectRemoteToken } from '@/lib/api/confirm-remote'

export const metadata: Metadata = { title: 'Confirmar disponibilidad', robots: { index: false } }

// Enlace público: no pide sesión.
export default async function ConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const initialTarget = process.env.NEXT_PUBLIC_DATA_SOURCE === 'api' ? await inspectRemoteToken(token) : undefined
  return (
    <>
      <header className="border-b border-ink/10 bg-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
          <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        </div>
      </header>
      <main id="contenido" className="mx-auto w-full max-w-md flex-1 px-5 py-6">
        <ConfirmAvailability token={token} initialTarget={initialTarget} />
      </main>
    </>
  )
}
