import { ApiError } from './api/http.ts'

// Una sola reintentada, y solo si el fallo es de red (sin status) o un 5xx; los 4xx son del cliente y no mejoran.
export const MAX_QUERY_RETRIES = 1

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false
  if (!(error instanceof ApiError)) return false
  return error.status === null || error.status >= 500
}
