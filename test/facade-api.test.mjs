// Fachadas de lib/api contra un API simulado. Correr con: node --test test/facade-api.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { http } from '../lib/api/http.ts'
import { confirmMyListing, updateLeadStage } from '../lib/api/panel.api.ts'
import { getSources } from '../lib/api/inventory.api.ts'

process.env.NEXT_PUBLIC_API_URL = 'http://localhost:3001'
const ASSET = 'a0000000-0000-4000-8000-000000000001'
const LISTING = 'b0000000-0000-4000-8000-000000000002'

function mockApi(handlers) {
  const calls = []
  http().defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url}`
    calls.push({ key, data: config.data })
    return { status: 200, statusText: 'OK', headers: {}, config, data: handlers[key] }
  }
  return calls
}

test('confirmar una publicación ajena no llama al API de confirmación', async () => {
  const calls = mockApi({ 'get /panel/listings': [] })
  await assert.rejects(confirmMyListing(LISTING, 'AVAILABLE'), /no es tuya/)
  assert.deepEqual(calls.map((c) => c.key), ['get /panel/listings'])
})

test('confirmar una publicación propia usa el API y devuelve la fila actualizada', async () => {
  const calls = mockApi({
    'get /panel/listings': [{ id: LISTING, operation: 'RENT', price: '1000', currency: 'USD', version: 1, asset: { id: ASSET, title: 'Nave', city: 'Apodaca', state: 'NL' } }],
    [`post /assets/${ASSET}/availability`]: { asset_id: ASSET, listing_id: LISTING, last_confirmed_at: '2026-02-01T00:00:00Z' },
  })
  const row = await confirmMyListing(LISTING, 'UNAVAILABLE')
  assert.equal(row.listing.status, 'UNAVAILABLE')
  assert.equal(row.listing.confirmedAt, '2026-02-01T00:00:00Z')
  assert.equal(calls.length, 2)
})

test('mover un lead que no es del usuario falla sin tocar el API', async () => {
  const calls = mockApi({ 'get /panel/leads': [] })
  await assert.rejects(updateLeadStage('l1', 'CONTACTED'), /Lead no encontrado/)
  assert.deepEqual(calls.map((c) => c.key), ['get /panel/leads'])
})

test('el catálogo no lista fuentes', async () => {
  assert.deepEqual(await getSources(), [])
})
