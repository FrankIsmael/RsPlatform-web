import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contactSchema } from '../lib/utils/forms.ts'
import { LEAD_CONFIRMATION } from '../lib/utils/lead-confirmation.ts'

test('la confirmación explica quién contacta y el plazo para contacto y visita', () => {
  for (const action of ['CONTACT', 'VISIT']) {
    assert.match(LEAD_CONFIRMATION[action], /persona a cargo de la publicación/)
    assert.match(LEAD_CONFIRMATION[action], /un día hábil/)
  }
})

test('el formulario limita y valida datos de contacto sin aceptar HTML', () => {
  const base = { name: 'Ana', channel: 'ana@example.com' }
  assert.equal(contactSchema.safeParse(base).success, true)
  assert.equal(contactSchema.safeParse({ ...base, name: 'A'.repeat(101) }).success, false)
  assert.equal(contactSchema.safeParse({ ...base, channel: 'ana@example.com'.padEnd(255, 'x') }).success, false)
  assert.equal(contactSchema.safeParse({ ...base, name: '<b>Ana</b>' }).success, false)
  assert.equal(contactSchema.safeParse({ ...base, channel: 'javascript:alert(1)' }).success, false)
})
