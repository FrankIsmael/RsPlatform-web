import type { Metadata } from 'next'
import AppHeader from '@/components/features/app-header'
import BackofficeView from '@/components/backoffice/backoffice-view'

export const metadata: Metadata = { title: 'Backoffice del operador' }

// proxy.ts exige OPERATOR o ADMIN (#50).
export default function BackofficePage() {
  return (
    <>
      <AppHeader />
      <main id="contenido" className="flex-1">
        <BackofficeView />
      </main>
    </>
  )
}
