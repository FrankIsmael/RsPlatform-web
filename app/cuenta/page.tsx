import type { Metadata } from 'next'
import Link from 'next/link'
import AccountView from '@/components/account/account-view'

export const metadata: Metadata = { title: 'Mi cuenta' }

export default function AccountPage() {
  return (
    <>
      <header className="border-b border-ink/10 bg-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
          <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        </div>
      </header>
      <main id="contenido" className="flex-1">
        <AccountView />
      </main>
    </>
  )
}
