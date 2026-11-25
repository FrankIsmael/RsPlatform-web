import {
  applyRemoteOpsAction,
  decideRemoteDuplicate,
  decideRemoteSource,
  getRemoteDuplicateQueue,
  getRemoteOperatorName,
  getRemoteOpsQueue,
  getRemoteSourceQueue,
} from './backoffice-remote.ts'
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

export const getOperatorName = (): Promise<string> => getRemoteOperatorName()

export const getSourceQueue = (): Promise<SourceQueueItem[]> => getRemoteSourceQueue()

export const decideSource = (sourceId: string, action: SourceAction, note?: string): Promise<SourceQueueItem | null> =>
  decideRemoteSource(sourceId, action, undefined, note)

export const getDuplicateQueue = (): Promise<DuplicateCaseView[]> => getRemoteDuplicateQueue()

export const decideDuplicate = (caseId: string, verdict: DuplicateVerdict): Promise<DuplicateCaseView> =>
  decideRemoteDuplicate(caseId, verdict)

export const getOpsQueue = (queue: OpsQueue): Promise<OpsCaseView[]> => getRemoteOpsQueue(queue)

export function applyOpsAction(caseId: string, action: OpsAction, queue?: OpsQueue): Promise<OpsCase> {
  if (!queue) throw new Error('Falta la cola del caso')
  return applyRemoteOpsAction(queue, caseId, action)
}
