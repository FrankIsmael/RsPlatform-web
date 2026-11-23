// Ataques a las entradas de la demo (#43). Correr con: node --test test/revision-43.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getMyListings, getPanelProfile } from '../lib/api/panel.api.ts'
import { getOpsQueue } from '../lib/api/backoffice.api.ts'
import { OPS_QUEUES, listOpsQueue } from '../lib/api/backoffice-store.ts'
import { demoStore } from '../lib/api/demo-instance.ts'
import {
  confirmAvailability,
  getAsset,
  getConfirmationTarget,
  resetDemoStore,
} from '../lib/api/inventory.api.ts'
import {
  confirmationTokenFor,
  createDemoStore,
  inspectToken,
  openConfirmationToken,
} from '../lib/api/demo-store.ts'
import { availabilityText, formatDate, formatPrice, sortListings } from '../lib/utils/listing-format.ts'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

const hrefs = (src) =>
  [...src.matchAll(/href:\s*['"]([^'"]+)['"]|href=["']([^"']+)["']/g)].map((m) => m[1] || m[2])

const listingSnapshot = () =>
  demoStore().assets.flatMap((asset) =>
    asset.listings.map((listing) => [listing.id, listing.version, listing.status, listing.price, listing.confirmedAt]),
  )

const confirmHref = (token) => `/confirmar/${encodeURIComponent(token)}`

const propertyHref = (assetId) => `/propiedad/${encodeURIComponent(assetId)}`

async function withNoFetch(fn) {
  const real = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => {
    calls += 1
    throw new Error('fetch no debe llamarse')
  }
  try {
    return await fn()
  } finally {
    globalThis.fetch = real
    assert.equal(calls, 0)
  }
}

test('el inicio manda al panel y al backoffice sin pasar por login ni registro', () => {
  const home = read('../app/page.tsx')
  assert.match(home, /<Navbar\s*\/>/)
  assert.match(home, /<ForBrokers\s*\/>/)
  assert.match(home, /<Footer\s*\/>/)

  const screens = {
    menu: read('../components/landing/navbar.tsx'),
    brokers: read('../components/landing/for-brokers.tsx'),
    footer: read('../components/landing/footer.tsx'),
  }
  for (const [name, src] of Object.entries(screens)) {
    const links = hrefs(src).filter((href) => href.includes('panel') || href.includes('backoffice'))
    assert.deepEqual(links.filter((href) => href === '/panel').length, 1, name)
    assert.deepEqual(links.filter((href) => href === '/backoffice').length, 1, name)
    for (const href of links) {
      assert.ok(href === '/panel' || href === '/backoffice', `${name}: ${href}`)
      assert.doesNotMatch(href, /login|register/)
    }
    assert.doesNotMatch(src, /href=["']\/backoffice["'][^>]*\b(?:hidden|sr-only)\b/)
  }

  assert.match(screens.brokers, /Publicar inventario/)
  assert.match(screens.brokers, /Backoffice del operador/)
  assert.match(screens.menu, /Para brokers y propietarios/)
  assert.match(screens.menu, /label: 'Backoffice'/)

  for (const path of ['../app/panel/page.tsx', '../app/backoffice/page.tsx', '../app/confirmar/[token]/page.tsx']) {
    const src = read(path)
    assert.doesNotMatch(src, /redirect\s*\(|cookies\s*\(|\/login|\/register|next\/navigation/)
  }
  assert.match(read('../app/panel/page.tsx'), /BrokerPanel/)
  assert.match(read('../components/panel/broker-panel.tsx'), /<MyListings\s*\/>/)
  assert.match(read('../app/backoffice/page.tsx'), /BackofficeView/)
  assert.match(read('../components/backoffice/backoffice-view.tsx'), /<OpsQueueSection/)
  assert.match(read('../app/confirmar/[token]/page.tsx'), /<ConfirmAvailability/)
  assert.match(read('../components/features/confirm-availability.tsx'), /No necesitas cuenta/)
})

test('mis publicaciones solo enlazan un token vigente de esa misma publicación, sin red', async () => {
  resetDemoStore()
  await withNoFetch(async () => {
    const profile = await getPanelProfile()
    const rows = await getMyListings()
    const store = demoStore()
    assert.ok(rows.length >= 2)

    for (const row of rows) {
      assert.equal(row.listing.sourceId, profile.sourceId)
      assert.ok(row.confirmationToken === null || typeof row.confirmationToken === 'string')
      const valid = store.tokens.filter(
        (entry) => entry.listingId === row.listing.id && inspectToken(store, entry.token).status === 'VALID',
      )
      if (valid.length === 0) {
        assert.equal(row.confirmationToken, null, row.listing.id)
        continue
      }
      assert.equal(valid.length, 1, row.listing.id)
      assert.equal(row.confirmationToken, valid[0].token)
      const target = await getConfirmationTarget(row.confirmationToken)
      assert.equal(target.status, 'VALID')
      assert.equal(target.listing.id, row.listing.id)
      assert.equal(target.assetId, row.asset.id)
      const href = confirmHref(row.confirmationToken)
      assert.equal(href.split('/').length, 3)
      assert.equal(decodeURIComponent(href.slice('/confirmar/'.length)), row.confirmationToken)
      assert.equal((await getConfirmationTarget(row.confirmationToken)).status, 'VALID')
    }

    const open = rows.filter((row) => row.confirmationToken)
    assert.equal(open.length, 1)
    assert.equal(open[0].listing.id, 'l-nave-cuautitlan-1')
    assert.equal(
      (await getMyListings()).find((row) => row.listing.id === 'l-local-polanco-1').confirmationToken,
      null,
    )
  })
  const listingsUi = read('../components/panel/my-listings.tsx')
  assert.match(listingsUi, /useMyListings\(/)
  assert.match(
    listingsUi,
    /\{confirmationToken && \([\s\S]*href=\{`\/confirmar\/\$\{encodeURIComponent\(confirmationToken\)\}`\}/,
  )
  assert.doesNotMatch(listingsUi, /from ['"]@\/lib\/api\/demo-/)
})

test('la cola repite ese enlace y también abre el vencido y el ya usado, sin cambiar datos', async () => {
  resetDemoStore()
  await withNoFetch(async () => {
    const panelToken = (await getMyListings()).find((row) => row.confirmationToken).confirmationToken
    const before = listingSnapshot()
    const queue = await getOpsQueue('CONFIRMATIONS')
    const same = queue.find((item) => item.confirmationToken === panelToken)
    assert.ok(same)
    assert.equal(same.listingId, 'l-nave-cuautitlan-1')
    assert.equal(confirmHref(same.confirmationToken), confirmHref(panelToken))

    const statuses = []
    for (const item of queue) {
      assert.ok(Object.hasOwn(item, 'confirmationToken'))
      assert.ok(item.confirmationToken === null || typeof item.confirmationToken === 'string')
      if (!item.confirmationToken) continue
      const target = await getConfirmationTarget(item.confirmationToken)
      assert.notEqual(target.status, 'INVALID', item.id)
      assert.equal(target.listing.id, item.listingId)
      statuses.push(target.status)
      const href = confirmHref(item.confirmationToken)
      assert.equal(href.split('/').length, 3)
      assert.doesNotMatch(href, /login|register/)
      if (target.status !== 'VALID') {
        const result = await confirmAvailability({ token: item.confirmationToken, outcome: 'AVAILABLE' })
        assert.notEqual(result.result, 'CONFIRMED')
      }
    }
    assert.ok(statuses.includes('VALID'))
    assert.ok(statuses.includes('EXPIRED'))
    assert.ok(statuses.includes('ALREADY_USED'))
    assert.deepEqual(listingSnapshot(), before)

    for (const queueName of OPS_QUEUES) {
      for (const item of await getOpsQueue(queueName)) {
        if (!item.confirmationToken) continue
        const target = await getConfirmationTarget(item.confirmationToken)
        assert.equal(target.listing.id, item.listingId, `${queueName}:${item.id}`)
      }
    }
    assert.deepEqual(listingSnapshot(), before)
  })

  const queueUi = read('../components/backoffice/ops-queue.tsx')
  assert.match(queueUi, /queue === 'CONFIRMATIONS' && c\.confirmationToken && \(/)
  assert.match(queueUi, /href=\{`\/confirmar\/\$\{encodeURIComponent\(c\.confirmationToken\)\}`\}/)
  assert.doesNotMatch(queueUi, /href=\{`\/confirmar\/\$\{encodeURIComponent\(c\.confirmationToken\)\}`\}[^>]*\b(?:hidden|sr-only)\b/)
})

test('responder enlaza a la ficha de esa propiedad y un segundo intento no la pisa', async () => {
  const outcomes = ['AVAILABLE', 'UNAVAILABLE', 'PRICE_CHANGED']
  for (const outcome of outcomes) {
    resetDemoStore()
    await withNoFetch(async () => {
      const row = (await getMyListings()).find((item) => item.confirmationToken)
      const token = row.confirmationToken
      const siblingId = 'l-nave-cuautitlan-2'
      const siblingBefore = demoStore().assets.flatMap((asset) => asset.listings).find((listing) => listing.id === siblingId)
      const target = await getConfirmationTarget(token)
      const result = await confirmAvailability({ token, outcome })
      assert.equal(result.result, 'CONFIRMED')
      assert.equal(result.listing.id, row.listing.id)
      assert.equal(result.listing.assetId, row.asset.id)
      assert.equal(result.listing.assetId, target.assetId)
      assert.equal(result.listing.status, outcome)
      assert.equal(result.listing.version, row.listing.version + 1)
      assert.equal(result.listing.price, row.listing.price)
      assert.equal(result.listing.currency, row.listing.currency)
      assert.ok(result.listing.confirmedAt)

      const href = propertyHref(result.listing.assetId)
      assert.equal(href.split('/').length, 3)
      assert.equal(decodeURIComponent(href.slice('/propiedad/'.length)), row.asset.id)
      assert.doesNotMatch(href, /login|register/)

      const asset = await getAsset(result.listing.assetId)
      assert.ok(asset)
      assert.equal(asset.title, target.assetTitle)
      const listing = asset.listings.find((item) => item.id === row.listing.id)
      assert.equal(listing.status, outcome)
      assert.equal(listing.version, row.listing.version + 1)
      assert.equal(sortListings(asset.listings)[0].id, row.listing.id)
      assert.equal(formatPrice(listing), formatPrice(row.listing))
      assert.doesNotThrow(() => availabilityText(listing))
      assert.doesNotThrow(() => formatDate(listing.confirmedAt))

      const sibling = demoStore().assets.flatMap((item) => item.listings).find((item) => item.id === siblingId)
      assert.equal(sibling.version, siblingBefore.version)
      assert.equal(sibling.status, siblingBefore.status)
      assert.equal(sibling.price, siblingBefore.price)

      const again = await confirmAvailability({ token, outcome: outcome === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE' })
      assert.equal(again.result, 'ALREADY_USED')
      const after = await getAsset(row.asset.id)
      const kept = after.listings.find((item) => item.id === row.listing.id)
      assert.equal(kept.status, outcome)
      assert.equal(kept.version, row.listing.version + 1)
      assert.equal(kept.price, row.listing.price)
      assert.equal((await getMyListings()).find((item) => item.listing.id === row.listing.id).confirmationToken, null)
      assert.ok((await getOpsQueue('CONFIRMATIONS')).some((item) => item.confirmationToken === token))
    })
  }

  const screen = read('../components/features/confirm-availability.tsx')
  assert.match(screen, /Gracias, actualizamos la publicación/)
  assert.match(screen, /href=\{`\/propiedad\/\$\{encodeURIComponent\(done\.listing\.assetId\)\}`\}/)
})

test('entradas raras no tiran el proceso, no cambian publicaciones y no salen del sitio', async () => {
  resetDemoStore()
  const before = listingSnapshot()
  const weirdTokens = [
    '',
    ' ',
    '\n',
    '\0',
    'demo-panel ',
    'Demo-Panel',
    '../login',
    '/login',
    '//evil.test',
    'https://evil.test',
    'javascript:alert(1)',
    '<script>alert(1)</script>',
    '"><img src=x onerror=alert(1)>',
    "'; DROP TABLE listings;--",
    '%2e%2e%2flogin',
    'constructor',
    '__proto__',
    'ñ',
    '🏠',
    'a'.repeat(100_000),
  ]
  await withNoFetch(async () => {
    for (const token of weirdTokens) {
      const href = confirmHref(token)
      assert.equal(href.split('/').length, 3, token.slice(0, 40))
      assert.ok(href.startsWith('/confirmar/'))
      assert.ok(!href.startsWith('//'))
      assert.doesNotMatch(href, /[<>"\s]/)
      assert.equal(decodeURIComponent(href.slice('/confirmar/'.length)), token)
      const target = await getConfirmationTarget(token)
      assert.equal(target.status, 'INVALID')
      const result = await confirmAvailability({ token, outcome: 'AVAILABLE' })
      assert.equal(result.result, 'INVALID')
    }

    for (const outcome of ['', 'available', 'VERIFIED', 'constructor', '__proto__', 'A'.repeat(50_000), ' AVAILABLE']) {
      const result = await confirmAvailability({ token: 'demo-panel', outcome })
      assert.equal(result.result, 'INVALID')
    }
    assert.equal((await getConfirmationTarget('demo-panel')).status, 'VALID')

    await getConfirmationTarget(undefined)
    await getConfirmationTarget(null)
    await confirmAvailability({ token: undefined, outcome: 'AVAILABLE' })
    await confirmAvailability({ token: 'demo-panel', outcome: undefined })

    for (const queue of ['', ' ', 'confirmations', 'CONFIRMATION', '../CONFIRMATIONS', '__proto__', 'constructor', 'x'.repeat(10_000)]) {
      await assert.rejects(getOpsQueue(queue), /Cola no válida/)
    }
    await assert.rejects(getOpsQueue(null), /Cola no válida/)
    await assert.rejects(getOpsQueue({}), /Cola no válida/)

    const store = createDemoStore()
    assert.equal(confirmationTokenFor(store, null), null)
    assert.equal(confirmationTokenFor(store, ''), null)
    assert.equal(confirmationTokenFor(store, 'no-existe'), null)
    assert.equal(confirmationTokenFor(store, '__proto__'), null)
    assert.equal(confirmationTokenFor(store, 'constructor'), null)
    assert.equal(openConfirmationToken(store, ''), null)
    assert.equal(openConfirmationToken(store, 'l-oficina-santa-fe-1'), null)
    assert.equal(openConfirmationToken(store, 'l-local-polanco-1'), null)
    assert.equal(Object.prototype.confirmationToken, undefined)

    const nasty = '"><img src=x onerror=alert(1)>/../login'
    store.tokens.push({
      token: nasty,
      listingId: 'l-nave-toluca-1',
      expiresAt: '2099-01-01T00:00:00.000Z',
      used: false,
    })
    const found = listOpsQueue(store, 'CONFIRMATIONS').find((item) => item.listingId === 'l-nave-toluca-1')
    assert.equal(found.confirmationToken, nasty)
    const href = confirmHref(found.confirmationToken)
    assert.equal(href.split('/').length, 3)
    assert.doesNotMatch(href, /[<>"']/)
    assert.equal(inspectToken(store, decodeURIComponent(href.slice('/confirmar/'.length))).status, 'VALID')
    assert.equal(inspectToken(store, decodeURIComponent(href.slice('/confirmar/'.length))).listing.id, 'l-nave-toluca-1')

    store.tokens.push({
      token: 'fecha-rota',
      listingId: 'l-nave-tepotzotlan-1',
      expiresAt: 'ayer',
      used: false,
    })
    assert.equal(openConfirmationToken(store, 'l-nave-tepotzotlan-1'), null)
    assert.equal(inspectToken(store, 'fecha-rota').status, 'EXPIRED')

    const now = new Date('2026-06-01T00:00:00.000Z')
    store.tokens.push({
      token: 'en-el-borde',
      listingId: 'l-terreno-queretaro-1',
      expiresAt: now.toISOString(),
      used: false,
    })
    assert.equal(openConfirmationToken(store, 'l-terreno-queretaro-1', now), null)
    store.tokens.at(-1).expiresAt = new Date(now.getTime() + 1).toISOString()
    assert.equal(openConfirmationToken(store, 'l-terreno-queretaro-1', now), 'en-el-borde')

    store.opsCases = []
    assert.deepEqual(listOpsQueue(store, 'CONFIRMATIONS'), [])
    store.tokens = []
    assert.equal(confirmationTokenFor(store, 'l-nave-cuautitlan-1'), null)
  })
  assert.deepEqual(listingSnapshot(), before)
})

test('copiar la cola o el panel no deja escribir encima del store', async () => {
  resetDemoStore()
  const rows = await getMyListings()
  const row = rows.find((item) => item.confirmationToken)
  row.confirmationToken = 'hacked'
  row.listing.status = 'UNAVAILABLE'
  row.listing.version = 99
  const again = (await getMyListings()).find((item) => item.listing.id === row.listing.id)
  assert.equal(again.confirmationToken, 'demo-panel')
  assert.notEqual(again.listing.status, 'UNAVAILABLE')
  assert.notEqual(again.listing.version, 99)

  const queue = await getOpsQueue('CONFIRMATIONS')
  queue[0].status = 'HACKED'
  queue[0].confirmationToken = 'hacked'
  queue.push({ id: 'inventado' })
  const fresh = await getOpsQueue('CONFIRMATIONS')
  assert.ok(fresh.every((item) => item.status !== 'HACKED'))
  assert.ok(fresh.every((item) => item.confirmationToken !== 'hacked'))
  assert.ok(fresh.every((item) => item.id !== 'inventado'))

  const store = createDemoStore()
  const listed = listOpsQueue(store, 'CONFIRMATIONS')
  listed[0].title = 'hack'
  listed[0].status = 'HACKED'
  assert.notEqual(listOpsQueue(store, 'CONFIRMATIONS')[0].title, 'hack')
  assert.equal(store.opsCases.find((item) => item.id === listed[0].id).status, 'PENDING')
})
