#!/usr/bin/env bash
# Desbloquea los pendientes que dependían de un issue recién cerrado.
# Uso: GH_REPO=owner/repo unblock.sh <issue-cerrado>
# Convención: sección «## Bloqueado por» con renglones «- #<n>» + etiqueta ghosty-dev:bloqueado.
set -euo pipefail
closed="$1"
repo="${GH_REPO:?GH_REPO requerido}"

gh api --paginate "repos/$repo/issues?state=open&per_page=100" \
  --jq ".[] | select((.pull_request|not) and (.body // \"\" | test(\"(?m)^- #${closed}\\\\s*$\"))) | .number" |
while read -r n; do
  body=$(gh api "repos/$repo/issues/$n" --jq '.body')
  # Tacha el bloqueo resuelto (idempotente: «- ~~#n~~» ya no coincide).
  new=$(printf '%s' "$body" | sed -E "s/^- #${closed}[[:space:]]*\$/- ~~#${closed}~~ (cerrado)/")
  [ "$new" = "$body" ] || gh api -X PATCH "repos/$repo/issues/$n" -f body="$new" >/dev/null
  # ¿Quedan bloqueos abiertos en la sección?
  section=$(printf '%s\n' "$new" | awk '/^## Bloqueado por/{f=1;next} /^## /{f=0} f')
  still=""
  for b in $(printf '%s\n' "$section" | grep -oE '^- #[0-9]+' | grep -oE '[0-9]+'); do
    [ "$(gh api "repos/$repo/issues/$b" --jq .state)" = "open" ] && still="$still #$b"
  done
  if [ -z "$still" ]; then
    gh api -X DELETE "repos/$repo/issues/$n/labels/ghosty-dev:bloqueado" >/dev/null 2>&1 || true
    gh api "repos/$repo/issues/$n/labels" -f 'labels[]=ghosty-dev:por-hacer' >/dev/null
    gh api "repos/$repo/issues/$n/comments" -f body="Desbloqueado: se cerró #${closed}." >/dev/null
    echo "#$n desbloqueado"
  else
    echo "#$n sigue bloqueado por:$still"
  fi
done
