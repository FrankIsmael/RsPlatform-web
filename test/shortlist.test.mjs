import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_SHORTLIST, buildComparison, createShortlistStore, resolveShare, newShareToken,
} from '../lib/shortlist/shortlist.ts'

const memory = () => {
  const data = new Map()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    dump: () => JSON.stringify([...data]),
  }
}

const listing = (over = {}) => ({
  id: 'l', assetId: 'a', sourceId: 's', sourceName: 'Fuente MX', operation: 'RENT', price: 95000, currency: 'MXN',
  version: 1, status: 'AVAILABLE', updatedAt: '2026-11-01T00:00:00Z', confirmedAt: null, confirmedBy: null, ...over,
})
const asset = (id, over = {}) => ({
  id, type: 'INDUSTRIAL', title: `Nave ${id}`, zone: 'Apodaca', corridor: '', areaM2: 4200,
  attributes: [{ key: 'CLEAR_HEIGHT_M', label: 'Altura libre', state: 'PROVIDED', value: 10 }],
  listings: [listing({ assetId: id })], photoUrl: null, ...over,
})

test('guardar y quitar persiste por usuario', () => {
  const storage = memory()
  const ana = createShortlistStore(storage, 'ana')
  ana.add('a1')
  ana.add('a2')
  ana.remove('a1')
  assert.deepEqual(createShortlistStore(storage, 'ana').get().assetIds, ['a2'])
  assert.deepEqual(createShortlistStore(storage, 'beto').get().assetIds, [])
})

test('no duplica y respeta el tope', () => {
  const store = createShortlistStore(memory(), 'ana')
  store.add('a1')
  assert.equal(store.add('a1').ok, false)
  for (let i = 2; i <= MAX_SHORTLIST; i++) assert.equal(store.add(`a${i}`).ok, true)
  const full = store.add('extra')
  assert.equal(full.ok, false)
  assert.equal(full.reason, 'FULL')
  assert.equal(store.get().assetIds.length, MAX_SHORTLIST)
})

test('la comparación tiene las mismas filas para todas y «Por confirmar» donde falta', () => {
  const sparse = asset('a2', { areaM2: null, attributes: [{ key: 'ZONING', label: 'Uso de suelo', state: 'TO_CONFIRM', value: null }], listings: [] })
  const table = buildComparison(['a1', 'a2'], [asset('a1'), sparse])
  assert.ok(table.rows.length >= 14)
  for (const row of table.rows) assert.equal(row.values.length, 2)
  const get = (label) => table.rows.find((r) => r.label === label).values
  assert.deepEqual(get('Altura libre'), ['10', 'Por confirmar'])
  assert.deepEqual(get('Uso de suelo'), ['Por confirmar', 'Por confirmar'])
  assert.equal(get('Superficie')[1], 'Por confirmar')
  assert.equal(get('Precio')[1], 'Por confirmar')
  for (const row of table.rows) for (const v of row.values) assert.ok(v && v !== 'null')
})

test('una propiedad no disponible o retirada se marca, no desaparece', () => {
  const gone = asset('a2', { listings: [listing({ status: 'UNAVAILABLE' })] })
  const table = buildComparison(['a1', 'a2', 'a3'], [asset('a1'), gone])
  assert.deepEqual(table.columns.map((c) => c.unavailable), [false, true, true])
  assert.equal(table.columns[2].title, 'Propiedad retirada')
  assert.equal(table.columns.length, 3)
})

test('la liga es de solo lectura, sin datos del requerimiento, no adivinable y revocable', () => {
  const storage = memory()
  const store = createShortlistStore(storage, 'ana')
  store.add('a1')
  // Un dato confidencial del requerimiento colado en la lista guardada no sale en la liga.
  storage.setItem('rsp:shortlist:ana', JSON.stringify({ ...store.get(), requirementId: 'REQ-SECRETO', budget: 123456, email: 'ana@x.mx' }))
  const token = store.share()
  const view = resolveShare(storage, token)
  assert.deepEqual(Object.keys(view).sort(), ['assetIds', 'sharedAt'])
  assert.deepEqual(view.assetIds, ['a1'])
  const exposed = storage.getItem(`rsp:shortlist-share:${token}`)
  for (const secret of ['REQ-SECRETO', '123456', 'ana@x.mx', 'ana']) assert.ok(!exposed.includes(secret), secret)
  // Solo lectura: lo que devuelve la resolución no trae operaciones de escritura.
  assert.ok(Object.values(view).every((v) => typeof v !== 'function'))
  // Sigue vigente al quitar propiedades, y tokens distintos y largos.
  store.remove('a1')
  assert.deepEqual(resolveShare(storage, token).assetIds, [])
  assert.notEqual(newShareToken(), newShareToken())
  assert.ok(token.length >= 32)
  assert.equal(resolveShare(storage, '1'), null)
  assert.equal(resolveShare(storage, 'x'.repeat(32)), null)
  store.revoke()
  assert.equal(resolveShare(storage, token), null)
  assert.notEqual(store.share(), token)
})
