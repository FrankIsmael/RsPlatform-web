import type { Metadata } from 'next'
import Link from 'next/link'
import BackofficeView from '@/components/backoffice/backoffice-view'

export const metadata: Metadata = { title: 'Backoffice demo del operador' }

// Demo pública (#31): no exige sesión ni redirige a login. #13 exigirá rol OPERATOR o ADMIN.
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
