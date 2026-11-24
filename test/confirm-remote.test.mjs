// /confirmar/[token] contra el API real (#10). Correr con: node --test test/confirm-remote.test.mjs
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { inspectRemoteToken, submitRemoteConfirmation } from '../lib/api/confirm-remote.ts'
import { parseConfirmedPrice, MAX_CONFIRMED_PRICE } from '../lib/utils/confirm-price.ts'

const TOKEN = 'abcDEF123_-abcDEF123_-abcDEF123_-abcDEF123_-'
const PREVIEW = {
  asset: { id: 'asset-1', title: 'Nave en Cuautitlán', city: 'Cuautitlán', state: 'MX' },
  listing: { id: 'l-1', operation: 'RENT', price: '85000.00', currency: 'MXN' },
  expires_at: '2026-12-01T00:00:00.000Z',
}
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

let prev
beforeEach(() => { prev = process.env.NEXT_PUBLIC_API_URL; process.env.NEXT_PUBLIC_API_URL = 'http://api.test' })
afterEach(() => { if (prev === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = prev })

function fakeApi(handler) {
  const calls = []
  const fetchImpl = async (url, init = {}) => { calls.push({ url, init }); return handler(url, init) }
  return { fetchImpl, calls }
}

test('GET: token válido trae la publicación y consulta /confirm/:token', async () => {
  const { fetchImpl, calls } = fakeApi(() => json(200, PREVIEW))
  const r = await inspectRemoteToken(TOKEN, fetchImpl)
  assert.equal(r.status, 'VALID')
  assert.equal(r.assetTitle, 'Nave en Cuautitlán')
  assert.equal(r.listing.price, 85000)
  assert.equal(r.listing.operation, 'RENT')
  assert.equal(calls[0].url, `http://api.test/confirm/${TOKEN}`)
  assert.equal(calls[0].init.method, 'GET')
})

test('GET: 410 se distingue entre usado y vencido; 404 es INVALID', async () => {
  const used = await inspectRemoteToken(TOKEN, fakeApi(() => json(410, { reason: 'ALREADY_USED' })).fetchImpl)
  const expired = await inspectRemoteToken(TOKEN, fakeApi(() => json(410, {})).fetchImpl)
  const invalid = await inspectRemoteToken(TOKEN, fakeApi(() => json(404, {})).fetchImpl)
  assert.equal(used.status, 'ALREADY_USED')
  assert.equal(expired.status, 'EXPIRED')
  assert.equal(invalid.status, 'INVALID')
})

test('GET: caída del API o 500 es ERROR, no excepción', async () => {
  assert.equal((await inspectRemoteToken(TOKEN, fakeApi(() => json(500, {})).fetchImpl)).status, 'ERROR')
  assert.equal((await inspectRemoteToken(TOKEN, async () => { throw new Error('down') })).status, 'ERROR')
})

test('token con caracteres raros o muy largo es INVALID sin llamar al API', async () => {
  const { fetchImpl, calls } = fakeApi(() => json(200, PREVIEW))
  for (const t of ['../etc/passwd', 'a b', 'tok%00en', 'x'.repeat(201), '']) {
    assert.equal((await inspectRemoteToken(t, fetchImpl)).status, 'INVALID')
    assert.equal((await submitRemoteConfirmation(t, 'AVAILABLE', null, fetchImpl)).result, 'INVALID')
  }
  assert.equal(calls.length, 0)
})

test('POST: CONFIRMED manda answer y devuelve versión y fecha', async () => {
  const { fetchImpl, calls } = fakeApi(() => json(201, { listing_version: 4, last_confirmed_at: '2026-11-24T10:00:00.000Z', availability: 'CONFIRMED_BY_ADVERTISER' }))
  const r = await submitRemoteConfirmation(TOKEN, 'AVAILABLE', null, fetchImpl)
  assert.deepEqual(r, { result: 'CONFIRMED', listingVersion: 4, confirmedAt: '2026-11-24T10:00:00.000Z' })
  assert.equal(calls[0].init.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0].init.body), { answer: 'AVAILABLE' })
})

test('POST: PRICE_CHANGED manda new_price numérico', async () => {
  const { fetchImpl, calls } = fakeApi(() => json(201, { listing_version: 2, last_confirmed_at: '2026-11-24T10:00:00.000Z' }))
  await submitRemoteConfirmation(TOKEN, 'PRICE_CHANGED', '90,000.50', fetchImpl)
  assert.deepEqual(JSON.parse(calls[0].init.body), { answer: 'PRICE_CHANGED', new_price: 90000.5 })
})

test('POST: ALREADY_USED, EXPIRED e INVALID', async () => {
  const run = (res) => submitRemoteConfirmation(TOKEN, 'AVAILABLE', null, fakeApi(() => res).fetchImpl)
  assert.equal((await run(json(410, { reason: 'ALREADY_USED' }))).result, 'ALREADY_USED')
  assert.equal((await run(json(410, {}))).result, 'EXPIRED')
  assert.equal((await run(json(404, {}))).result, 'INVALID')
  assert.equal((await run(json(503, {}))).result, 'ERROR')
})

test('«Cambió el precio» rechaza vacío, cero, negativo y sobre el tope antes de llamar al API', async () => {
  const { fetchImpl, calls } = fakeApi(() => json(201, {}))
  for (const bad of [null, '', '  ', '0', '-5', 'abc', '1.234', String(MAX_CONFIRMED_PRICE + 1), 'Infinity', '1e9']) {
    assert.equal((await submitRemoteConfirmation(TOKEN, 'PRICE_CHANGED', bad, fetchImpl)).result, 'INVALID_PRICE', String(bad))
  }
  assert.equal(calls.length, 0)
})

test('parseConfirmedPrice acepta precios válidos y el tope exacto', () => {
  assert.deepEqual(parseConfirmedPrice('1,250,000'), { ok: true, price: 1250000 })
  assert.deepEqual(parseConfirmedPrice('0.01'), { ok: true, price: 0.01 })
  assert.equal(parseConfirmedPrice(String(MAX_CONFIRMED_PRICE)).ok, true)
  assert.equal(parseConfirmedPrice('0').ok, false)
})

test('la analítica nunca recibe el token en la ruta', async () => {
  const { sanitizePath } = await import('../lib/analytics.ts')
  assert.equal(sanitizePath(`/confirmar/${TOKEN}`), '/confirmar/:token')
  assert.equal(sanitizePath('/confirmar/a%2Fb/extra'), '/confirmar/:token')
  assert.equal(sanitizePath('/buscar'), '/buscar')
})
