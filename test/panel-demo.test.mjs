// Panel demo de broker y propietario (#30). Correr con: node --test test/panel-demo.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  getPanelProfile, getMyListings, confirmMyListing, getAssignedLeads, updateLeadStage,
  getSampleImportCsv, previewImport, confirmImport,
} from '../lib/api/panel.api.ts'
import { getAssets, resetDemoStore } from '../lib/api/inventory.api.ts'
import { parseCsv } from '../lib/utils/csv.ts'

const noFetch = async (fn) => {
  const real = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => { calls++; throw new Error('fetch no debe llamarse') }
  try { await fn() } finally { globalThis.fetch = real }
  assert.equal(calls, 0)
}

test('el perfil de ejemplo tiene nombre y rol de broker o propietario', async () => {
  const p = await getPanelProfile()
  assert.ok(p.name)
  assert.ok(['BROKER', 'OWNER'].includes(p.role))
})

test('mis publicaciones solo traen las de la fuente del perfil, con estado, fecha y fuente', async () => {
  resetDemoStore()
  const p = await getPanelProfile()
  const rows = await getMyListings()
  assert.ok(rows.length >= 2)
  for (const r of rows) {
    assert.equal(r.listing.sourceId, p.sourceId)
    assert.ok(r.listing.status && r.listing.updatedAt && r.sourceName)
  }
})

test('confirmar actualiza estado, fecha y versión en el store y lo ve getAssets', async () => {
  resetDemoStore()
  const [row] = await getMyListings()
  const before = row.listing
  const updated = await confirmMyListing(before.id, 'UNAVAILABLE')
  assert.equal(updated.listing.status, 'UNAVAILABLE')
  assert.equal(updated.listing.version, before.version + 1)
  assert.ok(updated.listing.confirmedAt > before.updatedAt)
  const again = (await getMyListings()).find((r) => r.listing.id === before.id)
  assert.equal(again.listing.status, 'UNAVAILABLE')
  assert.equal(again.listing.updatedAt, updated.listing.updatedAt)
  const pub = (await getAssets()).flatMap((a) => a.listings).find((l) => l.id === before.id)
  assert.equal(pub.status, 'UNAVAILABLE')
})

test('no se puede confirmar una publicación ajena ni con un resultado inventado', async () => {
  resetDemoStore()
  await assert.rejects(confirmMyListing('l-terreno-queretaro-1', 'AVAILABLE'), /no es tuya/)
  const [row] = await getMyListings()
  await assert.rejects(confirmMyListing(row.listing.id, 'VERIFIED'), /no válido/)
})

test('los leads asignados traen origen, propiedad y etapa; cambiar la etapa queda guardado', async () => {
  resetDemoStore()
  const leads = await getAssignedLeads()
  assert.ok(leads.length >= 2)
  assert.ok(!leads.some((l) => l.id === 'lead-4'), 'un lead de otra fuente no se muestra')
  for (const l of leads) assert.ok(l.origin && l.assetTitle && l.stage)
  await updateLeadStage(leads[0].id, 'NEGOTIATION')
  assert.equal((await getAssignedLeads()).find((l) => l.id === leads[0].id).stage, 'NEGOTIATION')
  await assert.rejects(updateLeadStage(leads[0].id, 'BORRADO'), /no válida/)
  await assert.rejects(updateLeadStage('lead-4', 'WON'), /no encontrado/)
})

test('la vista previa del CSV de ejemplo separa válidas, errores por fila y residencial, sin publicar', async () => {
  resetDemoStore()
  const before = (await getAssets()).length
  const preview = await previewImport(await getSampleImportCsv())
  assert.ok(preview.validCount >= 2)
  assert.ok(preview.errorCount >= 2)
  assert.equal(preview.discardedCount, 1)
  for (const r of preview.rows.filter((x) => x.status === 'ERROR')) assert.ok(r.errors.length > 0 && r.line > 1)
  const casa = preview.rows.find((r) => r.status === 'DISCARDED')
  assert.match(casa.raw, /residencial/)
  assert.equal((await getAssets()).length, before, 'la vista previa no publica nada')
})

test('confirmar la carga publica solo las válidas, como sin confirmar', async () => {
  resetDemoStore()
  const csv = await getSampleImportCsv()
  const before = (await getAssets()).length
  const preview = await previewImport(csv)
  const result = await confirmImport(csv)
  assert.equal(result.published, preview.validCount)
  const after = await getAssets()
  assert.equal(after.length, before + preview.validCount)
  const imported = after.filter((a) => result.assetIds.includes(a.id))
  assert.ok(imported.every((a) => a.listings[0].status === 'UNCONFIRMED'))
  assert.ok(!imported.some((a) => /Satélite/.test(a.title)), 'residencial no se publica')
  assert.ok(imported.some((a) => a.title === 'Oficina en Insurgentes, piso 4'), 'respeta comas entre comillas')
  const mine = await getMyListings()
  assert.ok(result.assetIds.every((id) => mine.some((r) => r.asset.id === id)))
})

test('CSV mal formado: encabezado incorrecto, vacío o enorme se rechaza sin publicar', async () => {
  resetDemoStore()
  await assert.rejects(previewImport(''), /vacío/)
  await assert.rejects(previewImport('a,b,c\n1,2,3'), /encabezado/)
  await assert.rejects(previewImport('titulo,tipo,operacion,zona,corredor,m2,precio,moneda'), /no trae filas/)
  await assert.rejects(previewImport('x'.repeat(300_000)), /KB/)
  await assert.rejects(confirmImport('a,b\n1,2'), /encabezado/)
})

test('parseCsv maneja comillas, comillas escapadas, CRLF y BOM', () => {
  const rows = parseCsv('﻿a,b\r\n"x, y","di ""hola"""\r\n')
  assert.deepEqual(rows.map((r) => r.fields), [['a', 'b'], ['x, y', 'di "hola"']])
  assert.equal(rows[1].line, 2)
})

test('todo el panel funciona sin red', async () => {
  resetDemoStore()
  await noFetch(async () => {
    await getPanelProfile(); await getMyListings(); await getAssignedLeads()
    const [row] = await getMyListings()
    await confirmMyListing(row.listing.id, 'AVAILABLE')
    const [lead] = await getAssignedLeads()
    await updateLeadStage(lead.id, 'CONTACTED')
    const csv = await getSampleImportCsv()
    await previewImport(csv); await confirmImport(csv)
  })
})

test('tipo u operación con nombres heredados de Object son errores, no válidas', async () => {
  const csv = 'titulo,tipo,operacion,zona,corredor,m2,precio,moneda\nA,constructor,renta,Z,C,10,10,MXN\nB,nave,toString,Z,C,10,10,MXN\nC,__proto__,venta,Z,C,10,10,MXN'
  const p = await previewImport(csv)
  assert.equal(p.validCount, 0)
  assert.equal(p.errorCount, 3)
})
