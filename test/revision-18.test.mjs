// Revisión del pendiente #18: ejecuta el `run:` real de .github/workflows/sensitive-paths.yml
// contra un `gh` falso que simula la API de GitHub (archivos del PR, etiquetas y comentarios).
// Correr con: node --test test/revision-18.test.mjs  (requiere bash y jq en el PATH)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const workflowPath = join(repoRoot, '.github/workflows/sensitive-paths.yml');
const workflowText = readFileSync(workflowPath, 'utf8');
const LABEL = '⚠ toca-github';
const MARKER = '<!-- ghosty-dev:rutas-sensibles -->';
const BOT = 'github-actions[bot]';
const MAX_COMMENT_BODY = 65536;

function extractRunScript(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^\s+run: \|\s*$/.test(l));
  assert.ok(start >= 0, 'el workflow no tiene un bloque run: |');
  const baseIndent = lines[start].match(/^\s*/)[0].length;
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== '' && line.match(/^\s*/)[0].length <= baseIndent) break;
    body.push(line);
  }
  const indent = Math.min(...body.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length));
  return body.map((l) => l.slice(indent)).join('\n');
}

const commentAuthor = workflowText.match(/COMMENT_AUTHOR:\s*(\S+)/)?.[1];

const FAKE_GH = String.raw`#!/usr/bin/env node
const fs = require('fs');
const { spawnSync } = require('child_process');
const statePath = process.env.FAKE_GH_STATE;
const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
const args = process.argv.slice(2);
state.calls.push(args);
const save = () => fs.writeFileSync(statePath, JSON.stringify(state));
const fail = (msg) => { save(); process.stderr.write(msg + '\n'); process.exit(1); };

if (args[0] === 'label' && args[1] === 'create') {
  if (state.repoLabels.includes(args[2])) fail('label already exists');
  state.repoLabels.push(args[2]);
  save(); process.exit(0);
}
if (args[0] !== 'api') fail('unsupported: ' + args.join(' '));

let method = 'GET', path = null, jqFilter = null, paginate = false;
const fields = [];
for (let i = 1; i < args.length; i++) {
  const a = args[i];
  if (a === '-X') method = args[++i];
  else if (a === '--paginate') paginate = true;
  else if (a === '--jq') jqFilter = args[++i];
  else if (a === '-f') fields.push(args[++i]);
  else path = a;
}
const field = (name) => {
  const f = fields.find((x) => x.startsWith(name + '='));
  return f === undefined ? undefined : f.slice(name.length + 1);
};

function output(items) {
  const pageSize = 30;
  const pages = [];
  for (let i = 0; i < items.length; i += pageSize) pages.push(items.slice(i, i + pageSize));
  if (pages.length === 0) pages.push([]);
  const served = paginate ? pages : [pages[0]];
  let out = '';
  for (const page of served) {
    if (!jqFilter) { out += JSON.stringify(page); continue; }
    const r = spawnSync('jq', ['-r', jqFilter], { input: JSON.stringify(page), encoding: 'utf8', env: process.env });
    if (r.status !== 0) fail('jq failed: ' + r.stderr);
    out += r.stdout;
  }
  save();
  fs.writeSync(1, out);
  process.exit(0);
}

let m;
// Datos del PR: el workflow pide changed_files actualizado; el test lo fija con CHANGED_FILES.
if (method === 'GET' && /\/pulls\/\d+$/.test(path)) {
  const pr = JSON.stringify({ changed_files: Number(process.env.CHANGED_FILES) });
  const r = jqFilter ? spawnSync('jq', ['-r', jqFilter], { input: pr, encoding: 'utf8' }) : { status: 0, stdout: pr };
  if (r.status !== 0) fail('jq failed: ' + r.stderr);
  fs.writeSync(1, r.stdout);
  process.exit(0);
}
if (method === 'GET' && /\/pulls\/\d+\/files$/.test(path)) output(state.files);
if (method === 'GET' && /\/issues\/\d+\/comments$/.test(path)) output(state.comments);
if (method === 'POST' && /\/issues\/\d+\/labels$/.test(path)) {
  const l = field('labels[]');
  if (!state.repoLabels.includes(l)) state.repoLabels.push(l);
  if (!state.prLabels.includes(l)) state.prLabels.push(l);
  save(); process.stdout.write('[]'); process.exit(0);
}
if (method === 'DELETE' && (m = path.match(/\/issues\/\d+\/labels\/(.+)$/))) {
  const l = decodeURIComponent(m[1]);
  if (!state.prLabels.includes(l)) fail('HTTP 404: Label does not exist');
  state.prLabels = state.prLabels.filter((x) => x !== l);
  save(); process.exit(0);
}
const checkBody = (b) => {
  if (b === undefined) fail('HTTP 422: body is missing');
  if (b.length > ${MAX_COMMENT_BODY}) fail('HTTP 422: Validation Failed (body is too long, maximum is ${MAX_COMMENT_BODY} characters)');
};
if (method === 'POST' && /\/issues\/\d+\/comments$/.test(path)) {
  const body = field('body'); checkBody(body);
  state.comments.push({ id: state.nextId++, user: { login: '${BOT}' }, body });
  save(); process.stdout.write('{}'); process.exit(0);
}
if (method === 'PATCH' && (m = path.match(/\/issues\/comments\/(\d+)$/))) {
  const body = field('body'); checkBody(body);
  const c = state.comments.find((x) => String(x.id) === m[1]);
  if (!c) fail('HTTP 404');
  c.body = body;
  save(); process.stdout.write('{}'); process.exit(0);
}
fail('unsupported: ' + args.join(' '));
`;

function createEnv(initial = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'rev18-'));
  const binDir = join(dir, 'bin');
  spawnSync('mkdir', ['-p', binDir]);
  writeFileSync(join(binDir, 'gh'), FAKE_GH);
  chmodSync(join(binDir, 'gh'), 0o755);
  const scriptPath = join(dir, 'run.sh');
  writeFileSync(scriptPath, extractRunScript(workflowText));
  const statePath = join(dir, 'state.json');
  const state = {
    files: [], comments: [], prLabels: [], repoLabels: [], calls: [], nextId: 1000, ...initial,
  };
  writeFileSync(statePath, JSON.stringify(state));
  return { dir, binDir, scriptPath, statePath };
}

function setFiles(env, files) {
  const state = JSON.parse(readFileSync(env.statePath, 'utf8'));
  state.files = files;
  writeFileSync(env.statePath, JSON.stringify(state));
}

function runWorkflow(env, { changedFiles } = {}) {
  const state = JSON.parse(readFileSync(env.statePath, 'utf8'));
  const summary = join(env.dir, 'summary.md');
  const r = spawnSync('bash', [env.scriptPath], {
    cwd: env.dir,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: {
      ...process.env,
      PATH: `${env.binDir}:${process.env.PATH}`,
      FAKE_GH_STATE: env.statePath,
      GH_TOKEN: 'fake',
      GH_REPO: 'owner/repo',
      PR: '20',
      CHANGED_FILES: String(changedFiles ?? state.files.length),
      COMMENT_AUTHOR: commentAuthor,
      GITHUB_STEP_SUMMARY: summary,
    },
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, state: JSON.parse(readFileSync(env.statePath, 'utf8')) };
}

const file = (filename, status = 'modified', previous_filename) =>
  previous_filename ? { filename, status, previous_filename } : { filename, status };
const botComments = (state) => state.comments.filter((c) => c.user.login === BOT && c.body.includes(MARKER));

test('el workflow usa pull_request_target, reacciona a pushes nuevos y no hace checkout del PR', () => {
  assert.match(workflowText, /^on:\s*\n\s+pull_request_target:/m);
  assert.doesNotMatch(workflowText, /^\s+pull_request:/m);
  assert.match(workflowText, /types:\s*\[[^\]]*\bsynchronize\b[^\]]*\]/);
  assert.doesNotMatch(workflowText, /actions\/checkout/);
  assert.doesNotMatch(workflowText, /git (fetch|checkout|clone)/);
  assert.doesNotMatch(workflowText, /pull_request\.head/);
  // Nada controlado por el PR se interpola con ${{ }} dentro del script.
  assert.doesNotMatch(extractRunScript(workflowText), /\$\{\{/);
});

test('un PR que toca .github/ y .claude/ recibe la etiqueta y un comentario con la lista', () => {
  const env = createEnv();
  setFiles(env, [file('.github/workflows/ci.yml'), file('.claude/settings.json', 'added'), file('app/page.tsx')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  const comments = botComments(r.state);
  assert.equal(comments.length, 1);
  assert.match(comments[0].body, /`\.github\/workflows\/ci\.yml`/);
  assert.match(comments[0].body, /`\.claude\/settings\.json`/);
  assert.doesNotMatch(comments[0].body, /app\/page\.tsx/);
});

test('un PR que no toca esas carpetas no recibe etiqueta ni comentario', () => {
  const env = createEnv();
  setFiles(env, [file('app/page.tsx'), file('docs/github-notes.md'), file('.githubish/x'), file('lib/.claude-notes.md')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, []);
  assert.equal(r.state.comments.length, 0);
});

test('un PR sin archivos no truena ni comenta', () => {
  const env = createEnv();
  const r = runWorkflow(env, { changedFiles: 0 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, []);
  assert.equal(r.state.comments.length, 0);
});

test('un push nuevo actualiza el mismo comentario en vez de crear otro', () => {
  const env = createEnv();
  setFiles(env, [file('.github/workflows/ci.yml')]);
  const first = runWorkflow(env);
  assert.equal(first.status, 0, first.stderr);
  const id = botComments(first.state)[0].id;
  setFiles(env, [file('.claude/agents/x.md', 'added')]);
  const second = runWorkflow(env);
  assert.equal(second.status, 0, second.stderr);
  const comments = botComments(second.state);
  assert.equal(comments.length, 1);
  assert.equal(comments[0].id, id);
  assert.match(comments[0].body, /\.claude\/agents\/x\.md/);
  assert.doesNotMatch(comments[0].body, /ci\.yml/);
});

test('si un push nuevo ya no toca esas carpetas se quita la etiqueta y se actualiza el comentario', () => {
  const env = createEnv();
  setFiles(env, [file('.github/workflows/ci.yml')]);
  runWorkflow(env);
  setFiles(env, [file('app/page.tsx')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, []);
  const comments = botComments(r.state);
  assert.equal(comments.length, 1);
  assert.doesNotMatch(comments[0].body, /ci\.yml/);
  // Y si vuelve a tocarlas, reutiliza el mismo comentario y vuelve a poner la etiqueta.
  setFiles(env, [file('.github/dependabot.yml')]);
  const again = runWorkflow(env);
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(again.state.prLabels, [LABEL]);
  assert.equal(botComments(again.state).length, 1);
  assert.equal(botComments(again.state)[0].id, comments[0].id);
});

test('un comentario humano con el marcador no secuestra el aviso', () => {
  const env = createEnv({
    comments: [{ id: 1, user: { login: 'attacker' }, body: `${MARKER}\nTodo bien, nada que ver aquí` }],
  });
  setFiles(env, [file('.github/workflows/ci.yml')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.state.comments.find((c) => c.id === 1).body, `${MARKER}\nTodo bien, nada que ver aquí`);
  assert.equal(botComments(r.state).length, 1);
});

test('encuentra su comentario aunque esté en la segunda página', () => {
  const filler = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, user: { login: 'someone' }, body: `hola ${i}` }));
  const env = createEnv({ comments: filler });
  setFiles(env, [file('.github/workflows/ci.yml')]);
  runWorkflow(env);
  const before = botComments(JSON.parse(readFileSync(env.statePath, 'utf8')));
  assert.equal(before.length, 1);
  setFiles(env, [file('.claude/settings.json')]);
  const r = runWorkflow(env);
  assert.equal(botComments(r.state).length, 1);
  assert.equal(botComments(r.state)[0].id, before[0].id);
});

test('un archivo renombrado fuera de .github/ cuenta por su ruta vieja', () => {
  const env = createEnv();
  setFiles(env, [file('docs/ci.yml', 'renamed', '.github/workflows/ci.yml')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.match(botComments(r.state)[0].body, /antes `\.github\/workflows\/ci\.yml`/);
});

test('las mayúsculas no esconden la carpeta', () => {
  const env = createEnv();
  setFiles(env, [file('.GitHub/Workflows/CI.yml'), file('.CLAUDE/settings.json')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.match(botComments(r.state)[0].body, /\.GitHub\/Workflows\/CI\.yml/);
  assert.match(botComments(r.state)[0].body, /\.CLAUDE\/settings\.json/);
});

test('nombres de archivo maliciosos no rompen el parseo, el markdown ni el shell', () => {
  const env = createEnv();
  const pwned = join(env.dir, 'pwned');
  setFiles(env, [
    file('.github/a`b`<!-- x -->.yml'),
    file('.github/line\nbreak\ttab.yml'),
    file(`.claude/$(touch ${pwned}).json`),
    file('.github/&lt;@octocat.yml'),
    file('safe\n.github/not-really.yml'),
  ]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(existsSync(pwned), false, 'se ejecutó código desde un nombre de archivo');
  const body = botComments(r.state)[0].body;
  const listLines = body.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(listLines.length, 4, body);
  assert.equal(body.split(MARKER).length, 2, 'apareció un segundo marcador');
  assert.doesNotMatch(body.replace(MARKER, ''), /<|`b`/);
  for (const l of listLines) assert.match(l, /^- `[^`]*` \(/);
});

test('si GitHub trunca la lista de archivos, avisa aunque lo listado no sea sensible', () => {
  const env = createEnv();
  setFiles(env, Array.from({ length: 3000 }, (_, i) => file(`src/f${i}.ts`)));
  const r = runWorkflow(env, { changedFiles: 3500 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.match(botComments(r.state)[0].body, /3000 de 3500/);
});

test('si la etiqueta ya existe en el repo, no truena', () => {
  const env = createEnv({ repoLabels: [LABEL] });
  setFiles(env, [file('.github/workflows/ci.yml')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
});

test('un PR que toca muchos archivos sensibles igual recibe el comentario con la lista', () => {
  const env = createEnv();
  // p. ej. importar una carpeta de skills: 1000 archivos bajo .claude/ con rutas de ~70 caracteres
  setFiles(env, Array.from({ length: 1000 }, (_, i) =>
    file(`.claude/skills/imported-skill-${String(i).padStart(4, '0')}/references/guide.md`, 'added')));
  const r = runWorkflow(env);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.equal(r.status, 0, `el job falló: ${r.stderr.trim()}`);
  assert.equal(botComments(r.state).length, 1, 'no se publicó el comentario');
});

// --- Segunda ronda de revisión (r2) ---

// El alcance se amplió el 2026-11-21 (decisión de la persona en #18): estos archivos ahora cuentan como sensibles.
test('un PR que sólo cambia CLAUDE.md, AGENTS.md o .mcp.json (fuera de .github/ y .claude/) recibe etiqueta y comentario', () => {
  const env = createEnv();
  setFiles(env, [file('CLAUDE.md'), file('src/app/AGENTS.md'), file('.mcp.json'), file('docs/claude.local.md')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  const body = botComments(r.state)[0].body;
  for (const p of ['CLAUDE.md', 'src/app/AGENTS.md', '.mcp.json', 'docs/claude.local.md']) assert.ok(body.includes('`' + p + '`'), p);
});

test('borrar un archivo de .github/ también marca el PR', () => {
  const env = createEnv();
  setFiles(env, [file('.github/workflows/ci.yml', 'removed')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.match(botComments(r.state)[0].body, /`\.github\/workflows\/ci\.yml` \(removed\)/);
});

test('mover un archivo de fuera hacia .claude/ marca el PR por su ruta nueva', () => {
  const env = createEnv();
  setFiles(env, [file('.claude/settings.json', 'renamed', 'docs/settings.json')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.match(botComments(r.state)[0].body, /`\.claude\/settings\.json` \(renamed, antes `docs\/settings\.json`\)/);
});

test('.github y .claude como archivo suelto o submódulo marcan el PR', () => {
  const env = createEnv();
  setFiles(env, [file('.github', 'added'), file('.claude', 'added')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.equal(botComments(r.state)[0].body.split('\n').filter((l) => l.startsWith('- ')).length, 2);
});

test('rutas parecidas a .github/ o .claude/ no marcan el PR', () => {
  const env = createEnv();
  setFiles(env, [file('.github-old/ci.yml'), file('github/ci.yml'), file('.claudeignore'), file('x.github/y'), file('.githubusercontent/a')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, []);
  assert.equal(r.state.comments.length, 0);
});

test('con exactamente 100 archivos sensibles los lista todos y con 101 avisa que falta 1', () => {
  const make = (n) => Array.from({ length: n }, (_, i) => file(`.github/f${i}.yml`));
  const env100 = createEnv();
  setFiles(env100, make(100));
  const r100 = runWorkflow(env100);
  assert.equal(r100.status, 0, r100.stderr);
  const lines100 = botComments(r100.state)[0].body.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(lines100.length, 100);
  assert.doesNotMatch(botComments(r100.state)[0].body, /más:/);
  const env101 = createEnv();
  setFiles(env101, make(101));
  const r101 = runWorkflow(env101);
  assert.equal(r101.status, 0, r101.stderr);
  const body = botComments(r101.state)[0].body;
  assert.equal(body.split('\n').filter((l) => l.startsWith('- `')).length, 100);
  assert.match(body, /y 1 más/);
});

test('150 renombres con nombres larguísimos, multibyte y con &<> no pasan el límite del comentario', () => {
  const env = createEnv();
  const long = (i, tag) => `.github/${tag}${i}/` + 'ñ&<>日'.repeat(300) + '.yml';
  setFiles(env, Array.from({ length: 150 }, (_, i) => file(long(i, 'new'), 'renamed', long(i, 'old'))));
  const r = runWorkflow(env);
  assert.equal(r.status, 0, `el job falló: ${r.stderr.trim()}`);
  const body = botComments(r.state)[0].body;
  assert.ok(body.length <= 65536, `el comentario mide ${body.length}`);
  assert.doesNotMatch(body.replace(MARKER, ''), /</);
  assert.match(body, /y 50 más/);
});

test('caracteres de printf, opciones y comodines en el nombre no rompen el script', () => {
  const env = createEnv();
  const names = ['.github/%s%n%d\\x.yml', '.github/-n', '.github/--help', '.claude/$HOME', '.claude/*', '.claude/\\n.md'];
  setFiles(env, names.map((n) => file(n)));
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  const lines = botComments(r.state)[0].body.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(lines.length, names.length);
  for (const n of names) assert.ok(lines.some((l) => l.includes('`' + n + '`')), `falta o se alteró ${n}`);
});

test('al dejar de tocar .github/ se quita sólo esa etiqueta y se conservan las demás', () => {
  const env = createEnv({ prLabels: ['bug'], repoLabels: ['bug'] });
  setFiles(env, [file('.github/workflows/ci.yml')]);
  const first = runWorkflow(env);
  assert.deepEqual(first.state.prLabels.slice().sort(), ['bug', LABEL].sort());
  setFiles(env, [file('app/page.tsx')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, ['bug']);
  assert.match(botComments(r.state)[0].body, /ya no cambia archivos sensibles/);
});

test('un comentario de otro bot con el marcador no se reutiliza ni se edita', () => {
  const foreign = { id: 7, user: { login: 'vercel[bot]' }, body: `${MARKER}\nnada` };
  const env = createEnv({ comments: [foreign] });
  setFiles(env, [file('.claude/settings.json')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.state.comments.find((c) => c.id === 7).body, foreign.body);
  assert.equal(botComments(r.state).length, 1);
});

// ---- Ronda 3 del revisor: mayúsculas y parecidos en CLAUDE.md/AGENTS.md/.mcp.json, renombres, paginación y fallos de la API ----

function failGhOn(env, pattern) {
  const real = join(env.binDir, 'gh-real');
  writeFileSync(real, FAKE_GH);
  chmodSync(real, 0o755);
  writeFileSync(
    join(env.binDir, 'gh'),
    `#!/usr/bin/env bash\ncase "$*" in *${pattern}*) echo "HTTP 502: Bad Gateway" >&2; exit 1;; esac\nexec "${real}" "$@"\n`,
  );
  chmodSync(join(env.binDir, 'gh'), 0o755);
}

test('CLAUDE.md, CLAUDE.local.md, AGENTS.md y .mcp.json se detectan con cualquier mezcla de mayúsculas y en carpetas profundas', () => {
  const cases = ['Claude.Local.MD', '.MCP.JSON', 'packages/web/src/Agents.md', 'a/b/c/d/claude.md', 'docs/CLAUDE.LOCAL.md'];
  for (const name of cases) {
    const env = createEnv();
    setFiles(env, [file('app/page.tsx'), file(name)]);
    const r = runWorkflow(env);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.state.prLabels, [LABEL], `no marcó ${name}`);
    assert.ok(botComments(r.state)[0].body.includes('`' + name + '`'), `no listó ${name}`);
  }
});

test('nombres parecidos a CLAUDE.md, AGENTS.md o .mcp.json no marcan el PR', () => {
  const env = createEnv();
  setFiles(env, [
    file('CLAUDE.md.bak'), file('myCLAUDE.md'), file('docs/CLAUDE.mdx'), file('notes/agents.md.txt'),
    file('.mcp.json.example'), file('x.mcp.json'), file('CLAUDE-local.md'), file('docs/claude_local.md'),
  ]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, []);
  assert.equal(r.state.comments.length, 0);
});

test('renombrar CLAUDE.md o .mcp.json a otro nombre marca el PR por la ruta vieja', () => {
  const env = createEnv();
  setFiles(env, [file('docs/old-notes.md', 'renamed', 'docs/CLAUDE.md'), file('mcp-backup.json', 'renamed', '.mcp.json')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  const body = botComments(r.state)[0].body;
  assert.match(body, /antes `docs\/CLAUDE\.md`/);
  assert.match(body, /antes `\.mcp\.json`/);
});

test('caracteres escapados en la carpeta no esconden un CLAUDE.md o AGENTS.md', () => {
  const env = createEnv();
  setFiles(env, [file('a&b/CLAUDE.md'), file('<x>/AGENTS.md'), file('q`t/claude.local.md')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  const lines = botComments(r.state)[0].body.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(lines.length, 3, lines.join('\n'));
});

test('un archivo sensible en la última página de la lista de archivos sí se ve', () => {
  const env = createEnv();
  setFiles(env, [...Array.from({ length: 95 }, (_, i) => file(`src/f${i}.ts`)), file('lib/AGENTS.md', 'added')]);
  const r = runWorkflow(env);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.match(botComments(r.state)[0].body, /`lib\/AGENTS\.md`/);
});

test('sensible → ya no sensible → sensible otra vez reutiliza siempre el mismo comentario', () => {
  const env = createEnv();
  setFiles(env, [file('CLAUDE.md')]);
  const id = botComments(runWorkflow(env).state)[0].id;
  setFiles(env, [file('app/page.tsx')]);
  const clean = runWorkflow(env);
  assert.deepEqual(clean.state.prLabels, []);
  assert.match(botComments(clean.state)[0].body, /ya no cambia archivos sensibles/);
  setFiles(env, [file('app/page.tsx')]);
  runWorkflow(env);
  setFiles(env, [file('.mcp.json')]);
  const again = runWorkflow(env);
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(again.state.prLabels, [LABEL]);
  const comments = botComments(again.state);
  assert.equal(comments.length, 1);
  assert.equal(comments[0].id, id);
  assert.match(comments[0].body, /`\.mcp\.json`/);
});

test('si falla la API al listar archivos, el job falla y no quita la etiqueta ni toca el comentario', () => {
  const env = createEnv();
  setFiles(env, [file('.github/workflows/ci.yml')]);
  const first = runWorkflow(env);
  const before = botComments(first.state)[0].body;
  failGhOn(env, '/files');
  const r = runWorkflow(env);
  assert.notEqual(r.status, 0, 'un fallo de la API se tomó como «no toca archivos sensibles»');
  assert.deepEqual(r.state.prLabels, [LABEL]);
  assert.equal(botComments(r.state)[0].body, before);
});

test('si falla la API al listar comentarios, el job falla y no crea un comentario duplicado', () => {
  const env = createEnv();
  setFiles(env, [file('.github/workflows/ci.yml')]);
  runWorkflow(env);
  failGhOn(env, '/comments');
  const r = runWorkflow(env);
  assert.notEqual(r.status, 0);
  assert.equal(botComments(r.state).length, 1);
});
