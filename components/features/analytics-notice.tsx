'use client'

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { getAnalyticsConsent, setAnalyticsConsent, type AnalyticsConsent } from '@/lib/analytics-consent'

const noSubscribe = () => () => {}
const isUndecided = () => getAnalyticsConsent() === null
const serverSnapshot = () => false

export function AnalyticsNotice() {
  const undecided = useSyncExternalStore(noSubscribe, isUndecided, serverSnapshot)
  const [decided, setDecided] = useState(false)

  if (!undecided || decided) return null

  const decide = (value: AnalyticsConsent) => {
    setAnalyticsConsent(value)
    setDecided(true)
  }

  return (
    <div role="region" aria-label="Aviso de analítica" className="fixed inset-x-0 bottom-0 z-50 border-t border-ink/10 bg-paper p-4 shadow-lg">
      <p className="text-sm text-ink">
        Medimos el uso de la plataforma para mejorarla. No enviamos tu nombre ni tu contacto.{' '}
        <Link href="/privacidad" className="font-semibold text-forest underline">Aviso de privacidad</Link>
      </p>
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={() => decide('ACCEPTED')} className="flex-1 rounded-md bg-forest px-4 py-2 text-sm font-semibold text-paper hover:bg-forest-deep">
          Aceptar
        </button>
        <button type="button" onClick={() => decide('REJECTED')} className="flex-1 rounded-md border-2 border-forest px-4 py-2 text-sm font-semibold text-forest">
          Rechazar
        </button>
      </div>
    </div>
  )
}
