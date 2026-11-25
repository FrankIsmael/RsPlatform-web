import type { AxiosInstance } from 'axios'
import { ApiError, http } from './http.ts'
import { USER_ROLES, type SessionUser, type UserRole } from './types.ts'

export interface AuthCredentials {
  email: string
  password: string
}

// La cookie httpOnly la fija el API; el cuerpo de login/register no trae token ni usuario.
export async function login(credentials: AuthCredentials, client: AxiosInstance = http()): Promise<void> {
  await client.post('/auth/login', credentials)
}

export async function register(credentials: AuthCredentials, client: AxiosInstance = http()): Promise<void> {
  await client.post('/auth/register', credentials)
}

export async function logout(client: AxiosInstance = http()): Promise<void> {
  await client.post('/auth/logout')
}

export const isRole = (value: unknown): value is UserRole => USER_ROLES.includes(value as UserRole)

// Se copian solo id, email y rol: un hash u otro campo extra nunca llega al estado.
export function toSessionUser(data: unknown): SessionUser | null {
  if (typeof data !== 'object' || data === null) return null
  const { id, email, role } = data as Record<string, unknown>
  if (typeof id !== 'string' || typeof email !== 'string' || !isRole(role)) return null
  return { id, email, role }
}

// 401 significa «sin sesión» (cookie ausente o vencida), no un error de pantalla.
export async function getSession(client: AxiosInstance = http()): Promise<SessionUser | null> {
  try {
    const res = await client.get('/auth/me')
    return toSessionUser(res.data)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

// El proxy corre en cada navegación protegida: no puede esperar los 15 s del cliente general.
export const PROXY_SESSION_TIMEOUT_MS = 3_000

// Para el proxy (servidor): reenvía la cookie al API, que verifica la firma del JWT y
// responde el rol. Cualquier falla (incluido el tiempo límite) cuenta como «sin sesión»: el proxy falla cerrado.
// El cliente se resuelve dentro del try: sin NEXT_PUBLIC_API_URL, http() lanza y eso también es «sin sesión».
export async function getSessionForCookie(
  cookieHeader: string,
  client?: AxiosInstance,
  timeoutMs: number = PROXY_SESSION_TIMEOUT_MS,
): Promise<SessionUser | null> {
  try {
    const res = await (client ?? http()).get('/auth/me', { headers: { cookie: cookieHeader }, timeout: timeoutMs })
    return toSessionUser(res.data)
  } catch {
    return null
  }
}
