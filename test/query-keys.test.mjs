// Query keys centralizadas y cliente HTTP de servidor (#99). Correr con: node --test test/query-keys.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { assetKeys, backofficeKeys, normalizeFilters, panelKeys } from '../lib/query-keys.ts'
import { ApiError, createHttp, createServerHttp, resolveServerApiBaseUrl } from '../lib/api/http.ts'
import { getAsset, getAssets, getCorridors, getSources } from '../lib/api/inventory.api.ts'

test('filtros equivalentes producen la misma key', () => {
  const a = assetKeys.list({ type: 'INDUSTRIAL', corridor: ' Apodaca ', minAreaM2: 1000 })
  const b = assetKeys.list({ minAreaM2: 1000, zone: '', operation: undefined, corridor: 'Apodaca', type: 'INDUSTRIAL' })
  assert.equal(JSON.stringify(a), JSON.stringify(b))
  assert.notEqual(JSON.stringify(a), JSON.stringify(assetKeys.list({ type: 'LAND' })))
  assert.deepEqual(normalizeFilters(), {})
})

test('las keys cuelgan de su raíz para invalidar por prefijo', () => {
  assert.deepEqual(assetKeys.detail('x').slice(0, 1), assetKeys.all)
  assert.deepEqual(assetKeys.list({}).slice(0, 2), assetKeys.lists())
  assert.deepEqual(panelKeys.listings().slice(0, 1), panelKeys.all)
  assert.deepEqual(backofficeKeys.publicationsPage(5).slice(0, 2), backofficeKeys.publications())
})

test('ningún queryKey escrito a mano en lib/hooks ni lib/auth', () => {
  for (const dir of ['lib/hooks', 'lib/auth']) {
    for (const f of readdirSync(new URL(`../${dir}`, import.meta.url))) {
      const src = readFileSync(new URL(`../${dir}/${f}`, import.meta.url), 'utf8')
      assert.doesNotMatch(src, /queryKey:\s*\[/, `${dir}/${f}`)
      assert.doesNotMatch(src, /SESSION_KEY\s*=\s*\[/, `${dir}/${f}`)
    }
  }
})

test('resolución de la URL: API_INTERNAL_URL gana, si no NEXT_PUBLIC_API_URL', () => {
  assert.equal(resolveServerApiBaseUrl('http://api:3001/', 'https://pub.example'), 'http://api:3001')
  assert.equal(resolveServerApiBaseUrl(undefined, 'https://pub.example/'), 'https://pub.example')
  assert.equal(resolveServerApiBaseUrl('  ', 'https://pub.example'), 'https://pub.example')
  assert.throws(() => resolveServerApiBaseUrl(undefined, undefined), /NEXT_PUBLIC_API_URL/)
})

test('el cliente de servidor no usa credenciales y el del navegador sí', () => {
  assert.equal(createServerHttp('http://api:3001').defaults.withCredentials, false)
  assert.equal(createHttp('http://api:3001').defaults.withCredentials, true)
})

test('http-server.ts lleva la guarda server-only', () => {
  const src = readFileSync(new URL('../lib/api/http-server.ts', import.meta.url), 'utf8')
  assert.match(src, /^import 'server-only'/m)
})

function fake(respond) {
  const calls = []
  const client = createServerHttp('http://api:3001')
  client.defaults.adapter = async (config) => {
    calls.push(config)
    const { status = 200, data } = respond(config)
    const response = { status, statusText: '', headers: {}, config, data }
    if (status >= 400) throw Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response, config })
    return response
  }
  return { client, calls }
}

test('las funciones públicas de lib/api aceptan el cliente de servidor', async () => {
  const row = { id: 'a1', type: 'INDUSTRIAL', title: 'Nave', corridor: 'Apodaca', city: 'Apodaca', state: 'NL' }
  const { client, calls } = fake((c) => ({ data: c.url === '/assets' ? { data: [row], meta: { total_pages: 1 } } : row }))
  assert.equal((await getAssets({}, client)).length, 1)
  assert.equal((await getAsset('a1', client))?.id, 'a1')
  assert.deepEqual(await getCorridors(client), ['Apodaca'])
  assert.deepEqual(await getSources(), [])
  assert.ok(calls.every((c) => c.baseURL === 'http://api:3001' && c.withCredentials === false))
})

test('los errores del cliente de servidor pasan por toApiError', async () => {
  const { client } = fake(() => ({ status: 500, data: { stack: 'secreto' } }))
  await assert.rejects(client.get('/assets'), (e) => e instanceof ApiError && e.status === 500 && !e.message.includes('secreto'))
  await assert.rejects(getAssets({}, client), (e) => e instanceof ApiError)
})
