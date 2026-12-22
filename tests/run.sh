#!/usr/bin/env bash
# Kit self-check. Exit 0 only if all asserts pass.
set -euo pipefail
KIT="$(cd "$(dirname "$0")/.." && pwd)"
fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "PASS: $*"; }

# 1. Core scripts exist
for f in core/detect-project.sh core/attach.sh core/resolve-roots.sh core/doctor.sh review/route.sh install.sh; do
  [ -x "$KIT/$f" ] || fail "missing executable $f"
done
pass "core executables exist"

# 2. Detect Obecno as Flutter
out="$(bash "$KIT/core/detect-project.sh" /Users/hassan/Downloads/obecno)"
echo "$out" | grep -q 'PROJECT_TYPE=flutter' || fail "obecno not detected as flutter: $out"
pass "detect flutter"

# 3. Attach writes summary outside app repo
bash "$KIT/core/attach.sh" /Users/hassan/Downloads/obecno >/tmp/kit-attach.out
SUM="$KIT/projects/obecno/summary.md"
[ -f "$SUM" ] || fail "summary.md missing"
grep -qi 'obecno' "$SUM" || fail "summary missing project name"
grep -qi 'flutter' "$SUM" || fail "summary missing flutter"
pass "attach summary"

# 4. Resolve roots point at new kit
eval "$(bash "$KIT/core/resolve-roots.sh" /Users/hassan/Downloads/obecno)"
echo "$ARCHIFY_ROOT" | grep -q 'FieldKit/projects/obecno' || fail "ARCHIFY_ROOT=$ARCHIFY_ROOT"
echo "$QA_ROOT" | grep -q 'FieldKit/projects/obecno' || fail "QA_ROOT=$QA_ROOT"
pass "resolve roots"

# 5. Reviewer router
routed="$(bash "$KIT/review/route.sh" cursor)"
echo "$routed" | grep -qi 'bugbot\|agent-review\|security review' || fail "cursor reviewer: $routed"
routed="$(bash "$KIT/review/route.sh" grok)"
echo "$routed" | grep -qi 'fallback\|kit reviewer\|built' || fail "grok reviewer: $routed"
pass "review router"

# 6. Dashboard has required tabs
html="$KIT/projects/obecno/live-guide/index.html"
for tab in overview system qa review security skills github release; do
  grep -q "data-tab=\"$tab\"" "$html" || fail "dashboard missing tab $tab"
done
pass "dashboard tabs"

# 7. CodeRabbit is not part of the kit brain
if grep -Rqi 'coderabbit' "$KIT/core" "$KIT/review" "$KIT/WAKE.md" "$KIT/README.md" 2>/dev/null; then
  fail "CodeRabbit still referenced in kit brain"
fi
pass "no CodeRabbit in kit brain"

# 8. Awesome skills library stored
count="$(find "$KIT/library/awesome-skills" -name SKILL.md | wc -l | tr -d ' ')"
[ "$count" -ge 3899 ] || fail "awesome skills count $count < 3899"
pass "awesome skills library $count"

# 9. Doctor runs
bash "$KIT/core/doctor.sh" /Users/hassan/Downloads/obecno >/tmp/kit-doctor.out
grep -qi 'run\|test\|ship' /tmp/kit-doctor.out || fail "doctor output weak"
pass "doctor"


# 10. Full overview brief
[ -x "$KIT/core/build-overview.py" ] || fail "missing core/build-overview.py"
python3 "$KIT/core/build-overview.py" /Users/hassan/Downloads/obecno "$KIT/projects/obecno" >/tmp/kit-overview.out
python3 - << 'PY2'
import json, pathlib, sys
p = pathlib.Path("/Users/hassan/Documents/FieldKit/projects/obecno/overview.json")
d = json.loads(p.read_text())
need = ["project_name","full_summary","last_push","security","work_summary","github_actions"]
missing = [k for k in need if k not in d]
if missing:
    print("missing overview keys", missing)
    sys.exit(1)
if not d["full_summary"] or "flutter" not in d["full_summary"].lower():
    print("full_summary weak")
    sys.exit(1)
if "sha" not in (d.get("last_push") or {}) and "error" not in (d.get("last_push") or {}):
    print("last_push missing")
    sys.exit(1)
print("overview-ok")
PY2
pass "full overview brief"

# 11. GitHub action asks for confirm on push
[ -x "$KIT/github/run-action.py" ] || fail "missing github/run-action.py"
set +e
python3 "$KIT/github/run-action.py" --workspace /Users/hassan/Downloads/obecno --action push --branch current >/tmp/kit-gh-noconfirm.out 2>&1
code=$?
set -e
[ "$code" -ne 0 ] || fail "push without confirm should fail"
grep -qi 'confirm' /tmp/kit-gh-noconfirm.out || fail "push prompt missing confirm"
pass "github push requires confirm"

# 12. Dashboard overview has summary, push, security, GitHub buttons, work summary
html="$KIT/projects/obecno/live-guide/index.html"
grep -q 'id="kit-last-push"' "$html" || fail "overview missing last push"
grep -q 'id="kit-overview-security"' "$html" || fail "overview missing security"
grep -q 'id="kit-github-actions"' "$html" || fail "overview missing github buttons"
grep -q 'id="kit-work-summary"' "$html" || fail "overview missing work summary"
grep -q 'id="kit-work-review"' "$html" || fail "review tab missing work summary"
grep -q 'id="gh-modal"' "$html" || fail "github prompt modal missing"
pass "dashboard overview and tab work summaries"

# 13. Skills tab catalog has name, how to run, and what it does
[ -x "$KIT/core/build-skills-table.py" ] || fail "missing core/build-skills-table.py"
python3 "$KIT/core/build-skills-table.py" "$KIT/projects/obecno" >/tmp/kit-skills-table.out
python3 - << 'PY3'
import json, pathlib, sys
p = pathlib.Path("/Users/hassan/Documents/FieldKit/projects/obecno/skills.json")
d = json.loads(p.read_text())
tables = d.get("tables") or {}
need = ["agent_skills", "agent_commands", "github_commands"]
missing = [k for k in need if k not in tables]
if missing:
    print("missing tables", missing)
    sys.exit(1)
for key in need:
    rows = tables[key]
    if not rows:
        print("empty table", key)
        sys.exit(1)
    row = rows[0]
    for field in ("name", "run", "does"):
        if not row.get(field):
            print("row missing", field, "in", key)
            sys.exit(1)
names = " ".join(r["name"] for r in tables["github_commands"]).lower()
if "gh auth" not in names or "gh pr" not in names:
    print("github table missing gh auth/pr")
    sys.exit(1)
runs = " ".join(r["run"] for r in tables["agent_commands"]).lower()
if "wake up" not in runs:
    print("agent commands missing wake up")
    sys.exit(1)
print("skills-table-ok")
PY3
js="$KIT/projects/obecno/live-guide/kit-panels.js"
grep -q 'kit-table' "$js" || fail "skills renderer missing table class"
pass "skills command tables"

# 14. Full Awesome Skills library by category
[ -x "$KIT/core/build-skills-library.py" ] || fail "missing core/build-skills-library.py"
python3 "$KIT/core/build-skills-library.py" >/tmp/kit-skills-lib.out
python3 - << 'PY4'
import json, pathlib, sys
p = pathlib.Path("/Users/hassan/Documents/FieldKit/library/skills-by-category.json")
d = json.loads(p.read_text())
if int(d.get("count") or 0) < 3899:
    print("library count", d.get("count"))
    sys.exit(1)
cats = d.get("categories") or []
if len(cats) < 50:
    print("too few categories", len(cats))
    sys.exit(1)
skill_total = sum(len(c.get("skills") or []) for c in cats)
if skill_total < 3899:
    print("skills in categories", skill_total)
    sys.exit(1)
print("library-ok", d.get("count"), "categories", len(cats))
PY4
pass "awesome skills library by category"

# 15. Dashboard launchers for Mac and Windows
[ -x "$KIT/FieldKit.app/Contents/MacOS/FieldKit" ] || fail "missing FieldKit.app"
[ -f "$KIT/FieldKit.app/Contents/Resources/FieldKit.icns" ] || fail "missing FieldKit.app icon"
[ -f "$KIT/FieldKit.exe" ] || fail "missing FieldKit.exe"
[ -f "$KIT/FieldKit.command" ] || fail "missing FieldKit.command"
[ -f "$KIT/FieldKit.bat" ] || fail "missing FieldKit.bat"
[ -f "$KIT/open-dashboard.mjs" ] || fail "missing open-dashboard.mjs"
[ -f "$KIT/assets/logo.png" ] || fail "missing assets/logo.png"
[ -f "$KIT/dashboard/logo.png" ] || fail "missing dashboard/logo.png"
grep -q 'FieldKit' "$KIT/README.md" || fail "README missing FieldKit"
grep -q 'git clone https://github.com/Sulemanhassan899/FieldKit.git' "$KIT/README.md" || fail "README missing clone command"
grep -q 'wake up' "$KIT/README.md" || fail "README missing wake up"
grep -q 'brand-mark" src="./logo.png"' "$KIT/dashboard/index.html" || fail "dashboard logo missing"
pass "dashboard launchers exist"

# 16. Unattached dashboard payload
[ -x "$KIT/core/build-unattached-dashboard.py" ] || fail "missing core/build-unattached-dashboard.py"
python3 "$KIT/core/build-unattached-dashboard.py" >/tmp/kit-unattached.out
python3 - << 'PY5'
import json, pathlib, sys
p = pathlib.Path("/Users/hassan/Documents/FieldKit/dashboard/overview.json")
d = json.loads(p.read_text())
if d.get("attached") is not False:
    print("expected attached false")
    sys.exit(1)
text = (d.get("full_summary") or "") + " " + (d.get("work_summary") or {}).get("text","")
if "no project" not in text.lower() and "not attached" not in text.lower():
    print("unattached summary weak", text)
    sys.exit(1)
actions = d.get("github_actions") or []
ids = [a.get("id") for a in actions]
if "status" not in ids or "push" not in ids or len(ids) < 9:
    print("unattached github_actions missing", ids)
    sys.exit(1)
print("unattached-ok")
PY5
pass "unattached dashboard payload"

echo "ALL_PASS"
