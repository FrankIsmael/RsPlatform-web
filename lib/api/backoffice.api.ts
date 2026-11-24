import {
  decideRemoteSource,
  getRemoteDuplicateQueue,
  getRemoteOperatorName,
  getRemoteOpsQueue,
  getRemoteSourceQueue,
  REMOTE_OPS_QUEUES,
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

// Backoffice del operador. En `mock` es la demo (#31); en `api` lee las colas del API con la sesión OPERATOR/ADMIN (#13).
export const isRemoteBackoffice = (): boolean => dataSource() === 'api'

// En `api` solo las colas con endpoint de lectura existen; el resto se declara no disponible, nunca vacío.
export const isOpsQueueAvailable = (queue: OpsQueue): boolean => !isRemoteBackoffice() || REMOTE_OPS_QUEUES.includes(queue)

// El API aún no tiene endpoints para decidir duplicados ni para actuar sobre casos de las colas.
export const canDecideInBackoffice = (): boolean => !isRemoteBackoffice()
export async function getOperatorName(): Promise<string> {
  if (isRemoteBackoffice()) return getRemoteOperatorName()
  return OPERATOR_NAME
}

export async function getSourceQueue(): Promise<SourceQueueItem[]> {
  if (isRemoteBackoffice()) return getRemoteSourceQueue()
  return structuredClone(listSourceQueue(demoStore()))
}

export async function decideSource(sourceId: string, action: SourceAction, note?: string): Promise<SourceQueueItem | null> {
  if (isRemoteBackoffice()) {
    await decideRemoteSource(sourceId, action, note)
    return null
  }
  return structuredClone(decideSourceCase(demoStore(), sourceId, action))
}

export async function getDuplicateQueue(): Promise<DuplicateCaseView[]> {
  if (isRemoteBackoffice()) return getRemoteDuplicateQueue()
  return structuredClone(listDuplicateQueue(demoStore()))
}

export async function decideDuplicate(caseId: string, verdict: DuplicateVerdict): Promise<DuplicateCaseView> {
  if (isRemoteBackoffice()) throw new Error('Decidir duplicados aún no está disponible en el API.')
  return structuredClone(decideDuplicateCase(demoStore(), caseId, verdict))
}

export async function getOpsQueue(queue: OpsQueue): Promise<OpsCaseView[]> {
  if (isRemoteBackoffice()) return getRemoteOpsQueue(queue)
  return structuredClone(listOpsQueue(demoStore(), queue))
}

export async function applyOpsAction(caseId: string, action: OpsAction): Promise<OpsCase> {
  if (isRemoteBackoffice()) throw new Error('Esta acción aún no está disponible en el API.')
  return structuredClone(applyOpsCaseAction(demoStore(), caseId, action))
}
