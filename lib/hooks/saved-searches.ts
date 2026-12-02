'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createRemoteSavedSearch, deleteRemoteSavedSearch, listRemoteSavedSearches, setRemoteSavedSearchPaused,
} from '../api/saved-searches-remote.ts'
import { ApiError } from '../api/http.ts'
import type { SavedSearchInput } from '../api/types.ts'

export const SAVED_SEARCHES_KEY = ['saved-searches'] as const

export const useSavedSearches = (enabled = true) =>
  useQuery({ queryKey: SAVED_SEARCHES_KEY, queryFn: () => listRemoteSavedSearches(), enabled })

function useSavedMutation<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: SAVED_SEARCHES_KEY }) })
}

export const useCreateSavedSearch = () => useSavedMutation((input: SavedSearchInput) => createRemoteSavedSearch(input))
export const usePauseSavedSearch = () =>
  useSavedMutation(({ id, paused }: { id: string; paused: boolean }) => setRemoteSavedSearchPaused(id, paused))
export const useDeleteSavedSearch = () => useSavedMutation((id: string) => deleteRemoteSavedSearch(id))

// 409 = el API ya aplicó el tope de búsquedas guardadas.
export const isLimitError = (e: unknown): boolean => e instanceof ApiError && e.status === 409
