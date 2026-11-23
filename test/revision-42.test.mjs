// Pruebas de ataque de la revisión del pendiente #42 (unblock.sh con un `gh` simulado).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(root, '.github/ghosty-dev/unblock.sh')
const workflow = readFileSync(join(root, '.github/workflows/unblock-dependents.yml'), 'utf8')

// gh simulado: estado en JSON, aplica --jq con jq real, registra cada llamada.
const fakeGh = `#!/usr/bin/env node
const fs = require('fs'); const { execFileSync } = require('child_process')
const file = process.env.MOCK_STATE; const st = JSON.parse(fs.readFileSync(file, 'utf8'))
const a = process.argv.slice(2); if (a.shift() !== 'api') process.exit(2)
let method = null, jq = null, path = null; const fields = []
while (a.length) { const x = a.shift()
  if (x === '--paginate') continue
  else if (x === '-X') method = a.shift()
  else if (x === '--jq') jq = a.shift()
  else if (x === '-f') fields.push(a.shift())
  else if (x === '--input') { const src = a.shift(); const j = JSON.parse(fs.readFileSync(src === '-' ? 0 : src, 'utf8'))
    for (const [k, v] of Object.entries(j)) fields.push(k + '=' + v) }
  else path = x }
if (!method) method = fields.length ? 'POST' : 'GET'
st.calls.push({ method, path, fields })
const save = () => fs.writeFileSync(file, JSON.stringify(st))
const fail = (code) => { save(); process.stderr.write('HTTP ' + code + '\\n'); process.exit(1) }
const p = path.replace(/^repos\\/[^/]+\\/[^/]+\\//, '')
const field = (k) => { const f = fields.find((f) => f.startsWith(k + '=')); return f && f.slice(k.length + 1) }
let out
let m
if (method === 'GET' && p.startsWith('issues?')) out = st.issues.filter((i) => i.state === 'open')
else if ((m = p.match(/^issues\\/(\\d+)$/))) { const i = st.issues.find((i) => i.number === +m[1]); if (!i) fail(404)
  if (method === 'PATCH') { if (st.failPatch) fail(422); i.body = field('body') } out = i }
else if ((m = p.match(/^issues\\/(\\d+)\\/labels\\/(.+)$/)) && method === 'DELETE') { const i = st.issues.find((i) => i.number === +m[1])
  if (st.failLabels || st.failDelete) fail(500)
  const idx = i.labels.indexOf(decodeURIComponent(m[2])); if (idx < 0) fail(404); i.labels.splice(idx, 1); out = [] }
else if ((m = p.match(/^issues\\/(\\d+)\\/labels$/))) { const i = st.issues.find((i) => i.number === +m[1])
  if (st.failLabels || st.failAddLabel) fail(500)
  for (const f of fields) { const v = f.replace(/^labels\\[\\]=/, ''); if (!i.labels.includes(v)) i.labels.push(v) } out = i.labels }
else if ((m = p.match(/^issues\\/(\\d+)\\/comments$/))) { st.comments.push({ issue: +m[1], body: field('body') }); out = {} }
else fail(404)
save()
const json = JSON.stringify(out)
process.stdout.write(jq ? execFileSync('jq', ['-r', jq], { input: json }) : json)
`

function setup(issues, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'rev42-'))
  writeFileSync(join(dir, 'gh'), fakeGh); chmodSync(join(dir, 'gh'), 0o755)
  const stateFile = join(dir, 'state.json')
  writeFileSync(stateFile, JSON.stringify({ issues, comments: [], calls: [], ...extra }))
  const run = (closed) => spawnSync('bash', [script, String(closed)], {
    cwd: dir, encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GH_REPO: 'o/r', MOCK_STATE: stateFile },
  })
  const state = () => JSON.parse(readFileSync(stateFile, 'utf8'))
  return { dir, run, state }
}
const issue = (number, body, labels = ['ghosty-dev:bloqueado'], state = 'open') => ({ number, body, labels, state })
const byNum = (st, n) => st.issues.find((i) => i.number === n)

test('único bloqueo cerrado: se tacha, cambia la etiqueta y comenta', () => {
  const t = setup([issue(10, 'Algo\n\n## Bloqueado por\n- #42\n\n## Criterios\n- [ ] x'), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state(); const i = byNum(s, 10)
  assert.match(i.body, /^- ~~#42~~ \(cerrado\)$/m)
  assert.doesNotMatch(i.body, /^- #42/m)
  assert.deepEqual(i.labels, ['ghosty-dev:por-hacer'])
  assert.deepEqual(s.comments, [{ issue: 10, body: 'Desbloqueado: se cerró #42.' }])
})

test('quedan bloqueos abiertos: se tacha pero la etiqueta no cambia ni se comenta', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n- #7'), issue(7, ''), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state(); const i = byNum(s, 10)
  assert.equal(i.body, '## Bloqueado por\n- ~~#42~~ (cerrado)\n- #7')
  assert.deepEqual(i.labels, ['ghosty-dev:bloqueado'])
  assert.equal(s.comments.length, 0)
  assert.match(r.stdout, /sigue bloqueado por: #7/)
})

test('correrlo dos veces es idempotente: mismo cuerpo, un solo comentario', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n'), issue(42, '', [], 'closed')])
  t.run(42); const first = byNum(t.state(), 10).body
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.equal(byNum(s, 10).body, first)
  assert.equal(s.comments.length, 1)
  assert.equal(s.calls.filter((c) => c.method === 'PATCH').length, 1)
})

test('cerrar #4 no toca «- #42» ni «- #40» (no confunde prefijos)', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n- #40'), issue(42, ''), issue(40, ''), issue(4, '', [], 'closed')])
  t.run(4)
  const s = t.state()
  assert.equal(byNum(s, 10).body, '## Bloqueado por\n- #42\n- #40')
  assert.equal(s.calls.filter((c) => c.method !== 'GET').length, 0)
})

test('varios dependientes del mismo bloqueo se desbloquean todos', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42'), issue(11, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed')])
  t.run(42)
  const s = t.state()
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:por-hacer'])
  assert.deepEqual(byNum(s, 11).labels, ['ghosty-dev:por-hacer'])
})

test('cuerpo con CRLF (editado desde la web) también se desbloquea', () => {
  const t = setup([issue(10, 'x\r\n\r\n## Bloqueado por\r\n- #42\r\n\r\n## Otra\r\ny'), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const i = byNum(t.state(), 10)
  assert.match(i.body, /- ~~#42~~ \(cerrado\)/)
  assert.deepEqual(i.labels, ['ghosty-dev:por-hacer'])
})

test('bloqueo abierto con texto extra («- #7 (API)») sigue contando como abierto', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n- #7 (API)'), issue(7, ''), issue(42, '', [], 'closed')])
  t.run(42)
  assert.deepEqual(byNum(t.state(), 10).labels, ['ghosty-dev:bloqueado'])
})

test('cuerpo con metacaracteres de shell no se ejecuta y se conserva intacto', () => {
  const evil = '## Bloqueado por\n- #42\n\n$(touch PWNED) `touch PWNED2` %s %n \\n -- -f'
  const t = setup([issue(10, evil), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  assert.ok(!existsSync(join(t.dir, 'PWNED')) && !existsSync(join(t.dir, 'PWNED2')))
  assert.equal(byNum(t.state(), 10).body, evil.replace('- #42', '- ~~#42~~ (cerrado)'))
})

test('«- #42» fuera de «## Bloqueado por» no se reescribe', () => {
  const body = '## Bloqueado por\n- #7\n\n## Relacionado\n- #42'
  const t = setup([issue(10, body), issue(7, ''), issue(42, '', [], 'closed')])
  t.run(42)
  assert.equal(byNum(t.state(), 10).body, body)
})

test('pendiente sin sección «## Bloqueado por» que sólo menciona «- #42» no recibe por-hacer ni comentario', () => {
  const t = setup([issue(10, '## Relacionado\n- #42', ['ghosty-dev:en-curso']), issue(42, '', [], 'closed')])
  t.run(42)
  const s = t.state()
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:en-curso'])
  assert.equal(s.comments.length, 0)
})

test('sin argumento o sin GH_REPO falla con error y no llama a la API', () => {
  const t = setup([])
  const r = spawnSync('bash', [script], { encoding: 'utf8', env: { ...process.env, PATH: `${t.dir}:${process.env.PATH}`, MOCK_STATE: join(t.dir, 'state.json') } })
  assert.notEqual(r.status, 0)
  const r2 = spawnSync('bash', [script, '42'], { encoding: 'utf8', env: { ...process.env, GH_REPO: '', PATH: `${t.dir}:${process.env.PATH}`, MOCK_STATE: join(t.dir, 'state.json') } })
  assert.notEqual(r2.status, 0)
  assert.equal(t.state().calls.length, 0)
})

test('workflow: issues closed, sin checkout de PRs, número por env (sin inyección)', () => {
  assert.match(workflow, /on:\s*\n\s*issues:\s*\n\s*types:\s*\[closed\]/)
  assert.doesNotMatch(workflow, /pull_request_target|pull_request:|workflow_run/)
  assert.doesNotMatch(workflow, /ref:\s*\$\{\{/)
  assert.doesNotMatch(workflow, /run:.*\$\{\{/)
  assert.match(workflow, /CLOSED: \$\{\{ github\.event\.issue\.number \}\}/)
  assert.match(workflow, /unblock\.sh "\$CLOSED"/)
  assert.doesNotMatch(workflow, /contents:\s*write/)
})

test('workflow: cerrar varios issues seguidos no cancela corridas pendientes (concurrency compartida)', () => {
  // GitHub cancela la corrida *pendiente* de un grupo cuando llega otra; con un grupo fijo
  // y 3 cierres seguidos, la del medio se descarta y su bloqueo nunca se tacha.
  const m = workflow.match(/concurrency:\s*\n\s*group:\s*(.+)/)
  assert.ok(!m || /github\.event\.issue\.number/.test(m[1]), `grupo fijo: ${m && m[1]}`)
})

// ---------- Ronda 2: ataques a la reconciliación (commit 148b8b3) ----------

test('reconciliación: un bloqueo cerrado antes (corrida perdida) se tacha junto con el actual', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #5\n- #42'), issue(5, '', [], 'closed'), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const i = byNum(t.state(), 10)
  assert.equal(i.body, '## Bloqueado por\n- ~~#5~~ (cerrado)\n- ~~#42~~ (cerrado)')
  assert.deepEqual(i.labels, ['ghosty-dev:por-hacer'])
})

test('renglón duplicado «- #42» dos veces: ambos se tachan y queda desbloqueado', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n- #42'), issue(42, '', [], 'closed')])
  t.run(42)
  const i = byNum(t.state(), 10)
  assert.equal(i.body, '## Bloqueado por\n- ~~#42~~ (cerrado)\n- ~~#42~~ (cerrado)')
  assert.deepEqual(i.labels, ['ghosty-dev:por-hacer'])
})

test('bloqueo inexistente (404) cuenta como abierto, no tumba el proceso y sigue con los demás', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n- #999'), issue(11, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:bloqueado'])
  assert.equal(byNum(s, 10).body, '## Bloqueado por\n- ~~#42~~ (cerrado)\n- #999')
  assert.deepEqual(byNum(s, 11).labels, ['ghosty-dev:por-hacer'])
})

test('bloqueo que apunta al propio pendiente (abierto) lo mantiene bloqueado sin ciclo', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n- #10'), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(byNum(t.state(), 10).labels, ['ghosty-dev:bloqueado'])
})

test('texto extra tras un bloqueo cerrado se conserva y una segunda corrida no lo altera', () => {
  const body = 'a\n## Bloqueado por\n- #42 — API lista\n\n### nota\n- #7\n## Fin\n- #42\n'
  const t = setup([issue(10, body), issue(7, ''), issue(42, '', [], 'closed')])
  t.run(42); const first = byNum(t.state(), 10).body
  assert.equal(first, 'a\n## Bloqueado por\n- ~~#42~~ (cerrado) — API lista\n\n### nota\n- #7\n## Fin\n- #42\n')
  t.run(42)
  assert.equal(byNum(t.state(), 10).body, first)
  assert.equal(t.state().calls.filter((c) => c.method === 'PATCH').length, 1)
})

test('saltos de línea finales y cuerpo sin salto final se conservan exactos', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\n\n\n'), issue(11, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed')])
  t.run(42)
  const s = t.state()
  assert.equal(byNum(s, 10).body, '## Bloqueado por\n- ~~#42~~ (cerrado)\n\n\n')
  assert.equal(byNum(s, 11).body, '## Bloqueado por\n- ~~#42~~ (cerrado)')
})

test('cuerpo nulo o vacío con etiqueta bloqueado no se toca ni tumba el proceso', () => {
  const t = setup([issue(10, null), issue(11, ''), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:bloqueado'])
  assert.equal(s.calls.filter((c) => c.method !== 'GET').length, 0)
})

test('ya desbloqueado: cerrar otro issue después no vuelve a comentar ni a tocarlo', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed'), issue(43, '', [], 'closed')])
  t.run(42); t.run(43)
  const s = t.state()
  assert.equal(s.comments.length, 1)
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:por-hacer'])
})

test('sección con encabezado distinto («## Bloqueado por:») se ignora sin cambiar la etiqueta', () => {
  const t = setup([issue(10, '## Bloqueado por:\n- #42'), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.equal(byNum(s, 10).body, '## Bloqueado por:\n- #42')
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:bloqueado'])
})

test('número con caracteres no numéricos o negativo se rechaza antes de llamar a la API', () => {
  for (const bad of ['42; rm -rf /', '-1', '', '4 2', '$(id)']) {
    const t = setup([])
    const r = t.run(bad)
    assert.notEqual(r.status, 0, bad)
    assert.equal(t.state().calls.length, 0, bad)
  }
})

test('cuerpo válido pero grande (50 000 «€», bajo el límite de 65 536 caracteres de GitHub) no tumba el proceso ni frena a los demás', () => {
  const big = '## Bloqueado por\n- #42\n' + '€'.repeat(50000)
  const t = setup([issue(10, big), issue(11, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed')])
  const r = t.run(42)
  assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.equal(byNum(s, 10).body, big.replace('- #42', '- ~~#42~~ (cerrado)'))
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:por-hacer'])
  assert.deepEqual(byNum(s, 11).labels, ['ghosty-dev:por-hacer'])
})

// ---------- Ronda 3: workflow en repo privado, fallas parciales de la API y cuerpos por stdin (commit 69dccff) ----------

test('workflow: con «permissions» explícito, el checkout tiene «contents: read» (el repo es privado)', () => {
  // Al declarar permissions, todo lo no listado queda en none; actions/checkout en un repo privado
  // necesita contents: read o falla antes de llegar a unblock.sh.
  if (/^permissions:/m.test(workflow) && /actions\/checkout/.test(workflow)) {
    assert.match(workflow, /^permissions:(\n[ \t]+.*)*\n[ \t]+contents:\s*read/m)
  }
})

test('si falla agregar por-hacer: sigue bloqueado, sin comentario, y la siguiente corrida lo desbloquea una sola vez', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed')], { failAddLabel: true })
  const r = t.run(42); assert.notEqual(r.status, 0)
  let s = t.state()
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:bloqueado'])
  assert.equal(s.comments.length, 0)
  s.failAddLabel = false; writeFileSync(join(t.dir, 'state.json'), JSON.stringify(s))
  const r2 = t.run(42); assert.equal(r2.status, 0, r2.stderr)
  s = t.state()
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:por-hacer'])
  assert.equal(s.comments.length, 1)
  assert.equal(byNum(s, 10).body, '## Bloqueado por\n- ~~#42~~ (cerrado)')
})

test('si falla el PATCH del cuerpo: no cambia la etiqueta ni comenta (no queda a medias)', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed')], { failPatch: true })
  const r = t.run(42); assert.notEqual(r.status, 0)
  const s = t.state()
  assert.equal(byNum(s, 10).body, '## Bloqueado por\n- #42')
  assert.deepEqual(byNum(s, 10).labels, ['ghosty-dev:bloqueado'])
  assert.equal(s.comments.length, 0)
})

test('si falla quitar bloqueado: el pendiente al menos queda con por-hacer y el proceso no se cae', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42'), issue(11, '## Bloqueado por\n- #42'), issue(42, '', [], 'closed')], { failDelete: true })
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.ok(byNum(s, 10).labels.includes('ghosty-dev:por-hacer'))
  assert.ok(byNum(s, 11).labels.includes('ghosty-dev:por-hacer'))
})

test('cuerpo con comillas, barras invertidas, «\\u0000» literal, tabs y emoji pasa por jq -Rs sin alterarse', () => {
  const body = '## Bloqueado por\n- #42\n\n"citas" \'simples\' \\ \\n \\u0000 \\"x\\" {"body":"no"}\t\u{1F680} ñ\n-f body=otro\n--input -\n'
  const t = setup([issue(10, body), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  assert.equal(byNum(t.state(), 10).body, body.replace('- #42', '- ~~#42~~ (cerrado)'))
})

test('cuerpo de 32 000 emoji de 4 bytes (~128 KB, bajo el límite de GitHub) se guarda completo y sin «�»', () => {
  const big = '## Bloqueado por\n- #42\n' + '\u{1F680}'.repeat(32000)
  const t = setup([issue(10, big), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const i = byNum(t.state(), 10)
  assert.equal(i.body, big.replace('- #42', '- ~~#42~~ (cerrado)'))
  assert.deepEqual(i.labels, ['ghosty-dev:por-hacer'])
})

test('un PR abierto con la etiqueta bloqueado y la sección no se toca', () => {
  const pr = { ...issue(10, '## Bloqueado por\n- #42'), pull_request: { url: 'x' } }
  const t = setup([pr, issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.equal(byNum(s, 10).body, '## Bloqueado por\n- #42')
  assert.equal(s.calls.filter((c) => c.method !== 'GET').length, 0)
})

test('cuerpo que termina en «x» o es sólo «x» no pierde caracteres por el centinela', () => {
  const t = setup([issue(10, '## Bloqueado por\n- #42\nx'), issue(11, 'x'), issue(42, '', [], 'closed')])
  const r = t.run(42); assert.equal(r.status, 0, r.stderr)
  const s = t.state()
  assert.equal(byNum(s, 10).body, '## Bloqueado por\n- ~~#42~~ (cerrado)\nx')
  assert.equal(byNum(s, 11).body, 'x')
})

test('descripción en español de ~36 KB (ñ, «», acentos) se guarda byte a byte, sin «�», con cualquier alineación', () => {
  // jq -R (1.7.1 de Ubuntu 24.04) lee en bloques de ~4 KB; un carácter multibyte partido entre bloques se vuelve U+FFFD.
  for (let k = 0; k <= 6; k++) {
    const pad = 'a'.repeat(k)
    const body = '## Bloqueado por\n- #42\n\n' + pad + 'Descripción «larga» con eñes y acentos: año, niño, señal. '.repeat(600)
    const t = setup([issue(10, body), issue(42, '', [], 'closed')])
    const r = t.run(42); assert.equal(r.status, 0, r.stderr)
    const got = byNum(t.state(), 10).body
    assert.ok(!got.includes('\uFFFD'), `pad=${JSON.stringify(pad)}: el cuerpo guardado tiene ${got.split('\uFFFD').length - 1} «�»`)
    assert.equal(got, body.replace('- #42', '- ~~#42~~ (cerrado)'), `pad=${JSON.stringify(pad)}`)
  }
})
