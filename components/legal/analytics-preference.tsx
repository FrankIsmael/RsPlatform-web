'use client'

import { useSyncExternalStore } from 'react'
import { getAnalyticsConsent, setAnalyticsConsent, subscribeToAnalyticsConsent } from '@/lib/analytics-consent'

const serverSnapshot = () => null

const STATUS = {
  ACCEPTED: 'Aceptaste la analítica en este navegador.',
  REJECTED: 'Rechazaste la analítica en este navegador.',
  UNDECIDED: 'Aún no eliges. Mientras no la rechaces, la analítica está activa.',
}

export default function AnalyticsPreference() {
  const consent = useSyncExternalStore(subscribeToAnalyticsConsent, getAnalyticsConsent, serverSnapshot)

  return (
    <div className="mt-3">
      <p role="status" className="font-semibold">{STATUS[consent ?? 'UNDECIDED']}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" aria-pressed={consent === 'ACCEPTED'} onClick={() => setAnalyticsConsent('ACCEPTED')} className="rounded-md border-2 border-forest px-4 py-2 text-sm font-semibold text-forest aria-pressed:bg-forest aria-pressed:text-paper">
          Aceptar analítica
        </button>
        <button type="button" aria-pressed={consent === 'REJECTED'} onClick={() => setAnalyticsConsent('REJECTED')} className="rounded-md border-2 border-forest px-4 py-2 text-sm font-semibold text-forest aria-pressed:bg-forest aria-pressed:text-paper">
          Rechazar analítica
        </button>
      </div>
    </div>
  )
}
