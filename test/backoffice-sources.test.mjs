// Alta de fuentes, dueño y estados (#139). Correr con: node --test test/backoffice-sources.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiError, createHttp } from '../lib/api/http.ts'
import { assignRemoteSourceOwner, createRemoteSource, decideRemoteSource, getRemoteSources } from '../lib/api/backoffice-remote.ts'
import { backofficeErrorMessage, FORBIDDEN_MESSAGE, SOURCE_ACTIONS_BY_STATUS } from '../lib/utils/backoffice-labels.ts'
import {
  canAssignOwner, EMPTY_SOURCE_FORM, isEligibleOwner, noteFor, OWNER_ADMIN_ONLY_MESSAGE, ownerConflictWarning, sourceSchema, toSourcePayload,
  withoutNote,
} from '../lib/utils/source-form.ts'
import { zodResolver } from '../lib/utils/zod-resolver.ts'

function fakeApi(respond) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ key: `${config.method} ${config.url}`, data: config.data ? JSON.parse(config.data) : undefined })
    return { status: 200, statusText: 'OK', headers: {}, config, data: respond(config) }
  }
  return { client, calls }
}

const form = (extra) => ({ ...EMPTY_SOURCE_FORM, name: 'Fuente Norte', channel: 'PARTNER', ...extra })

test('el formulario marca el error en cada campo inválido', async () => {
  const resolve = zodResolver(sourceSchema)
  const { errors } = await resolve({ ...EMPTY_SOURCE_FORM, name: ' a ', termsUrl: 'javascript:alert(1)' }, undefined, {})
  assert.deepEqual(Object.keys(errors).sort(), ['channel', 'name', 'termsUrl'])
  for (const url of ['norte.mx/terminos', 'http://localhost/t', 'https://norte.mx/mis terminos']) {
    assert.equal(sourceSchema.safeParse(form({ termsUrl: url })).success, false, url)
  }
  assert.equal(sourceSchema.safeParse(form({ termsUrl: 'https://norte.mx/terminos' })).success, true)
})

test('lo vacío no se envía y las listas se separan', () => {
  assert.deepEqual(toSourcePayload(sourceSchema.parse(form())), { name: 'Fuente Norte', channel: 'PARTNER', allowed_media: false })
  const payload = toSourcePayload(sourceSchema.parse(form({
    contact: ' Ana ', integrationType: 'CSV', termsUrl: 'https://norte.mx/t', robotsStatus: 'Permite', allowedPaths: '/naves\n\n/terrenos',
    frequency: 'Semanal', rateLimits: '1/s', allowedFields: 'precio, m2\nzona,', allowedMedia: true, withdrawalProcess: 'Correo', notes: 'x',
  })), 'u1')
  assert.deepEqual(payload, {
    name: 'Fuente Norte', channel: 'PARTNER', contact: 'Ana', integration_type: 'CSV', terms_url: 'https://norte.mx/t', robots_status: 'Permite',
    allowed_paths: ['/naves', '/terrenos'], frequency: 'Semanal', rate_limits: '1/s', allowed_fields: ['precio', 'm2', 'zona'],
    allowed_media: true, withdrawal_process: 'Correo', notes: 'x', owner_id: 'u1',
  })
})

test('crear llama POST /sources sin estado y la fuente nace en revisión', async () => {
  const { client, calls } = fakeApi(() => ({ id: 's1', name: 'Fuente Norte', status: 'IN_REVIEW', owner_id: null }))
  const source = await createRemoteSource(toSourcePayload(sourceSchema.parse(form())), client)
  assert.equal(calls[0].key, 'post /sources')
  assert.equal('status' in calls[0].data, false)
  assert.equal(source.status, 'IN_REVIEW')
  assert.equal(source.ownerId, null)
})

test('solo un ADMIN busca dueño; OPERATOR recibe la explicación', () => {
  assert.equal(canAssignOwner('ADMIN'), true)
  for (const role of ['OPERATOR', 'BROKER', undefined]) assert.equal(canAssignOwner(role), false)
  assert.match(OWNER_ADMIN_ONLY_MESSAGE, /Solo un ADMIN/)
})

test('solo BROKER u OWNER pueden ser dueños', () => {
  const eligible = ['SEEKER', 'CORPORATE', 'BROKER', 'OWNER', 'OPERATOR', 'ADMIN'].filter((role) => isEligibleOwner({ id: 'u', email: 'a@b.mx', role }))
  assert.deepEqual(eligible, ['BROKER', 'OWNER'])
})

test('asignar dueño después llama PATCH /sources/:id solo con owner_id', async () => {
  const { client, calls } = fakeApi(() => ({}))
  await assignRemoteSourceOwner('s1', 'u1', client)
  assert.deepEqual(calls, [{ key: 'patch /sources/s1', data: { owner_id: 'u1' } }])
})

test('avisa si el usuario elegido ya tiene otra fuente, en cualquier estado', () => {
  const sources = [
    { id: 's1', name: 'Norte', ownerId: 'u1', status: 'REJECTED' },
    { id: 's2', name: 'Sur', ownerId: 'u2', status: 'APPROVED' },
  ]
  assert.match(ownerConflictWarning(sources, 'u1'), /ya tiene una fuente \(«Norte»\).*importación desde \/panel deja de funcionar/)
  assert.equal(ownerConflictWarning(sources, 'u1', 's1'), null)
  assert.equal(ownerConflictWarning(sources, 'u3'), null)
})

test('se listan todas las fuentes con estado y dueño, con las de revisión primero', async () => {
  const rows = [
    { id: 'a', name: 'A', status: 'APPROVED', owner_id: 'u1' }, { id: 'b', name: 'B', status: 'RETIRED' },
    { id: 'c', name: 'C', status: 'PAUSED' }, { id: 'd', name: 'D', status: 'IN_REVIEW' },
  ]
  const { client, calls } = fakeApi(() => rows)
  const sources = await getRemoteSources(client)
  assert.deepEqual(calls.map((c) => c.key), ['get /sources'])
  assert.deepEqual(sources.map((s) => [s.id, s.status, s.ownerId]), [
    ['d', 'IN_REVIEW', null], ['c', 'PAUSED', null], ['a', 'APPROVED', 'u1'], ['b', 'REJECTED', null],
  ])
})

test('una respuesta que no es lista es un error, no una lista vacía', async () => {
  const { client } = fakeApi(() => ({ data: [] }))
  await assert.rejects(getRemoteSources(client), /Respuesta inesperada/)
})

test('aprobar y pausar usan las transiciones existentes', async () => {
  assert.ok(SOURCE_ACTIONS_BY_STATUS.IN_REVIEW.includes('APPROVE'))
  assert.deepEqual(SOURCE_ACTIONS_BY_STATUS.APPROVED, ['PAUSE'])
  assert.deepEqual(SOURCE_ACTIONS_BY_STATUS.PAUSED, ['APPROVE'])
  const { client, calls } = fakeApi((config) => ({ id: 's1', name: 'S', status: JSON.parse(config.data).to }))
  assert.equal((await decideRemoteSource('s1', 'APPROVE', client)).status, 'APPROVED')
  assert.equal((await decideRemoteSource('s1', 'PAUSE', client)).status, 'PAUSED')
  assert.deepEqual(calls.map((c) => [c.key, c.data.to]), [['post /sources/s1/transition', 'APPROVED'], ['post /sources/s1/transition', 'PAUSED']])
})

test('un 403 al listar, crear o asignar dice «Sin permiso»', async () => {
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    const error = new Error('403')
    Object.assign(error, { isAxiosError: true, config, response: { status: 403, data: {}, headers: {}, config } })
    throw error
  }
  for (const call of [() => getRemoteSources(client), () => createRemoteSource({}, client), () => assignRemoteSourceOwner('s', 'u', client)]) {
    const error = await call().catch((e) => e)
    assert.ok(error instanceof ApiError)
    assert.equal(backofficeErrorMessage(error), FORBIDDEN_MESSAGE)
  }
})

test('la nota de una transición no se reutiliza en la siguiente', () => {
  const drafts = { s1: { status: 'IN_REVIEW', text: 'Términos revisados' }, s2: { status: 'APPROVED', text: 'otra' } }
  assert.equal(noteFor(drafts.s1, 'IN_REVIEW'), 'Términos revisados')
  assert.equal(noteFor(drafts.s1, 'APPROVED'), '')
  const after = withoutNote(drafts, 's1')
  assert.equal(noteFor(after.s1, 'IN_REVIEW'), '')
  assert.equal(noteFor(after.s2, 'APPROVED'), 'otra')
})
