#!/usr/bin/env bash
# PreToolUse guard: blocks tool calls that dump large output into context.
# Exit 2 = block; stderr goes back to Claude so it retries the right way.
set -euo pipefail

# Args: directorios que un grep recursivo debe excluir (default: generated; this repo passes .next and node_modules).
required_excludes=("${@:-generated}")

input=$(cat)
tool=$(jq -r '.tool_name' <<<"$input")

block() { echo "context-guard: $1" >&2; exit 2; }

case "$tool" in
  Bash)
    cmd=$(jq -r '.tool_input.command // ""' <<<"$input")

    # grep recursivo sin excluir código generado (src/generated contiene el schema Prisma entero en una línea)
    if grep -Eq '(^|[;&|(]|\s)grep\s+([^|;&]*\s)?(-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)(\s|$)' <<<"$cmd"; then
      for d in "${required_excludes[@]}"; do
        if ! grep -qF -- "--exclude-dir=$d" <<<"$cmd"; then
          flags=$(printf -- '--exclude-dir=%s ' "${required_excludes[@]}")
          block "recursive grep without exclusions. Use the Grep tool, or rg in Bash (both respect .gitignore), or add ${flags}to grep; run -l/-c first and pipe through head."
        fi
      done
    fi

    # cat de archivos completos (se permiten heredocs, redirecciones y cat ... | head/tail/grep/wc/jq)
    if grep -Eq '(^|[;&|(]|\s)cat\s+[^<>[:space:]-]' <<<"$cmd" \
       && ! grep -Eq '\|\s*(head|tail|grep|wc|jq)\b' <<<"$cmd"; then
      block "don't cat whole files. Locate with Grep (-n), then Read with offset/limit, or pipe through head/tail/grep."
    fi
    ;;

  Read)
    path=$(jq -r '.tool_input.file_path // ""' <<<"$input")
    has_range=$(jq -r '(.tool_input.offset != null) or (.tool_input.limit != null)' <<<"$input")
    [[ "$has_range" == "true" || ! -f "$path" ]] && exit 0
    case "$path" in
      *.png|*.jpg|*.jpeg|*.gif|*.webp|*.pdf|*.ipynb) exit 0 ;;
    esac
    lines=$(wc -l <"$path" | tr -d ' ')
    if (( lines > 300 )); then
      block "$path has $lines lines. Grep -n for what you need, then Read with offset/limit around the hit."
    fi
    ;;
esac
exit 0
