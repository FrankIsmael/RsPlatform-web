# Compartido por pre-commit y pre-push (se incluye con «.», no se ejecuta).

# Lee rutas por stdin; tiene éxito si hay al menos una y todas son docs.
only_docs() {
  found=0
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    found=1
    case "$f" in
      AGENTS.md | CLAUDE.md | CLAUDE.local.md | prd.md) return 1 ;;
      docs/* | *.md) ;;
      *) return 1 ;;
    esac
  done
  [ "$found" = 1 ]
}

# Archivos que cambian los refs que pre-push recibe por stdin.
# Imprime ALL si no hay rango (rama nueva sin base común): entonces corre todo.
pushed_files() {
  zero=0000000000000000000000000000000000000000
  while read -r _lref lsha _rref rsha; do
    [ "$lsha" = "$zero" ] && continue
    if [ "$rsha" = "$zero" ]; then
      rsha=$(git merge-base "$lsha" origin/main 2>/dev/null) || { echo ALL; continue; }
    fi
    git diff --name-only "$rsha" "$lsha" 2>/dev/null || echo ALL
  done
}

step() {
  label=$1
  shift
  start=$(date +%s)
  printf '› %s\n' "$label"
  "$@" || { printf '✗ falló: %s (--no-verify salta los hooks; el CI del PR es el respaldo)\n' "$label" >&2; exit 1; }
  printf '✓ %s (%ss)\n' "$label" "$(($(date +%s) - start))"
}
