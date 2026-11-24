import type { Metadata } from 'next'
import Link from 'next/link'
import BackofficeView from '@/components/backoffice/backoffice-view'

export const metadata: Metadata = { title: 'Backoffice del operador' }

// En `mock` es la demo pública (#31); en `api` proxy.ts exige OPERATOR o ADMIN (#50).
export default function BackofficePage() {
  return (
    <>
      <header className="border-b border-ink/10 bg-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
          <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        </div>
      </header>
      <main id="contenido" className="flex-1">
        <BackofficeView />
      </main>
    </>
  )
}
