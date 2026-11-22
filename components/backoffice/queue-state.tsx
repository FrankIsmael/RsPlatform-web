interface Props {
  isLoading: boolean
  isError: boolean
  isEmpty: boolean
  label: string
  empty: string
  onRetry: () => void
}

// Carga, error y vacío comunes a todas las colas.
export default function QueueState({ isLoading, isError, isEmpty, label, empty, onRetry }: Props) {
  if (isLoading) return <div className="h-28 animate-pulse rounded-xl border border-ink/10 bg-paper" aria-busy="true" aria-label={`Cargando ${label}`} />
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
