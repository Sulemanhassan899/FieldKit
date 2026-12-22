#!/usr/bin/env bash
# Capture current local work context for attach.
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
echo "WORKSPACE=$WS"
if git -C "$WS" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "GIT_BRANCH=$(git -C "$WS" branch --show-current 2>/dev/null || true)"
  echo "GIT_STATUS_BEGIN"
  git -C "$WS" status --short | head -80
  echo "GIT_STATUS_END"
  echo "GIT_DIFF_STAT_BEGIN"
  git -C "$WS" diff --stat | head -40
  echo "GIT_DIFF_STAT_END"
else
  echo "GIT_BRANCH="
fi
echo "RECENT_FILES_BEGIN"
find "$WS" -type f \( -name '*.dart' -o -name '*.py' -o -name '*.ts' -o -name '*.js' -o -name '*.kt' -o -name '*.swift' -o -name '*.java' -o -name '*.html' -o -name '*.css' -o -name '*.json' \) \
  ! -path '*/.*' ! -path '*/build/*' ! -path '*/node_modules/*' ! -path '*/.dart_tool/*' \
  -mtime -2 2>/dev/null | head -40
echo "RECENT_FILES_END"
