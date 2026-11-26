// Lógica pura del formulario de requerimiento (#25).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  clearStepValues, defaultFormValues, isReadyToSubmit, matchSummary, parseRequirementParams, requirementSchema,
  REQUIREMENT_STEPS, stepsForMode, toRequirementInput,
} from '../lib/requirements/requirement-form.ts'
import { matchRequirement } from '../lib/requirements/match.ts'

const ready = () => ({ ...defaultFormValues(), type: 'LAND', zone: 'Lerma', minArea: '5000', consent: true })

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
  assert.equal(isReadyToSubmit({ ...ready(), contactChannel: '+52 (81) 1234-5678' }), true)
  // Un correo que el API rechaza dejaría el requerimiento creado y sin datos.
  for (const contactChannel of [
    'ana@empresa.c', 'ana@empresa.com.', 'ana..lopez@empresa.com', 'ana@empresa..com', 'ana.@empresa.com',
    'ana@gmail,com.mx', 'ana@mi_empresa.com', '<ana@empresa.com>', 'ana@empresa.com,', 'ana@empresa-.com',
    `${'a'.repeat(65)}@empresa.com`, `ana@${'a'.repeat(64)}.com`,
  ]) {
    assert.equal(isReadyToSubmit({ ...ready(), contactChannel }), false, contactChannel)
  }
  assert.equal(isReadyToSubmit({ ...ready(), contactChannel: 'ana.lopez+naves@mi-empresa.com.mx' }), true)
  // El API rechazaría estos teléfonos, así que el formulario no los deja pasar.
  for (const contactChannel of ['(+52) 81 1234 5678', '52+81 1234 5678', '+52 (81) 1234 - 5678 - 90']) {
    assert.equal(isReadyToSubmit({ ...ready(), contactChannel }), false, contactChannel)
  }
})

test('el error de rango queda en el campo de superficie máxima', () => {
  const r = requirementSchema.safeParse({ ...ready(), maxArea: '100' })
  assert.equal(r.success, false)
  assert.deepEqual(r.error.issues[0].path, ['maxArea'])
})

test('lo no respondido se mapea a null y no es confidencial por defecto', () => {
  const input = toRequirementInput(ready())
  assert.equal(input.confidential, false)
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

test('el canal de contacto tiene tope de longitud', () => {
  assert.equal(isReadyToSubmit({ ...ready(), contactChannel: `${'a'.repeat(250)}@example.com` }), false)
  assert.equal(isReadyToSubmit({ ...ready(), contactChannel: 'ana@example.com' }), true)
})

test('sin permiso no se puede enviar', () => {
  assert.equal(isReadyToSubmit({ ...ready(), consent: false }), false)
  assert.equal(requirementSchema.safeParse({ ...ready(), consent: false }).success, false)
  assert.equal(toRequirementInput({ ...ready(), consent: true }).consent, true)
})

test('«Todavía no lo sé» en privacidad deja el requerimiento confidencial', () => {
  const cleared = clearStepValues({ ...ready(), confidential: false }, 'privacy')
  assert.equal(cleared.confidential, true)
  assert.equal(cleared.zone, 'Lerma')
})

test('los valores iniciales siguen el parámetro privado', () => {
  assert.equal(defaultFormValues().confidential, false)
  assert.equal(defaultFormValues({ confidential: true }).confidential, true)
  assert.equal(defaultFormValues({ confidential: true }).consent, false)
})

test('solo privado=1 marca la confidencialidad y solo modo=rapido cambia el flujo', () => {
  assert.deepEqual(parseRequirementParams({}), { mode: 'completa', confidential: false })
  assert.deepEqual(parseRequirementParams({ privado: '1' }), { mode: 'completa', confidential: true })
  assert.deepEqual(parseRequirementParams({ privado: '0' }), { mode: 'completa', confidential: false })
  assert.deepEqual(parseRequirementParams({ privado: 'true' }), { mode: 'completa', confidential: false })
  assert.deepEqual(parseRequirementParams({ privado: ['1', '1'] }), { mode: 'completa', confidential: false })
  assert.deepEqual(parseRequirementParams({ modo: 'rapido' }), { mode: 'rapida', confidential: false })
  assert.deepEqual(parseRequirementParams({ modo: 'rapido', privado: '1' }), { mode: 'rapida', confidential: true })
  assert.deepEqual(parseRequirementParams({ modo: 'otro' }), { mode: 'completa', confidential: false })
})

test('el modo rápido pregunta tipo, zona, superficie y cierra con privacidad y permiso', () => {
  const quick = stepsForMode('rapida')
  assert.deepEqual(quick.map((s) => s.id), ['type', 'zone', 'area', 'consent'])
  assert.deepEqual(quick[3].fields, ['confidential', 'consent'])
  assert.equal(stepsForMode('completa').length, 8)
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

test('los textos libres no admiten HTML y los números respetan los topes del API', async () => {
  const { defaultFormValues, requirementSchema } = await import('../lib/requirements/requirement-form.ts')
  const valid = (overrides) => requirementSchema.safeParse({ ...defaultFormValues(), consent: true, ...overrides }).success
  assert.equal(valid({ zone: 'Cuautitlán Izcalli', minArea: '5000.55', budget: '0.07' }), true)
  for (const bad of [
    { zone: '<b>Lerma</b>' },
    { contactName: '<script>' },
    { zone: 'Ler\tma' },
    { minArea: '10000001' },
    { budget: '1000000000000' },
    { maxArea: '1.234' },
  ]) {
    assert.equal(valid(bad), false, JSON.stringify(bad))
  }
})

test('el modo rápido no pregunta la operación', async () => {
  const { stepsForMode } = await import('../lib/requirements/requirement-form.ts')
  assert.deepEqual(stepsForMode('rapida')[0].fields, ['type'])
  assert.deepEqual(stepsForMode('completa')[0].fields, ['type', 'operation'])
})
