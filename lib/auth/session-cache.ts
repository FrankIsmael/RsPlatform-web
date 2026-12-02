import type { QueryClient } from '@tanstack/react-query'
import type { SessionUser } from '../api/types.ts'
import { sessionKeys } from '../query-keys.ts'

export const SESSION_KEY = sessionKeys.current

// Se descarta todo menos la sesión: una consulta privada nueva queda cubierta sin registrarla aquí.
export function clearAccountCache(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] })
}

export async function endSession(queryClient: QueryClient): Promise<void> {
  // Un /auth/me en vuelo podría volver después y revivir la sesión cerrada.
  await queryClient.cancelQueries({ queryKey: SESSION_KEY })
  queryClient.setQueryData(SESSION_KEY, null)
  clearAccountCache(queryClient)
  queryClient.getMutationCache().clear()
}

// Se borra también la sesión anterior: sin observadores, invalidarla no la vuelve a pedir,
// y si /auth/me falla no debe quedar la cuenta de antes.
export async function startSession(
  queryClient: QueryClient,
  fetchSession: () => Promise<SessionUser | null>,
): Promise<SessionUser | null> {
  await queryClient.cancelQueries({ queryKey: SESSION_KEY })
  clearAccountCache(queryClient)
  queryClient.removeQueries({ queryKey: SESSION_KEY })
  return queryClient.fetchQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: 0 })
}
