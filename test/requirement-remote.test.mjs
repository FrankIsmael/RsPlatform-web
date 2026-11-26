// Cliente del API para requerimientos con API simulado (#8).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRemoteRequirement, toRequirementBody } from '../lib/api/requirements-remote.ts'
import { createRequirement } from '../lib/requirements/requirements.ts'
import { defaultFormValues, toRequirementInput } from '../lib/requirements/requirement-form.ts'

const submission = (overrides = {}) =>
  toRequirementInput({
    ...defaultFormValues({ confidential: true }),
    type: 'INDUSTRIAL_WAREHOUSE',
    zone: 'Lerma',
    minArea: '5000',
    consent: true,
    contactName: 'Ana',
    contactChannel: 'ana@example.com',
    ...overrides,
  })

function fakeClient(response = { id: 'req-9', created_at: '2026-11-25T10:00:00Z' }) {
  const calls = []
  return {
    calls,
    client: {
      post: async (url, body) => {
        calls.push({ url, body })
        return { data: response }
      },
    },
  }
}

test('envía POST /requirements con consentimiento y confidencialidad', async () => {
  const { calls, client } = fakeClient()
  const req = await createRemoteRequirement(submission(), client)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/requirements')
  assert.equal(calls[0].body.consent, true)
  assert.equal(calls[0].body.confidential, true)
  assert.equal(calls[0].body.asset_type, 'INDUSTRIAL_WAREHOUSE')
  assert.deepEqual(calls[0].body.zone, { label: 'Lerma' })
  assert.equal(req.id, 'req-9')
  assert.equal(req.createdAt, '2026-11-25T10:00:00Z')
})

test('sin consentimiento no se llama al API', async () => {
  const { calls, client } = fakeClient()
  await assert.rejects(createRemoteRequirement(submission({ consent: false }), client))
  assert.equal(calls.length, 0)
})

test('los campos no respondidos se omiten del cuerpo', () => {
  const body = toRequirementBody(submission({ budget: '', timeline: '' }))
  assert.equal('budget_max' in body, false)
  assert.equal('needed_by' in body, false)
  assert.equal('max_m2' in body, false)
  assert.equal(body.min_m2, 5000)
})

test('sin NEXT_PUBLIC_DATA_SOURCE=api el requerimiento se guarda en memoria', async () => {
  delete process.env.NEXT_PUBLIC_DATA_SOURCE
  const req = await createRequirement(submission())
  assert.match(req.id, /^r-/)
  await assert.rejects(createRequirement(submission({ consent: false })), /consentimiento/)
})
