// Entradas de la demo (#43). Correr con: node --test test/demo-entries.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getMyListings, getPanelProfile } from '../lib/api/panel.api.ts'
import { getOpsQueue } from '../lib/api/backoffice.api.ts'
import { confirmAvailability, getConfirmationTarget, resetDemoStore } from '../lib/api/inventory.api.ts'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

const noFetch = async (fn) => {
  const real = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => { calls++; throw new Error('fetch no debe llamarse') }
  try { await fn() } finally { globalThis.fetch = real }
  assert.equal(calls, 0)
}

test('el panel solo enlaza publicaciones con token vigente, y la cola repite ese enlace', async () => {
  resetDemoStore()
  await noFetch(async () => {
    const profile = await getPanelProfile()
    const rows = await getMyListings()
    const open = rows.filter((r) => r.confirmationToken)
    assert.equal(open.length, 1)
    const token = open[0].confirmationToken
    assert.equal(open[0].listing.sourceId, profile.sourceId)
    assert.equal(open[0].listing.id, 'l-nave-cuautitlan-1')
    assert.equal((await getConfirmationTarget(token)).status, 'VALID')

    const queue = await getOpsQueue('CONFIRMATIONS')
    const same = queue.find((c) => c.confirmationToken === token)
    assert.ok(same, 'la cola de confirmaciones muestra el mismo enlace que el panel')
    assert.equal(same.listingId, open[0].listing.id)

    const linked = queue.filter((c) => c.confirmationToken)
    const statuses = await Promise.all(linked.map((c) => getConfirmationTarget(c.confirmationToken)))
    assert.ok(statuses.some((s) => s.status === 'EXPIRED'))
    assert.ok(statuses.some((s) => s.status === 'ALREADY_USED'))
  })
})

test('usar el enlace vigente lo saca del panel y la cola sigue pudiendo abrirlo', async () => {
  resetDemoStore()
  const token = (await getMyListings()).find((r) => r.confirmationToken).confirmationToken
  assert.equal((await confirmAvailability({ token, outcome: 'AVAILABLE' })).result, 'CONFIRMED')
  assert.equal((await getMyListings()).find((r) => r.listing.id === 'l-nave-cuautitlan-1').confirmationToken, null)
  assert.equal((await getConfirmationTarget(token)).status, 'ALREADY_USED')
  assert.ok((await getOpsQueue('CONFIRMATIONS')).some((c) => c.confirmationToken === token))
})

test('el inicio enlaza al panel y al backoffice sin pasar por login ni registro', () => {
  const navbar = read('../components/landing/navbar.tsx')
  const brokers = read('../components/landing/for-brokers.tsx')
  const footer = read('../components/landing/footer.tsx')
  for (const src of [navbar, brokers, footer]) {
    assert.match(src, /href: ['"]\/panel['"]|href="\/panel"/)
    assert.match(src, /href: ['"]\/backoffice['"]|href="\/backoffice"/)
  }
  assert.doesNotMatch(brokers, /\/register|\/login/)
  assert.match(read('../components/panel/my-listings.tsx'), /\/confirmar\/\$\{encodeURIComponent\(confirmationToken\)\}/)
  assert.match(read('../components/backoffice/ops-queue.tsx'), /queue === 'CONFIRMATIONS' && c\.confirmationToken/)
  assert.match(read('../components/backoffice/ops-queue.tsx'), /\/confirmar\/\$\{encodeURIComponent\(c\.confirmationToken\)\}/)
  assert.match(read('../components/features/confirm-availability.tsx'), /\/propiedad\/\$\{encodeURIComponent\(done\.listing\.assetId\)\}/)
  assert.doesNotMatch(read('../app/confirmar/[token]/page.tsx'), /\/login|\/register/)
  assert.doesNotMatch(read('../app/panel/page.tsx'), /\/login|redirect/)
  assert.doesNotMatch(read('../app/backoffice/page.tsx'), /\/login|redirect/)
})
