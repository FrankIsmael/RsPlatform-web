// Analítica de #14. Correr con: node --test test/analytics.test.mjs
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { track, sanitizePath } from '../lib/analytics.ts'
import { setAnalyticsConsent, getAnalyticsConsent, isAnalyticsAllowed, subscribeToAnalyticsConsent } from '../lib/analytics-consent.ts'

const API = 'https://api.test'
const memoryStorage = () => {
  const data = new Map()
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  }
}

let sent
let storage

beforeEach(() => {
  sent = []
  storage = memoryStorage()
  globalThis.window = { location: { pathname: '/propiedad/abc' }, localStorage: storage }
  process.env.NEXT_PUBLIC_API_URL = API
  globalThis.fetch = (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) })
    return Promise.resolve({ ok: true })
  }
})

afterEach(() => {
  // Una decisión que no se pudo guardar vive en el módulo: una escritura correcta la borra.
  setAnalyticsConsent('ACCEPTED', memoryStorage())
  delete globalThis.window
  delete globalThis.fetch
  delete process.env.NEXT_PUBLIC_API_URL
})

test('track envía a POST /events con el cuerpo que espera la API', () => {
  track('property_viewed', { assetId: 'a1' })
  assert.equal(sent.length, 1)
  assert.equal(sent[0].url, `${API}/events`)
  assert.deepEqual(sent[0].body, { name: 'property_viewed', props: { asset_id: 'a1', path: '/propiedad/:id' } })
})

test('un nombre fuera de ANALYTICS_EVENTS no se envía', () => {
  track('password_changed')
  track('confirm_token_leaked')
  assert.equal(sent.length, 0)
})

test('las claves se envían en snake_case, como las acepta la API', () => {
  track('contact_requested', { listingId: 'l1', assetId: 'a1', resultCount: 2 })
  assert.deepEqual(sent[0].body.props, { listing_id: 'l1', asset_id: 'a1', result_count: 2, path: '/propiedad/:id' })
  for (const key of Object.keys(sent[0].body.props)) assert.match(key, /^[a-z][a-z0-9_]{0,39}$/)
})

test('si el visitante rechazó la analítica, track no envía nada', () => {
  setAnalyticsConsent('REJECTED', storage)
  track('search_submitted', { resultCount: 3 })
  assert.equal(sent.length, 0)
})

test('si el visitante aceptó o no decidió, track envía', () => {
  setAnalyticsConsent('ACCEPTED', storage)
  track('search_submitted')
  track('result_viewed', { position: 1 })
  assert.equal(sent.length, 2)
})

test('la decisión de consentimiento se lee y guarda', () => {
  assert.equal(getAnalyticsConsent(storage), null)
  assert.equal(isAnalyticsAllowed(storage), true)
  setAnalyticsConsent('REJECTED', storage)
  assert.equal(getAnalyticsConsent(storage), 'REJECTED')
  assert.equal(isAnalyticsAllowed(storage), false)
})

test('el enlace de confirmación nunca sale en la ruta', () => {
  assert.equal(sanitizePath('/confirmar/secreto-123'), '/confirmar/:token')
  globalThis.window.location.pathname = '/confirmar/secreto-123'
  track('contact_requested', { listingId: 'l1' })
  assert.equal(sent[0].body.props.path, '/confirmar/:token')
  assert.ok(!JSON.stringify(sent).includes('secreto-123'))
})

test('un payload que excede los límites de la API no se envía', () => {
  track('search_submitted', { note: 'x'.repeat(201) })
  track('search_submitted', Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, i])))
  track('search_submitted', { note: 'x'.repeat(200) })
  assert.equal(sent.length, 1)
})

test('sin NEXT_PUBLIC_API_URL no se envía ni lanza', () => {
  delete process.env.NEXT_PUBLIC_API_URL
  assert.doesNotThrow(() => track('search_submitted'))
  assert.equal(sent.length, 0)
})

test('un rechazo se respeta aunque el almacenamiento falle', () => {
  const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } }
  globalThis.window.localStorage = broken
  setAnalyticsConsent('REJECTED', broken)
  track('search_submitted')
  assert.equal(sent.length, 0)
})

test('un rechazo gana a una aceptación guardada si no se puede escribir', () => {
  setAnalyticsConsent('ACCEPTED', storage)
  const readOnly = { getItem: () => 'ACCEPTED', setItem: () => { throw new Error('quota') } }
  globalThis.window.localStorage = readOnly
  setAnalyticsConsent('REJECTED', readOnly)
  track('search_submitted')
  assert.equal(sent.length, 0)
})

// Réplica de la regla de la API (analytics.service.ts): fuera de un UUID completo, 10 dígitos o más es un teléfono.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const looksLikePhone = (value) => !UUID.test(value) && (value.match(/\p{Nd}/gu)?.length ?? 0) >= 10

test('desde la ficha, ningún valor enviado parece un teléfono para la API', () => {
  const id = '12345678-1234-4234-8234-123456789012'
  globalThis.window.location.pathname = `/propiedad/${id}`
  track('property_viewed', { assetId: id })
  assert.deepEqual(sent[0].body.props, { asset_id: id, path: '/propiedad/:id' })
  for (const value of Object.values(sent[0].body.props)) assert.ok(!looksLikePhone(value), value)
})

test('los eventos que registra la API no se envían desde el navegador', () => {
  for (const name of ['lead_assigned', 'lead_contacted', 'availability_confirmed', 'listing_updated', 'source_paused']) track(name)
  assert.equal(sent.length, 0)
})

test('cambiar la decisión avisa a los suscriptores hasta que se dan de baja', () => {
  let calls = 0
  const unsubscribe = subscribeToAnalyticsConsent(() => calls++)
  setAnalyticsConsent('REJECTED', storage)
  unsubscribe()
  setAnalyticsConsent('ACCEPTED', storage)
  assert.equal(calls, 1)
})
