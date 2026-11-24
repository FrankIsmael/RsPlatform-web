// Backoffice contra el API real (#13). Correr con: node --test test/backoffice-api.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp, ApiError } from '../lib/api/http.ts'
import {
  decideRemoteSource, getRemoteDuplicateQueue, getRemoteOpsQueue, getRemoteSourceQueue, sanitizeNote, MAX_NOTE_LENGTH,
} from '../lib/api/backoffice-remote.ts'
import { backofficeErrorMessage, CONFLICT_MESSAGE, FORBIDDEN_MESSAGE, isForbidden } from '../lib/utils/backoffice-labels.ts'
import { canDecideInBackoffice, isOpsQueueAvailable, decideDuplicate, applyOpsAction } from '../lib/api/backoffice.api.ts'

// `reply` puede ser un objeto (200) o { status, data } para simular errores del API.
function fakeApi(replies) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url}`
    calls.push({ key, params: config.params, body: config.data ? JSON.parse(config.data) : undefined })
    const reply = replies[key]
    const status = reply?.status ?? 200
    const response = { status, statusText: '', headers: {}, config, data: status >= 400 ? reply.data : reply }
    if (status >= 400) throw Object.assign(new Error('fail'), { isAxiosError: true, config, response })
    return response
  }
  return { client, calls }
}

const SRC = 'c0000000-0000-4000-8000-000000000001'

test('la cola de fuentes se lee de /backoffice/queues/sources-in-review', async () => {
  const { client, calls } = fakeApi({
    'get /backoffice/queues/sources-in-review': {
      data: [
        { id: SRC, name: 'Broker Norte', status: 'IN_REVIEW', terms_url: 'https://norte.example/terminos', allowed_media: false, reviewed_at: null },
        { id: 'x', name: 'Mala', status: 'IN_REVIEW', terms_url: 'javascript:alert(1)' },
      ],
      meta: { limit: 100, offset: 0, total: 2 },
    },
  })
  const queue = await getRemoteSourceQueue(client)
  assert.equal(calls[0].key, 'get /backoffice/queues/sources-in-review')
  assert.equal(queue[0].name, 'Broker Norte')
  assert.equal(queue[0].permission, 'LINK_ONLY')
  assert.equal(queue[0].listingCount, null)
  assert.equal(queue[1].url, '')
  assert.equal(queue[1].permission, 'UNDECLARED')
})

test('los duplicados y los errores de importación salen de sus colas del API', async () => {
  const { client, calls } = fakeApi({
    'get /backoffice/queues/pending-duplicates': {
      data: [{ id: 'd1', score: 0.91, created_at: '2026-01-01T00:00:00Z', listing_a: { id: 'la', asset: { id: 'a1', title: 'Nave 1' } }, listing_b: { id: 'lb', asset: null } }],
    },
    'get /backoffice/queues/import-errors': {
      data: [{ id: 'j1', rows_total: 10, rows_error: 3, created_at: '2026-01-01T00:00:00Z', source: { id: 's', name: 'Broker Norte' } }],
    },
  })
  const dups = await getRemoteDuplicateQueue(client)
  assert.equal(dups[0].a.asset.title, 'Nave 1')
  assert.equal(dups[0].b.asset.title, 'Por confirmar')
  assert.match(dups[0].reason, /91 %/)
  const errors = await getRemoteOpsQueue('IMPORT_ERRORS', client)
  assert.equal(errors[0].detail, '3 de 10 filas con error.')
  assert.equal(errors[0].status, 'OPEN')
  assert.deepEqual(calls.map((c) => c.key), ['get /backoffice/queues/pending-duplicates', 'get /backoffice/queues/import-errors'])
  await assert.rejects(getRemoteOpsQueue('LEADS', client), /aún no está disponible/)
})

test('aprobar y rechazar una fuente llaman a POST /sources/:id/transition con nota limpia', async () => {
  const { client, calls } = fakeApi({ [`post /sources/${SRC}/transition`]: {} })
  await decideRemoteSource(SRC, 'APPROVE', undefined, client)
  await decideRemoteSource(SRC, 'REJECT', '<b>Sin permiso</b> de la fuente', client)
  assert.deepEqual(calls[0].body, { to: 'APPROVED' })
  assert.deepEqual(calls[1].body, { to: 'BLOCKED', note: 'Sin permiso de la fuente' })
  await assert.rejects(decideRemoteSource(SRC, 'PAUSE', undefined, client), /aún no está disponible/)
})

test('las notas del operador no llevan HTML y tienen tope', () => {
  assert.equal(sanitizeNote('<script>alert(1)</script>hola'), 'alert(1)hola')
  assert.equal(sanitizeNote('x'.repeat(MAX_NOTE_LENGTH + 50)).length, MAX_NOTE_LENGTH)
  assert.equal(sanitizeNote('a <img src=x onerror=1'), 'a')
})

test('un 403 del API se dice «Sin permiso» y no una cola vacía', async () => {
  const { client } = fakeApi({ 'get /backoffice/queues/sources-in-review': { status: 403, data: { message: 'Forbidden' } } })
  const error = await getRemoteSourceQueue(client).catch((e) => e)
  assert.ok(error instanceof ApiError)
  assert.equal(isForbidden(error), true)
  assert.equal(backofficeErrorMessage(error), FORBIDDEN_MESSAGE)
  assert.equal(FORBIDDEN_MESSAGE, 'Sin permiso')
})

test('un 409 del API avisa que otro operador ya resolvió el caso', async () => {
  const { client } = fakeApi({ [`post /sources/${SRC}/transition`]: { status: 409, data: {} } })
  const error = await decideRemoteSource(SRC, 'APPROVE', undefined, client).catch((e) => e)
  assert.equal(error.status, 409)
  assert.equal(backofficeErrorMessage(error), CONFLICT_MESSAGE)
})

test('en modo api las colas sin endpoint se declaran no disponibles y no hay acciones sin endpoint', async () => {
  const previous = process.env.NEXT_PUBLIC_DATA_SOURCE
  process.env.NEXT_PUBLIC_DATA_SOURCE = 'api'
  try {
    assert.equal(isOpsQueueAvailable('IMPORT_ERRORS'), true)
    for (const q of ['CONFIRMATIONS', 'LEADS', 'REPORTS', 'WITHDRAWALS']) assert.equal(isOpsQueueAvailable(q), false)
    assert.equal(canDecideInBackoffice(), false)
    await assert.rejects(decideDuplicate('d1', 'DIFFERENT'), /no está disponible/)
    await assert.rejects(applyOpsAction('c1', 'QUALIFY'), /no está disponible/)
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_DATA_SOURCE
    else process.env.NEXT_PUBLIC_DATA_SOURCE = previous
  }
  assert.equal(isOpsQueueAvailable('LEADS'), true)
})
