'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getSession, login, logout, register, type AuthCredentials } from '../api/auth.api.ts'
import { sessionKeys } from '../query-keys.ts'
import { SESSION_KEY, endSession, startSession } from '../auth/session-cache.ts'

export { SESSION_KEY }

// `user` es null sin sesión; un 401 nunca llega como error.
export function useSession() {
  const query = useQuery({ queryKey: sessionKeys.current, queryFn: () => getSession(), staleTime: 60_000 })
  const user = query.data ?? null
  return { user, role: user?.role ?? null, isPending: query.isPending, isLoading: query.isLoading, isError: query.isError, isAuthenticated: user !== null }
}

// Devuelve la sesión recién creada para que la pantalla decida el destino por rol.
function useAuthMutation(fn: (credentials: AuthCredentials) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (credentials: AuthCredentials) => {
      await fn(credentials)
      return startSession(queryClient, () => getSession())
    },
  })
}

export const useLogin = () => useAuthMutation((c) => login(c))
export const useRegister = () => useAuthMutation((c) => register(c))

// `onLoggedOut` va en las opciones del hook: el botón se desmonta al quedar sin sesión
// y un callback pasado a `mutate` ya no se ejecutaría.
export function useLogout(onLoggedOut?: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => logout(),
    onSuccess: async () => {
      await endSession(queryClient)
      onLoggedOut?.()
    },
  })
}
