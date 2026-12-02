// Orden, estado vacío y error de /buscar (#6). Correr con: node --test test/search-sort.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSort, sortAssets, requirementLink, searchStatus, toQueryString, parseSearchParams } from '../lib/utils/search-filters.ts'

const asset = (id, { price = null, area = null, updatedAt = '2026-11-01T00:00:00.000Z', noListing = false } = {}) => ({
  id, type: 'INDUSTRIAL', title: id, zone: 'Lerma', corridor: 'C', areaM2: area, attributes: [], photoUrl: null,
  listings: noListing ? [] : [{ id: `l-${id}`, assetId: id, sourceId: 's', operation: 'RENT', price, currency: 'MXN', version: 1, status: 'AVAILABLE', updatedAt, confirmedAt: null, confirmedBy: null }],
})
const ids = (list) => list.map((a) => a.id)

test('orden desconocido o repetido cae a relevancia', () => {
  assert.equal(parseSort(undefined), 'relevancia')
  assert.equal(parseSort('constructor'), 'relevancia')
  assert.equal(parseSort(['precio', 'superficie']), 'relevancia')
  assert.equal(parseSort('PRECIO'), 'precio')
  for (const k of ['relevancia', 'precio', 'superficie', 'actualizacion']) assert.equal(parseSort(k), k)
})

test('precio ascendente: empates estables y faltantes al final (no como 0)', () => {
  const list = [asset('a', { price: null }), asset('b', { price: 200 }), asset('c', { price: 0 }), asset('d', { price: 200 }), asset('e', { noListing: true }), asset('f', { price: 50 })]
  assert.deepEqual(ids(sortAssets(list, 'precio')), ['c', 'f', 'b', 'd', 'a', 'e'])
})

test('superficie de mayor a menor: faltantes al final y empates estables', () => {
  const list = [asset('a', { area: null }), asset('b', { area: 500 }), asset('c', { area: 1000 }), asset('d', { area: 500 })]
  assert.deepEqual(ids(sortAssets(list, 'superficie')), ['c', 'b', 'd', 'a'])
})

test('actualización: más reciente primero, fecha inválida al final', () => {
  const list = [asset('a', { updatedAt: 'basura' }), asset('b', { updatedAt: '2026-10-01T00:00:00.000Z' }), asset('c', { updatedAt: '2026-11-20T00:00:00.000Z' }), asset('d', { updatedAt: '2026-10-01T00:00:00.000Z' })]
  assert.deepEqual(ids(sortAssets(list, 'actualizacion')), ['c', 'b', 'd', 'a'])
})

test('relevancia conserva el orden del API y no muta la entrada', () => {
  const list = [asset('z', { price: 9 }), asset('y', { price: 1 })]
  assert.deepEqual(ids(sortAssets(list, 'relevancia')), ['z', 'y'])
  sortAssets(list, 'precio')
  assert.deepEqual(ids(list), ['z', 'y'])
})

test('orden viaja en la URL sólo si no es relevancia', () => {
  assert.equal(toQueryString({}, 'relevancia'), '')
  assert.equal(toQueryString({ type: 'LAND' }, 'precio'), 'tipo=terreno&orden=precio')
})

test('liga a /requerimiento con tipo, operación, zona y m² codificados', () => {
  const link = requirementLink({ type: 'INDUSTRIAL', operation: 'RENT', zone: 'Tlalnepantla & Cuautitlán Izcalli', minAreaM2: 1500, maxAreaM2: 3000, corridor: 'Norte' })
  assert.match(link, /^\/requerimiento\?/)
  const params = new URLSearchParams(link.split('?')[1])
  assert.equal(params.get('ubicacion'), 'Tlalnepantla & Cuautitlán Izcalli')
  assert.equal(params.get('tipo'), 'industrial')
  assert.equal(params.get('operacion'), 'renta')
  assert.equal(params.get('m2'), '1500')
  assert.equal(params.get('m2max'), '3000')
  assert.equal(params.has('corredor'), false)
  assert.ok(!link.includes(' ') && !link.includes('&C') && !link.includes('á'))
  assert.deepEqual(parseSearchParams(Object.fromEntries(params)).zone, 'Tlalnepantla & Cuautitlán Izcalli')
  assert.equal(requirementLink({}), '/requerimiento')
})

test('estado de la pantalla: cargando / error / vacío / resultados', () => {
  assert.equal(searchStatus({ isError: false, data: undefined }), 'cargando')
  assert.equal(searchStatus({ isError: true, data: undefined }), 'error')
  assert.equal(searchStatus({ isError: true, data: [] }), 'error')
  assert.equal(searchStatus({ isError: false, data: [] }), 'vacio')
  assert.equal(searchStatus({ isError: false, data: [asset('a')] }), 'resultados')
})
