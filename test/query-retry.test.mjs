// Reintentos de queries (#102). Correr con: node --test test/query-retry.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldRetryQuery } from '../lib/query-retry.ts'
import { ApiError } from '../lib/api/http.ts'

test('reintenta una vez un error de red', () => {
  assert.equal(shouldRetryQuery(0, new ApiError(null, 'sin red')), true)
  assert.equal(shouldRetryQuery(1, new ApiError(null, 'sin red')), false)
})

test('reintenta una vez un 5xx', () => {
  assert.equal(shouldRetryQuery(0, new ApiError(500, 'falla')), true)
  assert.equal(shouldRetryQuery(0, new ApiError(503, 'falla')), true)
  assert.equal(shouldRetryQuery(1, new ApiError(503, 'falla')), false)
})

test('no reintenta errores 4xx', () => {
  for (const status of [400, 401, 403, 404, 409, 422, 429]) {
    assert.equal(shouldRetryQuery(0, new ApiError(status, 'cliente')), false)
  }
})

test('no reintenta errores que no son del API', () => {
  assert.equal(shouldRetryQuery(0, new Error('boom')), false)
})

test('el límite entre 4xx y 5xx: 499 no se reintenta, 500 sí', () => {
  assert.equal(shouldRetryQuery(0, new ApiError(499, 'cliente')), false)
  assert.equal(shouldRetryQuery(0, new ApiError(500, 'falla')), true)
})

test('un error crudo de red (no ApiError) también se reintenta una vez', () => {
  const err = Object.assign(new Error('Network Error'), { isAxiosError: true, request: {} })
  assert.equal(shouldRetryQuery(0, err), true)
  assert.equal(shouldRetryQuery(1, err), false)
})
