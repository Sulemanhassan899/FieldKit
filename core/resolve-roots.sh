#!/usr/bin/env bash
# Print QA_ROOT, ARCHIFY_ROOT, PROJECT_ROOT for a workspace.
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
KIT="${FIELDKIT_HOME:-$HOME/Documents/FieldKit}"
NAME="$(basename "$WS")"
PROJECT_ROOT="$KIT/projects/$NAME"
mkdir -p "$PROJECT_ROOT/qa"/{catalog,results,reports,drafts} "$PROJECT_ROOT/review" "$PROJECT_ROOT/security" "$PROJECT_ROOT/live-guide"
echo "KIT=$KIT"
echo "PROJECT_ROOT=$PROJECT_ROOT"
echo "ARCHIFY_ROOT=$PROJECT_ROOT"
echo "QA_ROOT=$PROJECT_ROOT/qa"
echo "DASHBOARD_ROOT=$PROJECT_ROOT/live-guide"
