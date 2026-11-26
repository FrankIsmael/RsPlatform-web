import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHttp } from '../lib/api/http.ts'
import { createRemoteErrorReport, toErrorReportBody } from '../lib/api/inventory-remote.ts'
import { errorReportSchema } from '../lib/utils/forms.ts'
import { isReportCoolingDown, markReportSent, readLastReportAt, REPORT_COOLDOWN_MS } from '../lib/utils/report-cooldown.ts'

const ASSET = 'a0000000-0000-4000-8000-000000000001'
const LISTING = 'b0000000-0000-4000-8000-000000000002'
const base = { reason: 'WRONG_PRICE', listingId: LISTING, message: 'El precio ya no es ese', reporterContact: '' }

function fakeApi(respond) {
  const calls = []
  const client = createHttp('http://localhost:3001')
  client.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, body: config.data ? JSON.parse(config.data) : undefined })
    const { status = 201, data } = respond(config)
    return { status, statusText: '', headers: {}, config, data }
  }
  return { client, calls }
}

test('el formulario rechaza mensaje vacío, HTML, saltos de control y más de 1000 caracteres', () => {
  assert.equal(errorReportSchema.safeParse(base).success, true)
  assert.equal(errorReportSchema.safeParse({ ...base, message: '   ' }).success, false)
  assert.equal(errorReportSchema.safeParse({ ...base, message: '<b>Precio</b> malo' }).success, false)
  assert.equal(errorReportSchema.safeParse({ ...base, message: 'Precio\u0007 malo' }).success, false)
  assert.equal(errorReportSchema.safeParse({ ...base, message: 'A'.repeat(1001) }).success, false)
  assert.equal(errorReportSchema.safeParse({ ...base, reason: 'OTRO' }).success, false)
})

test('el correo de contacto es opcional pero, si se escribe, debe ser válido', () => {
  assert.equal(errorReportSchema.safeParse({ ...base, reporterContact: '' }).success, true)
  assert.equal(errorReportSchema.safeParse({ ...base, reporterContact: 'ana@ejemplo.mx' }).success, true)
  assert.equal(errorReportSchema.safeParse({ ...base, reporterContact: 'no-es-correo' }).success, false)
})

test('el cuerpo del reporte compacta saltos de línea y omite campos vacíos', () => {
  assert.deepEqual(toErrorReportBody({ reason: 'OTHER', message: 'Línea uno\n\nlínea   dos', listingId: LISTING }), {
    reason: 'OTHER', message: 'Línea uno línea dos', listing_id: LISTING,
  })
  assert.deepEqual(toErrorReportBody({ reason: 'UNAVAILABLE', message: 'Ya se rentó' }), { reason: 'UNAVAILABLE', message: 'Ya se rentó' })
})

test('el reporte se envía al endpoint de la propiedad y devuelve su id', async () => {
  const { client, calls } = fakeApi(() => ({ data: { id: 'r1', status: 'OPEN', created_at: '2026-11-25T10:00:00Z' } }))
  const result = await createRemoteErrorReport(ASSET, { reason: 'DUPLICATE', message: 'Misma nave que otra fuente', reporterContact: 'ana@ejemplo.mx' }, client)
  assert.deepEqual(result, { id: 'r1' })
  assert.equal(calls[0].method, 'post')
  assert.equal(calls[0].url, `/assets/${ASSET}/error-reports`)
  assert.deepEqual(calls[0].body, { reason: 'DUPLICATE', message: 'Misma nave que otra fuente', reporter_contact: 'ana@ejemplo.mx' })
})

test('el cooldown bloquea reenvíos del mismo navegador por la misma propiedad', () => {
  const store = new Map()
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  const now = Date.parse('2026-11-25T10:00:00Z')
  assert.equal(isReportCoolingDown(readLastReportAt(storage, ASSET), now), false)
  markReportSent(storage, ASSET, now)
  assert.equal(readLastReportAt(storage, ASSET), now)
  assert.equal(isReportCoolingDown(readLastReportAt(storage, ASSET), now + 60_000), true)
  assert.equal(isReportCoolingDown(readLastReportAt(storage, ASSET), now + REPORT_COOLDOWN_MS), false)
  assert.equal(readLastReportAt(storage, 'otra'), null)
})
