// Lógica pura del formulario de requerimiento (#25).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  clearStepValues, defaultFormValues, isReadyToSubmit, matchSummary, requirementSchema, REQUIREMENT_STEPS, toRequirementInput,
} from '../lib/requirements/requirement-form.ts'
import { matchRequirement } from '../lib/requirements/match.ts'

const ready = () => ({ ...defaultFormValues(), type: 'LAND', zone: 'Lerma', minArea: '5000' })

test('hay ocho pasos y solo el contacto no admite «Todavía no lo sé»', () => {
  assert.equal(REQUIREMENT_STEPS.length, 8)
  assert.deepEqual(REQUIREMENT_STEPS.filter((s) => !s.skippable).map((s) => s.id), ['contact'])
})

test('enviar exige tipo, zona y superficie; lo demás es opcional', () => {
  assert.equal(isReadyToSubmit(defaultFormValues()), false)
  assert.equal(isReadyToSubmit({ ...ready(), zone: '  ' }), false)
  assert.equal(isReadyToSubmit({ ...ready(), type: '' }), false)
  assert.equal(isReadyToSubmit({ ...ready(), minArea: '' }), false)
  assert.equal(isReadyToSubmit(ready()), true)
  assert.equal(isReadyToSubmit({ ...ready(), minArea: '', maxArea: '9000' }), true)
})

test('un valor inválido bloquea el envío', () => {
  assert.equal(isReadyToSubmit({ ...ready(), maxArea: '100' }), false)
  assert.equal(isReadyToSubmit({ ...ready(), contactChannel: 'no-es-contacto' }), false)
  assert.equal(isReadyToSubmit({ ...ready(), budget: '-3' }), false)
  assert.equal(isReadyToSubmit({ ...ready(), contactChannel: 'ana@example.com' }), true)
  assert.equal(isReadyToSubmit({ ...ready(), contactChannel: '55 1234 5678' }), true)
})

test('el error de rango queda en el campo de superficie máxima', () => {
  const r = requirementSchema.safeParse({ ...ready(), maxArea: '100' })
  assert.equal(r.success, false)
  assert.deepEqual(r.error.issues[0].path, ['maxArea'])
})

test('lo no respondido se mapea a null y es confidencial por defecto', () => {
  const input = toRequirementInput(ready())
  assert.equal(input.confidential, true)
  assert.equal(input.operation, null)
  assert.equal(input.budget, null)
  assert.equal(input.timeline, null)
  assert.equal(input.minAreaM2, 5000)
  assert.equal(input.maxAreaM2, null)
  assert.deepEqual(input.essentials, [])
})

test('esenciales y deseables se separan', () => {
  const v = ready()
  v.attributes.RAIL_ACCESS = 'ESSENTIAL'
  v.attributes.POWER_KVA = 'DESIRABLE'
  const input = toRequirementInput(v)
  assert.deepEqual(input.essentials, ['RAIL_ACCESS'])
  assert.deepEqual(input.desirables, ['POWER_KVA'])
})

test('«Todavía no lo sé» vacía solo los campos del paso', () => {
  const cleared = clearStepValues({ ...ready(), maxArea: '9000' }, 'area')
  assert.equal(cleared.minArea, '')
  assert.equal(cleared.maxArea, '')
  assert.equal(cleared.zone, 'Lerma')
})

test('el resumen de coincidencia usa criterios obligatorios y el requerimiento alimenta al matcher', () => {
  assert.equal(matchSummary(2, 3), 'Cumple 2 de 3 criterios obligatorios')
  const req = { ...toRequirementInput(ready()), id: 'r-1', createdAt: '2026-01-01T00:00:00Z' }
  const land = (id, zone) => ({
    id, type: 'LAND', zone, corridor: '', areaM2: 6000, attributes: [],
    listings: [{ id: `${id}-l`, operation: 'SALE', price: 1_000_000 }],
  })
  const matches = matchRequirement(req, [land('a1', 'Lerma'), land('a2', 'Apodaca')])
  assert.ok(matches.length > 0)
  for (const m of matches) assert.equal(m.totalRequired, m.confirmed.length + m.unknown.length + m.unmet.length)
})
