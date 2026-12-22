#!/usr/bin/env bash
set -euo pipefail
WS="${1:-$(pwd)}"
KIT="${FIELDKIT_HOME:-$HOME/Documents/FieldKit}"
bash "$KIT/core/attach.sh" "$WS"
eval "$(bash "$KIT/core/resolve-roots.sh" "$WS")"
bash "$KIT/archify/tools/ensure-live-guide.sh" "$ARCHIFY_ROOT" overview || true
