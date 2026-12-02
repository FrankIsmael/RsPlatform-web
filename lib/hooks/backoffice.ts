'use client'

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  applyOpsAction,
  assignSourceOwner,
  createSource,
  decideDuplicate,
  decideSource,
  getDuplicateQueue,
  getIngestedListings,
  getOperatorName,
  getOpsQueue,
  getSources,
  publishListings,
} from '../api/backoffice.api.ts'
import { ApiError } from '../api/http.ts'
import { assetKeys, backofficeKeys, corridorKeys, panelKeys, sourceKeys } from '../query-keys.ts'
import type { DuplicateVerdict, OpsAction, OpsQueue, SourceAction } from '../api/types.ts'

// Cualquier decisión puede cambiar lo que ve el público o el panel: se refresca todo lo que depende del store.
const PUBLIC_KEYS = [assetKeys.all, corridorKeys.all, sourceKeys.all, panelKeys.all]

// Un 403 no se arregla reintentando.
const retryUnlessForbidden = (count: number, error: unknown): boolean =>
  !(error instanceof ApiError && error.status === 403) && count < 2

export const useOperatorName = () =>
  useQuery({ queryKey: backofficeKeys.operator(), queryFn: getOperatorName, staleTime: Infinity })

export const useBackofficeSources = () =>
  useQuery({ queryKey: backofficeKeys.sources(), queryFn: getSources, retry: retryUnlessForbidden })

export const useIngestedListings = (offset: number) =>
  useQuery({ queryKey: backofficeKeys.publicationsPage(offset), queryFn: () => getIngestedListings(offset), retry: retryUnlessForbidden })

export const useDuplicateQueue = () =>
  useQuery({ queryKey: backofficeKeys.duplicates(), queryFn: getDuplicateQueue, retry: retryUnlessForbidden })

export const useOpsQueue = (queue: OpsQueue, enabled = true) =>
  useQuery({ queryKey: backofficeKeys.ops(queue), queryFn: () => getOpsQueue(queue), enabled, retry: retryUnlessForbidden })

function invalidatePublic(qc: QueryClient) {
  for (const queryKey of PUBLIC_KEYS) void qc.invalidateQueries({ queryKey })
}

// La promesa solo espera a las colas del backoffice; lo público se refresca por su cuenta.
function invalidateAll(qc: QueryClient): Promise<void> {
  invalidatePublic(qc)
  return qc.invalidateQueries({ queryKey: backofficeKeys.all })
}

// La promesa solo espera a la cola de publicaciones: otra cola lenta o caída no retiene el resultado.
function invalidateAfterPublish(qc: QueryClient): Promise<void> {
  invalidatePublic(qc)
  void qc.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === backofficeKeys.all[0] && queryKey[1] !== backofficeKeys.publications()[1] })
  return qc.invalidateQueries({ queryKey: backofficeKeys.publications() })
}

function useInvalidateAll() {
  const qc = useQueryClient()
  return () => {
    void invalidateAll(qc)
  }
}

// Se refresca también si falla: un tiempo de espera agotado no garantiza que el API no haya publicado.
// onSettled devuelve la promesa para no habilitar la selección sobre la cola vieja.
export const publishMutationOptions = (qc: QueryClient, publish: typeof publishListings = publishListings) => ({
  mutationFn: publish,
  onSettled: () => invalidateAfterPublish(qc),
})

export function usePublishListings() {
  return useMutation(publishMutationOptions(useQueryClient()))
}

// Un conflicto (otro operador ya movió el caso) deja la cola desactualizada: se recarga para mostrar el estado real.
const isConflict = (error: unknown): boolean => error instanceof ApiError && (error.status === 409 || error.status === 400)

export function useDecideSource() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ sourceId, action, note }: { sourceId: string; action: SourceAction; note?: string }) =>
      decideSource(sourceId, action, note),
    onSuccess: invalidate,
    onError: (error) => {
      if (isConflict(error)) invalidate()
    },
  })
}

export function useCreateSource() {
  const invalidate = useInvalidateAll()
  return useMutation({ mutationFn: createSource, onSuccess: invalidate })
}

export function useAssignSourceOwner() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ sourceId, ownerId }: { sourceId: string; ownerId: string }) => assignSourceOwner(sourceId, ownerId),
    onSuccess: invalidate,
  })
}

export function useDecideDuplicate() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ caseId, verdict }: { caseId: string; verdict: DuplicateVerdict }) => decideDuplicate(caseId, verdict),
    onSuccess: invalidate,
    onError: (error) => {
      if (isConflict(error)) invalidate()
    },
  })
}

export function useApplyOpsAction() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ caseId, action, queue }: { caseId: string; action: OpsAction; queue: OpsQueue }) =>
      applyOpsAction(caseId, action, queue),
    onSuccess: invalidate,
    onError: (error) => {
      if (isConflict(error)) invalidate()
    },
  })
}
