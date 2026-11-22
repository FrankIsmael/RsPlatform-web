// Pruebas de ataque de la revisión del pendiente #23.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  getAssets, getAsset, getSources, createRequirement, getMatches, createLead, confirmAvailability, resetDemoStore,
} from '../lib/api/inventory.api.ts'
import { createDemoStore, filterAssets, applyConfirmation } from '../lib/api/demo-store.ts'

const emptyReq = {
  type: null, operation: null, zone: null, minAreaM2: null, maxAreaM2: null, budget: null,
  essentials: [], desirables: [], timeline: null, contactName: 'Ana', contactChannel: 'a@example.com', confidential: true,
}

test('con NEXT_PUBLIC_DATA_SOURCE ausente o mock no hay fetch', async () => {
  resetDemoStore()
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => { calls++; throw new Error('red') }
  try {
    for (const v of [undefined, 'mock']) {
      if (v === undefined) delete process.env.NEXT_PUBLIC_DATA_SOURCE; else process.env.NEXT_PUBLIC_DATA_SOURCE = v
      await getAssets(); await getAsset('x'); await getSources()
    }
  } finally { globalThis.fetch = realFetch; delete process.env.NEXT_PUBLIC_DATA_SOURCE }
  assert.equal(calls, 0)
})

test('variable vacía se trata como ausente (mock por defecto)', async () => {
  process.env.NEXT_PUBLIC_DATA_SOURCE = ''
  try { await getAssets() } finally { delete process.env.NEXT_PUBLIC_DATA_SOURCE }
})

test('fuente no integrada falla con error claro y no llama a la red', async () => {
  process.env.NEXT_PUBLIC_DATA_SOURCE = 'api'
  try { await assert.rejects(getAssets(), /api/) } finally { delete process.env.NEXT_PUBLIC_DATA_SOURCE }
})

test('getAsset con id inexistente o raro devuelve null', async () => {
  for (const id of ['', '__proto__', 'nope', 'constructor']) assert.equal(await getAsset(id), null)
})

test('mutar lo devuelto no corrompe el almacén', async () => {
  resetDemoStore()
  const [a] = await getAssets()
  a.listings[0].price = -1; a.attributes.length = 0
  const [b] = await getAssets()
  assert.notEqual(b.listings[0].price, -1)
  assert.ok(b.attributes.length > 0)
})

test('mutar la entrada después de crear el requerimiento no altera el almacén', async () => {
  resetDemoStore()
  const input = { ...emptyReq, essentials: ['POWER_KVA'] }
  const req = await createRequirement(input)
  input.essentials.push('RAIL_ACCESS')
  const m1 = await getMatches(req.id)
  assert.ok(m1.every((m) => m.totalRequired === 1))
})

test('filtros raros: NaN, rango invertido, zona vacía, mayúsculas', () => {
  const { assets } = createDemoStore()
  assert.equal(filterAssets(assets, { minAreaM2: NaN }).length >= 0, true)
  assert.equal(filterAssets(assets, { minAreaM2: 10, maxAreaM2: 5 }).length, 0)
  assert.equal(filterAssets(assets, { zone: 'CORREDOR NORTE' }).length > 0, true)
  assert.equal(filterAssets(assets, { type: 'NOPE' }).length, 0)
})

test('un faltante (m² null) no entra a rango de coincidencia como confirmado', async () => {
  resetDemoStore()
  const req = await createRequirement({ ...emptyReq, minAreaM2: 1, maxAreaM2: 10_000_000 })
  const assets = await getAssets()
  const sin = assets.filter((a) => a.areaM2 === null)
  const ms = await getMatches(req.id)
  for (const a of sin) {
    const m = ms.find((x) => x.assetId === a.id)
    if (m) assert.ok(!m.confirmed.some((c) => c.key === 'AREA'))
  }
})

test('atributo NOT_PROVIDED/TO_CONFIRM nunca cuenta como confirmado', async () => {
  resetDemoStore()
  const assets = await getAssets()
  for (const a of assets) for (const at of a.attributes) {
    if (at.state !== 'PROVIDED') assert.equal(at.value, null)
    const req = await createRequirement({ ...emptyReq, essentials: [at.key] })
    const m = (await getMatches(req.id)).find((x) => x.assetId === a.id)
    if (m && at.state !== 'PROVIDED') assert.ok(!m.confirmed.some((c) => c.key === at.key))
  }
})

test('getMatches de requerimiento inexistente rechaza', async () => {
  await assert.rejects(getMatches('r-9999'))
})

test('token usado: segundo intento con otro resultado no cambia el estado', async () => {
  resetDemoStore()
  assert.equal((await confirmAvailability({ token: 'demo-valido', outcome: 'AVAILABLE' })).result, 'CONFIRMED')
  const before = JSON.stringify(await getAssets())
  const r = await confirmAvailability({ token: 'demo-valido', outcome: 'UNAVAILABLE' })
  assert.equal(r.result, 'ALREADY_USED')
  assert.equal(JSON.stringify(await getAssets()), before)
})

test('tokens basura no cambian el estado', async () => {
  resetDemoStore()
  const before = JSON.stringify(await getAssets())
  for (const token of ['', ' demo-valido ', 'DEMO-VALIDO', '__proto__', 'x'.repeat(1e6), undefined, null, 5]) {
    const r = await confirmAvailability({ token, outcome: 'AVAILABLE' })
    assert.equal(r.result, 'INVALID', String(token).slice(0, 20))
  }
  assert.equal(JSON.stringify(await getAssets()), before)
})

test('resultado inválido en un token válido no consume el token ni cambia estado', async () => {
  resetDemoStore()
  const before = JSON.stringify(await getAssets())
  let r
  try { r = await confirmAvailability({ token: 'demo-valido', outcome: 'HACKED' }) } catch { r = { result: 'THROWN' } }
  assert.notEqual(r.result, 'CONFIRMED', 'outcome fuera de AvailabilityOutcome no debe confirmar')
  assert.equal(JSON.stringify(await getAssets()), before)
})

test('token vencido no cambia el estado ni se consume', async () => {
  const store = createDemoStore()
  const exp = store.tokens.find((t) => new Date(t.expiresAt) < new Date()) ?? store.tokens[0]
  const before = JSON.stringify(store.assets)
  const r = applyConfirmation(store, { token: exp.token, outcome: 'AVAILABLE' }, new Date(new Date(exp.expiresAt).getTime() + 1))
  assert.equal(r.result, 'EXPIRED')
  assert.equal(JSON.stringify(store.assets), before)
  assert.equal(exp.used, false)
})

test('confirmaciones concurrentes con el mismo token: solo una gana', async () => {
  resetDemoStore()
  const rs = await Promise.all(Array.from({ length: 20 }, () => confirmAvailability({ token: 'demo-valido', outcome: 'AVAILABLE' })))
  assert.equal(rs.filter((r) => r.result === 'CONFIRMED').length, 1)
})

test('createLead: publicación inexistente, activo que no corresponde, campos extra', async () => {
  resetDemoStore()
  const [a, b] = await getAssets()
  await assert.rejects(createLead({ name: 'x', channel: 'y', assetId: a.id, listingId: 'nope' }))
  await assert.rejects(createLead({ name: 'x', channel: 'y', assetId: b.id, listingId: a.listings[0].id }))
  const lead = await createLead({ name: 'x', channel: 'y', assetId: a.id, listingId: a.listings[0].id, id: 'evil', origin: 'ADMIN', createdAt: 'x', status: 'z' })
  assert.notEqual(lead.id, 'evil'); assert.equal(lead.origin, 'CONTACT')
  assert.equal('status' in lead, false, 'campos extra no deben filtrarse al almacén')
})

test('createLead con nombre/canal vacíos se rechaza', async () => {
  resetDemoStore()
  const [a] = await getAssets()
  await assert.rejects(createLead({ name: '', channel: '', assetId: a.id, listingId: a.listings[0].id }))
})

test('requerimiento sin ningún criterio no devuelve todo el inventario como coincidencia', async () => {
  resetDemoStore()
  const req = await createRequirement(emptyReq)
  assert.equal((await getMatches(req.id)).length, 0)
})

test('ids de requerimiento únicos tras reset', async () => {
  resetDemoStore()
  const a = await createRequirement(emptyReq); const b = await createRequirement(emptyReq)
  assert.notEqual(a.id, b.id)
})
