// Capa HTTP (#4). Correr con: node --test test/http-layer.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp, resolveApiBaseUrl, toApiError, ApiError, HTTP_TIMEOUT_MS } from '../lib/api/http.ts'
import { assertMockSource } from '../lib/api/demo-instance.ts'

test('la instancia usa baseURL sin barra final y withCredentials', () => {
  const h = createHttp(resolveApiBaseUrl('http://localhost:3001///'))
  assert.equal(h.defaults.baseURL, 'http://localhost:3001')
  assert.equal(h.defaults.withCredentials, true)
  assert.equal(h.defaults.timeout, HTTP_TIMEOUT_MS)
})

test('sin NEXT_PUBLIC_API_URL lanza un error claro', () => {
  assert.throws(() => resolveApiBaseUrl(undefined), /NEXT_PUBLIC_API_URL/)
  assert.throws(() => resolveApiBaseUrl('  '), /NEXT_PUBLIC_API_URL/)
})

test('no se agrega header de autorización', () => {
  const h = createHttp('http://localhost:3001')
  assert.equal(h.defaults.headers.common.Authorization, undefined)
})

test('los errores se normalizan sin exponer el cuerpo del API', async () => {
  const h = createHttp('http://localhost:3001')
  h.defaults.adapter = async (config) => {
    const response = { status: 500, statusText: 'x', headers: {}, config, data: { stack: 'at secret.ts:1', message: 'boom' } }
    throw Object.assign(new Error('Request failed'), { isAxiosError: true, config, response })
  }
  await assert.rejects(h.get('/assets'), (e) => {
    assert.ok(e instanceof ApiError)
    assert.equal(e.status, 500)
    assert.doesNotMatch(e.message, /secret|boom/)
    return true
  })
  assert.equal(toApiError(new Error('x')).status, null)
})

test('NEXT_PUBLIC_DATA_SOURCE=api ya no lanza «aún no está integrado»', () => {
  const prev = process.env.NEXT_PUBLIC_DATA_SOURCE
  try {
    process.env.NEXT_PUBLIC_DATA_SOURCE = 'api'
    assert.doesNotThrow(() => assertMockSource())
    process.env.NEXT_PUBLIC_DATA_SOURCE = 'otro'
    assert.throws(() => assertMockSource(), /no es válido/)
  } finally {
    if (prev === undefined) delete process.env.NEXT_PUBLIC_DATA_SOURCE
    else process.env.NEXT_PUBLIC_DATA_SOURCE = prev
  }
})
