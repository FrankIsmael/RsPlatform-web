// Un mapa de atributos por tipo alimenta /buscar y /requerimiento. Correr con: node --test test/asset-attributes.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ASSET_TYPE_SPECS, ATTRIBUTE_LABELS, withRequiredAttributes, filterAppliesTo } from '../lib/asset-attributes.ts'
import { attributeOptionsFor, toRequirementInput, defaultFormValues } from '../lib/requirements/requirement-form.ts'
import { buildChips, changeType, normalizeForType } from '../lib/utils/search-filters.ts'

const TYPES = ['INDUSTRIAL', 'COMMERCIAL', 'LAND', 'OFFICE']

test('cada tipo tiene atributos obligatorios válidos y sin repetir', () => {
  assert.deepEqual(Object.keys(ASSET_TYPE_SPECS).sort(), [...TYPES].sort())
  for (const t of TYPES) {
    const { required, optional } = ASSET_TYPE_SPECS[t]
    assert.ok(required.length > 0, `${t} sin obligatorios`)
    for (const k of [...required, ...optional]) assert.ok(k in ATTRIBUTE_LABELS, `${t}: ${k}`)
    assert.equal(new Set([...required, ...optional]).size, required.length + optional.length, t)
  }
})

test('los campos de /requerimiento salen del mismo mapa, obligatorios primero', () => {
  for (const t of TYPES) {
    const opts = attributeOptionsFor(t)
    const req = ASSET_TYPE_SPECS[t].required
    assert.deepEqual(opts.slice(0, req.length).map((o) => o.key), [...req])
    assert.ok(opts.slice(0, req.length).every((o) => o.required))
  }
  assert.equal(attributeOptionsFor('').length, Object.keys(ATTRIBUTE_LABELS).length)
})

test('un atributo de otro tipo no se envía en el requerimiento', () => {
  const v = defaultFormValues()
  v.type = 'OFFICE'
  v.attributes.CLEAR_HEIGHT_M = 'ESSENTIAL'
  v.attributes.PARKING_SPACES = 'ESSENTIAL'
  assert.deepEqual(toRequirementInput(v).essentials, ['PARKING_SPACES'])
})

test('al cambiar de tipo se quitan los chips que ya no aplican', () => {
  const s = { type: 'INDUSTRIAL', corridor: 'Corredor Norte', minAreaM2: 500 }
  assert.deepEqual(buildChips(s).map((c) => c.key), ['type', 'corridor', 'minAreaM2'])
  const next = changeType(s, 'OFFICE')
  assert.deepEqual(buildChips(next).map((c) => c.key), ['type', 'minAreaM2'])
  assert.deepEqual(buildChips(changeType(s, 'LAND')).map((c) => c.key), ['type', 'corridor', 'minAreaM2'])
})

test('un filtro de otro tipo en la URL se descarta con aviso, no deja la búsqueda vacía', () => {
  const { state, dropped } = normalizeForType({ type: 'COMMERCIAL', corridor: 'Corredor Norte' })
  assert.deepEqual(state, { type: 'COMMERCIAL' })
  assert.deepEqual(dropped, [{ key: 'corridor', label: 'Corredor Norte' }])
  assert.equal(normalizeForType({ corridor: 'X' }).dropped.length, 0)
  assert.ok(filterAppliesTo('corridor', undefined))
})

test('atributos obligatorios sin dato aparecen «Por confirmar», sin inventar valor', () => {
  const attrs = withRequiredAttributes('INDUSTRIAL', [{ key: 'CLEAR_HEIGHT_M', label: 'Altura libre', state: 'PROVIDED', value: 12 }])
  const missing = attrs.filter((a) => a.state === 'TO_CONFIRM')
  assert.deepEqual(missing.map((a) => a.key), ['LOADING_DOCKS', 'POWER_KVA'])
  assert.ok(missing.every((a) => a.value === null))
  assert.equal(attrs.find((a) => a.key === 'CLEAR_HEIGHT_M').value, 12)
  assert.deepEqual(withRequiredAttributes(null, []), [])
})
