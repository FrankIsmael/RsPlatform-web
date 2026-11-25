// Backoffice demo del operador (#31). Correr con: node --test test/backoffice-demo.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  getSourceQueue, decideSource, getDuplicateQueue, decideDuplicate, getOpsQueue, applyOpsAction, getOperatorName,
} from '../lib/api/backoffice.api.ts'
import { getAssets, getAsset, getSources, resetDemoStore } from '../lib/api/inventory.api.ts'
import { OPS_QUEUES } from '../lib/api/backoffice-store.ts'
import { formatDate, formatDecisionStamp } from '../lib/utils/listing-format.ts'

const allListingIds = async () => (await getAssets()).flatMap((a) => a.listings.map((l) => l.id))

test('la cola de fuentes muestra permiso y estado, con la fuente en revisión primero', async () => {
  resetDemoStore()
  const q = await getSourceQueue()
  assert.equal(q[0].status, 'IN_REVIEW')
  for (const s of q) assert.ok(s.permission && s.status && typeof s.listingCount === 'number')
})

test('una fuente sin aprobar no sale en getAssets; al aprobarla sus publicaciones aparecen', async () => {
  resetDemoStore()
  const pending = (await getSourceQueue()).find((s) => s.status === 'IN_REVIEW')
  assert.ok(!(await allListingIds()).includes('l-local-leon-1'))
  assert.equal(await getAsset('a-local-leon'), null)
  const approved = await decideSource(pending.id, 'APPROVE')
  assert.equal(approved.status, 'APPROVED')
  assert.ok(approved.reviewedAt)
  assert.ok((await allListingIds()).includes('l-local-leon-1'))
  assert.equal((await getSources()).find((s) => s.id === pending.id).status, 'APPROVED')
})

test('rechazar o pausar una fuente la saca del listado; acciones fuera de estado se rechazan', async () => {
  resetDemoStore()
  await decideSource('src-bajio-nuevo', 'REJECT')
  assert.ok(!(await allListingIds()).includes('l-local-leon-1'))
  await assert.rejects(decideSource('src-bajio-nuevo', 'APPROVE'), /no aplica/)
  await decideSource('src-owner', 'PAUSE')
  assert.ok(!(await getAssets()).some((a) => a.listings.some((l) => l.sourceId === 'src-owner')))
  await assert.rejects(decideSource('src-owner', 'BORRAR'), /no válida/)
  await assert.rejects(decideSource('src-owner', 'constructor'), /no válida/)
  await assert.rejects(decideSource('no-existe', 'APPROVE'), /no encontrada/)
})

test('reset no arrastra cambios de fuentes entre stores', async () => {
  resetDemoStore()
  await decideSource('src-bajio-nuevo', 'APPROVE')
  resetDemoStore()
  assert.equal((await getSourceQueue()).find((s) => s.id === 'src-bajio-nuevo').status, 'IN_REVIEW')
})

test('duplicados: lado a lado, la decisión se guarda y no borra publicaciones', async () => {
  resetDemoStore()
  const [c] = await getDuplicateQueue()
  assert.ok(c.a.listing.id !== c.b.listing.id && c.a.asset.title && c.b.asset.title)
  const before = await allListingIds()
  const decided = await decideDuplicate(c.id, 'SAME_PROPERTY')
  assert.equal(decided.verdict, 'SAME_PROPERTY')
  assert.ok(decided.decidedAt && decided.decidedBy)
  assert.equal((await getDuplicateQueue()).find((x) => x.id === c.id).verdict, 'SAME_PROPERTY')
  await decideDuplicate(c.id, 'DIFFERENT')
  assert.equal((await getDuplicateQueue()).find((x) => x.id === c.id).verdict, 'DIFFERENT')
  assert.deepEqual(await allListingIds(), before)
  await assert.rejects(decideDuplicate(c.id, 'BORRAR'), /no válida/)
})

test('cada cola operativa tiene al menos un caso y cada acción cambia su estado', async () => {
  resetDemoStore()
  for (const queue of OPS_QUEUES) {
    const cases = await getOpsQueue(queue)
    assert.ok(cases.length >= 1, queue)
  }
  const expectations = [
    ['IMPORT_ERRORS', 'MARK_FIXED', 'FIXED'],
    ['CONFIRMATIONS', 'SEND_REMINDER', 'REMINDED'],
    ['LEADS', 'QUALIFY', 'QUALIFIED'],
    ['REPORTS', 'RESOLVE', 'RESOLVED'],
    ['WITHDRAWALS', 'REJECT', 'REJECTED'],
  ]
  for (const [queue, action, status] of expectations) {
    const [c] = await getOpsQueue(queue)
    const updated = await applyOpsAction(c.id, action)
    assert.equal(updated.status, status)
    assert.equal((await getOpsQueue(queue)).find((x) => x.id === c.id).status, status)
    await assert.rejects(applyOpsAction(c.id, action), /ya tiene una decisión/)
  }
})

test('retirar marca la publicación como no disponible sin borrarla; vencer la deja sin confirmar', async () => {
  resetDemoStore()
  const [w] = await getOpsQueue('WITHDRAWALS')
  await applyOpsAction(w.id, 'WITHDRAW')
  const l = (await getAssets()).flatMap((a) => a.listings).find((x) => x.id === w.listingId)
  assert.equal(l.status, 'UNAVAILABLE')
  const [c] = await getOpsQueue('CONFIRMATIONS')
  await applyOpsAction(c.id, 'SEND_REMINDER')
  await applyOpsAction(c.id, 'MARK_EXPIRED')
  const l2 = (await getAssets()).flatMap((a) => a.listings).find((x) => x.id === c.listingId)
  assert.equal(l2.status, 'UNCONFIRMED')
})

test('acciones de otra cola, casos inexistentes y colas inventadas se rechazan', async () => {
  resetDemoStore()
  const [c] = await getOpsQueue('REPORTS')
  await assert.rejects(applyOpsAction(c.id, 'WITHDRAW'), /no existe en esta cola/)
  await assert.rejects(applyOpsAction('nada', 'RESOLVE'), /no encontrado/)
  await assert.rejects(getOpsQueue('TODO'), /no válida/)
})

test('todo el backoffice funciona sin red', async () => {
  resetDemoStore()
  const real = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => { calls++; throw new Error('red') }
  try {
    await getOperatorName(); await getSourceQueue(); await decideSource('src-bajio-nuevo', 'APPROVE')
    const [d] = await getDuplicateQueue(); await decideDuplicate(d.id, 'DIFFERENT')
    for (const q of OPS_QUEUES) await getOpsQueue(q)
  } finally { globalThis.fetch = real }
  assert.equal(calls, 0)
})

test('la decisión sin decidedBy (modo api) muestra solo la fecha', () => {
  assert.equal(formatDecisionStamp(null, '2026-03-05T10:00:00Z'), formatDate('2026-03-05T10:00:00Z'))
  assert.equal(formatDecisionStamp('Ana', '2026-03-05T10:00:00Z'), `Ana, ${formatDate('2026-03-05T10:00:00Z')}`)
})
