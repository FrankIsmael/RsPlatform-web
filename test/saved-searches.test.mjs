// Búsquedas guardadas y alertas (#55). Correr con: node --test test/saved-searches.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import {
  createRemoteSavedSearch, deleteRemoteSavedSearch, listRemoteSavedSearches, setRemoteSavedSearchPaused, unsubscribeWithToken,
} from '../lib/api/saved-searches-remote.ts'
import { MAX_SAVED_SEARCHES, checkSave, defaultName, describe, droppedText, toView } from '../lib/saved-searches/saved-searches.ts'

function fakeApi(handlers) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url}`
    calls.push({ key, data: config.data ? JSON.parse(config.data) : undefined })
    return { status: 200, statusText: 'OK', headers: {}, config, data: handlers[key] }
  }
  return { client, calls }
}

const ROW = { id: 's1', name: 'Naves en Tultitlán', paused: false, sort: 'precio', filters: { type: 'INDUSTRIAL', operation: 'RENT', zone: 'Tultitlán', min_area_m2: 1000 } }

test('guardar manda filtros y orden actuales a POST /saved-searches', async () => {
  const { client, calls } = fakeApi({ 'post /saved-searches': ROW })
  const saved = await createRemoteSavedSearch(
    { name: 'Naves en Tultitlán', sort: 'precio', filters: { type: 'INDUSTRIAL', operation: 'RENT', zone: 'Tultitlán', minAreaM2: 1000 } },
    client,
  )
  assert.deepEqual(calls[0].data, {
    name: 'Naves en Tultitlán', sort: 'precio',
    filters: { type: 'INDUSTRIAL', operation: 'RENT', zone: 'Tultitlán', min_area_m2: 1000 },
  })
  assert.equal(saved.id, 's1')
})

test('la cuenta lista las búsquedas guardadas y descarta filas sin forma', async () => {
  const { client, calls } = fakeApi({ 'get /saved-searches': [ROW, { sin: 'id' }, null] })
  const list = await listRemoteSavedSearches(client)
  assert.deepEqual(calls.map((c) => c.key), ['get /saved-searches'])
  assert.equal(list.length, 1)
  assert.equal(list[0].filters.minAreaM2, 1000)
})

test('pausar, reanudar y borrar llaman al API con el id codificado', async () => {
  const { client, calls } = fakeApi({})
  await setRemoteSavedSearchPaused('s1', true, client)
  await setRemoteSavedSearchPaused('s1', false, client)
  await deleteRemoteSavedSearch('a/b', client)
  assert.deepEqual(calls.map((c) => c.key), ['patch /saved-searches/s1', 'patch /saved-searches/s1', 'delete /saved-searches/a%2Fb'])
  assert.deepEqual(calls[0].data, { paused: true })
  assert.deepEqual(calls[1].data, { paused: false })
})

test('tope: la décima primera búsqueda se rechaza y el nombre vacío también', () => {
  assert.equal(checkSave('Algo', MAX_SAVED_SEARCHES - 1).ok, true)
  assert.deepEqual(checkSave('Algo', MAX_SAVED_SEARCHES), { ok: false, reason: 'LIMIT' })
  assert.deepEqual(checkSave('   ', 0), { ok: false, reason: 'EMPTY_NAME' })
  assert.equal(checkSave('x'.repeat(500), 0).name.length, 80)
})

test('un tipo eliminado no rompe la cuenta: se ignora, se avisa y la liga sigue sirviendo', () => {
  const view = toView({ ...ROW, filters: { type: 'BODEGA_VIEJA', operation: 'RENT', zone: 'Tultitlán' } })
  assert.equal(view.state.type, undefined)
  assert.equal(view.state.operation, 'RENT')
  assert.deepEqual(view.dropped, ['BODEGA_VIEJA'])
  assert.match(droppedText(view), /ya no existen/)
  assert.equal(view.href, '/buscar?operacion=renta&ubicacion=Tult%C3%A1n'.replace('Tult%C3%A1n', 'Tultitl%C3%A1n') + '&orden=precio')
  assert.doesNotThrow(() => describe(view))
})

test('filtros corruptos (null, basura, orden desconocido) no lanzan', () => {
  const view = toView({ id: 'x', name: 'n', paused: true, sort: 'inventado', filters: { type: null, minAreaM2: 'mucho', zone: 5 } })
  assert.deepEqual(view.state, {})
  assert.equal(view.sort, 'relevancia')
  assert.equal(view.href, '/buscar')
  assert.equal(describe(view), 'Sin filtros')
  assert.doesNotThrow(() => toView({ id: 'y', name: 'n', paused: false, sort: null, filters: null }))
})

test('nombre sugerido sale de los filtros', () => {
  assert.equal(defaultName({ type: 'INDUSTRIAL', operation: 'RENT' }), 'Nave o bodega · Renta')
  assert.equal(defaultName({}), 'Todas las propiedades')
})

test('baja desde el aviso: POST sin sesión ni cookies, solo con el token', async () => {
  process.env.NEXT_PUBLIC_API_URL = 'http://api.test'
  const calls = []
  const ok = async (url, init) => { calls.push({ url, init }); return new Response(null, { status: 204 }) }
  assert.equal(await unsubscribeWithToken('tok_ABC-123', ok), 'DONE')
  assert.equal(calls[0].url, 'http://api.test/saved-searches/unsubscribe/tok_ABC-123')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.credentials, undefined)
  assert.equal(calls[0].init.headers, undefined)
})

test('baja: token inválido no llama al API; 404 es INVALID; caída es ERROR', async () => {
  process.env.NEXT_PUBLIC_API_URL = 'http://api.test'
  let n = 0
  const count = async () => { n++; return new Response(null, { status: 204 }) }
  for (const t of ['../x', 'a b', '', 'x'.repeat(201)]) assert.equal(await unsubscribeWithToken(t, count), 'INVALID')
  assert.equal(n, 0)
  assert.equal(await unsubscribeWithToken('abc', async () => new Response(null, { status: 404 })), 'INVALID')
  assert.equal(await unsubscribeWithToken('abc', async () => new Response(null, { status: 500 })), 'ERROR')
  assert.equal(await unsubscribeWithToken('abc', async () => { throw new Error('down') }), 'ERROR')
})
