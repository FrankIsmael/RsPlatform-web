// Búsqueda, ficha y leads contra el API real (#51). Correr con: node --test test/inventory-api.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import { createRemoteLead, getRemoteAsset, getRemoteAssets, toLeadBody, toSearchParams } from '../lib/api/inventory-remote.ts'
import { createLead, getAsset, getAssets } from '../lib/api/inventory.api.ts'

const ASSET = 'a0000000-0000-4000-8000-000000000001'
const LISTING = 'b0000000-0000-4000-8000-000000000002'

function fakeApi(respond) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, params: config.params, body: config.data ? JSON.parse(config.data) : undefined })
    const { status = 200, data } = respond(config)
    const response = { status, statusText: '', headers: {}, config, data }
    if (status >= 400) {
      const err = new Error(`HTTP ${status}`)
      Object.assign(err, { isAxiosError: true, response, config })
      throw err
    }
    return response
  }
  return { client, calls }
}

const searchRow = {
  id: ASSET, type: 'INDUSTRIAL', title: 'Nave 1', corridor: 'Apodaca', city: 'Apodaca', state: 'NL',
  rentable_m2: '5000.00', built_m2: null, land_m2: null, availability: 'CONFIRMED_BY_ADVERTISER',
  last_confirmed_at: '2026-02-01T00:00:00Z', updated_at: '2026-02-02T00:00:00Z',
  listings: [{ id: LISTING, operation: 'RENT', price: '45000.00', currency: 'USD', source_id: 's1', captured_at: '2026-01-01T00:00:00Z' }],
}

test('getAssets llama GET /assets con los filtros del API y mapea a los tipos', async () => {
  const { client, calls } = fakeApi(() => ({ data: { data: [searchRow], meta: { page: 1, limit: 100, total: 1, total_pages: 1 } } }))
  const [asset] = await getRemoteAssets({ type: 'INDUSTRIAL', operation: 'RENT', corridor: 'Apodaca', minAreaM2: 1000, maxAreaM2: 9000 }, client)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/assets')
  assert.deepEqual(calls[0].params, { sort: 'relevance', page: 1, limit: 100, type: 'INDUSTRIAL', operation: 'RENT', corridor: 'Apodaca', min_m2: 1000, max_m2: 9000 })
  assert.equal(asset.id, ASSET)
  assert.equal(asset.zone, 'Apodaca, NL')
  assert.equal(asset.areaM2, 5000)
  assert.equal(asset.listings[0].price, 45000)
  assert.equal(asset.listings[0].currency, 'USD')
  assert.equal(asset.listings[0].status, 'AVAILABLE')
  assert.equal(asset.listings[0].sourceId, 's1')
})

test('la zona (que el API no filtra) se aplica sobre la respuesta', async () => {
  const other = { ...searchRow, id: 'a0000000-0000-4000-8000-000000000009', city: 'Santa Catarina', corridor: 'Norte' }
  const { client, calls } = fakeApi(() => ({ data: { data: [searchRow, other], meta: { total_pages: 1 } } }))
  const found = await getRemoteAssets({ zone: 'santa catarina' }, client)
  assert.deepEqual(found.map((a) => a.id), [other.id])
  assert.equal('zone' in calls[0].params, false)
})

test('filtros fuera de rango no se mandan al API', () => {
  const params = toSearchParams({ minAreaM2: -5, maxAreaM2: Number.NaN, corridor: 'a\u0000b', type: 'CASTILLO' }, 1)
  assert.deepEqual(params, { sort: 'relevance', page: 1, limit: 100 })
  assert.equal(toSearchParams({ minAreaM2: 2e9 }, 1).min_m2, undefined)
  assert.equal(toSearchParams({ minAreaM2: 0 }, 1).min_m2, 0)
})

test('pagina hasta total_pages', async () => {
  const { client, calls } = fakeApi((c) => ({ data: { data: [{ ...searchRow, id: `a${c.params.page}` }], meta: { total_pages: 2 } } }))
  const found = await getRemoteAssets({}, client)
  assert.equal(calls.length, 2)
  assert.equal(found.length, 2)
})

test('getAsset llama GET /assets/:id y mapea atributos con su estado', async () => {
  const { client, calls } = fakeApi(() => ({
    data: {
      ...searchRow, listings: [{ id: LISTING, operation: 'SALE', price: null, currency: 'MXN', captured_at: '2026-01-01T00:00:00Z', updated_at_source: null, source: { id: 's1', name: 'Fuente Uno', allowed_media: false }, differences: [] }],
      attributes: { clear_height_m: { value: 12, status: 'PROVIDED' }, loading_docks: { value: null, status: 'TO_CONFIRM' }, raro: { value: 1, status: 'PROVIDED' } },
      availability: { status: 'UNCONFIRMED', last_confirmed_at: null, responsible: null, channel: null },
    },
  }))
  const asset = await getRemoteAsset(ASSET, client)
  assert.equal(calls[0].url, `/assets/${ASSET}`)
  assert.deepEqual(asset.attributes.map((a) => [a.key, a.state, a.value]), [['CLEAR_HEIGHT_M', 'PROVIDED', 12], ['LOADING_DOCKS', 'TO_CONFIRM', null]])
  assert.equal(asset.listings[0].sourceName, 'Fuente Uno')
  assert.equal(asset.listings[0].price, null)
  assert.equal(asset.listings[0].status, 'UNCONFIRMED')
})

test('campos faltantes quedan como «Por confirmar», nunca undefined', async () => {
  const { client } = fakeApi(() => ({ data: { id: ASSET, listings: [] } }))
  const asset = await getRemoteAsset(ASSET, client)
  assert.equal(asset.title, 'Por confirmar')
  assert.equal(asset.zone, 'Por confirmar')
  assert.equal(asset.areaM2, null)
  assert.deepEqual(asset.attributes, [])
  assert.ok(!JSON.stringify(asset).includes('undefined'))
})

test('un 404 da null (notFound en la ficha) y un 5xx sube como error sin cuerpo crudo', async () => {
  const notFound = fakeApi(() => ({ status: 404, data: { message: 'x' } }))
  assert.equal(await getRemoteAsset(ASSET, notFound.client), null)
  const down = fakeApi(() => ({ status: 503, data: { message: 'stack: secreto interno' } }))
  await assert.rejects(getRemoteAsset(ASSET, down.client), (e) => e.status === 503 && !e.message.includes('secreto'))
})

test('createLead llama POST /leads con acción, propiedad y versión', async () => {
  const { client, calls } = fakeApi(() => ({ status: 201, data: { id: 'l1', status: 'NEW', origin_action: 'CONTACT', created_at: '2026-03-01T00:00:00Z' } }))
  const lead = await createRemoteLead({ name: ' Ana ', channel: 'ana@example.com', assetId: ASSET, listingId: LISTING, action: 'VISIT', listingVersion: 3 }, client)
  assert.equal(calls[0].method, 'post')
  assert.equal(calls[0].url, '/leads')
  assert.deepEqual(calls[0].body, {
    origin_action: 'VISIT', asset_id: ASSET, listing_id: LISTING, listing_version: 3,
    contact_name: 'Ana', contact_email: 'ana@example.com', channel: 'web',
    purpose: 'Solicitud de visita desde la ficha de la propiedad', consent: true,
  })
  assert.equal(lead.id, 'l1')
  assert.equal(lead.stage, 'NEW')
  assert.equal(lead.origin, 'VISIT')
})

test('un teléfono va como contact_phone y sin versión conocida no se manda listing_version', () => {
  const body = toLeadBody({ name: 'Ana', channel: '+52 81 1234 5678', assetId: ASSET, listingId: LISTING, listingVersion: 0 })
  assert.equal(body.contact_phone, '+52 81 1234 5678')
  assert.equal('contact_email' in body, false)
  assert.equal('listing_version' in body, false)
  assert.equal(body.origin_action, 'CONTACT')
})

test('las funciones públicas usan el API', async () => {
  const prevUrl = process.env.NEXT_PUBLIC_API_URL
  process.env.NEXT_PUBLIC_API_URL = 'http://127.0.0.1:1'
  try {
    await assert.rejects(getAssets(), (e) => e.name === 'ApiError' && e.status === null)
    await assert.rejects(getAsset(ASSET), (e) => e.name === 'ApiError')
    await assert.rejects(createLead({ name: 'Ana', channel: 'a@b.co', assetId: ASSET, listingId: LISTING }), (e) => e.name === 'ApiError')
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL
    else process.env.NEXT_PUBLIC_API_URL = prevUrl
  }
})

test('sin fechas ni precio válido la ficha no se rompe', async () => {
  const { formatDate } = await import('../lib/utils/listing-format.ts')
  const { client } = fakeApi(() => ({ data: { id: ASSET, listings: [{ id: LISTING, price: '-5' }] } }))
  const asset = await getRemoteAsset(ASSET, client)
  assert.equal(asset.listings[0].price, null)
  assert.equal(formatDate(asset.listings[0].updatedAt), 'Por confirmar')
})

import { corridorOptions } from '../lib/utils/search-filters.ts'
import { getCorridors } from '../lib/api/inventory.api.ts'

test('getCorridors lista las zonas únicas y ordenadas del inventario', async () => {
  const { client } = fakeApi(() => ({ data: { data: [searchRow, { ...searchRow, id: 'x2', corridor: 'Apodaca' }, { ...searchRow, id: 'x3', corridor: 'Lerma' }, { ...searchRow, id: 'x4', corridor: null }], meta: { total: 4 } } }))
  assert.deepEqual(await getCorridors(client), ['Apodaca', 'Lerma'])
})

test('sin corredores en el inventario getCorridors da [] y el filtro sigue siendo un selector vacío', async () => {
  const { client } = fakeApi(() => ({ data: { data: [{ ...searchRow, corridor: null }], meta: { total: 1 } } }))
  const zones = await getCorridors(client)
  assert.deepEqual(zones, [])
  assert.deepEqual(corridorOptions(zones), [])
})

test('si la zona aplicada no está en el inventario el selector la incluye para no ocultarla', () => {
  assert.deepEqual(corridorOptions(['Apodaca'], 'Lerma'), ['Apodaca', 'Lerma'])
  assert.deepEqual(corridorOptions(['Apodaca'], 'Apodaca'), ['Apodaca'])
  assert.deepEqual(corridorOptions(['Apodaca']), ['Apodaca'])
})

test('la zona ignora acentos y mayúsculas y busca por palabras en ciudad, estado y corredor', async () => {
  const rows = [
    { ...searchRow, id: 'a0000000-0000-4000-8000-0000000000a1', city: 'Tultitlán', state: 'Estado de México', corridor: 'Norte' },
    { ...searchRow, id: 'a0000000-0000-4000-8000-0000000000a2', city: 'Apodaca', state: 'NL', corridor: 'Apodaca' },
  ]
  const { client } = fakeApi(() => ({ data: { data: rows, meta: { page: 1, limit: 100, total: 2, total_pages: 1 } } }))
  const ids = async (zone) => (await getRemoteAssets({ zone }, client)).map((a) => a.id.slice(-2))
  assert.deepEqual(await ids('estado de mexico'), ['a1'])
  assert.deepEqual(await ids('TULTITLAN'), ['a1'])
  assert.deepEqual(await ids('norte'), ['a1'])
  assert.deepEqual(await ids('apodaca nl'), ['a2'])
  assert.deepEqual(await ids('Jalisco'), [])
})
