const CONSENT_KEY = 'rs_analytics_consent'

export type AnalyticsConsent = 'ACCEPTED' | 'REJECTED'

// Sólo se usa cuando el almacenamiento no puede guardar la decisión: así un rechazo no se pierde.
let unsavedDecision: AnalyticsConsent | null = null

const listeners = new Set<() => void>()

export function subscribeToAnalyticsConsent(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const storageOf = (): Storage | undefined => {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

export function getAnalyticsConsent(storage: Storage | undefined = storageOf()): AnalyticsConsent | null {
  if (unsavedDecision) return unsavedDecision
  try {
    const value = storage?.getItem(CONSENT_KEY)
    if (value === 'ACCEPTED' || value === 'REJECTED') return value
  } catch {
    // Sin lectura no hay decisión guardada.
  }
  return null
}

export function setAnalyticsConsent(value: AnalyticsConsent, storage: Storage | undefined = storageOf()): void {
  try {
    if (!storage) throw new Error('sin almacenamiento')
    storage.setItem(CONSENT_KEY, value)
    unsavedDecision = null
  } catch {
    unsavedDecision = value
  }
  for (const listener of listeners) listener()
}

// Sin decisión guardada se envía: sólo un rechazo explícito detiene la analítica.
export function isAnalyticsAllowed(storage: Storage | undefined = storageOf()): boolean {
  return getAnalyticsConsent(storage) !== 'REJECTED'
}
