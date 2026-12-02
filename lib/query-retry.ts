import axios from 'axios'
import { ApiError, toApiError } from './api/http.ts'

// Una sola reintentada, y solo si el fallo es de red (sin status) o un 5xx; los 4xx son del cliente y no mejoran.
export const MAX_QUERY_RETRIES = 1
export const QUERY_RETRY_DELAY_MS = 500

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false
  // Se normaliza solo lo del API o de axios; un error de programación (TypeError, etc.) no se reintenta.
  if (!(error instanceof ApiError) && !axios.isAxiosError(error)) return false
  const { status } = toApiError(error)
  return status === null || status >= 500
}
