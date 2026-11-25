import type { QueryClient } from '@tanstack/react-query'

export const SESSION_KEY = ['session'] as const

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
