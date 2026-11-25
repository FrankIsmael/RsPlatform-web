import {
  applyRemoteOpsAction,
  decideRemoteDuplicate,
  decideRemoteSource,
  getRemoteDuplicateQueue,
  getRemoteOperatorName,
  getRemoteOpsQueue,
  getRemoteSourceQueue,
} from './backoffice-remote.ts'
import { dataSource, demoStore } from './demo-instance.ts'
import {
  applyOpsCaseAction,
  decideDuplicateCase,
  decideSourceCase,
  listDuplicateQueue,
  listOpsQueue,
  listSourceQueue,
  OPERATOR_NAME,
} from './backoffice-store.ts'
import type {
  DuplicateCaseView,
  DuplicateVerdict,
  OpsAction,
  OpsCase,
  OpsCaseView,
  OpsQueue,
  SourceAction,
  SourceQueueItem,
} from './types.ts'

export const isRemoteBackoffice = (): boolean => dataSource() === 'api'

// Backoffice del operador: demo (#31) con NEXT_PUBLIC_DATA_SOURCE=mock, API real con =api.
export async function getOperatorName(): Promise<string> {
  if (dataSource() === 'api') return getRemoteOperatorName()
  return OPERATOR_NAME
}

export async function getSourceQueue(): Promise<SourceQueueItem[]> {
  if (dataSource() === 'api') return getRemoteSourceQueue()
  return structuredClone(listSourceQueue(demoStore()))
}

export async function decideSource(sourceId: string, action: SourceAction, note?: string): Promise<SourceQueueItem | null> {
  if (dataSource() === 'api') return decideRemoteSource(sourceId, action, undefined, note)
  return structuredClone(decideSourceCase(demoStore(), sourceId, action))
}

export async function getDuplicateQueue(): Promise<DuplicateCaseView[]> {
  if (dataSource() === 'api') return getRemoteDuplicateQueue()
  return structuredClone(listDuplicateQueue(demoStore()))
}

export async function decideDuplicate(caseId: string, verdict: DuplicateVerdict): Promise<DuplicateCaseView> {
  if (dataSource() === 'api') return decideRemoteDuplicate(caseId, verdict)
  return structuredClone(decideDuplicateCase(demoStore(), caseId, verdict))
}

export async function getOpsQueue(queue: OpsQueue): Promise<OpsCaseView[]> {
  if (dataSource() === 'api') return getRemoteOpsQueue(queue)
  return structuredClone(listOpsQueue(demoStore(), queue))
}

export async function applyOpsAction(caseId: string, action: OpsAction, queue?: OpsQueue): Promise<OpsCase> {
  if (dataSource() === 'api') {
    if (!queue) throw new Error('Falta la cola del caso')
    return applyRemoteOpsAction(queue, caseId, action)
  }
  return structuredClone(applyOpsCaseAction(demoStore(), caseId, action))
}
