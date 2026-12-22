#!/usr/bin/env bash
# Install adapters. Stay in the current chat after this.
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
chmod +x "$KIT"/core/*.sh "$KIT"/core/*.py "$KIT"/review/*.sh "$KIT"/github/*.py "$KIT"/tests/*.sh "$KIT"/install.sh "$KIT"/FieldKit.command "$KIT"/Open-Dashboard.command "$KIT"/open-dashboard.mjs "$KIT"/FieldKit.app/Contents/MacOS/FieldKit
chmod +x "$KIT"/qa/tools/*.sh 2>/dev/null || true
chmod +x "$KIT"/archify/tools/*.sh 2>/dev/null || true

# Cursor / Grok Build adapter
mkdir -p "$HOME/.cursor/rules" "$HOME/.cursor/skills"
cp "$KIT/adapters/cursor/wake.mdc" "$HOME/.cursor/rules/fieldkit.mdc"
rm -f "$HOME/.cursor/rules/hassan-agent-kit.mdc"
# Replace old duplicate wake rules with the new kit rule
cp "$KIT/adapters/cursor/wake.mdc" "$HOME/.cursor/rules/qa-archify-wake-global.mdc"
cp "$KIT/adapters/cursor/wake.mdc" "$HOME/.cursor/rules/qa-wake-global.mdc"
cp "$KIT/adapters/cursor/wake.mdc" "$HOME/.cursor/rules/archify-wake-global.mdc"

for s in wake-and-attach session-context project-summary platform-review doctor; do
  mkdir -p "$HOME/.cursor/skills/$s"
  cp "$KIT/skills/$s/SKILL.md" "$HOME/.cursor/skills/$s/SKILL.md"
done

# Other platform adapters: copy files into the kit adapters folder; user tools read them from the kit
mkdir -p "$HOME/.claude" "$HOME/.codex" "$HOME/.gemini"
# Do not overwrite existing personal files blindly; write kit pointers
grep -q 'FieldKit' "$HOME/.claude/CLAUDE.md" 2>/dev/null || cat "$KIT/adapters/claude/CLAUDE.md" >> "$HOME/.claude/CLAUDE.md"
grep -q 'FieldKit' "$HOME/.codex/AGENTS.md" 2>/dev/null || cat "$KIT/adapters/codex/AGENTS.md" >> "$HOME/.codex/AGENTS.md"
grep -q 'FieldKit' "$HOME/.gemini/GEMINI.md" 2>/dev/null || cat "$KIT/adapters/gemini/GEMINI.md" >> "$HOME/.gemini/GEMINI.md"

echo "Installed FieldKit"
echo "Kit: $KIT"
echo "Stay in the current chat. Say: wake up"
