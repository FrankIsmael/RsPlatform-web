#!/usr/bin/env node
// PreToolUse (Bash): suple la protección de rama que GitHub no da en repos privados del plan gratis.
// Es una barrera para agentes, no contra un atacante: por defecto bloquea todo push/merge que no pueda analizar.
// - `gh pr merge` sólo pasa si ghosty-dev/evidencia está en SUCCESS y el PR no toca .github/ ni .claude/.
// - `git push` necesita remoto y rama explícitos, y ninguna puede ser la rama principal.
// - Cualquier otra vía (gh api, alias, otro shell o intérprete, git -c) se bloquea.
import { execFileSync } from 'node:child_process';

const GATE_CHECK = 'ghosty-dev/evidencia';
const PROTECTED_PATHS = /^(\.github|\.claude)\//;
const MERGE_VALUE_FLAGS = new Set(['-R', '--repo', '-A', '--author-email', '-b', '--body', '-F', '--body-file', '-t', '--subject', '--match-head-commit']);
const PUSH_VALUE_FLAGS = new Set(['--repo', '-o', '--push-option', '--receive-pack', '--exec']);
const GIT_GLOBAL_VALUE_FLAGS = new Set(['-C', '--git-dir', '--work-tree', '--namespace']);
const INDIRECT = /\b(?:bash|sh|zsh|fish|eval|exec|xargs|env|source|python3?|node|deno|bun|perl|ruby|php|osascript|make|npx|pnpm|npm|yarn)\b|\$\(|`|<\(/;
const RISKY = /push|merge/i;

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `ghosty-guard: ${reason}` },
  }));
  process.exit(0);
}

function run(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function tryRun(cmd, args, cwd) {
  try { return run(cmd, args, cwd); } catch { return ''; }
}

function tokenize(segment) {
  return (segment.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((t) => t.replace(/^(["'])([\s\S]*)\1$/, '$2'));
}

// Textos que el shell podría ejecutar como comando: contenido entre comillas, $(…) y `…`.
function nestedCommands(command) {
  const out = [];
  for (const m of command.matchAll(/"([^"]*)"|'([^']*)'|\$\(([^)]*)\)|`([^`]*)`/g)) out.push(m[1] ?? m[2] ?? m[3] ?? m[4]);
  return out.filter((s) => s && s !== command);
}

function defaultBranch(cwd) {
  return tryRun('git', ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], cwd).replace(/^origin\//, '') || 'main';
}

function checkMerge(args, cwd) {
  const i = args.indexOf('merge');
  const repoArgs = [];
  const positional = [];
  for (let j = 1; j < args.length; j++) {
    const t = args[j];
    if (t === '-R' || t === '--repo') { repoArgs.push('-R', args[++j]); continue; }
    if (t.startsWith('--repo=')) { repoArgs.push('-R', t.slice(7)); continue; }
    if (MERGE_VALUE_FLAGS.has(t)) { j++; continue; }
    if (j > i && !t.startsWith('-')) positional.push(t);
  }
  if (positional.length > 1) deny(`no sé qué PR se mergearía (${positional.join(', ')}).`);
  let pr;
  try {
    pr = JSON.parse(run('gh', ['pr', 'view', ...positional, ...repoArgs, '--json', 'number,statusCheckRollup,files'], cwd));
  } catch (e) {
    deny(`no pude leer el PR (${String(e.message).split('\n')[0]}). Merge bloqueado.`);
  }
  const touched = (pr.files || []).map((f) => f.path).filter((p) => PROTECTED_PATHS.test(p));
  if (touched.length) deny(`el PR #${pr.number} cambia ${touched.join(', ')}; esos archivos controlan la puerta, lo mergea la persona.`);
  const latest = (pr.statusCheckRollup || [])
    .filter((c) => c.name === GATE_CHECK)
    .sort((a, b) => String(b.startedAt || b.completedAt || '').localeCompare(String(a.startedAt || a.completedAt || '')))[0];
  if (!latest) deny(`el PR #${pr.number} no tiene el check ${GATE_CHECK}.`);
  if (latest.conclusion !== 'SUCCESS') {
    deny(`${GATE_CHECK} del PR #${pr.number} está en ${latest.conclusion || latest.status}. ` +
      'Hace falta revisión del commit actual y evidencia (ghosty-dev evidence) antes de mergear.');
  }
}

function checkGh(tokens, cwd) {
  const args = tokens.slice(1);
  const sub = args.find((t) => !t.startsWith('-'));
  const aliases = tryRun('gh', ['alias', 'list'], cwd);
  const alias = aliases.split('\n').find((l) => l.split(':')[0].trim() === sub);
  if (alias && RISKY.test(alias)) deny(`el alias de gh «${sub}» hace merge; usa \`gh pr merge\` directo.`);
  if (sub === 'api' && RISKY.test(args.join(' '))) deny('merge por `gh api` bloqueado; usa `gh pr merge`.');
  if (sub === 'api' && args.includes('graphql') && args.some((t) => t.includes('@') || t === '--input')) {
    deny('`gh api graphql` con archivo de entrada bloqueado: no puedo ver si hace merge.');
  }
  const pr = args.indexOf('pr');
  if (pr !== -1 && args[pr + 1] === 'merge') checkMerge(tokens, cwd);
}

function checkGit(tokens, cwd) {
  let dir = cwd;
  let j = 1;
  for (; j < tokens.length; j++) {
    const t = tokens[j];
    if (t === '-c' || t.startsWith('--config-env') || t.startsWith('-c')) {
      if (RISKY.test(tokens.join(' ')) || tokens.slice(j).some((x) => x.startsWith('alias.'))) deny('`git -c` junto con push bloqueado.');
      if (t === '-c') j++;
      continue;
    }
    if (t === '-C') { dir = tokens[++j]; continue; }
    if (GIT_GLOBAL_VALUE_FLAGS.has(t)) { j++; continue; }
    if (!t.startsWith('-')) break;
  }
  const sub = tokens[j];
  if (!sub) return;
  const alias = tryRun('git', ['config', '--get', `alias.${sub}`], dir);
  if (alias && (RISKY.test(alias) || alias.startsWith('!'))) deny(`el alias de git «${sub}» (${alias}) puede hacer push; usa \`git push\` directo.`);
  if (sub !== 'push') return;

  const main = defaultBranch(dir);
  const rest = tokens.slice(j + 1);
  if (rest.some((t) => ['--all', '--mirror', '--branches'].includes(t))) deny(`push --all/--mirror bloqueado (incluye ${main}).`);
  const positional = [];
  for (let k = 0; k < rest.length; k++) {
    if (PUSH_VALUE_FLAGS.has(rest[k])) { k++; continue; }
    if (!rest[k].startsWith('-')) positional.push(rest[k]);
  }
  const [remote, ...refspecs] = positional;
  if (!remote || refspecs.length === 0) {
    deny('para hacer push di el remoto y la rama, por ejemplo `git push -u origin ghosty-dev/3-salud`.');
  }
  const current = tryRun('git', ['rev-parse', '--abbrev-ref', 'HEAD'], dir);
  for (const spec of refspecs) {
    const [src, dstRaw] = spec.replace(/^\+/, '').split(':');
    let dst = dstRaw === undefined ? src : dstRaw;
    if (dst === 'HEAD' || dst === '@') dst = current;
    dst = dst.replace(/^refs\/heads\//, '').replace(/^heads\//, '');
    if (dst === main) deny(`push directo a ${main} bloqueado. Trabaja en la rama del pendiente y abre un PR (la persona puede hacer el push ella misma).`);
  }
}

function analyze(command, cwd, depth = 0) {
  if (depth > 3) deny('comando demasiado anidado para analizarlo.');
  if (INDIRECT.test(command) && RISKY.test(command)) deny('push/merge dentro de otro shell, intérprete o script bloqueado; córrelo como comando directo.');
  for (const segment of command.split(/&&|\|\||[;|&\n]/)) {
    const tokens = tokenize(segment);
    const at = tokens.findIndex((t) => /(^|\/)(git|gh)$/.test(t));
    if (at !== -1) {
      const args = [tokens[at].split('/').pop(), ...tokens.slice(at + 1)];
      if (args[0] === 'gh') checkGh(args, cwd); else checkGit(args, cwd);
    }
  }
  for (const nested of nestedCommands(command)) analyze(nested, cwd, depth + 1);
}

let input = '';
process.stdin.on('data', (c) => { input += c; });
process.stdin.on('end', () => {
  let payload;
  try { payload = JSON.parse(input); } catch { process.exit(0); }
  const command = payload?.tool_input?.command;
  if (typeof command !== 'string') process.exit(0);
  analyze(command, payload.cwd || process.cwd());
  process.exit(0);
});
