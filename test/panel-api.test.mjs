// Panel contra el API real (#12). Correr con: node --test test/panel-api.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import { confirmRemoteAvailability, getRemoteLeads, getRemoteListings, transitionRemoteLead } from '../lib/api/panel-remote.ts'
import { LEAD_TRANSITIONS } from '../lib/utils/panel-labels.ts'

function fakeApi(handlers) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url}`
    calls.push({ key, data: config.data })
    return { status: 200, statusText: 'OK', headers: {}, config, data: handlers[key] }
  }
  return { client, calls }
}

const ASSET = 'a0000000-0000-4000-8000-000000000001'
const LISTING = 'b0000000-0000-4000-8000-000000000002'

test('mis publicaciones salen de GET /panel/listings del usuario en sesión', async () => {
  const { client, calls } = fakeApi({
    'get /panel/listings': [
      { id: LISTING, source_id: 's', operation: 'RENT', price: '45000.00', currency: 'USD', version: 3, updated_at: '2026-01-01T00:00:00Z', publisher_name: 'Broker X', asset: { id: ASSET, title: 'Nave 1', city: 'Apodaca', state: 'NL' } },
      { id: 'sin-inmueble', asset: null },
    ],
  })
  const rows = await getRemoteListings(client)
  assert.deepEqual(calls.map((c) => c.key), ['get /panel/listings'])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].asset.zone, 'Apodaca, NL')
  assert.equal(rows[0].listing.price, 45000)
  assert.equal(rows[0].listing.currency, 'USD')
  assert.equal(rows[0].listing.status, 'UNCONFIRMED')
})

test('los leads asignados salen de GET /panel/leads', async () => {
  const { client } = fakeApi({
    'get /panel/leads': [{ id: 'l1', status: 'VISIT', origin_action: 'WHATSAPP', contact_name: 'Ana', channel: 'whatsapp', asset_id: ASSET, listing_id: LISTING, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z' }],
  })
  const [lead] = await getRemoteLeads(client)
  assert.equal(lead.stage, 'VISIT')
  assert.equal(lead.origin, 'WHATSAPP')
  assert.equal(lead.name, 'Ana')
})

test('confirmar disponibilidad llama POST /assets/:id/availability con listing_id y answer', async () => {
  const { client, calls } = fakeApi({
    [`post /assets/${ASSET}/availability`]: { asset_id: ASSET, listing_id: LISTING, availability: 'CONFIRMED_BY_ADVERTISER', last_confirmed_at: '2026-02-01T00:00:00Z' },
  })
  const res = await confirmRemoteAvailability({ assetId: ASSET, listingId: LISTING }, 'PRICE_CHANGED', 52000.5, client)
  assert.equal(res.confirmedAt, '2026-02-01T00:00:00Z')
  assert.deepEqual(JSON.parse(calls[0].data), { listing_id: LISTING, answer: 'PRICE_CHANGED', new_price: 52000.5 })
  await confirmRemoteAvailability({ assetId: ASSET, listingId: LISTING }, 'AVAILABLE', 99, client)
  assert.deepEqual(JSON.parse(calls[1].data), { listing_id: LISTING, answer: 'AVAILABLE' })
})

test('una respuesta que no es lista no rompe el panel', async () => {
  const { client } = fakeApi({ 'get /panel/leads': { message: 'x' } })
  assert.deepEqual(await getRemoteLeads(client), [])
})

test('cambiar la etapa llama POST /leads/:id/transition con el estado del API', async () => {
  const { client, calls } = fakeApi({ 'post /leads/l1/transition': { id: 'l1', status: 'QUALIFIED' } })
  assert.equal(await transitionRemoteLead('l1', 'QUALIFIED', undefined, client), 'QUALIFIED')
  assert.deepEqual(JSON.parse(calls[0].data), { to: 'QUALIFIED' })
})

test('pasar a WON envía closed_amount y closed_at, y exige el monto', async () => {
  const { client, calls } = fakeApi({ 'post /leads/l1/transition': { id: 'l1', status: 'WON' } })
  await transitionRemoteLead('l1', 'WON', { amount: 1500000.5, closedAt: '2026-03-01T00:00:00.000Z' }, client)
  assert.deepEqual(JSON.parse(calls[0].data), { to: 'WON', closed_amount: 1500000.5, closed_at: '2026-03-01T00:00:00.000Z' })
  await assert.rejects(transitionRemoteLead('l1', 'WON', undefined, client), /monto de cierre/)
  assert.equal(calls.length, 1)
})

test('una transición inválida (409) muestra un mensaje claro', async () => {
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    const error = new Error('conflict')
    error.isAxiosError = true
    error.config = config
    error.response = { status: 409, statusText: 'Conflict', headers: {}, config, data: { message: 'x' } }
    throw error
  }
  await assert.rejects(transitionRemoteLead('l1', 'LOST', undefined, client), /no es válido/)
})

test('el selector solo ofrece transiciones que el API acepta', () => {
  assert.deepEqual(LEAD_TRANSITIONS.NEW, ['CONTACTED', 'QUALIFIED', 'LOST', 'NOT_VIABLE'])
  assert.deepEqual(LEAD_TRANSITIONS.WON, [])
  assert.equal(Object.keys(LEAD_TRANSITIONS).length, 9)
})
