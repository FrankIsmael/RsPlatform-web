import type { Metadata } from 'next'
import AppHeader from '@/components/features/app-header'
import AccountView from '@/components/account/account-view'

export const metadata: Metadata = { title: 'Mi cuenta' }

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
