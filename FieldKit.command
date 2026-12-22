#!/bin/bash
# Double-click on macOS to open the FieldKit dashboard.
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required to open the dashboard."
  echo "Install Node.js, then double-click this file again."
  read -r _
  exit 1
fi
node ./open-dashboard.mjs
