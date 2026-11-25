'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  applyOpsAction,
  decideDuplicate,
  decideSource,
  getDuplicateQueue,
  getOperatorName,
  getOpsQueue,
  getSourceQueue,
} from '../api/backoffice.api.ts'
import { track } from '../analytics.ts'
import type { DuplicateVerdict, OpsAction, OpsQueue, SourceAction } from '../api/types.ts'

// Cualquier decisión puede cambiar lo que ve el público o el panel: se refresca todo lo que depende del store.
const PUBLIC_KEYS = [['assets'], ['asset'], ['corridors'], ['sources'], ['panel']]

export const useOperatorName = () =>
  useQuery({ queryKey: ['backoffice', 'operator'], queryFn: getOperatorName, staleTime: Infinity })

export const useSourceQueue = () => useQuery({ queryKey: ['backoffice', 'sources'], queryFn: getSourceQueue })

export const useDuplicateQueue = () => useQuery({ queryKey: ['backoffice', 'duplicates'], queryFn: getDuplicateQueue })

export const useOpsQueue = (queue: OpsQueue) =>
  useQuery({ queryKey: ['backoffice', 'ops', queue], queryFn: () => getOpsQueue(queue) })

function useInvalidateAll() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['backoffice'] })
    for (const queryKey of PUBLIC_KEYS) void qc.invalidateQueries({ queryKey })
  }
}

export function useDecideSource() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ sourceId, action }: { sourceId: string; action: SourceAction }) => decideSource(sourceId, action),
    onSuccess: (source, { action }) => {
      if (action === 'PAUSE') track('source_paused', { sourceId: source.id })
      invalidate()
    },
  })
}

export function useDecideDuplicate() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ caseId, verdict }: { caseId: string; verdict: DuplicateVerdict }) => decideDuplicate(caseId, verdict),
    onSuccess: invalidate,
  })
}

export function useApplyOpsAction() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ caseId, action, queue }: { caseId: string; action: OpsAction; queue: OpsQueue }) =>
      applyOpsAction(caseId, action, queue),
    onSuccess: invalidate,
  })
}
