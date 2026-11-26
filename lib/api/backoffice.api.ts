import {
  applyRemoteOpsAction,
  assignRemoteSourceOwner,
  createRemoteSource,
  decideRemoteDuplicate,
  decideRemoteSource,
  getRemoteDuplicateQueue,
  getRemoteOperatorName,
  getRemoteOpsQueue,
  getRemoteSources,
} from './backoffice-remote.ts'
import { getRemoteIngestedListings, publishRemoteListings } from './publications-remote.ts'
import type {
  DuplicateCaseView,
  DuplicateVerdict,
  IngestedListingsPage,
  OpsAction,
  OpsCase,
  OpsCaseView,
  OpsQueue,
  PublishResult,
  SourceAction,
  SourceQueueItem,
} from './types.ts'

export const getOperatorName = (): Promise<string> => getRemoteOperatorName()

export const getSources = (): Promise<SourceQueueItem[]> => getRemoteSources()

export const createSource = (payload: Record<string, string | boolean | string[]>): Promise<SourceQueueItem> =>
  createRemoteSource(payload)

export const assignSourceOwner = (sourceId: string, ownerId: string): Promise<void> => assignRemoteSourceOwner(sourceId, ownerId)

export const decideSource = (sourceId: string, action: SourceAction, note?: string): Promise<SourceQueueItem | null> =>
  decideRemoteSource(sourceId, action, undefined, note)

export const getIngestedListings = (offset: number): Promise<IngestedListingsPage> => getRemoteIngestedListings(offset)

export const publishListings = (listingIds: string[]): Promise<PublishResult> => publishRemoteListings(listingIds)

export const getDuplicateQueue = (): Promise<DuplicateCaseView[]> => getRemoteDuplicateQueue()

export const decideDuplicate = (caseId: string, verdict: DuplicateVerdict): Promise<DuplicateCaseView> =>
  decideRemoteDuplicate(caseId, verdict)

export const getOpsQueue = (queue: OpsQueue): Promise<OpsCaseView[]> => getRemoteOpsQueue(queue)

export function applyOpsAction(caseId: string, action: OpsAction, queue?: OpsQueue): Promise<OpsCase> {
  if (!queue) throw new Error('Falta la cola del caso')
  return applyRemoteOpsAction(queue, caseId, action)
}
