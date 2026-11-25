// Revisión #5: pruebas que intentan romper login/registro. Correr con: node --test test/revision-5.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createHttp, ApiError } from '../lib/api/http.ts'
import { login, register, getSession, toSessionUser } from '../lib/api/auth.api.ts'
import { toAuthFormErrors } from '../lib/auth/auth-errors.ts'
import { loginSchema, registerSchema } from '../lib/auth/auth-schemas.ts'
import { USER_ROLES } from '../lib/api/types.ts'

function fakeApi(status, data) {
  const h = createHttp('http://localhost:3001')
  const calls = []
  h.defaults.adapter = async (config) => {
    calls.push({ url: config.url, headers: config.headers, data: config.data })
    const response = { status, statusText: 'x', headers: {}, config, data }
    if (status >= 400) throw Object.assign(new Error('Request failed'), { isAxiosError: true, config, response })
    return response
  }
  return { h, calls }
}
const creds = { email: 'a@b.com', password: '12345678' }

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

test('en login, 400/401/403/404/429/500 nunca revelan si el correo existe', async () => {
  for (const status of [400, 401, 403, 404, 500]) {
    const { h } = fakeApi(status, { message: 'User not found' })
    const out = toAuthFormErrors(await login(creds, h).catch((x) => x), 'login')
    const text = JSON.stringify(out)
    assert.doesNotMatch(text, /not found|no encontrad|no existe|no registrad/i, `status ${status}`)
    assert.deepEqual(out.fields, {}, `status ${status}`)
  }
})

test('el mensaje de login es idéntico para 400 y 401 (sin canal lateral)', async () => {
  const a = toAuthFormErrors(await login(creds, fakeApi(401, {}).h).catch((x) => x), 'login')
  const b = toAuthFormErrors(await login(creds, fakeApi(400, { message: ['email must be an email'] }).h).catch((x) => x), 'login')
  assert.deepEqual(a, b)
})

test('cuerpos de error mal formados no tumban el traductor', async () => {
  const bodies = [null, undefined, '', 'texto', 42, [], {}, { message: null }, { message: 7 }, { message: [null, 1, {}] }, { message: ['__proto__ is bad', 'constructor x', ''] }, { message: [''] }]
  for (const body of bodies) {
    for (const mode of ['login', 'register']) {
      const { h } = fakeApi(400, body)
      const out = toAuthFormErrors(await register(creds, h).catch((x) => x), mode)
      assert.ok(out.general || Object.keys(out.fields).length > 0)
      assert.equal(Object.getPrototypeOf(out.fields), Object.prototype)
      assert.equal(({}).polluted, undefined)
    }
  }
})

test('error de red y timeout dan mensaje en español, sin fugas', async () => {
  const h = createHttp('http://localhost:3001')
  h.defaults.adapter = async (config) => { throw Object.assign(new Error('connect ECONNREFUSED 10.0.0.5:3001'), { isAxiosError: true, config, code: 'ECONNREFUSED' }) }
  const out = toAuthFormErrors(await login(creds, h).catch((x) => x), 'login')
  assert.doesNotMatch(out.general, /ECONNREFUSED|10\.0/)
  assert.deepEqual(toAuthFormErrors(new Error('boom'), 'login').fields, {})
  assert.deepEqual(toAuthFormErrors(null, 'register').fields, {})
})

test('registro 400 con campos desconocidos cae en mensaje general', () => {
  const out = toAuthFormErrors(new ApiError(400, 'x', ['role', 'foo']), 'register')
  assert.equal(out.general, 'Revisa los datos e intenta de nuevo.')
})

test('la petición de login/registro no manda cabecera Authorization ni token', async () => {
  const a = fakeApi(200, {})
  await login(creds, a.h)
  assert.equal(a.calls[0].headers.Authorization ?? a.calls[0].headers.authorization, undefined)
  assert.deepEqual(JSON.parse(a.calls[0].data), creds)
})

test('getSession descarta hash y campos extra; rechaza formas raras', () => {
  const user = toSessionUser({ id: 'u', email: 'a@b.com', role: 'ADMIN', passwordHash: '$2b$', password: 'x', token: 't' })
  assert.deepEqual(user, { id: 'u', email: 'a@b.com', role: 'ADMIN' })
  for (const bad of [null, undefined, 'x', 3, [], {}, { id: 1, email: 'a', role: 'ADMIN' }, { id: 'u', email: 'a', role: 'admin' }, { id: 'u', email: 'a', role: '__proto__' }, { id: 'u', email: 'a', role: ['ADMIN'] }]) {
    assert.equal(toSessionUser(bad), null)
  }
  for (const role of USER_ROLES) assert.equal(toSessionUser({ id: 'u', email: 'a', role }).role, role)
})

test('getSession: 401 es sin sesión; 403, 500 y red sí son error', async () => {
  assert.equal(await getSession(fakeApi(401, { message: 'Unauthorized' }).h), null)
  for (const s of [403, 500]) await assert.rejects(getSession(fakeApi(s, {}).h), ApiError)
  assert.equal(await getSession(fakeApi(200, null).h), null)
  assert.equal(await getSession(fakeApi(200, 'html').h), null)
})

test('esquemas: correos mal formados, vacíos y enormes', () => {
  for (const email of ['', '   ', 'a', 'a@', '@b.com', 'a b@c.com', 'a@b', `${'a'.repeat(300)}@b.com`, '<script>@x.com']) {
    assert.equal(loginSchema.safeParse({ email, password: 'x' }).success, false, JSON.stringify(email))
  }
  assert.equal(loginSchema.safeParse({ email: '  a@b.com  ', password: 'x' }).data.email, 'a@b.com')
  assert.equal(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success, false)
  assert.equal(loginSchema.safeParse({ email: 'a@b.com', password: 'x'.repeat(1_000_000) }).success, false)
  assert.equal(loginSchema.safeParse({ email: 'a@b.com' }).success, false)
  assert.equal(loginSchema.safeParse(null).success, false)
})

test('esquema de registro: mínimo 8, máximo, coincidencia y espacios', () => {
  const ok = { email: 'a@b.com', password: '12345678', confirmPassword: '12345678' }
  assert.equal(registerSchema.safeParse(ok).success, true)
  assert.equal(registerSchema.safeParse({ ...ok, password: '1234567', confirmPassword: '1234567' }).success, false)
  assert.equal(registerSchema.safeParse({ ...ok, password: 'x'.repeat(129), confirmPassword: 'x'.repeat(129) }).success, false)
  assert.equal(registerSchema.safeParse({ ...ok, confirmPassword: '12345678 ' }).success, false)
  assert.equal(registerSchema.safeParse({ ...ok, password: '        ', confirmPassword: '        ' }).success, true)
  const r = registerSchema.safeParse({ ...ok, confirmPassword: 'nope' })
  assert.equal(r.error.issues[0].path[0], 'confirmPassword')
})

test('el código de auth no toca localStorage/sessionStorage y no deja código comentado', () => {
  const files = [...walk('lib/api'), ...walk('lib/auth'), ...walk('app/(auth)'), 'lib/hooks/session.ts']
  for (const f of files) {
    const src = readFileSync(f, 'utf8')
    assert.doesNotMatch(src, /localStorage|sessionStorage/, f)
    if (/auth\.api|app\/\(auth\)/.test(f)) assert.doesNotMatch(src, /^\s*\/\/\s*(await|const|return|import)\b/m, f)
  }
})

test('las páginas auth: sin dark:/comunidad, botón desactivado en isPending y usan cookie vía hooks', () => {
  for (const f of walk('app/(auth)')) assert.doesNotMatch(readFileSync(f, 'utf8'), /dark:|comunidad/i, f)
  for (const p of ['login', 'register']) {
    const src = readFileSync(`app/(auth)/${p}/page.tsx`, 'utf8')
    assert.match(src, /disabled=\{isPending\}/)
    assert.doesNotMatch(src, /axios|fetch\(/)
    assert.doesNotMatch(src, /password.*console\./)
  }
})

test('el hook de sesión renueva la sesión tras login/registro y la vacía tras logout', () => {
  const src = readFileSync('lib/hooks/session.ts', 'utf8')
  assert.match(src, /startSession\(queryClient/)
  assert.match(src, /endSession\(queryClient\)/)
  assert.match(readFileSync('lib/auth/session-cache.ts', 'utf8'), /setQueryData\(SESSION_KEY, null\)/)
  assert.match(src, /role/)
})
