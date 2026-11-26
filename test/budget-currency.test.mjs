// El presupuesto está en pesos: otra moneda no lo confirma ni lo descarta (#131).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toAsset } from '../lib/api/inventory-remote.ts'
import { matchRequirement } from '../lib/requirements/match.ts'
import { compareListings, formatPrice } from '../lib/utils/listing-format.ts'

const req = { id: 'r', type: 'LAND', operation: 'SALE', zone: null, minAreaM2: null, maxAreaM2: null, budget: 500, essentials: [] }

const budgetVerdict = (currency, price) => {
  const asset = toAsset({ id: 'a', type: 'LAND', listings: [{ id: 'l', operation: 'SALE', price, currency }] })
  const [match] = matchRequirement(req, [asset])
  return ['confirmed', 'unknown', 'unmet'].find((v) => match[v].some((c) => c.key === 'BUDGET'))
}

test('un precio en MXN confirma o descarta el presupuesto', () => {
  assert.equal(budgetVerdict('MXN', '500'), 'confirmed')
  assert.equal(budgetVerdict('MXN', '501'), 'unmet')
})

test('un precio en USD queda por confirmar, dentro o fuera del tope', () => {
  for (const price of ['100', '500', '900']) assert.equal(budgetVerdict('USD', price), 'unknown')
})

test('sin moneda o con moneda desconocida no se asume MXN', () => {
  for (const currency of [undefined, null, '', 'EUR', 'mxn', 7]) {
    for (const price of ['100', '900']) assert.equal(budgetVerdict(currency, price), 'unknown', String(currency))
  }
})

test('un precio sin moneda reconocida no se muestra como MXN', () => {
  assert.equal(formatPrice({ price: 100, currency: null, operation: 'SALE' }), '$ 100 (moneda por confirmar)')
})

test('dos precios sin moneda reconocida no se restan', () => {
  const listing = { id: 'a', sourceId: 's', price: 100, currency: null, updatedAt: '2026-01-01' }
  assert.equal(compareListings(listing, { ...listing, id: 'b', price: 200 }).priceDelta, null)
})
