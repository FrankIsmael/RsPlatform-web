import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildPropertyMetadata, buildWhatsappShareUrl, describeProperty, siteOriginFrom, DEFAULT_OG_IMAGE } from '../lib/utils/property-share.ts'

const ASSET = {
  id: 'a1', type: 'INDUSTRIAL_WAREHOUSE', title: 'Nave en Apodaca', zone: 'Apodaca, Nuevo León', corridor: '',
  areaM2: 4200, attributes: [], photoUrl: null,
  listings: [{ id: 'l1', operation: 'RENT', price: 95000, currency: 'MXN', sourceId: 's', status: 'UNCONFIRMED', updatedAt: '2026-11-01T00:00:00Z', version: 1, confirmedAt: null, confirmedBy: null, assetId: 'a1' }],
}

test('el mensaje de WhatsApp codifica acentos, & y # dentro del texto y la liga', () => {
  const url = buildWhatsappShareUrl('Nave & andén #3 en Güémez', 'https://ejemplo.mx/propiedad/a1?x=1&y=2')
  assert.ok(url.startsWith('https://wa.me/?text='))
  const text = new URL(url).searchParams.get('text')
  assert.equal(text, 'Nave & andén #3 en Güémez https://ejemplo.mx/propiedad/a1?x=1&y=2')
})

test('la descripción usa tipo, zona, m² y precio; y «Por confirmar» cuando faltan', () => {
  assert.equal(describeProperty(ASSET), 'Nave o bodega · Apodaca, Nuevo León · 4,200 m² · $ 95,000 MXN al mes')
  const sinDatos = { ...ASSET, areaM2: null, listings: [{ ...ASSET.listings[0], price: null }] }
  assert.equal(describeProperty(sinDatos), 'Nave o bodega · Apodaca, Nuevo León · Por confirmar · Por confirmar')
})

test('la metadata trae título, descripción y openGraph con la imagen genérica sin foto con licencia', () => {
  const meta = buildPropertyMetadata(ASSET, 'https://ejemplo.mx')
  assert.equal(meta.title, 'Nave en Apodaca')
  assert.equal(meta.description, describeProperty(ASSET))
  assert.equal(meta.openGraph.title, 'Nave en Apodaca')
  assert.deepEqual(meta.openGraph.images, [{ url: DEFAULT_OG_IMAGE, alt: 'Nave en Apodaca' }])
  assert.equal(meta.metadataBase.origin, 'https://ejemplo.mx')
})

test('con foto con licencia la imagen OG es esa foto', () => {
  const meta = buildPropertyMetadata({ ...ASSET, photoUrl: 'https://cdn.ejemplo.mx/foto.jpg' }, 'https://ejemplo.mx')
  assert.deepEqual(meta.openGraph.images, [{ url: 'https://cdn.ejemplo.mx/foto.jpg', alt: 'Nave en Apodaca' }])
})

test('el origen sale de los encabezados de la petición y tiene respaldo local', () => {
  assert.equal(siteOriginFrom('rsplatform.mx', 'https'), 'https://rsplatform.mx')
  assert.equal(siteOriginFrom('rsplatform.mx', null), 'https://rsplatform.mx')
  assert.equal(siteOriginFrom(null, null), 'http://localhost:3000')
  assert.equal(siteOriginFrom('localhost:3000', null), 'http://localhost:3000')
  assert.equal(siteOriginFrom('evil.example/path', 'https'), 'http://localhost:3000')
  assert.equal(siteOriginFrom('rsplatform.mx', 'javascript'), 'https://rsplatform.mx')
  assert.equal(siteOriginFrom('rsplatform.mx:99999', 'https'), 'http://localhost:3000')
  assert.equal(siteOriginFrom('a.1', 'https'), 'http://localhost:3000')
  assert.equal(siteOriginFrom('1.2.3.4.5', 'https'), 'http://localhost:3000')
})
