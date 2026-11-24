// Panel contra el API real (#12). Correr con: node --test test/panel-api.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import { confirmRemoteAvailability, getRemoteLeads, getRemoteListings } from '../lib/api/panel-remote.ts'
import { updateLeadStage } from '../lib/api/panel.api.ts'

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
  assert.equal(lead.stage, 'VISIT_SCHEDULED')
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

test('en modo api el cambio de etapa dice que aún no existe, sin llamar al API', async () => {
  const prev = process.env.NEXT_PUBLIC_DATA_SOURCE
  try {
    process.env.NEXT_PUBLIC_DATA_SOURCE = 'api'
    await assert.rejects(updateLeadStage('l1', 'WON'), /aún no está disponible/)
  } finally {
    if (prev === undefined) delete process.env.NEXT_PUBLIC_DATA_SOURCE
    else process.env.NEXT_PUBLIC_DATA_SOURCE = prev
  }
})
