#!/usr/bin/env bash
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

find_tsx() {
  local dir="$1"
  while [[ "$dir" != "/" ]]; do
    if [[ -x "$dir/node_modules/.bin/tsx" ]]; then
      printf '%s\n' "$dir/node_modules/.bin/tsx"
      return 0
    fi
    dir="$(dirname "$dir")"
  done
  return 1
}

TSX="$(find_tsx "$PWD" || find_tsx "$SKILL_DIR" || true)"
if [[ -n "${TSX}" ]]; then
  exec "$TSX" "$SKILL_DIR/scripts/cli.ts" "$@"
fi

exec npx --yes tsx "$SKILL_DIR/scripts/cli.ts" "$@"
