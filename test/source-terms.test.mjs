// Node test: los términos de una fuente se leen del API y se reusan como sugerencias y copia.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import { getRemoteSources } from '../lib/api/backoffice-remote.ts'
import { sourceSuggestions, termsToCopy } from '../lib/utils/source-form.ts'

function fakeApi(rows) {
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => ({ status: 200, statusText: 'OK', headers: {}, config, data: rows })
  return client
}

const row = (overrides) => ({
  id: 's1', name: 'Portal A', status: 'APPROVED', terms_url: 'https://portal-a.example/terminos', allowed_media: true,
  integration_type: 'Feed CSV', robots_status: 'Permitido', allowed_paths: ['/inventario', '/fichas'], frequency: 'Diaria',
  rate_limits: '10 rpm', allowed_fields: ['precio', 'superficie'], withdrawal_process: 'Correo al administrador',
  contact: 'Ana Ruiz', notes: 'Solo lunes', ...overrides,
})

test('GET /sources trae los términos de cada fuente', async () => {
  const [source] = await getRemoteSources(fakeApi([row({})]))
  assert.deepEqual(source.terms, {
    contact: 'Ana Ruiz', integrationType: 'Feed CSV', robotsStatus: 'Permitido',
    allowedPaths: ['/inventario', '/fichas'], frequency: 'Diaria', rateLimits: '10 rpm',
    allowedFields: ['precio', 'superficie'], allowedMedia: true, withdrawalProcess: 'Correo al administrador', notes: 'Solo lunes',
  })
})

test('un término vacío o ausente queda null o lista vacía, nunca un valor inventado', async () => {
  const [source] = await getRemoteSources(fakeApi([row({ integration_type: '  ', allowed_paths: null, allowed_media: false, frequency: undefined })]))
  assert.equal(source.terms.integrationType, null)
  assert.deepEqual(source.terms.allowedPaths, [])
  assert.equal(source.terms.frequency, null)
  assert.equal(source.terms.allowedMedia, false)
})

test('las sugerencias son valores distintos y ordenados, sin vacíos', () => {
  const sources = [
    { terms: { frequency: 'Diaria', integrationType: 'Feed CSV' } },
    { terms: { frequency: 'Semanal', integrationType: 'Feed CSV' } },
    { terms: { frequency: null, integrationType: null } },
    { terms: { frequency: 'Diaria', integrationType: 'API' } },
  ]
  assert.deepEqual(sourceSuggestions(sources, 'frequency'), ['Diaria', 'Semanal'])
  assert.deepEqual(sourceSuggestions(sources, 'integrationType'), ['API', 'Feed CSV'])
  assert.deepEqual(sourceSuggestions([], 'frequency'), [])
})

test('copiar términos no trae contacto, notas ni nombre, y expande las listas a líneas', () => {
  const source = { url: 'https://portal-a.example/terminos', terms: {
    contact: 'Ana Ruiz', integrationType: 'Feed CSV', robotsStatus: null, allowedPaths: ['/inventario', '/fichas'],
    frequency: 'Diaria', rateLimits: null, allowedFields: ['precio'], allowedMedia: true, withdrawalProcess: null, notes: 'Solo lunes',
  } }
  const copied = termsToCopy({ ...source, id: 's1', name: 'Portal A' })
  assert.equal(copied.contact, undefined)
  assert.equal(copied.notes, undefined)
  assert.equal(copied.name, undefined)
  assert.deepEqual(copied, {
    termsUrl: 'https://portal-a.example/terminos', integrationType: 'Feed CSV', robotsStatus: '', allowedPaths: '/inventario\n/fichas',
    frequency: 'Diaria', rateLimits: '', allowedFields: 'precio', allowedMedia: true, withdrawalProcess: '',
  })
})
