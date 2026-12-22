#!/usr/bin/env bash
# Built kit reviewer. Writes findings from the current git diff. Does not edit app source.
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
KIT="${FIELDKIT_HOME:-$HOME/Documents/FieldKit}"
eval "$(bash "$KIT/core/resolve-roots.sh" "$WS")"
mkdir -p "$PROJECT_ROOT/review"
python3 - "$WS" "$PROJECT_ROOT/review/findings.json" << 'PY'
import json, subprocess, sys, pathlib, datetime
ws, out = sys.argv[1], pathlib.Path(sys.argv[2])
findings = []
try:
    diff = subprocess.check_output(["git", "-C", ws, "diff", "--", "."], text=True, stderr=subprocess.DEVNULL)
except Exception:
    diff = ""
if not diff.strip():
    try:
        diff = subprocess.check_output(["git", "-C", ws, "diff", "HEAD"], text=True, stderr=subprocess.DEVNULL)
    except Exception:
        diff = ""
if "TODO" in diff:
    findings.append({"severity":"low","location":"diff","finding":"Diff still contains TODO"})
low = diff.lower()
if "password" in low or "api_key" in low or "secret" in low:
    findings.append({"severity":"high","location":"diff","finding":"Diff may contain a secret-like string. Check before commit."})
if not diff.strip():
    findings.append({"severity":"info","location":"repo","finding":"No local diff to review"})
payload = {
  "reviewer": "built kit reviewer",
  "updated": datetime.datetime.now().isoformat(timespec="seconds"),
  "findings": findings,
}
out.write_text(json.dumps(payload, indent=2))
print(json.dumps(payload, indent=2))
PY
