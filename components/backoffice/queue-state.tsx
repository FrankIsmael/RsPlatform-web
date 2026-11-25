import { FORBIDDEN_MESSAGE, isForbidden } from '@/lib/utils/backoffice-labels'

interface Props {
  isLoading: boolean
  isError: boolean
  error?: unknown
  isEmpty: boolean
  label: string
  empty: string
  onRetry: () => void
}

// Carga, error y vacío comunes a todas las colas.
export default function QueueState({ isLoading, isError, error, isEmpty, label, empty, onRetry }: Props) {
  if (isLoading) return <div className="h-28 animate-pulse rounded-xl border border-ink/10 bg-paper" aria-busy="true" aria-label={`Cargando ${label}`} />
  if (isError && isForbidden(error))
    return (
      <div role="alert" className="rounded-xl border border-red-800/40 bg-paper p-4 text-ink">
        <p className="font-semibold">{FORBIDDEN_MESSAGE}</p>
        <p className="mt-1 text-sm">Tu cuenta no puede ver {label}. Pide acceso de operador.</p>
      </div>
    )
  if (isError)
    return (
      <div role="alert" className="rounded-xl border border-red-800/40 bg-paper p-4 text-ink">
        <p>No pudimos cargar {label}.</p>
        <button type="button" onClick={onRetry} className="mt-2 font-semibold text-forest underline">Reintentar</button>
      </div>
    )
  if (isEmpty) return <p className="rounded-xl border border-ink/15 bg-paper p-4 text-ink">{empty}</p>
  return null
}
