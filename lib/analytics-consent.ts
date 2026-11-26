const CONSENT_KEY = 'rs_analytics_consent'

export type AnalyticsConsent = 'ACCEPTED' | 'REJECTED'

const storageOf = (): Storage | undefined => {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

export function getAnalyticsConsent(storage: Storage | undefined = storageOf()): AnalyticsConsent | null {
  try {
    const value = storage?.getItem(CONSENT_KEY)
    return value === 'ACCEPTED' || value === 'REJECTED' ? value : null
  } catch {
    return null
  }
}

export function setAnalyticsConsent(value: AnalyticsConsent, storage: Storage | undefined = storageOf()): void {
  try {
    storage?.setItem(CONSENT_KEY, value)
  } catch {
    // Sin almacenamiento disponible el visitante queda sin decisión guardada.
  }
}

// Sin decisión guardada se envía: sólo un rechazo explícito detiene la analítica.
export function isAnalyticsAllowed(storage: Storage | undefined = storageOf()): boolean {
  return getAnalyticsConsent(storage) !== 'REJECTED'
}
