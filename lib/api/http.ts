import axios, { type AxiosInstance } from 'axios'

export const HTTP_TIMEOUT_MS = 15_000

// Mensajes propios por familia de estado: nunca se muestra el cuerpo crudo del API.
const MESSAGES: Record<number, string> = {
  400: 'La solicitud no es válida.',
  401: 'Necesitas iniciar sesión.',
  403: 'No tienes permiso para esta acción.',
  404: 'No encontramos lo que buscas.',
  409: 'La acción choca con el estado actual.',
  422: 'Revisa los datos enviados.',
  429: 'Demasiadas solicitudes. Intenta de nuevo en un momento.',
}

export class ApiError extends Error {
  readonly status: number | null
  // Nombres de campo que el API rechazó en un 400; nunca el texto crudo del API.
  readonly fields: readonly string[]
  // Texto del API en un 409, solo para reconocer el motivo; nunca se muestra.
  readonly detail: string

  constructor(status: number | null, message: string, fields: readonly string[] = [], detail = '') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
    this.detail = detail
  }
}

// class-validator responde `message: ['email must be an email']`: de cada frase solo se toma el campo.
function rejectedFields(data: unknown): string[] {
  if (typeof data !== 'object' || data === null || !('message' in data)) return []
  const { message } = data
  const list = Array.isArray(message) ? message : [message]
  const names = list.flatMap((m) => (typeof m === 'string' ? [m.split(' ')[0]] : []))
  return [...new Set(names)]
}

function conflictDetail(data: unknown): string {
  return typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string' ? data.message : ''
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null
    if (status === null) {
      const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      return new ApiError(null, timedOut ? 'El servidor tardó demasiado en responder.' : 'No pudimos conectar con el servidor.')
    }
    const message = MESSAGES[status] ?? (status >= 500 ? 'Algo falló de nuestro lado. Intenta de nuevo.' : 'No pudimos completar la solicitud.')
    return new ApiError(status, message, status === 400 ? rejectedFields(error.response?.data) : [], status === 409 ? conflictDetail(error.response?.data) : '')
  }
  return new ApiError(null, 'Ocurrió un error inesperado.')
}

// Sin barra final, para que `${base}/assets` nunca produzca `//assets`.
export function resolveApiBaseUrl(raw: string | undefined = process.env.NEXT_PUBLIC_API_URL): string {
  const value = raw?.trim().replace(/\/+$/, '')
  if (!value) throw new Error('Falta NEXT_PUBLIC_API_URL: define la URL base del API (p. ej. http://localhost:3001).')
  return value
}

// En servidor: API_INTERNAL_URL (red interna) si existe; si no, la URL pública.
export function resolveServerApiBaseUrl(
  internal: string | undefined = process.env.API_INTERNAL_URL,
  publicUrl: string | undefined = process.env.NEXT_PUBLIC_API_URL,
): string {
  return internal?.trim() ? resolveApiBaseUrl(internal) : resolveApiBaseUrl(publicUrl)
}

function build(baseURL: string, withCredentials: boolean): AxiosInstance {
  const instance = axios.create({ baseURL, withCredentials, timeout: HTTP_TIMEOUT_MS })
  instance.interceptors.response.use(undefined, (error: unknown) => Promise.reject(toApiError(error)))
  return instance
}

// La sesión viaja solo en la cookie httpOnly: no se agrega ningún header de autorización.
export const createHttp = (baseUrl: string = resolveApiBaseUrl()): AxiosInstance => build(baseUrl, true)

// Llamadas públicas desde el servidor: nunca lleva la cookie de sesión. Los errores pasan por toApiError.
export const createServerHttp = (baseUrl: string = resolveServerApiBaseUrl()): AxiosInstance => build(baseUrl, false)

let instance: AxiosInstance | null = null

// Perezosa: NEXT_PUBLIC_API_URL se lee al primer uso, no al importar el módulo.
export function http(): AxiosInstance {
  instance ??= createHttp()
  return instance
}
