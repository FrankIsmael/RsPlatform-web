import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDocsPath, isDocsOnly, evaluatePullRequest } from './gate.mjs';

const noIssue = () => {
  throw new Error('no debe pedir pendientes');
};
const files = (...names) => names.map((filename) => ({ filename }));
const pr = (list, extra = {}) => [{ body: '', changed_files: list.length, head: { sha: 'abc1234' }, ...extra }, noIssue, () => list];

test('cuenta como documentación *.md y docs/**', () => {
  for (const p of ['README.md', 'docs/update-plan.md', 'docs/diagrama.png', 'src/modulo/NOTAS.MD']) assert.equal(isDocsPath(p), true, p);
});

test('archivos de agentes, prd.md y código no cuentan como documentación', () => {
  for (const p of [
    'AGENTS.md',
    'agents.md',
    'CLAUDE.md',
    'CLAUDE.local.md',
    'sub/AGENTS.md',
    'prd.md',
    'PRD.md',
    '.github/workflows/ci.yml',
    '.github/ISSUE_TEMPLATE/pendiente.md',
    '.claude/skills/ghosty-dev/SKILL.md',
    '.mcp.json',
    'docs/.mcp.json',
    'app/.claude/skills/x/SKILL.md',
    'docs/.claude/agents/revisor.md',
    'docs/.github/nota.md',
    'src/main.ts',
    'docs',
    '',
  ])
    assert.equal(isDocsPath(p), false, p);
});

test('PR sólo de documentación pasa sin Closes #n', () => {
  const r = evaluatePullRequest(...pr(files('README.md', 'docs/update-plan.md')));
  assert.equal(r.ok, true);
});

test('PR sin Closes #n que toca código, AGENTS.md o prd.md falla', () => {
  for (const extra of ['src/main.ts', 'AGENTS.md', 'prd.md', '.claude/agents/ghosty-dev-revisor.md']) {
    const r = evaluatePullRequest(...pr(files('docs/update-plan.md', extra)));
    assert.equal(r.ok, false, extra);
    assert.match(r.lines[0], /Closes #n/);
  }
});

test('un renombre desde un archivo sensible no es documentación', () => {
  assert.equal(isDocsOnly([{ filename: 'docs/viejo-agents.md', previous_filename: 'AGENTS.md' }], 1), false);
  assert.equal(isDocsOnly([{ filename: 'docs/nuevo.md', previous_filename: 'docs/viejo.md' }], 1), true);
});

test('si GitHub listó menos archivos de los que cambió el PR, no es documentación', () => {
  assert.equal(isDocsOnly(files('README.md'), 2), false);
  assert.equal(isDocsOnly(files('README.md'), undefined), false);
  assert.equal(isDocsOnly([], 0), false);
});

test('un PR con Closes #n sigue exigiendo revisión y evidencia aunque sea sólo documentación', () => {
  const issue = () => ({ body: '', comments: [] });
  const r = evaluatePullRequest({ body: 'Closes #7', changed_files: 1, head: { sha: 'abc1234' } }, issue, () => files('README.md'));
  assert.equal(r.ok, false);
  assert.match(r.lines.join('\n'), /falta la revisión/);
});
