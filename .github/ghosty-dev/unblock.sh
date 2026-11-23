#!/usr/bin/env bash
# Desbloquea los pendientes que dependían de un issue recién cerrado.
# Uso: GH_REPO=owner/repo unblock.sh <issue-cerrado>
# Convención: sección «## Bloqueado por» con renglones «- #<n>» + etiqueta ghosty-dev:bloqueado.
# Sólo se tocan pendientes abiertos con esa etiqueta, y sólo renglones dentro de esa sección.
# Reconciliación: en cada pendiente bloqueado se tachan TODOS los bloqueos ya cerrados (no sólo <issue-cerrado>),
# así una corrida perdida o fallida la repara la siguiente.
set -euo pipefail
closed="${1:?número del issue cerrado requerido}"
repo="${GH_REPO:?GH_REPO requerido}"
[[ "$closed" =~ ^[0-9]+$ ]] || { echo "número inválido: $closed" >&2; exit 2; }
label='ghosty-dev:bloqueado'

# Renglones de la sección «## Bloqueado por» (sin \r).
section() {
  awk '{ sub(/\r$/, "") } /^## /{ f = ($0 ~ /^## Bloqueado por[[:space:]]*$/); next } f'
}

# Tacha, sólo dentro de la sección, los bloqueos de la lista (separados por espacios). Conserva \r y texto extra.
strike() {
  awk -v done=" $1 " '
    { line = $0; cr = ""; if (sub(/\r$/, "", line)) cr = "\r" }
    line ~ /^## / { f = (line ~ /^## Bloqueado por[[:space:]]*$/) }
    f && match(line, /^- #[0-9]+/) {
      n = substr(line, 4, RLENGTH - 3)
      rest = substr(line, RLENGTH + 1)
      if (index(done, " " n " ")) {
        sub(/^[[:space:]]+$/, "", rest)
        line = "- ~~#" n "~~ (cerrado)" rest
      }
    }
    { printf "%s%s\n", line, cr }'
}

gh api --paginate "repos/$repo/issues?state=open&labels=$label&per_page=100" \
  --jq ".[] | select((.pull_request|not) and any(.labels[]; (if type == \"object\" then .name else . end) == \"$label\")) | .number" |
while read -r n; do
  # El centinela «x» conserva los saltos de línea finales que $(…) quitaría; --jq agrega un \n propio que se quita.
  body=$(gh api "repos/$repo/issues/$n" --jq '.body // ""'; printf x); body="${body%x}"; body="${body%$'\n'}"
  entries=$(printf '%s' "$body" | section | grep -cE '^- (~~)?#[0-9]+' || true)
  if [ "$entries" = "0" ]; then
    echo "#$n no tiene bloqueos en «## Bloqueado por»: no se toca"
    continue
  fi
  blocks=$(printf '%s' "$body" | section | grep -oE '^- #[0-9]+' | grep -oE '[0-9]+' || true)
  done_list="" still=""
  for b in $blocks; do
    if [ "$(gh api "repos/$repo/issues/$b" --jq .state)" = "closed" ]; then
      done_list="$done_list $b"
    else
      still="$still #$b"
    fi
  done
  if [ -n "$done_list" ]; then
    new=$(printf '%s' "$body" | strike "$done_list"; printf x); new="${new%x}"
    # awk siempre termina en \n: respeta si el original no lo tenía.
    [[ "$body" == *$'\n' ]] || new="${new%$'\n'}"
    # El cuerpo va por stdin: como argumento, uno de >128 KB rebasa el límite de Linux («Argument list too long»).
    # --rawfile lee todo de una vez; jq -R parte la entrada en bloques y corrompe caracteres multibyte en la frontera.
    [ "$new" = "$body" ] || printf '%s' "$new" | jq -n --rawfile body /dev/stdin '{body: $body}' | gh api -X PATCH "repos/$repo/issues/$n" --input - >/dev/null
  fi
  if [ -z "$still" ]; then
    # Primero se agrega por-hacer y luego se quita bloqueado: si falla el alta, sigue bloqueado y otra corrida lo retoma.
    gh api "repos/$repo/issues/$n/labels" -f 'labels[]=ghosty-dev:por-hacer' >/dev/null
    gh api -X DELETE "repos/$repo/issues/$n/labels/$label" >/dev/null 2>&1 || true
    gh api "repos/$repo/issues/$n/comments" -f body="Desbloqueado: se cerró #${closed}." >/dev/null
    echo "#$n desbloqueado"
  else
    echo "#$n sigue bloqueado por:$still"
  fi
done
