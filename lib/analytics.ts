// Eventos del PRD §10. Se envían a la API [C11] cuando esté disponible.
export const ANALYTICS_EVENTS = [
  'search_submitted',
  'result_viewed',
  'property_viewed',
  'requirement_started',
  'requirement_completed',
  'match_shown',
  'match_saved',
  'contact_requested',
  'whatsapp_opened',
  'visit_requested',
  'lead_assigned',
  'lead_contacted',
  'availability_confirmed',
  'listing_updated',
  'source_paused',
] as const

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number]

export type AnalyticsProperties = Record<string, string | number | boolean | null>

const ENDPOINT_PATH = '/analytics/events'

// El enlace de confirmación es un secreto de un solo uso: nunca sale en la ruta que se manda a analítica.
export const sanitizePath = (pathname: string): string => pathname.replace(/^\/confirmar\/.*$/, '/confirmar/:token')

export function track(name: AnalyticsEventName, properties: AnalyticsProperties = {}): void {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL
  if (typeof window === 'undefined' || !baseUrl) return

  const payload = JSON.stringify({
    name,
    properties,
    path: sanitizePath(window.location.pathname),
    occurredAt: new Date().toISOString(),
  })
  const url = `${baseUrl}${ENDPOINT_PATH}`

  try {
    const blob = new Blob([payload], { type: 'application/json' })
    if (navigator.sendBeacon?.(url, blob)) return
    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      credentials: 'include',
    }).catch(() => undefined)
  } catch {
    // La analítica nunca debe romper la UI.
  }
}
