import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildPropertyJsonLd, serializeJsonLd } from '../lib/utils/property-jsonld.ts'

const ASSET = {
  id: 'a1', type: 'INDUSTRIAL', title: 'Nave en Apodaca', zone: 'Apodaca, Nuevo León', corridor: 'Norte',
  areaM2: 4200, attributes: [], photoUrl: null,
  listings: [{ id: 'l1', operation: 'RENT', price: 95000, currency: 'MXN', sourceId: 's', status: 'UNCONFIRMED', updatedAt: '2026-11-01T00:00:00Z', version: 1, confirmedAt: null, confirmedBy: null, assetId: 'a1' }],
}
const URL_ = 'https://ejemplo.mx/propiedad/a1'

const hasNull = (v) => v === null || v === '' || (typeof v === 'object' && Object.values(v).some(hasNull))

test('arma RealEstateListing con Place y Offer', () => {
  const ld = buildPropertyJsonLd(ASSET, URL_)
  assert.equal(ld['@type'], 'RealEstateListing')
  assert.equal(ld.name, 'Nave en Apodaca')
  assert.equal(ld.url, URL_)
  assert.deepEqual(ld.contentLocation, { '@type': 'Place', name: 'Apodaca, Nuevo León, Norte' })
  assert.deepEqual(ld.offers, { '@type': 'Offer', price: 95000, priceCurrency: 'MXN' })
})

test('sin foto, sin precio, sin moneda ni corredor no hay campos nulos', () => {
  const sin = { ...ASSET, corridor: '', areaM2: null, listings: [{ ...ASSET.listings[0], price: null, currency: null }] }
  const ld = buildPropertyJsonLd(sin, URL_)
  assert.equal('image' in ld, false)
  assert.equal('offers' in ld, false)
  assert.deepEqual(ld.contentLocation, { '@type': 'Place', name: 'Apodaca, Nuevo León' })
  assert.equal(hasNull(ld), false)
})

test('sin publicaciones omite oferta y fecha', () => {
  const ld = buildPropertyJsonLd({ ...ASSET, listings: [] }, URL_)
  assert.equal('offers' in ld, false)
  assert.equal('datePosted' in ld, false)
  assert.equal(hasNull(ld), false)
})

test('serializa escapando </script> y separadores de línea', () => {
  const ld = buildPropertyJsonLd({ ...ASSET, title: 'Nave </script><script>alert(1)</script>\u2028' }, URL_)
  const out = serializeJsonLd(ld)
  assert.equal(out.includes('</script>'), false)
  assert.equal(out.includes('<'), false)
  assert.equal(out.includes('\u2028'), false)
  assert.equal(JSON.parse(out).name, 'Nave </script><script>alert(1)</script>\u2028')
})
