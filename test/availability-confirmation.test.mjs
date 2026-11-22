// Confirmar disponibilidad en un clic (#26). Correr con: node --test test/availability-confirmation.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  confirmAvailability, getAsset, getConfirmationTarget, resetDemoStore,
} from '../lib/api/inventory.api.ts'
import { applyConfirmation, createDemoStore, inspectToken } from '../lib/api/demo-store.ts'
import {
  availabilityLight, availabilityText, confirmedByText, primaryListing, TOKEN_PROBLEM_TEXT,
} from '../lib/utils/listing-format.ts'

const NOW = new Date('2026-11-22T15:00:00.000Z')

test('el token válido se revisa sin consumirse', () => {
  const store = createDemoStore()
  const first = inspectToken(store, 'demo-valido', NOW)
  assert.equal(first.status, 'VALID')
  assert.equal(first.assetId, 'a-nave-cuautitlan')
  assert.equal(inspectToken(store, 'demo-valido', NOW).status, 'VALID')
})

test('token usado, vencido o desconocido se explica y no cambia nada', () => {
  const store = createDemoStore()
  const before = JSON.stringify(store)
  assert.equal(inspectToken(store, 'demo-usado', NOW).status, 'ALREADY_USED')
  assert.equal(inspectToken(store, 'demo-vencido', NOW).status, 'EXPIRED')
  for (const t of ['no-existe', '', 'constructor', '__proto__', 'toString']) {
    assert.equal(inspectToken(store, t, NOW).status, 'INVALID', t)
    assert.equal(applyConfirmation(store, { token: t, outcome: 'AVAILABLE' }, NOW).result, 'INVALID', t)
  }
  assert.equal(applyConfirmation(store, { token: 'demo-usado', outcome: 'AVAILABLE' }, NOW).result, 'ALREADY_USED')
  assert.equal(applyConfirmation(store, { token: 'demo-vencido', outcome: 'AVAILABLE' }, NOW).result, 'EXPIRED')
  assert.equal(JSON.stringify(store), before)
  for (const k of ['ALREADY_USED', 'EXPIRED', 'INVALID']) assert.match(TOKEN_PROBLEM_TEXT[k].body, /no cambiamos nada/i)
})

test('un resultado desconocido no consume el token', () => {
  const store = createDemoStore()
  assert.equal(applyConfirmation(store, { token: 'demo-valido', outcome: 'VERIFIED' }, NOW).result, 'INVALID')
  assert.equal(inspectToken(store, 'demo-valido', NOW).status, 'VALID')
})

test('una fecha de vencimiento corrupta cuenta como vencida', () => {
  const store = createDemoStore()
  store.tokens[0].expiresAt = 'no es fecha'
  assert.equal(inspectToken(store, 'demo-valido', NOW).status, 'EXPIRED')
})

for (const [outcome, label] of [['AVAILABLE', 'Disponible'], ['UNAVAILABLE', 'Ya no está disponible'], ['PRICE_CHANGED', 'Precio cambió']]) {
  test(`responder ${outcome} actualiza estado, fecha y responsable`, () => {
    const store = createDemoStore()
    const res = applyConfirmation(store, { token: 'demo-valido', outcome }, NOW)
    assert.equal(res.result, 'CONFIRMED')
    assert.equal(res.listing.status, outcome)
    assert.equal(res.listing.confirmedAt, NOW.toISOString())
    assert.equal(res.listing.updatedAt, NOW.toISOString())
    assert.ok(res.listing.confirmedBy)
    assert.equal(res.listing.version, 2)
    assert.equal(availabilityLight(res.listing.status).label, label)
    assert.match(confirmedByText(res.listing), /22 nov 2026/)
    assert.equal(inspectToken(store, 'demo-valido', NOW).status, 'ALREADY_USED')
  })
}

test('al volver a la ficha se ve el estado y la fecha nuevos', async () => {
  resetDemoStore()
  assert.equal((await getConfirmationTarget('demo-valido')).status, 'VALID')
  const res = await confirmAvailability({ token: 'demo-valido', outcome: 'UNAVAILABLE' })
  assert.equal(res.result, 'CONFIRMED')
  const asset = await getAsset('a-nave-cuautitlan')
  const main = primaryListing(asset)
  assert.equal(main.id, 'l-nave-cuautitlan-2')
  assert.equal(main.status, 'UNAVAILABLE')
  assert.equal(main.confirmedAt, res.listing.confirmedAt)
  assert.ok(confirmedByText(main))
  assert.equal((await getConfirmationTarget('demo-valido')).status, 'ALREADY_USED')
  resetDemoStore()
})

test('nunca dice «verificado» y «disponible» sólo con fecha', () => {
  const base = { id: 'x', assetId: 'a', sourceId: 's', operation: 'RENT', price: 1, currency: 'MXN', version: 1, updatedAt: '2026-11-01T00:00:00.000Z' }
  for (const status of ['AVAILABLE', 'UNAVAILABLE', 'PRICE_CHANGED', 'UNCONFIRMED']) {
    for (const confirmedAt of [null, '2026-11-10T00:00:00.000Z']) {
      const l = { ...base, status, confirmedAt, confirmedBy: confirmedAt ? 'Fuente' : null }
      const text = availabilityText(l)
      assert.doesNotMatch(text, /verificad/i)
      assert.match(text, /\d{4}/, `${status} sin fecha`)
      if (/disponibilidad confirmada/i.test(text)) assert.ok(confirmedAt)
      if (!confirmedAt) assert.equal(confirmedByText(l), null)
    }
  }
  const ui = readFileSync(new URL('../components/features/confirm-availability.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(ui, /verificad/i)
})

test('se emiten availability_confirmed y listing_updated', () => {
  const hook = readFileSync(new URL('../lib/hooks/confirmations.ts', import.meta.url), 'utf8')
  assert.match(hook, /track\('availability_confirmed'/)
  assert.match(hook, /track\('listing_updated'/)
})

test('la pantalla ofrece las tres respuestas y no pide sesión', () => {
  const ui = readFileSync(new URL('../components/features/confirm-availability.tsx', import.meta.url), 'utf8')
  for (const label of ['Sí, sigue disponible', 'Ya no está', 'Cambió el precio']) assert.ok(ui.includes(label), label)
  const page = readFileSync(new URL('../app/confirmar/[token]/page.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(page, /cookies|session|redirect\(/i)
})
