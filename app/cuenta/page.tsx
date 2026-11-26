import type { Metadata } from 'next'
import AppHeader from '@/components/features/app-header'
import AccountView from '@/components/account/account-view'

// Los requerimientos son privados: esta página no se indexa.
export const metadata: Metadata = { title: 'Mi cuenta', robots: { index: false, follow: false } }

export default function AccountPage() {
  return (
    <>
      <AppHeader />
      <main id="contenido" className="flex-1">
        <AccountView />
      </main>
    </>
  )
}
