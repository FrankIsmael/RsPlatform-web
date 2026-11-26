// Cuenta: requerimientos del usuario y coincidencias explicadas (#11).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { listMyRemoteRequirements, fromRequirementView } from '../lib/api/requirements-remote.ts'
import { matchSummary } from '../lib/requirements/requirement-form.ts'
import { matchRequirement, matchVerdict } from '../lib/requirements/match.ts'

const root = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8')

const criterion = (key, label) => ({ key, label })

test('«Cumple X de Y» nunca muestra 0 de 0', () => {
  assert.equal(matchSummary(2, 3), 'Cumple 2 de 3 criterios obligatorios')
  assert.equal(matchSummary(0, 0), 'Sin criterios obligatorios para comparar')
})

test('el veredicto explica por qué: no cumple, por confirmar o cumple', () => {
  const base = { requirementId: 'r', assetId: 'a', listingId: null, totalRequired: 3 }
  const unmet = matchVerdict({ ...base, confirmed: [], unknown: [], unmet: [criterion('ZONE', 'Zona')] })
  assert.deepEqual(unmet, { label: 'No cumple', reason: 'No cumple: Zona' })
  const unknown = matchVerdict({ ...base, confirmed: [criterion('TYPE', 'Tipo de propiedad')], unknown: [criterion('AREA', 'Superficie')], unmet: [] })
  assert.deepEqual(unknown, { label: 'Por confirmar', reason: 'Falta confirmar: Superficie' })
  const all = matchVerdict({ ...base, confirmed: [criterion('TYPE', 'Tipo de propiedad')], unknown: [], unmet: [] })
  assert.equal(all.label, 'Cumple')
})

test('los componentes de coincidencias no muestran porcentajes', () => {
  for (const file of ['components/requirement/match-results.tsx', 'components/account/account-view.tsx']) {
    assert.equal(/%/.test(root(file)), false, `${file} contiene un porcentaje`)
  }
})

test('la página de cuenta no se indexa', () => {
  assert.match(root('app/cuenta/page.tsx'), /robots:\s*\{\s*index:\s*false/)
})

test('fromRequirementView convierte el registro del API', () => {
  const row = fromRequirementView({
    id: 'req-1',
    status: 'MATCHED',
    asset_type: 'INDUSTRIAL',
    operation: 'RENT',
    zone: { label: 'Lerma' },
    min_m2: 5000,
    max_m2: null,
    budget_max: 90000,
    musts: ['CLEAR_HEIGHT_M', 'INVENTADO'],
    nice_to_have: null,
    created_at: '2026-11-01T10:00:00.000Z',
  })
  assert.deepEqual(row, {
    id: 'req-1',
    status: 'MATCHED',
    type: 'INDUSTRIAL',
    operation: 'RENT',
    zone: 'Lerma',
    minAreaM2: 5000,
    maxAreaM2: null,
    budget: 90000,
    essentials: ['CLEAR_HEIGHT_M'],
    desirables: [],
    createdAt: '2026-11-01T10:00:00.000Z',
  })
})

test('listMyRemoteRequirements sigue el cursor hasta la última página', async () => {
  const calls = []
  const pages = [
    { items: [{ id: 'req-1', status: 'DRAFT' }], next_cursor: 'c2' },
    { items: [{ id: 'req-2', status: 'CLOSED' }], next_cursor: null },
  ]
  const client = {
    get: async (url, config) => {
      calls.push({ url, params: config?.params })
      return { data: pages[calls.length - 1] }
    },
  }
  const list = await listMyRemoteRequirements(client)
  assert.deepEqual(list.map((r) => r.id), ['req-1', 'req-2'])
  assert.deepEqual(calls.map((c) => c.url), ['/me/requirements', '/me/requirements'])
  assert.deepEqual(calls[1].params, { cursor: 'c2' })
})

test('listMyRemoteRequirements corta con error si el cursor no termina', async () => {
  let calls = 0
  const client = {
    get: async () => {
      calls += 1
      return { data: { items: [], next_cursor: 'loop' } }
    },
  }
  await assert.rejects(listMyRemoteRequirements(client), /demasiadas páginas/)
  assert.equal(calls, 50)
})

test('un andén en 0 no cumple un criterio esencial: queda por confirmar', () => {
  const req = { id: 'r', type: null, operation: null, zone: null, minAreaM2: null, maxAreaM2: null, budget: null, essentials: ['LOADING_DOCKS'] }
  const asset = {
    id: 'a',
    type: 'INDUSTRIAL',
    zone: 'Zona',
    corridor: null,
    listings: [],
    attributes: [{ key: 'LOADING_DOCKS', label: 'Andenes', state: 'PROVIDED', value: 0 }],
  }
  const [match] = matchRequirement(req, [asset])
  assert.deepEqual(match.confirmed, [])
  assert.deepEqual(match.unknown, [{ key: 'LOADING_DOCKS', label: 'Andenes' }])
  assert.equal(matchVerdict(match).label, 'Por confirmar')
})

test('un andén en "0" como texto tampoco cumple un criterio esencial', () => {
  const req = { id: 'r', type: null, operation: null, zone: null, minAreaM2: null, maxAreaM2: null, budget: null, essentials: ['LOADING_DOCKS'] }
  for (const value of ['0', '0.0']) {
    const asset = { id: 'a', type: 'INDUSTRIAL', zone: 'Zona', corridor: null, listings: [], attributes: [{ key: 'LOADING_DOCKS', label: 'Andenes', state: 'PROVIDED', value }] }
    const [match] = matchRequirement(req, [asset])
    assert.deepEqual(match.confirmed, [], value)
    assert.equal(match.unknown.length, 1, value)
  }
})

test('la cuenta pasa cada requerimiento a sus coincidencias para no volver a pedir la lista', () => {
  assert.match(root('components/account/account-view.tsx'), /<MatchResults requirementId=\{req\.id\} requirement=\{req\} \/>/)
  assert.match(root('lib/requirements/requirements.ts'), /known \?\? \(await findRequirement\(requirementId\)\)/)
})
