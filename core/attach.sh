#!/usr/bin/env bash
# Attach kit to a workspace in the current session. Read-only on app source.
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
KIT="${FIELDKIT_HOME:-$HOME/Documents/FieldKit}"
eval "$(bash "$KIT/core/detect-project.sh" "$WS")"
eval "$(bash "$KIT/core/resolve-roots.sh" "$WS")"
mkdir -p "$PROJECT_ROOT" "$QA_ROOT" "$PROJECT_ROOT/review" "$PROJECT_ROOT/security" "$PROJECT_ROOT/github"
CONTEXT="$(bash "$KIT/core/session-context.sh" "$WS")"
README=""
for f in README.md readme.md README; do
  if [ -f "$WS/$f" ]; then README="$WS/$f"; break; fi
done
REVIEW="$(bash "$KIT/review/route.sh" "${KIT_PLATFORM:-cursor}")"
ACTIVE_SKILLS="wake-and-attach, session-context, project-summary, human-gates, doctor, platform-review"
case "$PROJECT_TYPE" in
  flutter) ACTIVE_SKILLS="$ACTIVE_SKILLS, flutter-expert, mobile-design, mobile-security-coder" ;;
  ios|android|react-native) ACTIVE_SKILLS="$ACTIVE_SKILLS, mobile-developer, mobile-design, mobile-security-coder" ;;
  python) ACTIVE_SKILLS="$ACTIVE_SKILLS, python-testing-patterns" ;;
  web|web-static) ACTIVE_SKILLS="$ACTIVE_SKILLS, javascript-testing-patterns, frontend-design, e2e-testing-patterns" ;;
  java|go|rust) ACTIVE_SKILLS="$ACTIVE_SKILLS, api-design-principles" ;;
esac
SUMMARY="$PROJECT_ROOT/summary.md"
{
  echo "# $PROJECT_NAME summary"
  echo
  echo "- Workspace: \`$WS\`"
  echo "- Type: $PROJECT_TYPE"
  echo "- Run: \`$RUN_CMD\`"
  echo "- Test: \`$TEST_CMD\`"
  echo "- Build: \`$BUILD_CMD\`"
  echo "- Reviewer: $REVIEW"
  echo "- Active skills: $ACTIVE_SKILLS"
  echo
  echo "## README"
  if [ -n "$README" ]; then
    head -40 "$README"
  else
    echo "No README found."
  fi
  echo
  echo "## Current work"
  echo '```'
  echo "$CONTEXT"
  echo '```'
} > "$SUMMARY"

python3 - "$PROJECT_ROOT" "$PROJECT_NAME" "$PROJECT_TYPE" "$WS" "$RUN_CMD" "$TEST_CMD" "$BUILD_CMD" "$REVIEW" "$ACTIVE_SKILLS" << 'PY'
import json, sys, pathlib, datetime
root, name, typ, ws, run, test, build, review, skills = sys.argv[1:]
p = pathlib.Path(root)
overview = {
  "project_name": name,
  "project_type": typ,
  "workspace": ws,
  "run": run,
  "test": test,
  "build": build,
  "reviewer": review,
  "active_skills": [s.strip() for s in skills.split(",") if s.strip()],
  "updated": datetime.datetime.now().isoformat(timespec="seconds"),
  "next_step": "Read this summary, then ask to plan, fix, test, review, or ship.",
  "gates": ["scope", "risky edits", "commit", "push/merge", "publish", "secrets"],
}
(p / "overview.json").write_text(json.dumps(overview, indent=2))
(p / "skills.json").write_text(json.dumps({"active": overview["active_skills"], "library": "library/awesome-skills"}, indent=2))
PY

[ -f "$PROJECT_ROOT/review/findings.json" ] || echo '{"findings":[]}' > "$PROJECT_ROOT/review/findings.json"
[ -f "$PROJECT_ROOT/security/scan.json" ] || echo '{"findings":[]}' > "$PROJECT_ROOT/security/scan.json"
[ -f "$PROJECT_ROOT/github/status.json" ] || echo '{"branch":"","pr":null,"ci":"unknown"}' > "$PROJECT_ROOT/github/status.json"
python3 "$KIT/core/build-overview.py" "$WS" "$PROJECT_ROOT" >/dev/null
python3 "$KIT/core/build-skills-table.py" "$PROJECT_ROOT" >/dev/null

echo "ATTACHED=$PROJECT_NAME"
echo "SUMMARY=$SUMMARY"
echo "PROJECT_ROOT=$PROJECT_ROOT"
