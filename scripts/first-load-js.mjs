// Mide el JS de primera carga de una ruta tras `pnpm build`: node scripts/first-load-js.mjs "/confirmar/[token]"
// Cuenta los chunks propios de la ruta y del layout raíz; el runtime de React/Next (rootMainFiles) se muestra aparte.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const route = process.argv[2] ?? '/confirmar/[token]'
const manifest = readFileSync(`.next/server/app${route}/page_client-reference-manifest.js`, 'utf8')
const entry = JSON.parse(manifest.match(/"entryJSFiles":(\{.*?\}\})/s)[1].replace(/\}\}$/, '}'))
const build = JSON.parse(readFileSync('.next/build-manifest.json', 'utf8'))

const size = (files) => files.reduce((acc, f) => {
  const data = readFileSync(`.next/${f}`)
  return { raw: acc.raw + data.length, gzip: acc.gzip + gzipSync(data).length }
}, { raw: 0, gzip: 0 })
const kb = (n) => (n / 1000).toFixed(1)

const own = [...new Set(Object.entries(entry).filter(([k]) => k.includes(route.slice(0, 10)) || k.endsWith('/layout')).flatMap(([, v]) => v))]
const runtime = size(build.rootMainFiles)
const routeJs = size(own)
console.log(`${route}: JS de la ruta + layout = ${kb(routeJs.gzip)} kB gzip (${kb(routeJs.raw)} kB sin comprimir)`)
console.log(`runtime React/Next compartido por todas las rutas = ${kb(runtime.gzip)} kB gzip`)
