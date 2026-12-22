#!/usr/bin/env bash
# Pick the platform reviewer. If none exists, use the built kit reviewer.
set -euo pipefail
PLATFORM="${1:-${KIT_PLATFORM:-cursor}}"
PLATFORM="$(printf '%s' "$PLATFORM" | tr '[:upper:]' '[:lower:]')"
case "$PLATFORM" in
  cursor|cursor-ide|grok-build-cursor)
    echo "Use Cursor Bugbot, /agent-review, and Security Review"
    ;;
  claude|claude-code)
    echo "Use Claude Code /code-review and /review"
    ;;
  codex|openai-codex)
    echo "Use Codex /review and @codex review"
    ;;
  copilot|github-copilot)
    echo "Use GitHub Copilot /review"
    ;;
  gemini|gemini-cli)
    if command -v gemini >/dev/null 2>&1; then
      echo "Use Gemini CLI /code-review if present, else built kit reviewer"
    else
      echo "Gemini reviewer missing; use built kit reviewer"
    fi
    ;;
  grok|grok-build)
    echo "Grok Build has no dedicated /review; use built kit reviewer"
    ;;
  *)
    echo "No platform reviewer found; use built kit reviewer"
    ;;
esac
