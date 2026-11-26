// Cliente del API para requerimientos con API simulado (#8).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRemoteRequirement, toRequirementBody } from '../lib/api/requirements-remote.ts'
import { createRequirement, getMatches } from '../lib/requirements/requirements.ts'
import { defaultFormValues, toRequirementInput } from '../lib/requirements/requirement-form.ts'

const submission = (overrides = {}) =>
  toRequirementInput({
    ...defaultFormValues({ confidential: true }),
    type: 'INDUSTRIAL',
    zone: 'Lerma',
    minArea: '5000',
    consent: true,
    contactName: 'Ana',
    contactChannel: 'ana@example.com',
    ...overrides,
  })

function fakeClient(response = { id: 'req-9', status: 'DRAFT', edit_token: 'tok-1' }) {
  const calls = []
  return {
    calls,
    client: {
      post: async (url, body) => {
        calls.push({ method: 'POST', url, body })
        return { data: response }
      },
      patch: async (url, body, config) => {
        calls.push({ method: 'PATCH', url, body, headers: config?.headers })
        return { data: { id: response.id, status: 'CAPTURED' } }
      },
    },
  }
}

test('envía POST /requirements con consentimiento y confidencialidad', async () => {
  const { calls, client } = fakeClient()
  const req = await createRemoteRequirement(submission(), client)
  assert.equal(calls[0].method, 'POST')
  assert.equal(calls[0].url, '/requirements')
  assert.deepEqual(calls[0].body, { consent: true, confidential: true })
  assert.equal(req.id, 'req-9')
})

test('guarda los datos con PATCH, la llave de edición y estado CAPTURED', async () => {
  const { calls, client } = fakeClient()
  await createRemoteRequirement(submission(), client)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].method, 'PATCH')
  assert.equal(calls[1].url, '/requirements/req-9')
  assert.deepEqual(calls[1].headers, { 'x-requirement-token': 'tok-1' })
  assert.deepEqual(calls[1].body, {
    asset_type: 'INDUSTRIAL',
    zone: { label: 'Lerma' },
    min_m2: 5000,
    musts: [],
    nice_to_have: [],
    contact_channel: 'EMAIL',
    contact_value: 'ana@example.com',
    status: 'CAPTURED',
  })
})

test('el tipo, el plazo y el canal se adaptan al contrato del API', () => {
  const now = new Date('2026-11-25T10:00:00Z')
  const body = toRequirementBody(submission({ type: 'COMMERCIAL', timeline: 'En 1 a 3 meses', contactChannel: '55 1234 5678' }), now)
  assert.equal(body.asset_type, 'COMMERCIAL')
  assert.equal(body.needed_by, '2027-02-25')
  assert.equal(body.contact_channel, 'PHONE')
  assert.equal(body.contact_value, '55 1234 5678')
  for (const key of ['contact_name', 'confidential', 'consent']) assert.equal(key in body, false)
})

test('sin dato de contacto no viajan ni el canal ni el valor', () => {
  const body = toRequirementBody(submission({ contactChannel: '' }))
  for (const key of ['contact_channel', 'contact_value']) assert.equal(key in body, false)
})

test('si el alta no devuelve la llave no hay PATCH y falla', async () => {
  const { calls, client } = fakeClient({ id: 'req-9' })
  await assert.rejects(createRemoteRequirement(submission(), client))
  assert.equal(calls.length, 1)
})

test('si el PATCH falla, el envío falla', async () => {
  const { client } = fakeClient()
  client.patch = async () => {
    throw new Error('400')
  }
  await assert.rejects(createRemoteRequirement(submission(), client), /400/)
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

test('en modo api, tras crear se pueden pedir las coincidencias', async () => {
  const { createServer } = await import('node:http')
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json')
    if (req.url.startsWith('/requirements')) return res.end(JSON.stringify({ id: 'req-7', edit_token: 'tok-7' }))
    res.end(JSON.stringify({ items: [], total: 0, page: 1, limit: 20 }))
  })
  await new Promise((resolve) => server.listen(0, resolve))
  process.env.NEXT_PUBLIC_DATA_SOURCE = 'api'
  process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${server.address().port}`
  try {
    const req = await createRequirement(submission())
    assert.deepEqual(await getMatches(req.id), [])
  } finally {
    delete process.env.NEXT_PUBLIC_DATA_SOURCE
    server.closeAllConnections()
    server.close()
  }
})

function flakyPatchClient() {
  const calls = []
  let failNextPatch = true
  return {
    calls,
    client: {
      post: async (url, body) => {
        calls.push({ method: 'POST', url, body })
        return { data: { id: `req-${calls.length}`, status: 'DRAFT', edit_token: `tok-${calls.length}` } }
      },
      patch: async (url, body, config) => {
        calls.push({ method: 'PATCH', url, body, headers: config?.headers })
        if (failNextPatch) {
          failNextPatch = false
          throw new Error('red caída')
        }
        return { data: { status: 'CAPTURED' } }
      },
    },
  }
}

test('un reintento tras un PATCH fallido completa el mismo requerimiento sin otro POST', async () => {
  const { calls, client } = flakyPatchClient()
  const pending = { current: null }
  await assert.rejects(createRemoteRequirement(submission(), client, pending), /red caída/)
  const retried = await createRemoteRequirement(submission(), client, pending)
  assert.equal(calls.filter((c) => c.method === 'POST').length, 1)
  assert.equal(calls[2].url, '/requirements/req-1')
  assert.deepEqual(calls[2].headers, { 'x-requirement-token': 'tok-1' })
  assert.equal(retried.id, 'req-1')
  assert.equal(pending.current, null)
})

test('no reusa un alta pendiente si cambia la confidencialidad', async () => {
  const { calls, client } = flakyPatchClient()
  const pending = { current: null }
  await assert.rejects(createRemoteRequirement(submission({ confidential: true }), client, pending), /red caída/)
  await createRemoteRequirement(submission({ confidential: false }), client, pending)
  assert.equal(calls.filter((c) => c.method === 'POST').length, 2)
  assert.deepEqual(calls[2].body, { consent: true, confidential: false })
})

test('un alta nueva sin reintento no reusa el estado de otra llamada', async () => {
  const { calls, client } = fakeClient()
  await createRemoteRequirement(submission(), client)
  await createRemoteRequirement(submission(), client)
  assert.equal(calls.filter((c) => c.method === 'POST').length, 2)
})
