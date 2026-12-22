#!/usr/bin/env bash
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
KIT="${FIELDKIT_HOME:-$HOME/Documents/FieldKit}"
NAME="$(basename "$WS")"
ROOT="$KIT/projects/$NAME"
mkdir -p "$ROOT"/{qa,live-guide,review,security,github}
echo "$ROOT"
