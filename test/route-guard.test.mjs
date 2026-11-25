// Protección de /panel y /backoffice por rol (#50). Correr con: node --test test/route-guard.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { decideRoute, safeNextPath, resolveAfterLogin, homeForRole, DEFAULT_AFTER_LOGIN } from '../lib/auth/route-guard.ts'
import { createHttp } from '../lib/api/http.ts'
import { getSessionForCookie, PROXY_SESSION_TIMEOUT_MS } from '../lib/api/auth.api.ts'

const ROLES = ['SEEKER', 'CORPORATE', 'BROKER', 'OWNER', 'OPERATOR', 'ADMIN']
const api = (pathname, extra = {}) =>
  decideRoute({ pathname, search: '', hasSessionCookie: true, role: null, ...extra })

test('sin cookie, /panel y /backoffice redirigen a /login con next', () => {
  assert.deepEqual(api('/panel', { hasSessionCookie: false }), { type: 'redirect', to: '/login?next=%2Fpanel' })
  assert.deepEqual(api('/backoffice/fuentes', { hasSessionCookie: false, search: '?q=1' }), {
    type: 'redirect',
    to: '/login?next=%2Fbackoffice%2Ffuentes%3Fq%3D1',
  })
})

test('cookie vencida o inválida (el API no devuelve rol) también va a /login', () => {
  assert.equal(api('/panel', { role: null }).to, '/login?next=%2Fpanel')
})

test('/panel solo deja pasar BROKER, OWNER y ADMIN; el resto va a /', () => {
  const allowed = ['BROKER', 'OWNER', 'ADMIN']
  for (const role of ROLES) {
    const expected = allowed.includes(role) ? { type: 'next' } : { type: 'redirect', to: '/' }
    assert.deepEqual(api('/panel/leads', { role }), expected, role)
  }
})

test('/backoffice solo deja pasar OPERATOR y ADMIN; el resto va a /', () => {
  const allowed = ['OPERATOR', 'ADMIN']
  for (const role of ROLES) {
    const expected = allowed.includes(role) ? { type: 'next' } : { type: 'redirect', to: '/' }
    assert.deepEqual(api('/backoffice', { role }), expected, role)
  }
})

test('/confirmar/[token] y páginas públicas nunca quedan detrás del proxy', () => {
  for (const pathname of ['/confirmar/abc', '/', '/buscar', '/propiedad/1', '/login', '/panelito', '/backoffices']) {
    assert.deepEqual(api(pathname, { hasSessionCookie: false }), { type: 'next' }, pathname)
  }
  const proxy = readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8')
  assert.match(proxy, /matcher: \['\/panel\/:path\*', '\/backoffice\/:path\*', '\/cuenta\/:path\*'\]/)
  assert.doesNotMatch(proxy, /confirmar/)
})

test('next solo acepta rutas relativas del sitio (sin redirección abierta)', () => {
  assert.equal(safeNextPath('/panel?x=1'), '/panel?x=1')
  for (const bad of [null, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'evil.com', '/\tevil', 'javascript:alert(1)']) {
    assert.equal(safeNextPath(bad), DEFAULT_AFTER_LOGIN, String(bad))
  }
})

test('next nunca apunta a /login ni /register (sin bucle)', () => {
  for (const loop of ['/login', '/login?next=%2Fpanel', '/register', '/login/']) {
    assert.equal(safeNextPath(loop), DEFAULT_AFTER_LOGIN, loop)
  }
  // Un rol sin permiso va a / (público), nunca de vuelta a /login.
  assert.equal(api('/backoffice', { role: 'SEEKER' }).to, '/')
})

test('el rol viene del API (/auth/me con la cookie), no de decodificar el JWT', async () => {
  const h = createHttp('http://localhost:3001')
  const calls = []
  h.defaults.adapter = async (config) => {
    calls.push({ url: config.url, cookie: config.headers.cookie })
    return { status: 200, statusText: 'OK', headers: {}, config, data: { id: '1', email: 'a@b.com', role: 'BROKER' } }
  }
  assert.equal((await getSessionForCookie('access_token=abc', h)).role, 'BROKER')
  assert.deepEqual(calls, [{ url: '/auth/me', cookie: 'access_token=abc' }])

  h.defaults.adapter = async () => {
    throw new Error('network down')
  }
  assert.equal(await getSessionForCookie('access_token=abc', h), null)
})

test('el proxy consulta /auth/me con un tiempo límite corto, menor al general', async () => {
  assert.ok(PROXY_SESSION_TIMEOUT_MS <= 3_000)
  const h = createHttp('http://localhost:3001')
  let timeout
  h.defaults.adapter = async (config) => {
    timeout = config.timeout
    return { status: 200, statusText: 'OK', headers: {}, config, data: { id: '1', email: 'a@b.com', role: 'ADMIN' } }
  }
  await getSessionForCookie('access_token=abc', h)
  assert.equal(timeout, PROXY_SESSION_TIMEOUT_MS)
  assert.ok(timeout < h.defaults.timeout)
})

test('si /auth/me no responde a tiempo, el proxy falla cerrado (sin sesión)', async () => {
  const server = createServer(() => {}) // acepta la conexión y nunca responde
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const h = createHttp(`http://127.0.0.1:${server.address().port}`)
    const started = Date.now()
    assert.equal(await getSessionForCookie('access_token=abc', h, 100), null)
    assert.ok(Date.now() - started < 2_000)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test('sin NEXT_PUBLIC_API_URL, /panel con cookie redirige a /login en vez de dar 500', async () => {
  const saved = process.env.NEXT_PUBLIC_API_URL
  delete process.env.NEXT_PUBLIC_API_URL
  try {
    const user = await getSessionForCookie('access_token=abc')
    assert.equal(user, null)
    assert.deepEqual(api('/panel', { role: user?.role ?? null }), { type: 'redirect', to: '/login?next=%2Fpanel' })
  } finally {
    if (saved !== undefined) process.env.NEXT_PUBLIC_API_URL = saved
  }
})

test('destino por rol tras el login (#92)', () => {
  const expected = { SEEKER: '/cuenta', CORPORATE: '/cuenta', BROKER: '/panel', OWNER: '/panel', OPERATOR: '/backoffice', ADMIN: '/backoffice' }
  for (const role of ROLES) {
    assert.equal(homeForRole(role), expected[role], role)
    assert.equal(resolveAfterLogin(null, role), expected[role], role)
  }
})

test('?next= se respeta solo si la ruta es válida para el rol', () => {
  assert.equal(resolveAfterLogin('/panel/leads', 'BROKER'), '/panel/leads')
  assert.equal(resolveAfterLogin('/panel', 'ADMIN'), '/panel')
  assert.equal(resolveAfterLogin('/backoffice', 'BROKER'), '/panel')
  assert.equal(resolveAfterLogin('/cuenta', 'OPERATOR'), '/backoffice')
  assert.equal(resolveAfterLogin('/buscar?zone=x', 'SEEKER'), '/buscar?zone=x')
  assert.equal(resolveAfterLogin('//evil.com', 'SEEKER'), '/cuenta')
  assert.equal(resolveAfterLogin('/login', 'ADMIN'), '/backoffice')
  assert.equal(resolveAfterLogin('/dashboard', 'SEEKER'), '/cuenta')
  assert.equal(resolveAfterLogin('/dashboard/x?a=1', 'BROKER'), '/panel')
  assert.equal(resolveAfterLogin('/dashboard', 'ADMIN'), '/backoffice')
  assert.equal(safeNextPath('/dashboard'), DEFAULT_AFTER_LOGIN)
  assert.equal(resolveAfterLogin('/dashboardx', 'SEEKER'), '/dashboardx')
})

test('/cuenta exige sesión y rol SEEKER o CORPORATE; /dashboard ya no es una ruta', () => {
  assert.deepEqual(api('/cuenta', { hasSessionCookie: false }), { type: 'redirect', to: '/login?next=%2Fcuenta' })
  for (const role of ROLES) {
    const ok = role === 'SEEKER' || role === 'CORPORATE'
    assert.deepEqual(api('/cuenta', { role }), ok ? { type: 'next' } : { type: 'redirect', to: '/' }, role)
  }
})
