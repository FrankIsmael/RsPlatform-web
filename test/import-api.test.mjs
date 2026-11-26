// Importación contra el API real (#12). Correr con: node --test test/import-api.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AxiosError } from 'axios'
import { ApiError, createHttp } from '../lib/api/http.ts'
import { commitRemoteImport, downloadRemoteImportTemplate, getRemoteApprovedSources, getRemoteOwnSources, previewRemoteImport } from '../lib/api/ingestion.api.ts'
import { MAX_IMPORT_BYTES, canConfirmImport, displayFileName, resolveImportSourceId, validateImportFile } from '../lib/utils/import-file.ts'

function fakeApi(responses) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, data: config.data })
    const body = responses[config.url]
    return { status: 201, statusText: 'Created', headers: {}, config, data: body }
  }
  return { client, calls }
}

const PREVIEW_BODY = {
  summary: { total: 5, ok: 1, errors: 1, discarded_residential: 1, duplicates: 1 },
  ignored_columns: ['__proto__', '<img src=x onerror=alert(1)>'],
  rows: [
    { row: 2, status: 'OK', errors: [], data: { type: 'LAND', operation: 'SALE', title: 'Terreno <b>norte</b>', city: 'Apodaca', state: 'NL', corridor: null, land_m2: 5000, built_m2: null, rentable_m2: null, price: '1200000', currency: 'MXN' } },
    { row: 3, status: 'ERROR', errors: ['precio inválido'] },
    { row: 4, status: 'DISCARDED_RESIDENTIAL', errors: [] },
    { row: 5, status: 'DUPLICATE_EXTERNAL_ID', errors: [] },
  ],
}

const csv = (name = 'inventario.csv', body = 'titulo,tipo\nA,LAND\n') => new File([body], name, { type: 'text/csv' })

test('la vista previa sube el archivo como multipart a /ingestion/preview y no llama commit', async () => {
  const { client, calls } = fakeApi({ '/ingestion/preview': PREVIEW_BODY })
  const preview = await previewRemoteImport(csv(), client)
  assert.deepEqual(calls.map((c) => [c.method, c.url]), [['post', '/ingestion/preview']])
  assert.ok(calls[0].data instanceof FormData)
  assert.equal(calls[0].data.get('file').name, 'inventario.csv')
  assert.equal(calls[0].data.get('source_id'), null)
  assert.deepEqual(
    [preview.validCount, preview.errorCount, preview.discardedCount, preview.duplicateCount],
    [1, 1, 1, 1],
  )
  assert.equal(preview.rows[0].data.price, 1200000)
  assert.equal(preview.rows[0].data.areaM2, 5000)
})

test('los valores de la vista previa quedan como texto y __proto__ no contamina nada', async () => {
  const { client } = fakeApi({ '/ingestion/preview': PREVIEW_BODY })
  const preview = await previewRemoteImport(csv(), client)
  assert.deepEqual(preview.ignoredColumns, ['__proto__', '<img src=x onerror=alert(1)>'])
  assert.equal(preview.rows[0].data.title, 'Terreno <b>norte</b>')
  assert.equal({}.polluted, undefined)
})

test('solo al confirmar se llama /ingestion/commit, con el archivo y sin exigir source_id', async () => {
  const { client, calls } = fakeApi({ '/ingestion/commit': { job_id: 'j', imported: 3, summary: {}, rows: [] } })
  const result = await commitRemoteImport(csv(), undefined, client)
  assert.equal(result.published, 3)
  assert.deepEqual(calls.map((c) => c.url), ['/ingestion/commit'])
  assert.equal(calls[0].data.get('source_id'), null)
  assert.equal(calls[0].data.get('file').name, 'inventario.csv')
})

test('el nombre del archivo se envía sin ruta ni caracteres de control', async () => {
  const { client, calls } = fakeApi({ '/ingestion/preview': PREVIEW_BODY })
  await previewRemoteImport(csv('../../etc/pa\u0000sswd.csv'), client)
  assert.equal(calls[0].data.get('file').name, 'passwd.csv')
  assert.equal(displayFileName('C:\\datos\\lista.xlsx'), 'lista.xlsx')
  assert.equal(displayFileName('///'), 'archivo')
  assert.ok(displayFileName('a'.repeat(300) + '.csv').length <= 80)
  assert.match(displayFileName('a'.repeat(300) + '.csv'), /\.csv$/)
  assert.match(displayFileName('b'.repeat(300) + '.XLSX'), /\.XLSX$/)
})

test('el cliente rechaza archivo vacío, grande o de otro formato con mensaje', () => {
  assert.match(validateImportFile({ name: 'a.csv', size: 0 }), /vacío/)
  assert.match(validateImportFile({ name: 'a.csv', size: MAX_IMPORT_BYTES + 1 }), /5 MB/)
  assert.match(validateImportFile({ name: 'a.pdf', size: 10 }), /\.csv o \.xlsx/)
  assert.match(validateImportFile({ name: 'a.csv.exe', size: 10 }), /\.csv o \.xlsx/)
  assert.equal(validateImportFile({ name: 'a.CSV', size: MAX_IMPORT_BYTES }), null)
  assert.equal(validateImportFile({ name: 'a.xlsx', size: 10 }), null)
})

function failingApi(status, calls = []) {
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, data: config.data, params: config.params })
    const response = { status, statusText: '', headers: {}, config, data: { message: 'No tienes una fuente asignada' } }
    throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, null, response)
  }
  return client
}

test('si el broker no tiene fuente, confirmar muestra un mensaje claro que pide contactar al operador', async () => {
  const client = failingApi(403)
  await assert.rejects(commitRemoteImport(csv(), undefined, client), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 403)
    assert.match(error.message, /fuente asignada/)
    assert.match(error.message, /operador/)
    assert.doesNotMatch(error.message, /No tienes una fuente asignada\.?$/)
    return true
  })
})

test('un 403 al confirmar con source_id habla de la fuente elegida, no de que falte una', async () => {
  const calls = []
  await assert.rejects(commitRemoteImport(csv(), 'src-1', failingApi(403, calls)), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 403)
    assert.match(error.message, /fuente elegida/)
    assert.match(error.message, /operador/)
    assert.doesNotMatch(error.message, /aún no tiene una fuente asignada/)
    return true
  })
  assert.equal(calls[0].data.get('source_id'), 'src-1')
})

test('el commit de un ADMIN envía source_id elegido', async () => {
  const { client, calls } = fakeApi({ '/ingestion/commit': { job_id: 'j', imported: 2, summary: {}, rows: [] } })
  const result = await commitRemoteImport(csv(), 'src-1', client)
  assert.equal(result.published, 2)
  assert.equal(calls[0].data.get('source_id'), 'src-1')
})

test('la plantilla se descarga desde GET /ingestion/template.csv', async () => {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, responseType: config.responseType })
    return { status: 200, statusText: 'OK', headers: {}, config, data: new Blob(['titulo,tipo\n'], { type: 'text/csv' }) }
  }
  const blob = await downloadRemoteImportTemplate(client)
  assert.deepEqual(calls, [{ method: 'get', url: '/ingestion/template.csv', responseType: 'blob' }])
  assert.equal(await blob.text(), 'titulo,tipo\n')
})

test('las fuentes para elegir se piden con status=APPROVED y se mapean', async () => {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ url: config.url, params: config.params })
    const data = [
      { id: 's1', name: 'Broker Norte', terms_url: 'https://ejemplo.mx/terminos', allowed_media: true, reviewed_at: '2026-11-01T00:00:00.000Z', status: 'APPROVED' },
      { name: 'sin id' },
    ]
    return { status: 200, statusText: 'OK', headers: {}, config, data }
  }
  const sources = await getRemoteApprovedSources(client)
  assert.deepEqual(calls, [{ url: '/sources', params: { status: 'APPROVED' } }])
  assert.deepEqual(sources, [
    { id: 's1', name: 'Broker Norte', url: 'https://ejemplo.mx/terminos', status: 'APPROVED', permission: 'LICENSED', reviewedAt: '2026-11-01T00:00:00.000Z' },
  ])
})

test('sin fuente elegida no se puede confirmar; con fuente y filas válidas sí', () => {
  const base = { validCount: 2, committing: false, previewed: true }
  assert.equal(canConfirmImport({ ...base, sourceId: '' }), false)
  assert.equal(canConfirmImport({ ...base, sourceId: 's1' }), true)
  assert.equal(canConfirmImport({ ...base, validCount: 0, sourceId: 's1' }), false)
  assert.equal(canConfirmImport({ ...base, committing: true, sourceId: 's1' }), false)
  assert.equal(canConfirmImport({ ...base, previewed: false, sourceId: 's1' }), false)
})

test('las fuentes propias salen de GET /ingestion/sources y se descartan filas sin id', async () => {
  const { client, calls } = fakeApi({ '/ingestion/sources': [{ id: 'a', name: 'Norte' }, { name: 'sin id' }, null] })
  assert.deepEqual(await getRemoteOwnSources(client), [{ id: 'a', name: 'Norte' }])
  assert.deepEqual(calls.map((c) => [c.method, c.url]), [['get', '/ingestion/sources']])
})

test('broker con varias fuentes elige una y el commit lleva su source_id', async () => {
  const sources = [{ id: 'a' }, { id: 'b' }]
  const base = { validCount: 1, committing: false, previewed: true }
  const none = resolveImportSourceId({ isStaff: false, sources, selected: '' })
  assert.equal(canConfirmImport({ ...base, sourceId: none }), false)
  const sourceId = resolveImportSourceId({ isStaff: false, sources, selected: 'b' })
  assert.equal(canConfirmImport({ ...base, sourceId }), true)
  const { client, calls } = fakeApi({ '/ingestion/commit': { imported: 1 } })
  await commitRemoteImport(new File(['x'], 'inv.csv'), sourceId, client)
  assert.equal(calls[0].data.get('source_id'), 'b')
})

test('la fuente única se usa sola para broker u owner, no para staff; una ajena a la lista no cuenta', () => {
  const one = [{ id: 'a' }]
  assert.equal(resolveImportSourceId({ isStaff: false, sources: one, selected: '' }), 'a')
  assert.equal(resolveImportSourceId({ isStaff: true, sources: one, selected: '' }), '')
  assert.equal(resolveImportSourceId({ isStaff: false, sources: [], selected: 'a' }), '')
  assert.equal(resolveImportSourceId({ isStaff: true, sources: one, selected: 'otra' }), '')
})

