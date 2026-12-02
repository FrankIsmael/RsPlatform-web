'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/http.ts'
import { searchUsers, updateUserRole } from '../api/users.api.ts'
import type { UserRole } from '../api/types.ts'
import { userKeys } from '../query-keys.ts'

export const useUserSearch = (email: string) =>
  useQuery({
    queryKey: userKeys.search(email),
    queryFn: () => searchUsers(email),
    enabled: email.length > 0,
    retry: (count, error) => !(error instanceof ApiError && error.status !== null && error.status < 500) && count < 2,
  })

export function useUpdateUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) => updateUserRole(id, role),
    // Un conflicto o un 404 dejan el resultado desactualizado: se recarga.
    onSettled: () => qc.invalidateQueries({ queryKey: userKeys.searches() }),
  })
}
