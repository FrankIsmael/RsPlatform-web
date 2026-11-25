'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getSession, login, logout, register, type AuthCredentials } from '../api/auth.api.ts'

export const SESSION_KEY = ['session'] as const

// `user` es null sin sesión; un 401 nunca llega como error.
export function useSession() {
  const query = useQuery({ queryKey: SESSION_KEY, queryFn: () => getSession(), staleTime: 60_000 })
  const user = query.data ?? null
  return { user, role: user?.role ?? null, isLoading: query.isLoading, isError: query.isError, isAuthenticated: user !== null }
}

// Devuelve la sesión recién creada para que la pantalla decida el destino por rol.
function useAuthMutation(fn: (credentials: AuthCredentials) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (credentials: AuthCredentials) => {
      await fn(credentials)
      return getSession()
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION_KEY }),
  })
}

export const useLogin = () => useAuthMutation((c) => login(c))
export const useRegister = () => useAuthMutation((c) => register(c))

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => logout(),
    onSuccess: () => queryClient.setQueryData(SESSION_KEY, null),
  })
}
