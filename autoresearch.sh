#!/usr/bin/env bash
# Runs every submodule's tests + typechecks in a psmux session and prints METRIC lines.
# Primary metric: slop_score = non-test source LOC + 1000 * (failing tests + type errors).
set -euo pipefail
cd "$(dirname "$0")"
script=bench/harness.mjs
if command -v node.exe >/dev/null 2>&1 && command -v wslpath >/dev/null 2>&1; then
  exec node.exe "$(wslpath -w "$script")"
fi
exec node "$script"
