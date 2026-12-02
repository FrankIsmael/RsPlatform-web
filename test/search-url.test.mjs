// #101: los filtros viven en la URL y las keys de caché no distinguen «sin valor» de «omitido».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSearchParams, toQueryString, parseSort, filtersFromState } from '../lib/utils/search-filters.ts'
import { assetKeys, normalizeFilters } from '../lib/query-keys.ts'

const parse = (qs) => {
  const params = {}
  for (const [k, v] of new URLSearchParams(qs)) params[k] = k in params ? [].concat(params[k], v) : v
  return params
}

test('ida y vuelta de todas las combinaciones de filtros, con acentos', () => {
  const types = [undefined, 'INDUSTRIAL', 'COMMERCIAL', 'LAND', 'OFFICE']
  const operations = [undefined, 'RENT', 'SALE']
  const zones = [undefined, 'Querétaro', 'San Luis Potosí', 'Cuautitlán Izcalli & Tultitlán', 'Ñuñoa +50% #1']
  const corridors = [undefined, 'Corredor Bajío', 'Parque Aeropuerto']
  const areas = [[undefined, undefined], [0, undefined], [1000, 5000.5], [undefined, 20000]]
  for (const type of types) for (const operation of operations) for (const zone of zones)
    for (const corridor of corridors) for (const [minAreaM2, maxAreaM2] of areas) {
      const state = {}
      if (type) state.type = type
      if (operation) state.operation = operation
      if (zone) state.zone = zone
      if (corridor) state.corridor = corridor
      if (minAreaM2 !== undefined) state.minAreaM2 = minAreaM2
      if (maxAreaM2 !== undefined) state.maxAreaM2 = maxAreaM2
      const qs = toQueryString(state)
      assert.deepEqual(parseSearchParams(parse(qs)), state, qs)
      assert.equal(toQueryString(parseSearchParams(parse(qs))), qs)
    }
})

test('valores repetidos: gana el primero; desconocidos se ignoran', () => {
  const s = parseSearchParams(parse('tipo=terreno&tipo=industrial&ubicacion=León&ubicacion=Celaya&foo=bar&operacion=cambio&m2=10&m2=99'))
  assert.deepEqual(s, { type: 'LAND', zone: 'León', minAreaM2: 10 })
  assert.equal(toQueryString(s), 'tipo=terreno&ubicacion=Le%C3%B3n&m2=10')
})

test('los acentos viajan codificados y la URL ya codificada o sin codificar da lo mismo', () => {
  assert.deepEqual(parseSearchParams(parse('ubicacion=Quer%C3%A9taro')), parseSearchParams({ ubicacion: 'Querétaro' }))
  assert.equal(parseSort('actualizacion'), 'actualizacion')
  assert.equal(parseSort(['precio', 'superficie']), 'relevancia')
})

test('un filtro sin valor genera la misma key que omitirlo', () => {
  const omitted = assetKeys.list({ type: 'LAND' })
  assert.deepEqual(assetKeys.list({ type: 'LAND', zone: '  ', corridor: '', minAreaM2: undefined, maxAreaM2: undefined }), omitted)
  assert.deepEqual(assetKeys.list({ minAreaM2: 5, type: 'LAND' }), assetKeys.list({ type: 'LAND', minAreaM2: 5 }))
  assert.equal(JSON.stringify(assetKeys.list({ maxAreaM2: 1, type: 'LAND' })), JSON.stringify(assetKeys.list({ type: 'LAND', maxAreaM2: 1 })))
  assert.deepEqual(assetKeys.list(), ['assets', 'list', {}])
  assert.deepEqual(normalizeFilters({ zone: ' Lerma ' }), { zone: 'Lerma' })
})

test('el servidor y el cliente consultan los mismos filtros (corredor ajeno al tipo se descarta)', () => {
  const s = parseSearchParams({ tipo: 'comercial', corredor: 'Corredor Bajío', ubicacion: 'Querétaro' })
  assert.deepEqual(filtersFromState(s), { type: 'COMMERCIAL', zone: 'Querétaro' })
  assert.deepEqual(assetKeys.list(filtersFromState(s)), assetKeys.list({ type: 'COMMERCIAL', zone: 'Querétaro' }))
})
