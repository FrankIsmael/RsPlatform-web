// Navegación según la sesión y limpieza del caché (#98). Correr con: node --test test/session-nav.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query'
import { toSessionNav } from '../lib/auth/session-nav.ts'
import { SESSION_KEY, clearAccountCache, endSession, startSession } from '../lib/auth/session-cache.ts'
import { createHttp, ApiError } from '../lib/api/http.ts'
import { getSession, logout } from '../lib/api/auth.api.ts'

const user = (role) => ({ id: '1', email: 'a@b.com', role })
const nav = (over) => toSessionNav({ user: null, isPending: false, isError: false, ...over })

const HOMES = [
  ['SEEKER', '/cuenta', 'Mi cuenta'],
  ['CORPORATE', '/cuenta', 'Mi cuenta'],
  ['BROKER', '/panel', 'Panel'],
  ['OWNER', '/panel', 'Panel'],
  ['OPERATOR', '/backoffice', 'Backoffice'],
  ['ADMIN', '/backoffice', 'Backoffice'],
]

for (const [role, href, label] of HOMES) {
  test(`con sesión ${role} el menú enlaza a ${href} como «${label}»`, () => {
    assert.deepEqual(nav({ user: user(role) }), { status: 'authenticated', home: { href, label } })
  })
}

test('cargando no es ni anónimo ni con sesión; sin usuario o con error es anónimo', () => {
  assert.deepEqual(nav({ isPending: true }), { status: 'loading' })
  assert.deepEqual(nav({}), { status: 'anonymous' })
  assert.deepEqual(nav({ isError: true }), { status: 'anonymous' })
  assert.deepEqual(nav({ isError: true, user: user('ADMIN') }), { status: 'anonymous' })
})

function fakeApi(status) {
  const h = createHttp('http://localhost:3001')
  const calls = []
  h.defaults.adapter = async (config) => {
    calls.push([config.method, config.url])
    const response = { status, statusText: 'x', headers: {}, config, data: {} }
    if (status >= 400) throw Object.assign(new Error('Request failed'), { isAxiosError: true, config, response })
    return response
  }
  return { h, calls }
}

const PRIVATE_KEYS = [
  ['my-requirements'],
  ['requirement-matches', 'r1'],
  ['panel', 'profile'],
  ['panel', 'listings'],
  ['panel', 'leads'],
  ['backoffice', 'operator'],
  ['users', 'search', 'x@y.com'],
]

function signedInClient() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } })
  client.setQueryData(SESSION_KEY, user('BROKER'))
  for (const key of PRIVATE_KEYS) client.setQueryData(key, { owner: 'cuenta-anterior' })
  return client
}

const logoutMutation = (client, http) =>
  new MutationObserver(client, { mutationFn: () => logout(http), onSuccess: () => endSession(client) })

test('cerrar sesión llama a POST /auth/logout y no deja datos de la cuenta anterior', async () => {
  const client = signedInClient()
  await client.getMutationCache().build(client, { mutationFn: async () => 'previa de la cuenta anterior' }).execute()
  const { h, calls } = fakeApi(204)

  await logoutMutation(client, h).mutate()

  assert.deepEqual(calls, [['post', '/auth/logout']])
  assert.equal(client.getQueryData(SESSION_KEY), null)
  for (const key of PRIVATE_KEYS) assert.equal(client.getQueryData(key), undefined, key.join('/'))
  assert.equal(client.getMutationCache().getAll().length, 0)
})

test('si el logout falla, la sesión y sus datos se conservan', async () => {
  const client = signedInClient()
  await assert.rejects(logoutMutation(client, fakeApi(500).h).mutate(), ApiError)
  assert.deepEqual(client.getQueryData(SESSION_KEY), user('BROKER'))
  assert.deepEqual(client.getQueryData(['panel', 'leads']), { owner: 'cuenta-anterior' })
})

test('una respuesta privada o de /auth/me en vuelo no revive la cuenta cerrada', async () => {
  const client = signedInClient()
  let releaseSession, releaseLeads
  const pendingSession = client
    .fetchQuery({ queryKey: SESSION_KEY, queryFn: () => new Promise((r) => (releaseSession = r)), staleTime: 0 })
    .catch(() => {})
  const pendingLeads = client
    .fetchQuery({ queryKey: ['panel', 'leads'], queryFn: () => new Promise((r) => (releaseLeads = r)), staleTime: 0 })
    .catch(() => {})

  await endSession(client)
  releaseSession(user('BROKER'))
  releaseLeads({ owner: 'cuenta-anterior' })
  await Promise.all([pendingSession, pendingLeads])
  await new Promise((r) => setTimeout(r, 0))

  assert.equal(client.getQueryData(SESSION_KEY), null)
  assert.equal(client.getQueryData(['panel', 'leads']), undefined)
})

test('un observador de la sesión se entera de que quedó sin sesión', async () => {
  const client = signedInClient()
  const observer = new QueryObserver(client, { queryKey: SESSION_KEY, queryFn: () => getSession(fakeApi(401).h), staleTime: Infinity })
  const seen = []
  const unsubscribe = observer.subscribe((result) => seen.push(result.data))
  await endSession(client)
  await new Promise((r) => setTimeout(r, 10))
  unsubscribe()
  assert.equal(seen.at(-1), null)
})

test('al iniciar sesión se descartan los datos de una sesión vencida', () => {
  const client = signedInClient()
  clearAccountCache(client)
  for (const key of PRIVATE_KEYS) assert.equal(client.getQueryData(key), undefined, key.join('/'))
  assert.deepEqual(client.getQueryData(SESSION_KEY), user('BROKER'))
})

test('tras login el caché ya tiene la cuenta nueva, aunque nadie observe la sesión', async () => {
  for (const previous of [null, user('ADMIN')]) {
    const client = signedInClient()
    client.setQueryData(SESSION_KEY, previous)
    const next = { id: '2', email: 'c@d.com', role: 'SEEKER' }
    assert.deepEqual(await startSession(client, async () => next), next)
    assert.deepEqual(client.getQueryData(SESSION_KEY), next)
    for (const key of PRIVATE_KEYS) assert.equal(client.getQueryData(key), undefined, key.join('/'))
  }
})

test('si /auth/me falla tras login no queda la cuenta anterior', async () => {
  const client = signedInClient()
  await assert.rejects(startSession(client, () => getSession(fakeApi(500).h)), ApiError)
  assert.equal(client.getQueryData(SESSION_KEY), undefined)
})
