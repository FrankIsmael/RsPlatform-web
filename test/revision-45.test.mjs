// Port de test/revision-50.spec.ts de RsPlatform-api (#52) a node:test. Correr con: pnpm test
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const reviewer = read('.claude/agents/ghosty-dev-revisor.md')
const skill = read('.claude/skills/ghosty-dev/SKILL.md')
const pkg = JSON.parse(read('package.json'))

describe('Revisión #45 ronda 1', () => {
  describe('criterio 1: ronda ≥2 acotada', () => {
    it('el revisor lee los comentarios del issue (revisiones previas)', () => {
      assert.match(reviewer, /gh issue view <n> --comments/)
    })

    it('el revisor identifica la ronda por el marcador que publica ghosty-dev review', () => {
      assert.match(reviewer, /<!-- ghosty-dev:revision/)
      assert.match(reviewer, /sha=/)
    })

    it('en ronda ≥2 el alcance es sólo hallazgos previos + diff desde el último sha revisado', () => {
      assert.match(reviewer, /Ronda 2 o más/)
      assert.match(reviewer, /hallazgo `- \[ \]` de la revisión anterior/)
      assert.match(reviewer, /git diff <sha-de-la-última-revisión>\.\.origin\/<rama>/)
    })

    it('no revisa dos veces el mismo commit', () => {
      assert.match(reviewer, /ya hay una revisión del commit actual/i)
    })
  })

  describe('criterio 2: archivo de pruebas del revisor', () => {
    it('se llama test/revision-<n>.test.mjs y no quedan restos del API (.spec, jest, test:e2e)', () => {
      assert.match(reviewer, /test\/revision-<n>\.test\.mjs/)
      for (const doc of [reviewer, skill]) {
        assert.doesNotMatch(doc, /revision-<n>\.spec|jest|test:e2e/)
      }
    })

    it('se agrega sin sobrescribir', () => {
      assert.match(reviewer, /agrégale/)
      assert.match(reviewer, /no lo sobrescribas/)
    })

    it('el contenido del archivo va dentro del comentario de revisión (plantilla)', () => {
      const template = reviewer.slice(reviewer.indexOf('## Qué publicas'))
      assert.match(template, /<details><summary>test\/revision-&lt;n&gt;\.test\.mjs/)
      assert.match(template, /contenido completo del archivo de pruebas/)
    })

    it('pnpm test recoge todos los test/*.test.mjs, incluidos los revision-*', () => {
      assert.equal(pkg.scripts.test, "node --test 'test/*.test.mjs'")
      const files = readdirSync(new URL('../test/', import.meta.url))
      const glob = /^[^/]*\.test\.mjs$/
      for (const name of ['revision-18.test.mjs', 'revision-23.test.mjs', 'revision-45.test.mjs']) {
        assert.ok(files.includes(name), `${name} existe`)
        assert.match(name, glob)
      }
    })
  })

  describe('criterio 3: skill sin revisiones repetidas, autorrevisión y tope', () => {
    it('no repetir revisión de un commit con 0 hallazgos', () => {
      assert.match(skill, /Sin hallazgos en el commit actual:\*\* NO pidas otra revisión/)
    })

    it('define autorrevisión previa', () => {
      assert.match(skill, /autorrevísate/i)
    })

    it('tope de 3 rondas y no lanzar una cuarta', () => {
      assert.match(skill, /Tope: 3 rondas/)
      assert.match(skill, /no lances una cuarta/)
    })

    it('cada criterio se comprueba con un comando', () => {
      assert.match(skill, /Cada criterio se comprueba con un comando/)
    })

    it('pide «Riesgos a cubrir» y el ejemplo usa --context', () => {
      assert.match(skill, /«Riesgos a cubrir»/)
      assert.match(skill, /--context "Riesgos a cubrir:/)
    })
  })

  describe('coherencia entre revisor y skill', () => {
    it('ambos usan el mismo nombre de archivo de pruebas', () => {
      assert.match(skill, /test\/revision-<n>\.test\.mjs/)
    })

    it('el revisor no pide pegar el archivo en la respuesta y la skill lo toma del comentario', () => {
      assert.match(reviewer, /No pegues el archivo de pruebas/)
      assert.match(skill, /viene en su\s+comentario de revisión/)
    })
  })
})
