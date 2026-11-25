// Backoffice contra el API real (#79, #13). Correr con: node --test test/backoffice-api.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiError, createHttp } from '../lib/api/http.ts'
import {
  applyRemoteOpsAction, decideRemoteDuplicate, decideRemoteSource, getRemoteDuplicateQueue, getRemoteOpsQueue, getRemoteSourceQueue,
  MAX_NOTE_LENGTH, sanitizeNote,
} from '../lib/api/backoffice-remote.ts'
import { backofficeErrorMessage, roleChangeErrorMessage, CONFLICT_MESSAGE, FORBIDDEN_MESSAGE, isForbidden } from '../lib/utils/backoffice-labels.ts'
import { applyOpsAction } from '../lib/api/backoffice.api.ts'
import { searchRemoteUsers, updateRemoteUserRole } from '../lib/api/users-remote.ts'

function fakeApi(handlers) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url}`
    calls.push({ key, data: config.data ? JSON.parse(config.data) : undefined, params: config.params })
    return { status: 200, statusText: 'OK', headers: {}, config, data: handlers[key] }
  }
  return { client, calls }
}

const page = (data) => ({ data, meta: { limit: 100, offset: 0, total: data.length } })

const QUEUES = {
  IMPORT_ERRORS: ['/backoffice/queues/import-errors', { id: 'e1', review_status: 'OPEN', rows_error: 2, rows_total: 10, source: { id: 's', name: 'Fuente A' }, created_at: '2026-01-01T00:00:00Z' }, 'OPEN'],
  CONFIRMATIONS: ['/backoffice/queues/confirmations', { id: 'c1', state: 'REMINDED', recipient: 'a@b.mx', asset: { id: 'x', title: 'Nave 1' }, listing_id: 'l1', created_at: '2026-01-01T00:00:00Z' }, 'REMINDED'],
  LEADS: ['/backoffice/queues/leads', { id: 'ld1', status: 'NEW', origin_action: 'VISIT', listing_version: 4, contact_name: 'Ana', channel: 'whatsapp', purpose: 'Visita', listing_id: 'l1', asset: { title: 'Nave Uno' }, created_at: '2026-01-01T00:00:00Z' }, 'PENDING'],
  REPORTS: ['/backoffice/queues/reports', { id: 'r1', status: 'OPEN', reason: 'UNAVAILABLE', message: 'Ya se rentó', asset: { id: 'x', title: 'Nave 1' }, created_at: '2026-01-01T00:00:00Z' }, 'OPEN'],
  WITHDRAWALS: ['/backoffice/queues/withdrawals', { id: 'w1', status: 'PENDING', requester: 'dueño', reason: 'Vendida', listing_id: 'l1', listing: { id: 'l1', source: { id: 's', name: 'Fuente A' } }, created_at: '2026-01-01T00:00:00Z' }, 'PENDING'],
}

for (const [queue, [path, row, status]] of Object.entries(QUEUES)) {
  test(`la cola ${queue} se lee de GET ${path}`, async () => {
    const { client, calls } = fakeApi({ [`get ${path}`]: page([row, { sin: 'id' }]) })
    const cases = await getRemoteOpsQueue(queue, client)
    assert.deepEqual(calls.map((c) => c.key), [`get ${path}`])
    assert.equal(cases.length, 1)
    assert.equal(cases[0].id, row.id)
    assert.equal(cases[0].status, status)
    assert.equal(cases[0].confirmationToken, null)
    assert.ok(cases[0].title && cases[0].detail)
  })
}

test('la cola de fuentes y la de duplicados salen del API', async () => {
  const { client } = fakeApi({
    'get /backoffice/queues/sources-in-review': page([{ id: 's1', name: 'Fuente', status: 'IN_REVIEW', allowed_media: false, listing_count: 4 }]),
    'get /backoffice/queues/pending-duplicates': page([{
      id: 'd1', listing_a_id: 'a', listing_b_id: 'b', score: 0.9, signals: { distance_m: 30 }, decision: 'PENDING',
      listing_a: { id: 'a', source: { id: 's', name: 'F1' }, price: '100', currency: 'USD', operation: 'RENT', asset: { id: 'x', title: 'Nave', city: 'Apodaca', state: 'NL', land_m2: '500', availability: 'UNCONFIRMED' } },
      listing_b: { id: 'b', source: { id: 's2', name: 'F2' }, asset: null },
    }]),
  })
  const [source] = await getRemoteSourceQueue(client)
  assert.equal(source.listingCount, 4)
  assert.equal(source.permission, 'UNDECLARED')
  const [dup] = await getRemoteDuplicateQueue(client)
  assert.equal(dup.verdict, null)
  assert.equal(dup.a.asset.areaM2, 500)
  assert.equal(dup.a.asset.type, null)
  assert.equal(dup.b.asset.title, 'Por confirmar')
  assert.match(dup.reason, /30 m/)
})

test('la cola de leads expone acción, propiedad y versión sin mostrar datos de contacto', async () => {
  const { client } = fakeApi({ 'get /backoffice/queues/leads': page([QUEUES.LEADS[1]]) })
  const [lead] = await getRemoteOpsQueue('LEADS', client)
  assert.match(lead.detail, /Solicitud de visita/)
  assert.match(lead.detail, /Nave Uno/)
  assert.match(lead.detail, /Versión 4/)
  assert.doesNotMatch(lead.detail, /whatsapp|Visita/)
})

test('decidir duplicado, fuente y casos llaman a su endpoint', async () => {
  const { client, calls } = fakeApi({
    'post /backoffice/duplicates/d1/decision': { id: 'd1', listing_a_id: 'a', listing_b_id: 'b', decision: 'SAME_ASSET' },
    'post /sources/s1/transition': { id: 's1', name: 'F', status: 'BLOCKED' },
  })
  const dup = await decideRemoteDuplicate('d1', 'SAME_PROPERTY', client)
  assert.equal(dup.verdict, 'SAME_PROPERTY')
  assert.equal((await decideRemoteSource('s1', 'REJECT', client)).status, 'REJECTED')
  const expected = [
    ['IMPORT_ERRORS', 'e1', 'MARK_FIXED', 'post /backoffice/import-errors/e1/resolve', { status: 'FIXED' }, 'FIXED'],
    ['CONFIRMATIONS', 'c1', 'MARK_EXPIRED', 'post /backoffice/confirmations/c1/expire', {}, 'EXPIRED'],
    ['LEADS', 'ld1', 'QUALIFY', 'post /backoffice/leads/ld1/qualify', {}, 'QUALIFIED'],
    ['LEADS', 'ld1', 'MARK_SPAM', 'post /backoffice/leads/ld1/spam', {}, 'SPAM'],
    ['REPORTS', 'r1', 'DISMISS', 'post /backoffice/reports/r1/resolve', { status: 'DISMISSED' }, 'DISMISSED'],
    ['WITHDRAWALS', 'w1', 'WITHDRAW', 'post /backoffice/withdrawals/w1/decision', { decision: 'WITHDRAW' }, 'WITHDRAWN'],
  ]
  for (const [queue, id, action, key, body, status] of expected) {
    const before = calls.length
    const done = await applyRemoteOpsAction(queue, id, action, { post: (url, data) => client.post(url, data) })
    assert.equal(done.status, status)
    assert.equal(calls[before].key, key)
    assert.deepEqual(calls[before].data ?? {}, body)
  }
  await assert.rejects(applyRemoteOpsAction('REPORTS', 'r1', 'WITHDRAW', client), /no existe en esta cola/)
})

test('la fachada exige la cola del caso', () => {
  assert.throws(() => applyOpsAction('c1', 'RESOLVE'), /Falta la cola/)
})

// Respuesta de error del API simulada, como la que lanza axios.
function failingApi(key, status) {
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    const response = { status, statusText: '', headers: {}, config, data: { message: 'error' } }
    if (`${config.method} ${config.url}` !== key) return { ...response, status: 200, data: {} }
    throw Object.assign(new Error('fail'), { isAxiosError: true, config, response })
  }
  return client
}

test('la nota del operador viaja limpia y con tope en la transición de una fuente (#13)', async () => {
  const { client, calls } = fakeApi({ 'post /sources/s1/transition': { id: 's1', name: 'Fuente', status: 'BLOCKED' } })
  await decideRemoteSource('s1', 'REJECT', client, '<b>Sin permiso</b> de la fuente')
  assert.deepEqual(calls[0].data, { to: 'BLOCKED', note: 'Sin permiso de la fuente' })
  await decideRemoteSource('s1', 'REJECT', client)
  assert.deepEqual(calls[1].data, { to: 'BLOCKED' })
})

test('las notas del operador no llevan HTML y tienen tope (#13)', () => {
  assert.equal(sanitizeNote('<script>alert(1)</script>hola'), 'alert(1)hola')
  assert.equal(sanitizeNote('x'.repeat(MAX_NOTE_LENGTH + 50)).length, MAX_NOTE_LENGTH)
  assert.equal(sanitizeNote('a <img src=x onerror=1'), 'a')
})

test('un 403 del API se dice «Sin permiso» y no una cola vacía (#13)', async () => {
  const client = failingApi('get /backoffice/queues/sources-in-review', 403)
  const error = await getRemoteSourceQueue(client).catch((e) => e)
  assert.ok(error instanceof ApiError)
  assert.equal(isForbidden(error), true)
  assert.equal(backofficeErrorMessage(error), FORBIDDEN_MESSAGE)
  assert.equal(FORBIDDEN_MESSAGE, 'Sin permiso')
})

test('un 409 del API avisa que otro operador ya resolvió el caso (#13)', async () => {
  const client = failingApi('post /sources/s1/transition', 409)
  const error = await decideRemoteSource('s1', 'APPROVE', client).catch((e) => e)
  assert.equal(error.status, 409)
  assert.equal(backofficeErrorMessage(error), CONFLICT_MESSAGE)
})

test('la URL de términos de una fuente solo admite http(s) (#13)', async () => {
  const row = (id, terms_url) => ({ id, name: id, status: 'IN_REVIEW', terms_url })
  const { client } = fakeApi({
    'get /backoffice/queues/sources-in-review': page([
      row('a', 'https://norte.example/terminos'), row('b', 'javascript:alert(1)'), row('c', 'data:text/html,x'), row('d', ' JaVaScRiPt:alert(1)'),
    ]),
  })
  const queue = await getRemoteSourceQueue(client)
  assert.deepEqual(queue.map((s) => s.url), ['https://norte.example/terminos', '', '', ''])
})

test('buscar usuarios llama GET /users?email= y descarta filas inválidas', async () => {
  const { client, calls } = fakeApi({ 'get /users': [{ id: 'u1', email: 'a@b.mx', role: 'BROKER', createdAt: 'x' }, { id: 'u2', email: 'c@d.mx', role: 'NOPE' }, 7] })
  const users = await searchRemoteUsers('  a@b ', client)
  assert.deepEqual(calls[0].params, { email: 'a@b' })
  assert.deepEqual(users, [{ id: 'u1', email: 'a@b.mx', role: 'BROKER' }])
})

test('asignar rol llama PATCH /users/:id/role con el rol', async () => {
  const { client, calls } = fakeApi({})
  await updateRemoteUserRole('u1', 'OPERATOR', client)
  assert.deepEqual(calls.map((c) => [c.key, c.data]), [['patch /users/u1/role', { role: 'OPERATOR' }]])
})

test('los 409 del rol se explican en español', () => {
  const err = (detail) => new ApiError(409, 'x', [], detail)
  assert.match(roleChangeErrorMessage(err('Administrators cannot change their own role')), /propio rol/)
  assert.match(roleChangeErrorMessage(err('The last administrator cannot be demoted')), /último administrador/)
  assert.match(roleChangeErrorMessage(err('Concurrent role update; retry the request')), /Intenta de nuevo/)
  assert.match(roleChangeErrorMessage(new ApiError(403, 'x')), /administrador/)
})
