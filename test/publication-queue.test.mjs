// Cola de publicaciones por revisar (#138). Correr con: node --test test/publication-queue.test.mjs
import { assetKeys, backofficeKeys, corridorKeys, panelKeys, sourceKeys } from '../lib/query-keys.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query'
import { publishMutationOptions } from '../lib/hooks/backoffice.ts'
import { ApiError, createHttp } from '../lib/api/http.ts'
import { getRemoteIngestedListings, publishRemoteListings } from '../lib/api/publications-remote.ts'
import { backofficeErrorMessage, FORBIDDEN_MESSAGE, isForbidden } from '../lib/utils/backoffice-labels.ts'
import { lastPage, publicationFields, publicationTitle, publishErrorMessage, publishLabel, publishReport, selectedListings } from '../lib/utils/publication-queue.ts'

function fakeApi(respond, status = 200) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ key: `${config.method} ${config.url}`, params: config.params, data: config.data ? JSON.parse(config.data) : undefined })
    const response = { status, statusText: String(status), headers: {}, config, data: respond(config) }
    if (status >= 400) {
      const { AxiosError } = await import('axios')
      throw new AxiosError('fallo', 'ERR_BAD_REQUEST', config, null, response)
    }
    return response
  }
  return { client, calls }
}

const row = {
  id: 'l1', operation: 'RENT', price: '125000.00', currency: 'USD', external_url: 'https://norte.mx/l1',
  capture_method: 'DIRECT_SUBMISSION_XLSX', captured_at: '2026-11-20T12:00:00.000Z', status: 'INGESTED',
  source: { id: 's1', name: 'Fuente Norte', status: 'APPROVED' },
  asset: { id: 'a1', type: 'INDUSTRIAL', title: 'Nave Apodaca', city: 'Apodaca', state: 'Nuevo León', land_m2: null, built_m2: '4000.00', rentable_m2: '3500.00', availability: 'UNCONFIRMED' },
}

const load = async (rows, total = rows.length) => getRemoteIngestedListings(0, fakeApi(() => ({ data: rows, meta: { total } })).client)
const fieldsOf = (listing) => Object.fromEntries(publicationFields(listing).map((f) => [f.label, f.value]))

test('la cola muestra propiedad, precio, moneda, fuente con estado, método y fecha de captura', async () => {
  const { client, calls } = fakeApi(() => ({ data: [row], meta: { total: 51 } }))
  const page = await getRemoteIngestedListings(50, client)
  assert.deepEqual(calls[0], { key: 'get /publications/ingested', params: { limit: 50, offset: 50 }, data: undefined })
  assert.equal(page.total, 51)
  assert.equal(publicationTitle(page.items[0]), 'Nave Apodaca')
  const fields = fieldsOf(page.items[0])
  assert.equal(fields.Tipo, 'Nave o bodega')
  assert.equal(fields.Ciudad, 'Apodaca')
  assert.equal(fields.Terreno, 'No proporcionado')
  assert.equal(fields.Rentable, '3,500 m²')
  assert.equal(fields.Precio, '$ 125,000 USD al mes')
  assert.equal(fields.Moneda, 'USD')
  assert.equal(fields.Fuente, 'Fuente Norte')
  assert.equal(fields['Estado de la fuente'], 'Aprobada')
  assert.equal(fields['Método de captura'], 'Archivo Excel')
  assert.equal(fields.Capturada, '20 nov 2026')
})

test('los datos ausentes dicen «No proporcionado» o «Por confirmar», nunca vacío ni inferido', async () => {
  const { items } = await load([{ id: 'l2', currency: 'EUR', price: null, external_url: 'javascript:alert(1)', source: null, asset: null }])
  assert.equal(publicationTitle(items[0]), 'Título: no proporcionado')
  assert.equal(items[0].externalUrl, null)
  for (const { label, value } of publicationFields(items[0])) {
    assert.match(value, /No proporcionado|[Pp]or confirmar/, label)
  }
})

test('publicar envía los ids marcados que siguen en la página', async () => {
  const { items } = await load([row, { ...row, id: 'l2' }])
  const ids = selectedListings(items, new Set(['l2', 'ya-no-esta'])).map((l) => l.id)
  const { client, calls } = fakeApi(() => ({ published: [{ listing_id: 'l2', asset_id: 'a1' }], rejected: [] }), 201)
  const result = await publishRemoteListings(ids, client)
  assert.deepEqual(calls, [{ key: 'post /publications/publish', params: undefined, data: { listing_ids: ['l2'] } }])
  assert.deepEqual(publishReport(result, items), { summary: '1 publicación publicada.', rejected: [] })
  assert.equal(publishLabel(1), 'Publicar 1 publicación')
  assert.equal(publishLabel(3), 'Publicar 3 publicaciones')
})

test('cada rechazada muestra su título y el motivo', async () => {
  const { items } = await load(['l1', 'l2', 'l3', 'l4', 'l5'].map((id) => ({ ...row, id, asset: { ...row.asset, title: `Nave ${id}` } })))
  const { client } = fakeApi(() => ({
    published: [],
    rejected: [
      { listing_id: 'l1', reason: 'SOURCE_NOT_APPROVED' },
      { listing_id: 'l2', reason: 'NOT_INGESTED', current_status: 'WITHDRAWN' },
      { listing_id: 'l3', reason: 'STATE_CHANGED' },
      { listing_id: 'l4', reason: 'NOT_FOUND' },
      { listing_id: 'l5', reason: 'OTRO' },
    ],
  }), 201)
  const report = publishReport(await publishRemoteListings(items.map((l) => l.id), client), items)
  assert.equal(report.summary, '0 publicaciones publicadas. 5 rechazadas:')
  assert.deepEqual(report.rejected.map((r) => r.title), ['Nave l1', 'Nave l2', 'Nave l3', 'Nave l4', 'Nave l5'])
  const reasons = report.rejected.map((r) => r.reason)
  assert.match(reasons[0], /fuente no está aprobada/)
  assert.match(reasons[1], /está retirada/)
  assert.match(reasons[2], /cambió mientras se publicaba/)
  assert.match(reasons[3], /ya no existe/)
  assert.match(reasons[4], /sin un motivo reconocido/)
})

test('un 403 es «Sin permiso» al listar y al publicar, no una cola vacía', async () => {
  const { client } = fakeApi(() => ({ message: 'Forbidden resource' }), 403)
  for (const call of [() => getRemoteIngestedListings(0, client), () => publishRemoteListings(['l1'], client)]) {
    await assert.rejects(call, (error) => {
      assert.equal(isForbidden(error), true)
      assert.equal(backofficeErrorMessage(error), FORBIDDEN_MESSAGE)
      assert.equal(publishErrorMessage(error), FORBIDDEN_MESSAGE)
      return true
    })
  }
})

test('una respuesta con otra forma es error, no cola vacía ni publicación exitosa', async () => {
  const { client } = fakeApi(() => ({}))
  await assert.rejects(getRemoteIngestedListings(0, client), /Respuesta inesperada/)
  await assert.rejects(publishRemoteListings(['l1'], client), /Respuesta inesperada/)
})

test('sin respuesta del servidor se avisa que no se sabe si se publicó', () => {
  assert.match(publishErrorMessage(new ApiError(null, 'El servidor tardó demasiado en responder.')), /No sabemos si se publicaron/)
  assert.doesNotMatch(publishErrorMessage(new ApiError(400, 'La solicitud no es válida.')), /No sabemos/)
})

test('al acortarse la cola se vuelve a la última página', () => {
  assert.deepEqual([0, 1, 50, 51, 100].map((total) => lastPage(total, 50)), [0, 0, 0, 1, 1])
})

for (const outcome of ['termina bien', 'falla']) {
  test(`cuando publicar ${outcome}, la cola se vuelve a pedir antes de dar la publicación por terminada`, async () => {
    const client = new QueryClient()
    let loads = 0
    let release
    const queue = new QueryObserver(client, {
      queryKey: ['backoffice', 'publications', 0],
      queryFn: async () => {
        loads += 1
        if (loads > 1) await new Promise((resolve) => { release = resolve })
        return loads
      },
    })
    const unsubscribe = queue.subscribe(() => {})
    await new Promise((resolve) => setImmediate(resolve))
    const publish = async () => {
      if (outcome === 'falla') throw new ApiError(null, 'El servidor tardó demasiado en responder.')
      return { publishedIds: ['l1'], rejected: [] }
    }
    let settled = false
    const done = new MutationObserver(client, publishMutationOptions(client, publish)).mutate(['l1']).catch(() => {}).then(() => { settled = true })
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(loads, 2)
    assert.equal(settled, false)
    release()
    await done
    assert.equal(settled, true)
    unsubscribe()
    client.clear()
  })
}

const tick = () => new Promise((resolve) => setImmediate(resolve))

for (const outcome of ['termina bien', 'falla']) {
  test(`si publicar ${outcome} y otra cola no responde, la publicación se da por terminada igual y todo se vuelve a pedir`, async () => {
    const client = new QueryClient()
    const keys = [
      backofficeKeys.publicationsPage(0), backofficeKeys.sources(), backofficeKeys.duplicates(), backofficeKeys.ops('reports'),
      assetKeys.list({}), assetKeys.detail('a1'), corridorKeys.list(), sourceKeys.list(), panelKeys.listings(),
    ]
    const loads = keys.map(() => 0)
    const unsubscribes = keys.map((queryKey, i) => new QueryObserver(client, {
      queryKey,
      queryFn: () => {
        loads[i] += 1
        // Tras la primera carga, solo la cola de publicaciones vuelve a responder.
        return i > 0 && loads[i] > 1 ? new Promise(() => {}) : loads[i]
      },
    }).subscribe(() => {}))
    await tick()
    const publish = async () => {
      if (outcome === 'falla') throw new ApiError(null, 'El servidor tardó demasiado en responder.')
      return { publishedIds: ['l1'], rejected: [] }
    }
    let settled = false
    new MutationObserver(client, publishMutationOptions(client, publish)).mutate(['l1']).catch(() => {}).then(() => { settled = true })
    await tick()
    assert.equal(settled, true)
    assert.deepEqual(loads, keys.map(() => 2))
    unsubscribes.forEach((unsubscribe) => unsubscribe())
    client.clear()
  })
}

// No hay DOM en las pruebas: se revisa el cableado de los componentes en su código.
test('publicar solo se dispara tras la confirmación previa', () => {
  const source = (name) => readFileSync(new URL(`../components/backoffice/${name}.tsx`, import.meta.url), 'utf8')
  const queue = source('publication-queue')
  assert.match(queue, /<ConfirmButton [^\n]*label=\{publishLabel\(chosen\.length\)\} confirm onConfirm=\{send\} \/>/)
  assert.equal(queue.match(/\bsend\b(?!\()/g).length, 2, 'send solo se declara y se pasa a ConfirmButton')
  assert.equal(queue.match(/publish\.mutate/g).length, 1)
  assert.match(source('confirm-button'), /onClick=\{\(\) => \(confirm \? setAsking\(true\) : onConfirm\(\)\)\}/)
})
