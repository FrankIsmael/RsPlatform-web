import { isAnalyticsAllowed } from './analytics-consent.ts'

// Eventos del PRD §10 que envía el navegador a POST /events (RsPlatform-api#17). Los demás los registra
// la API junto con el cambio que los origina y no los acepta de un cliente.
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
] as const

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number]

export type AnalyticsProperties = Record<string, string | number | boolean | null>

const ENDPOINT_PATH = '/events'

// Límites del API (analytics.service.ts): más allá de ellos el evento se rechaza, así que no se envía.
const MAX_PROP_KEYS = 20
const MAX_PROP_STRING_LENGTH = 200
const MAX_PROPS_BYTES = 2048

// El enlace de confirmación es un secreto de un solo uso: nunca sale en la ruta que se manda a analítica.
// El id de la propiedad tampoco: la API rechaza como teléfono un texto con 10 dígitos o más, y el id ya va en asset_id.
export const sanitizePath = (pathname: string): string =>
  pathname.replace(/^\/confirmar\/.*$/, '/confirmar/:token').replace(/^\/propiedad\/[^/]+/, '/propiedad/:id')

// La API sólo acepta claves snake_case (^[a-z][a-z0-9_]{0,39}$).
const toSnakeKey = (key: string): string => key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()

const fitsApiLimits = (props: AnalyticsProperties): boolean => {
  const entries = Object.entries(props)
  if (entries.length > MAX_PROP_KEYS) return false
  if (entries.some(([, value]) => typeof value === 'string' && value.length > MAX_PROP_STRING_LENGTH)) return false
  return new TextEncoder().encode(JSON.stringify(props)).length <= MAX_PROPS_BYTES
}

export function track(name: AnalyticsEventName, properties: AnalyticsProperties = {}): void {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL
    if (typeof window === 'undefined' || !baseUrl) return
    if (!(ANALYTICS_EVENTS as readonly string[]).includes(name)) return
    if (!isAnalyticsAllowed()) return

    const props: AnalyticsProperties = Object.fromEntries(
      Object.entries(properties).map(([key, value]) => [toSnakeKey(key), value]),
    )
    props.path = sanitizePath(window.location.pathname)
    if (!fitsApiLimits(props)) return

    void fetch(`${baseUrl}${ENDPOINT_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, props }),
      keepalive: true,
    }).catch(() => undefined)
  } catch {
    // La analítica nunca debe romper la UI.
  }
}
