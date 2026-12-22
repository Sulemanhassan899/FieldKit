#!/usr/bin/env bash
# Lightweight secret-name scan. Does not print secret values.
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
KIT="${FIELDKIT_HOME:-$HOME/Documents/FieldKit}"
eval "$(bash "$KIT/core/resolve-roots.sh" "$WS")"
mkdir -p "$PROJECT_ROOT/security"
python3 - "$WS" "$PROJECT_ROOT/security/scan.json" << 'PY'
import json, os, pathlib, datetime, sys
ws, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
findings = []
skip = {'.git', 'build', 'node_modules', '.dart_tool', 'Pods'}
needles = ('BEGIN PRIVATE KEY', 'AKIA', 'api_key', 'secret_key')
for root, dirs, files in os.walk(ws):
    dirs[:] = [d for d in dirs if d not in skip and not d.startswith('.')]
    for name in files:
        p = pathlib.Path(root) / name
        if p.suffix.lower() not in {'.dart', '.py', '.js', '.ts', '.json', '.yml', '.yaml', '.env', '.txt', '.md'}:
            continue
        try:
            text = p.read_text(errors='ignore')
        except Exception:
            continue
        for n in needles:
            if n.lower() in text.lower() or n in text:
                findings.append({"file": str(p.relative_to(ws)), "finding": f"Possible secret marker: {n}"})
                break
payload = {"updated": datetime.datetime.now().isoformat(timespec="seconds"), "findings": findings[:50]}
out.write_text(json.dumps(payload, indent=2))
print(f"findings={len(payload['findings'])}")
PY
