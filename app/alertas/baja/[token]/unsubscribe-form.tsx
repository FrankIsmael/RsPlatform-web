'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { unsubscribe } from './actions'
import type { UnsubscribeResult } from '@/lib/api/saved-searches-remote'

const TEXT: Record<UnsubscribeResult, string> = {
  DONE: 'Listo: ya no recibirás avisos de esta búsqueda.',
  INVALID: 'Este enlace ya no sirve. Si sigues recibiendo avisos, pausa o borra la búsqueda desde tu cuenta.',
  ERROR: 'No pudimos darte de baja ahora. Intenta de nuevo en un momento.',
}

// Un clic confirma la baja: abrir el enlace no la hace sola (los filtros de correo abren los enlaces).
export default function UnsubscribeForm({ token }: { token: string }) {
  const [result, setResult] = useState<UnsubscribeResult | null>(null)
  const [pending, start] = useTransition()
  return (
    <div>
      <h1 className="text-2xl font-semibold leading-snug text-ink">Darte de baja de los avisos</h1>
      {result === null || result === 'ERROR' ? (
        <>
          <p className="mt-2 text-sm text-slate">No necesitas cuenta. Dejarás de recibir avisos de esta búsqueda guardada.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => setResult(await unsubscribe(token)))}
            className="mt-6 w-full rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep disabled:opacity-60"
          >
            Dejar de recibir avisos
          </button>
        </>
      ) : null}
      {result && <p role={result === 'DONE' ? 'status' : 'alert'} className="mt-4 text-ink">{TEXT[result]}</p>}
      {result === 'DONE' && <Link href="/buscar" className="mt-4 inline-block font-semibold text-forest underline">Seguir buscando</Link>}
    </div>
  )
}
