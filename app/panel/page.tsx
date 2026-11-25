import type { Metadata } from 'next'
import AppHeader from '@/components/features/app-header'
import BrokerPanel from '@/components/panel/broker-panel'

export const metadata: Metadata = { title: 'Panel de broker y propietario' }

export default function PanelPage() {
  return (
    <>
      <AppHeader />
      <main id="contenido" className="flex-1">
        <BrokerPanel />
      </main>
    </>
  )
}
