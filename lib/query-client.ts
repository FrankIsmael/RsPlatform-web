import { QueryClient } from '@tanstack/react-query'
import { shouldRetryQuery, QUERY_RETRY_DELAY_MS } from './query-retry.ts'

// Cliente del navegador: una reintentada solo en fallo de red o 5xx.
export const makeQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: shouldRetryQuery, retryDelay: QUERY_RETRY_DELAY_MS },
      mutations: { retry: false },
    },
  })

// Cliente del servidor (SSR): sin reintentos, para no bloquear el HTML si la API falla.
export const makeServerQueryClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
