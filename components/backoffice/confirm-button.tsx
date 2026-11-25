'use client'

import { useState } from 'react'

interface Props {
  label: string
  confirm: boolean
  disabled?: boolean
  onConfirm: () => void
}

const BUTTON = 'rounded-md border border-forest px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest hover:text-paper disabled:opacity-50'

// Las acciones destructivas piden una segunda pulsación explícita; las demás se envían directo.
export default function ConfirmButton({ label, confirm, disabled, onConfirm }: Props) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button type="button" disabled={disabled} onClick={() => (confirm ? setAsking(true) : onConfirm())} className={BUTTON}>
        {label}
      </button>
    )
  }
  return (
    <span role="group" aria-label={`Confirmar: ${label}`} className="flex flex-wrap items-center gap-2 rounded-md border border-red-800/40 px-2 py-1">
      <span className="text-sm text-ink">¿Seguro? Esta acción queda registrada.</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
        className="rounded-md bg-red-800 px-3 py-1.5 text-sm font-semibold text-paper disabled:opacity-50"
      >
        Sí, {label.toLowerCase()}
      </button>
      <button type="button" onClick={() => setAsking(false)} className={BUTTON}>Cancelar</button>
    </span>
  )
}
