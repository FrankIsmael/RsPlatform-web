import type { Metadata } from 'next'
import Link from 'next/link'
import BrokerPanel from '@/components/panel/broker-panel'

export const metadata: Metadata = { title: 'Panel demo de broker y propietario' }

// Demo pública (#30): no exige sesión ni redirige a login. El panel con sesión real es #12.
export default function PanelPage() {
  return (
    <>
      <header className="border-b border-ink/10 bg-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
          <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        </div>
      </header>
      <main id="contenido" className="flex-1">
        <BrokerPanel />
      </main>
    </>
  )
}
