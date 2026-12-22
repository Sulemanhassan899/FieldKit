#!/usr/bin/env bash
# Check if a project can run, test, and ship.
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
KIT="${FIELDKIT_HOME:-$HOME/Documents/FieldKit}"
eval "$(bash "$KIT/core/detect-project.sh" "$WS")"
eval "$(bash "$KIT/core/resolve-roots.sh" "$WS")"
echo "Doctor for $PROJECT_NAME ($PROJECT_TYPE)"
ok=0
if [ "$PROJECT_TYPE" != "unknown" ]; then echo "RUN: yes ($RUN_CMD)"; ok=$((ok+1)); else echo "RUN: unknown project type"; fi
if [ -n "$TEST_CMD" ]; then echo "TEST: yes ($TEST_CMD)"; ok=$((ok+1)); else echo "TEST: missing"; fi
if [ -n "$BUILD_CMD" ]; then echo "SHIP: yes ($BUILD_CMD)"; ok=$((ok+1)); else echo "SHIP: missing"; fi
if [ -f "$PROJECT_ROOT/summary.md" ]; then echo "SUMMARY: present"; else echo "SUMMARY: missing (run attach)"; fi
if [ -d "$PROJECT_ROOT/live-guide" ]; then echo "DASHBOARD: present"; else echo "DASHBOARD: missing"; fi
echo "SCORE=$ok/3"
