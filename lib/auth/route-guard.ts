import type { UserRole } from '../api/types.ts'

export const AUTH_COOKIE_NAME = 'access_token'
export const DEFAULT_AFTER_LOGIN = '/dashboard'

// Solo estas zonas pasan por el proxy; /confirmar/[token] y lo público nunca.
const PROTECTED: ReadonlyArray<{ prefix: string; roles: readonly UserRole[] }> = [
  { prefix: '/panel', roles: ['BROKER', 'OWNER', 'ADMIN'] },
  { prefix: '/backoffice', roles: ['OPERATOR', 'ADMIN'] },
]

export type RouteDecision = { type: 'next' } | { type: 'redirect'; to: string }

const inZone = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`)

export function rolesFor(pathname: string): readonly UserRole[] | null {
  return PROTECTED.find((zone) => inZone(pathname, zone.prefix))?.roles ?? null
}

// Sin variable vale la demo, como en lib/api/demo-instance.ts. Un valor desconocido protege.
export const isMockSource = (source: string | undefined): boolean => (source || 'mock') === 'mock'

// Evita la redirección abierta: solo rutas relativas del propio sitio, y nunca /login ni
// /register (eso haría un bucle tras iniciar sesión).
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return DEFAULT_AFTER_LOGIN
  if (/[\u0000-\u001f\\]/.test(raw)) return DEFAULT_AFTER_LOGIN
  const path = raw.split(/[?#]/)[0]
  if (inZone(path, '/login') || inZone(path, '/register')) return DEFAULT_AFTER_LOGIN
  return raw
}

export interface RouteInput {
  pathname: string
  search: string
  dataSource: string | undefined
  hasSessionCookie: boolean
  // Rol que devolvió el API para la cookie (firma verificada allá); null si no hay sesión válida.
  role: UserRole | null
}

export function decideRoute({ pathname, search, dataSource, hasSessionCookie, role }: RouteInput): RouteDecision {
  const allowed = rolesFor(pathname)
  if (!allowed || isMockSource(dataSource)) return { type: 'next' }
  if (!hasSessionCookie || role === null) {
    return { type: 'redirect', to: `/login?next=${encodeURIComponent(`${pathname}${search}`)}` }
  }
  return allowed.includes(role) ? { type: 'next' } : { type: 'redirect', to: '/' }
}
