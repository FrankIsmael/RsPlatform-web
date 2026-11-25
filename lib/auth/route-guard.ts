import type { UserRole } from '../api/types.ts'

export const AUTH_COOKIE_NAME = 'access_token'
export const DEFAULT_AFTER_LOGIN = '/'

// Solo estas zonas pasan por el proxy; /confirmar/[token] y lo público nunca.
const PROTECTED: ReadonlyArray<{ prefix: string; roles: readonly UserRole[] }> = [
  { prefix: '/panel', roles: ['BROKER', 'OWNER', 'ADMIN'] },
  { prefix: '/backoffice', roles: ['OPERATOR', 'ADMIN'] },
  { prefix: '/cuenta', roles: ['SEEKER', 'CORPORATE'] },
]

const ROLE_HOME: Record<UserRole, string> = {
  SEEKER: '/cuenta',
  CORPORATE: '/cuenta',
  BROKER: '/panel',
  OWNER: '/panel',
  OPERATOR: '/backoffice',
  ADMIN: '/backoffice',
}

export const homeForRole = (role: UserRole): string => ROLE_HOME[role]

export type RouteDecision = { type: 'next' } | { type: 'redirect'; to: string }

const inZone = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`)

export function rolesFor(pathname: string): readonly UserRole[] | null {
  return PROTECTED.find((zone) => inZone(pathname, zone.prefix))?.roles ?? null
}

// Evita la redirección abierta: solo rutas relativas del propio sitio, y nunca /login ni
// /register (eso haría un bucle tras iniciar sesión). /dashboard ya no existe: los marcadores
// viejos caerían en 404.
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return DEFAULT_AFTER_LOGIN
  if (/[\u0000-\u001f\\]/.test(raw)) return DEFAULT_AFTER_LOGIN
  const path = raw.split(/[?#]/)[0]
  if (inZone(path, '/login') || inZone(path, '/register') || inZone(path, '/dashboard')) return DEFAULT_AFTER_LOGIN
  return raw
}

// Respeta ?next= solo si es una ruta válida para el rol; si no, lleva a la pantalla de su rol.
export function resolveAfterLogin(raw: string | null | undefined, role: UserRole | null): string {
  if (role === null) return safeNextPath(raw)
  const next = safeNextPath(raw)
  if (next !== raw) return homeForRole(role)
  const allowed = rolesFor(next.split(/[?#]/)[0])
  return allowed === null || allowed.includes(role) ? next : homeForRole(role)
}

export interface RouteInput {
  pathname: string
  search: string
  hasSessionCookie: boolean
  // Rol que devolvió el API para la cookie (firma verificada allá); null si no hay sesión válida.
  role: UserRole | null
}

export function decideRoute({ pathname, search, hasSessionCookie, role }: RouteInput): RouteDecision {
  const allowed = rolesFor(pathname)
  if (!allowed) return { type: 'next' }
  if (!hasSessionCookie || role === null) {
    return { type: 'redirect', to: `/login?next=${encodeURIComponent(`${pathname}${search}`)}` }
  }
  return allowed.includes(role) ? { type: 'next' } : { type: 'redirect', to: '/' }
}
