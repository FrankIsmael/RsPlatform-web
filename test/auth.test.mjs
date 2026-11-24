// Login y registro contra la cookie httpOnly (#5). Correr con: node --test test/auth.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp, ApiError } from '../lib/api/http.ts'
import { login, register, getSession, toSessionUser } from '../lib/api/auth.api.ts'
import { toAuthFormErrors } from '../lib/auth/auth-errors.ts'
import { loginSchema, registerSchema, EMAIL_MAX, PASSWORD_MAX } from '../lib/auth/auth-schemas.ts'

// Simula el API: responde con `status` y `data`, y guarda la última petición.
function fakeApi(status, data) {
  const h = createHttp('http://localhost:3001')
  const calls = []
  h.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, withCredentials: config.withCredentials })
    const response = { status, statusText: 'x', headers: {}, config, data }
    if (status >= 400) throw Object.assign(new Error('Request failed'), { isAxiosError: true, config, response })
    return response
  }
  return { h, calls }
}

const creds = { email: 'a@b.com', password: '12345678' }

test('login y register llaman a /auth/login y /auth/register con la cookie', async () => {
  const a = fakeApi(200, { ok: true })
  await login(creds, a.h)
  const b = fakeApi(201, { ok: true })
  await register(creds, b.h)
  assert.deepEqual([a.calls[0].method, a.calls[0].url, a.calls[0].withCredentials], ['post', '/auth/login', true])
  assert.deepEqual([b.calls[0].method, b.calls[0].url], ['post', '/auth/register'])
})

test('401 en login da un mensaje genérico que no revela si el correo existe', async () => {
  const { h } = fakeApi(401, { message: 'Invalid credentials' })
  const e = await login(creds, h).catch((x) => x)
  const out = toAuthFormErrors(e, 'login')
  assert.equal(out.general, 'Correo o contraseña incorrectos.')
  assert.doesNotMatch(out.general, /no encontrado|existe/i)
  assert.equal(toAuthFormErrors(new ApiError(400, 'x', ['email']), 'login').general, out.general)
})

test('400 en registro se traduce por campo', async () => {
  const { h } = fakeApi(400, { message: ['email must be an email', 'password must be longer than or equal to 8 characters'] })
  const e = await register(creds, h).catch((x) => x)
  assert.deepEqual(e.fields, ['email', 'password'])
  const out = toAuthFormErrors(e, 'register')
  assert.match(out.fields.email, /correo válido/)
  assert.match(out.fields.password, /8 caracteres/)
  assert.doesNotMatch(JSON.stringify(out), /must be/)
})

test('409 en registro marca el campo correo', async () => {
  const { h } = fakeApi(409, { message: 'Email already in use' })
  const out = toAuthFormErrors(await register(creds, h).catch((x) => x), 'register')
  assert.match(out.fields.email, /ya tiene una cuenta/)
})

test('getSession devuelve solo id, email y rol, sin campos extra', async () => {
  const { h } = fakeApi(200, { id: '1', email: 'a@b.com', role: 'SEEKER', password_hash: 'x', secret: 1 })
  assert.deepEqual(await getSession(h), { id: '1', email: 'a@b.com', role: 'SEEKER' })
  assert.equal(toSessionUser({ id: '1', email: 'a', role: 'ROOT' }), null)
})

test('getSession trata 401 como sin sesión y no como error', async () => {
  assert.equal(await getSession(fakeApi(401, {}).h), null)
  await assert.rejects(getSession(fakeApi(500, {}).h), ApiError)
})

test('los esquemas limitan longitud y validan formato', () => {
  assert.equal(loginSchema.safeParse(creds).success, true)
  assert.equal(loginSchema.safeParse({ email: `${'a'.repeat(EMAIL_MAX)}@b.com`, password: 'x' }).success, false)
  assert.equal(loginSchema.safeParse({ email: 'a@b.com', password: 'x'.repeat(PASSWORD_MAX + 1) }).success, false)
  assert.equal(registerSchema.safeParse({ ...creds, password: '1234567', confirmPassword: '1234567' }).success, false)
  assert.equal(registerSchema.safeParse({ ...creds, confirmPassword: 'otra' }).success, false)
  assert.equal(registerSchema.safeParse({ ...creds, confirmPassword: creds.password }).success, true)
})
