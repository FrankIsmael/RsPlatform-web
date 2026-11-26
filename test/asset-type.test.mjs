// Tipos de propiedad del API (#113). Correr con: node --test test/asset-type.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import { toAsset, toSearchParams } from '../lib/api/inventory-remote.ts'
import { previewRemoteImport } from '../lib/api/ingestion.api.ts'
import { getRemoteListings } from '../lib/api/panel-remote.ts'
import { getRemoteDuplicateQueue } from '../lib/api/backoffice-remote.ts'
import { matchRequirement } from '../lib/requirements/match.ts'
import { parseSearchParams, toAssetFilters, typeLabel } from '../lib/utils/search-filters.ts'

const CASES = [['INDUSTRIAL', 'Nave o bodega'], ['COMMERCIAL', 'Local comercial']]
const UNKNOWN = ['RESIDENTIAL', 'INDUSTRIAL_WAREHOUSE', 'RETAIL', 'constructor', '', null, undefined, 7]

function fakeApi(data) {
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => ({ status: 200, statusText: 'OK', headers: {}, config, data })
  return client
}

test('el catálogo muestra el tipo real y un tipo desconocido queda por confirmar', () => {
  for (const [type, label] of CASES) {
    const asset = toAsset({ id: 'a1', type })
    assert.equal(asset.type, type)
    assert.equal(typeLabel(asset.type), label)
  }
  for (const type of UNKNOWN) {
    const asset = toAsset({ id: 'a1', type })
    assert.equal(asset.type, null)
    assert.equal(typeLabel(asset.type), 'Tipo por confirmar')
  }
})

test('un tipo desconocido no cuenta como coincidencia ni como incumplimiento', () => {
  const requirement = {
    id: 'r1', type: 'INDUSTRIAL', operation: null, zone: null, minAreaM2: null, maxAreaM2: null, budget: null,
    essentials: [], desirables: [],
  }
  const [match] = matchRequirement(requirement, [toAsset({ id: 'a1' })])
  assert.deepEqual(match.unknown.map((c) => c.key), ['TYPE'])
  assert.deepEqual([match.confirmed, match.unmet], [[], []])
  assert.deepEqual(matchRequirement(requirement, [toAsset({ id: 'a2', type: 'COMMERCIAL' })]), [])
})

test('el filtro por tipo envía el enum del API', () => {
  for (const [tipo, type] of [['industrial', 'INDUSTRIAL'], ['comercial', 'COMMERCIAL'], ['terreno', 'LAND'], ['oficina', 'OFFICE']]) {
    assert.equal(toSearchParams(toAssetFilters(parseSearchParams({ tipo })), 1).type, type)
  }
  assert.equal('type' in toSearchParams({ type: 'RETAIL' }, 1), false)
})

test('la vista previa de importación conserva las filas INDUSTRIAL y COMMERCIAL', async () => {
  const rows = CASES.map(([type], i) => ({ row: i + 2, status: 'OK', errors: [], data: { type, operation: 'RENT', title: `Fila ${type}`, built_m2: 900 } }))
  const preview = await previewRemoteImport(new File(['x'], 'inventario.csv'), fakeApi({ rows }))
  assert.deepEqual(preview.rows.map((r) => [r.data.type, r.data.title, r.data.areaM2]), [
    ['INDUSTRIAL', 'Fila INDUSTRIAL', 900],
    ['COMMERCIAL', 'Fila COMMERCIAL', 900],
  ])
})

test('el panel de broker y propietario conserva el tipo', async () => {
  const rows = CASES.map(([type], i) => ({ id: `l${i}`, asset: { id: `a${i}`, type } }))
  const listings = await getRemoteListings(fakeApi(rows))
  assert.deepEqual(listings.map((l) => typeLabel(l.asset.type)), CASES.map(([, label]) => label))
})

test('la cola de duplicados del operador conserva el tipo', async () => {
  const row = { id: 'd1', listing_a: { asset: { id: 'a1', type: 'INDUSTRIAL' } }, listing_b: { asset: { id: 'a2', type: 'COMMERCIAL' } } }
  const [dup] = await getRemoteDuplicateQueue(fakeApi({ data: [row] }))
  assert.deepEqual([dup.a.asset.type, dup.b.asset.type], ['INDUSTRIAL', 'COMMERCIAL'])
})
