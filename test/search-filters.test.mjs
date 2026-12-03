// Lógica pura de #24. Correr con: node --test test/search-filters.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSearchParams, toQueryString, buildChips, removeFilter } from '../lib/utils/search-filters.ts'
import { availabilityText, compareListings, formatAttributeValue, formatPrice } from '../lib/utils/listing-format.ts'
import { contactSchema, filterSchema } from '../lib/utils/forms.ts'

test('los parámetros del formulario del inicio se interpretan', () => {
  const s = parseSearchParams({ tipo: 'industrial', operacion: 'renta', ubicacion: ' Lerma ', m2: '1000' })
  assert.deepEqual(s, { type: 'INDUSTRIAL', operation: 'RENT', zone: 'Lerma', minAreaM2: 1000 })
})

test('valores inválidos se ignoran', () => {
  assert.deepEqual(parseSearchParams({ tipo: 'x', m2: '-5', m2max: 'abc', ubicacion: '' }), {})
})

test('ida y vuelta por la URL', () => {
  const s = { type: 'LAND', operation: 'SALE', corridor: 'Corredor Norte', minAreaM2: 100, maxAreaM2: 900 }
  const qs = toQueryString(s)
  assert.deepEqual(parseSearchParams(Object.fromEntries(new URLSearchParams(qs))), s)
})

test('cada chip se puede quitar', () => {
  const s = { type: 'COMMERCIAL', corridor: 'Corredor Centro', minAreaM2: 50 }
  const chips = buildChips(s)
  assert.equal(chips.length, 3)
  for (const c of chips) assert.equal(buildChips(removeFilter(s, c.key)).length, 2)
})

test('sin fecha nunca se afirma disponibilidad', () => {
  const base = { id: 'l', assetId: 'a', sourceId: 's', operation: 'RENT', price: 1, currency: 'MXN', version: 1, updatedAt: '2026-11-10T12:00:00.000Z', confirmedAt: null, confirmedBy: null }
  for (const status of ['AVAILABLE', 'UNAVAILABLE', 'PRICE_CHANGED', 'UNCONFIRMED']) {
    const t = availabilityText({ ...base, status })
    assert.match(t, /2026/, t)
  }
  assert.doesNotMatch(availabilityText({ ...base, status: 'AVAILABLE' }), /^Disponibilidad confirmada/)
})

test('faltantes y comparación de publicaciones', () => {
  assert.equal(formatAttributeValue('TO_CONFIRM', null), 'Por confirmar')
  assert.equal(formatAttributeValue('NOT_PROVIDED', null), 'No proporcionado')
  assert.equal(formatPrice({ price: null, currency: 'MXN', operation: 'RENT' }), 'Por confirmar')
  const a = { id: 'a', sourceId: 'x', price: 235000, currency: 'MXN', updatedAt: '2026-09-02' }
  const b = { id: 'b', sourceId: 'y', price: 210000, currency: 'MXN', updatedAt: '2026-11-10' }
  assert.deepEqual(compareListings(a, b), { priceDelta: -25000, sameSource: false, newerListingId: 'b' })
  assert.equal(compareListings(a, { ...b, price: null }).priceDelta, null)
})

test('validación de formularios', () => {
  assert.ok(contactSchema.safeParse({ name: 'Ana', channel: 'ana@example.com' }).success)
  assert.ok(contactSchema.safeParse({ name: 'Ana', channel: '+52 55 1234 5678' }).success)
  assert.ok(!contactSchema.safeParse({ name: 'A', channel: 'nope' }).success)
  assert.ok(!filterSchema.safeParse({ corridor: '', minAreaM2: '500', maxAreaM2: '100' }).success)
  assert.ok(filterSchema.safeParse({ corridor: '', minAreaM2: '', maxAreaM2: '100' }).success)
  assert.equal(filterSchema.parse({ zone: '  Estado de México ', corridor: '', minAreaM2: '', maxAreaM2: '' }).zone, 'Estado de México')
})

test('tipo y operacion con nombres heredados de Object se ignoran', () => {
  for (const bad of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    assert.deepEqual(parseSearchParams({ tipo: bad, operacion: bad }), {}, bad)
  }
})
