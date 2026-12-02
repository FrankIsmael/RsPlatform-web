// La operación del API se muestra tal cual; una desconocida nunca se vuelve Compra (#117).
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import { getRemoteAssets } from '../lib/api/inventory-remote.ts'
import { previewRemoteImport } from '../lib/api/ingestion.api.ts'
import { getRemoteListings } from '../lib/api/panel-remote.ts'
import { getRemoteDuplicateQueue } from '../lib/api/backoffice-remote.ts'
import { inspectRemoteToken } from '../lib/api/confirm-remote.ts'
import { fromRequirementView } from '../lib/api/requirements-remote.ts'
import { operationLabel } from '../lib/utils/search-filters.ts'
import { formatPrice } from '../lib/utils/listing-format.ts'
import { matchRequirement } from '../lib/requirements/match.ts'

let prev
beforeEach(() => { prev = process.env.NEXT_PUBLIC_API_URL; process.env.NEXT_PUBLIC_API_URL = 'http://api.test' })
afterEach(() => { if (prev === undefined) delete process.env.NEXT_PUBLIC_API_URL; else process.env.NEXT_PUBLIC_API_URL = prev })

function clientWith(data) {
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => ({ status: 200, statusText: 'OK', headers: {}, config, data })
  return client
}

const asset = { id: 'x', type: 'INDUSTRIAL', title: 'Nave', city: 'Apodaca', state: 'NL' }
const row = (operation) => ({ id: 'l', operation, price: '100', currency: 'MXN', asset })

const SURFACES = {
  catálogo: async (operation) => {
    const client = clientWith({ data: [{ ...asset, listings: [row(operation)] }], meta: { total_pages: 1 } })
    return (await getRemoteAssets({}, client))[0].listings[0].operation
  },
  importación: async (operation) => {
    const client = clientWith({ rows: [{ row: 2, status: 'OK', errors: [], data: { type: 'LAND', operation, title: 'T' } }] })
    return (await previewRemoteImport(new File(['a\n'], 'a.csv'), client)).rows[0].data.operation
  },
  panel: async (operation) => (await getRemoteListings(clientWith([row(operation)])))[0].listing.operation,
  backoffice: async (operation) => {
    const client = clientWith({ data: [{ id: 'd', listing_a: row(operation), listing_b: row(operation) }], meta: { total_pages: 1 } })
    return (await getRemoteDuplicateQueue(client))[0].a.listing.operation
  },
  confirmación: async (operation) => {
    const body = JSON.stringify({ asset, listing: row(operation) })
    return (await inspectRemoteToken('token', async () => new Response(body))).listing.operation
  },
  requerimiento: async (operation) => fromRequirementView({ id: 'r', operation }).operation,
}

for (const [surface, read] of Object.entries(SURFACES)) {
  test(`${surface}: conserva las operaciones del API`, async () => {
    for (const operation of ['RENT', 'SALE', 'BTS', 'SUBLEASE']) assert.equal(await read(operation), operation)
  })

  test(`${surface}: una operación desconocida o ausente queda en null`, async () => {
    for (const operation of ['LEASEBACK', 'sale', '', null, undefined, 7]) assert.equal(await read(operation), null)
  })
}

test('cada operación tiene su etiqueta y la desconocida dice «Por confirmar»', () => {
  assert.equal(operationLabel('RENT'), 'Renta')
  assert.equal(operationLabel('SALE'), 'Compra')
  assert.equal(operationLabel('BTS'), 'Construcción a la medida (BTS)')
  assert.equal(operationLabel('SUBLEASE'), 'Subarriendo')
  assert.equal(operationLabel(null), 'Operación: Por confirmar')
})

test('el precio solo dice «al mes» cuando la operación es renta', () => {
  for (const operation of ['SALE', 'BTS', 'SUBLEASE', null]) {
    assert.doesNotMatch(formatPrice({ price: 100, currency: 'MXN', operation }), /al mes/)
  }
})

test('matching: operación desconocida queda por confirmar; una distinta no cumple', () => {
  const req = { id: 'r', type: null, operation: 'SALE', zone: null, minAreaM2: null, maxAreaM2: null, budget: 500, essentials: [] }
  const matchFor = (...operations) => matchRequirement(req, [{
    id: 'a', type: 'LAND', zone: '', corridor: '', areaM2: null, attributes: [],
    listings: operations.map((operation, i) => ({ id: `l${i}`, operation, price: 100, currency: 'MXN' })),
  }])[0]
  const keys = (items) => items.map((c) => c.key)
  assert.deepEqual(keys(matchFor(null).unknown), ['OPERATION', 'BUDGET'])
  assert.equal(matchFor('BTS'), undefined)
  assert.equal(matchFor('RENT', 'BTS'), undefined)
  assert.deepEqual(keys(matchFor('SUBLEASE', null).unknown), ['OPERATION', 'BUDGET'])
  assert.ok(keys(matchFor(null, 'SALE').confirmed).includes('OPERATION'))
})

test('matching: el presupuesto no se compara con el precio de otra operación', () => {
  const req = { id: 'r', type: null, operation: 'SALE', zone: null, minAreaM2: null, maxAreaM2: null, budget: 500, essentials: [] }
  for (const operations of [[null], ['RENT', null]]) {
    const [match] = matchRequirement({ ...req, type: 'LAND' }, [{
      id: 'a', type: 'LAND', zone: '', corridor: '', areaM2: null, attributes: [],
      listings: operations.map((operation, i) => ({ id: `l${i}`, operation, price: 100 })),
    }])
    assert.ok(match.unknown.some((c) => c.key === 'BUDGET'), String(operations))
    assert.ok(!match.confirmed.some((c) => c.key === 'BUDGET'), String(operations))
    assert.equal(match.listingId, null)
  }
})

test('matching: con operación y presupuesto, sólo publicaciones de otra operación conocida no coinciden', () => {
  const req = { id: 'r', type: null, operation: 'SALE', zone: null, minAreaM2: null, maxAreaM2: null, budget: 500, essentials: [] }
  const asset = (operations) => ({
    id: 'a', type: 'LAND', zone: '', corridor: '', areaM2: null, attributes: [],
    listings: operations.map((operation, i) => ({ id: `l${i}`, operation, price: 100, currency: 'MXN' })),
  })
  assert.deepEqual(matchRequirement(req, [asset(['RENT'])]), [])
  assert.deepEqual(matchRequirement(req, [asset(['RENT', 'SUBLEASE'])]), [])
  const [unknown] = matchRequirement(req, [asset([null])])
  assert.deepEqual(unknown.unknown.map((c) => c.key), ['OPERATION', 'BUDGET'])
})

test('matching: el presupuesto usa la publicación requerida; sin operación, la primera', () => {
  const asset = {
    id: 'a', type: 'LAND', zone: '', corridor: '', areaM2: null, attributes: [],
    listings: [{ id: 'rent', operation: 'RENT', price: 100, currency: 'MXN' }, { id: 'sale', operation: 'SALE', price: 900, currency: 'MXN' }],
  }
  const req = { id: 'r', type: 'LAND', operation: 'SALE', zone: null, minAreaM2: null, maxAreaM2: null, budget: 500, essentials: [] }
  const [sale] = matchRequirement(req, [asset])
  assert.ok(sale.unmet.some((c) => c.key === 'BUDGET'))
  assert.equal(sale.listingId, 'sale')
  const [any] = matchRequirement({ ...req, operation: null }, [asset])
  assert.ok(any.confirmed.some((c) => c.key === 'BUDGET'))
  assert.equal(any.listingId, 'rent')
})
