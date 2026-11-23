import { assertMockSource, demoStore } from './demo-instance.ts'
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

// Backoffice demo del operador (#31). Sin sesión ni rol: #13 exigirá OPERATOR o ADMIN.
export async function getOperatorName(): Promise<string> {
  assertMockSource()
  return OPERATOR_NAME
}

export async function getSourceQueue(): Promise<SourceQueueItem[]> {
  assertMockSource()
  return structuredClone(listSourceQueue(demoStore()))
}

export async function decideSource(sourceId: string, action: SourceAction): Promise<SourceQueueItem> {
  assertMockSource()
  return structuredClone(decideSourceCase(demoStore(), sourceId, action))
}

export async function getDuplicateQueue(): Promise<DuplicateCaseView[]> {
  assertMockSource()
  return structuredClone(listDuplicateQueue(demoStore()))
}

export async function decideDuplicate(caseId: string, verdict: DuplicateVerdict): Promise<DuplicateCaseView> {
  assertMockSource()
  return structuredClone(decideDuplicateCase(demoStore(), caseId, verdict))
}

export async function getOpsQueue(queue: OpsQueue): Promise<OpsCaseView[]> {
  assertMockSource()
  return structuredClone(listOpsQueue(demoStore(), queue))
}

export async function applyOpsAction(caseId: string, action: OpsAction): Promise<OpsCase> {
  assertMockSource()
  return structuredClone(applyOpsCaseAction(demoStore(), caseId, action))
}
