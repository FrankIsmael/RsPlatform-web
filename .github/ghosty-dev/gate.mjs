// Puerta de evidencia del PR (Ley 2 + «proof of work» antes del merge, OpenAI Symphony).
// La corre la Action `ghosty-dev/evidencia`: falla si algún pendiente que el PR cierra no tiene
// un comentario de evidencia válido. Autocontenido: `ghosty-dev init` lo copia a .github/ghosty-dev/.
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { findValidEvidence, findRevisionFor } from './evidence.mjs';

const CLOSING = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)\b/gi;

export function closingRefs(body = '') {
  return [...new Set([...body.matchAll(CLOSING)].map((m) => Number(m[1])))];
}

// Markdown que controla a los agentes o resume el Planteamiento: aunque sea texto, cambia lo que se construye.
// En cualquier carpeta: Claude Code también carga .claude/ y CLAUDE.md anidados.
const NOT_DOCS = [/(^|\/)\.(github|claude)(\/|$)/i, /(^|\/)(agents|claude|claude\.local|prd)\.md$/i, /(^|\/)\.mcp\.json$/i];

export function isDocsPath(path) {
  if (!path || NOT_DOCS.some((re) => re.test(path))) return false;
  return /\.md$/i.test(path) || /^docs\//i.test(path);
}

// Un renombre cuenta por la ruta vieja y la nueva. Si GitHub no listó todos los archivos, no se puede asegurar.
export function isDocsOnly(files, changedFiles) {
  if (files.length === 0 || !Number.isInteger(changedFiles) || files.length < changedFiles) return false;
  return files.every((f) => isDocsPath(f.filename) && (!f.previous_filename || isDocsPath(f.previous_filename)));
}

// Puro: recibe el PR, una función que trae cada issue ({ body, comments }) y otra que trae sus archivos.
export function evaluatePullRequest(pr, fetchIssue, fetchFiles = () => []) {
  const refs = closingRefs(pr.body || '');
  if (refs.length === 0) {
    if (isDocsOnly(fetchFiles(), pr.changed_files)) {
      return { ok: true, lines: ['PR sólo de documentación (*.md, docs/**): no requiere pendiente, revisión ni evidencia.'] };
    }
    return {
      ok: false,
      lines: [
        'El PR no cierra ningún pendiente: agrega «Closes #n» a la descripción. Sólo un PR que cambia únicamente *.md o docs/** (sin AGENTS.md, CLAUDE.md, prd.md, .github/ ni .claude/) pasa sin pendiente.',
      ],
    };
  }
  const sha = pr.head?.sha || '';
  const short = sha.slice(0, 7);
  const lines = [];
  let ok = true;
  for (const n of refs) {
    const issue = fetchIssue(n);
    // Revisión: otro agente con contexto limpio, del commit exacto que se va a mergear.
    const rev = findRevisionFor(issue.comments, sha);
    if (!rev) {
      ok = false;
      lines.push(`#${n}: falta la revisión del commit ${short} (ghosty-dev review ${n}).`);
    } else if (rev.open > 0) {
      ok = false;
      lines.push(`#${n}: la revisión del commit ${short} tiene ${rev.open} hallazgo(s) abierto(s).`);
    } else {
      lines.push(`#${n}: revisión del commit ${short} sin hallazgos abiertos.`);
    }
    if (findValidEvidence(issue.comments, issue.body)) {
      lines.push(`#${n}: evidencia válida.`);
    } else {
      ok = false;
      lines.push(`#${n}: sin comentario de evidencia válido (ghosty-dev evidence ${n} --file evidencia.md).`);
    }
  }
  return { ok, lines };
}

function main() {
  const gh = process.env.GHOSTY_DEV_GH || 'gh';
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = event.pull_request;
  const fetchIssue = (n) =>
    JSON.parse(execFileSync(gh, ['issue', 'view', String(n), '--json', 'body,comments'], { encoding: 'utf8' }));
  const fetchFiles = () =>
    execFileSync(
      gh,
      ['api', '--paginate', `repos/${process.env.GH_REPO}/pulls/${pr.number}/files`, '--jq', '.[] | {filename, previous_filename}'],
      { encoding: 'utf8' },
    )
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  const { ok, lines } = evaluatePullRequest(pr, fetchIssue, fetchFiles);
  const report = lines.map((l) => `- ${l}`).join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ghosty-dev/evidencia\n${report}\n`);
  process.exit(ok ? 0 : 1);
}

// Corre sólo como script (no al importarlo en los tests); realpath por los symlinks de /tmp en macOS.
const invokedPath = process.argv[1] ? realpathSync(process.argv[1]) : '';
if (import.meta.url === pathToFileURL(invokedPath).href) main();
