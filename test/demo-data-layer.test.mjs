// Capa de datos demo (#23). Correr con: node --test test/demo-data-layer.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  getAssets, getAsset, createRequirement, getMatches, createLead, confirmAvailability, resetDemoStore,
} from '../lib/api/inventory.api.ts'
import { createDemoStore, filterAssets, applyConfirmation } from '../lib/api/demo-store.ts'

const emptyReq = {
  type: null, operation: null, zone: null, minAreaM2: null, maxAreaM2: null, budget: null,
  essentials: [], desirables: [], timeline: null, contactName: 'Ana', contactChannel: 'ana@example.com', confidential: true,
}

test('las funciones resuelven sin fetch en modo mock', async () => {
  resetDemoStore()
  const realFetch = globalThis.fetch
  globalThis.fetch = () => { throw new Error('fetch no debe llamarse') }
  try {
    const assets = await getAssets()
    assert.ok(assets.length >= 4)
    assert.ok(await getAsset(assets[0].id))
    const req = await createRequirement({ ...emptyReq, type: 'LAND' })
    assert.ok((await getMatches(req.id)).length > 0)
    const a = assets[0]
    const lead = await createLead({ name: 'Ana', channel: 'ana@example.com', assetId: a.id, listingId: a.listings[0].id })
    assert.equal(lead.origin, 'CONTACT')
    assert.equal(lead.listingVersion, a.listings[0].version)
    assert.equal((await confirmAvailability({ token: 'demo-valido', outcome: 'AVAILABLE' })).result, 'CONFIRMED')
  } finally {
    globalThis.fetch = realFetch
  }
})

test('el ejemplo cubre los cuatro tipos, doble publicación y atributos sin valor', () => {
  const { assets } = createDemoStore()
  for (const t of ['INDUSTRIAL_WAREHOUSE', 'RETAIL', 'LAND', 'OFFICE']) assert.ok(assets.some((a) => a.type === t), t)
  const twin = assets.find((a) => a.listings.length === 2)
  assert.notEqual(twin.listings[0].price, twin.listings[1].price)
  assert.ok(assets.some((a) => a.attributes.some((x) => x.state !== 'PROVIDED' && x.value === null)))
})

test('filtra por tipo, zona y rango de m²', () => {
  const { assets } = createDemoStore()
  assert.ok(filterAssets(assets, { type: 'OFFICE' }).every((a) => a.type === 'OFFICE'))
  const norte = filterAssets(assets, { type: 'INDUSTRIAL_WAREHOUSE', zone: 'Corredor Norte' })
  assert.deepEqual(norte.map((a) => a.id).sort(), ['a-nave-cuautitlan', 'a-nave-tepotzotlan'])
  const rango = filterAssets(assets, { type: 'INDUSTRIAL_WAREHOUSE', minAreaM2: 4000, maxAreaM2: 5000 })
  assert.deepEqual(rango.map((a) => a.id), ['a-nave-cuautitlan'])
})

test('un faltante no se inventa: sin m² no entra a un rango ni cumple una coincidencia', () => {
  const store = createDemoStore()
  const sinArea = store.assets.find((a) => a.areaM2 === null)
  assert.ok(!filterAssets(store.assets, { maxAreaM2: 1_000_000 }).some((a) => a.id === sinArea.id))
  assert.ok(sinArea.attributes.some((a) => a.value === null))
})

test('token ya usado o vencido no cambia el estado; el válido solo sirve una vez', () => {
  const store = createDemoStore()
  const snap = () => JSON.stringify(store.assets)
  const before = snap()
  assert.equal(applyConfirmation(store, { token: 'demo-usado', outcome: 'UNAVAILABLE' }).result, 'ALREADY_USED')
  assert.equal(applyConfirmation(store, { token: 'demo-vencido', outcome: 'UNAVAILABLE' }).result, 'EXPIRED')
  assert.equal(applyConfirmation(store, { token: 'no-existe', outcome: 'UNAVAILABLE' }).result, 'INVALID')
  assert.equal(snap(), before)

  const ok = applyConfirmation(store, { token: 'demo-valido', outcome: 'UNAVAILABLE' })
  assert.equal(ok.result, 'CONFIRMED')
  const afterFirst = snap()
  assert.notEqual(afterFirst, before)
  assert.equal(applyConfirmation(store, { token: 'demo-valido', outcome: 'AVAILABLE' }).result, 'ALREADY_USED')
  assert.equal(snap(), afterFirst)
})
