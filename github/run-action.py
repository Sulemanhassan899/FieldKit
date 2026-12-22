#!/usr/bin/env python3
"""Run a GitHub/git command after the dashboard collected the needed details."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

MUTATING = {"pull", "commit", "push", "branch", "checkout", "pr_create", "pr_merge"}
SAFE_BRANCH = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._/-")


def emit(obj, code=0):
    print(json.dumps(obj, indent=2))
    return code


def run(cmd, cwd, timeout=60):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    out = ((p.stdout or "") + ("\n" + p.stderr if p.stderr else "")).strip()
    return p.returncode, out


def dirty(cwd: Path) -> list[str]:
    code, out = run(["git", "status", "--short"], cwd)
    if code != 0:
        return []
    return [ln for ln in out.splitlines() if ln.strip()]


def current_branch(cwd: Path) -> str:
    _, out = run(["git", "branch", "--show-current"], cwd)
    return out.strip()


def valid_branch(name: str) -> bool:
    if not name or name.startswith("-") or ".." in name or name.endswith("/") or name.startswith("/"):
        return False
    return all(ch in SAFE_BRANCH for ch in name)


def need(action, missing, prompts, extra=None):
    payload = {
        "ok": False,
        "action": action,
        "need": missing,
        "prompts": prompts,
        "message": "Need more details before this command can run.",
    }
    if extra:
        payload.update(extra)
    if "confirm" in missing:
        payload["message"] = "Confirm this command before it runs."
    return emit(payload, 2)


def prompts_for(action, dirty_files):
    if action == "status":
        return []
    if action == "fetch":
        return []
    if action == "pull":
        return [{"id": "confirm", "label": "Pull latest commits into this branch?", "type": "confirm"}]
    if action == "commit":
        return [
            {"id": "commit_message", "label": "Commit name", "type": "text"},
            {"id": "confirm", "label": "Create this commit?", "type": "confirm"},
        ]
    if action == "push":
        prompts = [
            {
                "id": "branch_mode",
                "label": "Push to the current branch or a new branch?",
                "type": "choice",
                "options": [
                    {"id": "current", "label": "Current branch"},
                    {"id": "new", "label": "New branch"},
                ],
            },
            {"id": "branch_name", "label": "New branch name", "type": "text", "when": {"branch_mode": "new"}},
        ]
        if dirty_files:
            prompts.append({"id": "commit_message", "label": "Commit name", "type": "text"})
        else:
            prompts.append(
                {
                    "id": "commit_message",
                    "label": "Commit name (optional, working tree is clean)",
                    "type": "text",
                    "optional": True,
                }
            )
        prompts.append({"id": "confirm", "label": "Push now?", "type": "confirm"})
        return prompts
    if action == "branch":
        return [
            {"id": "branch_name", "label": "New branch name", "type": "text"},
            {"id": "confirm", "label": "Create and switch to this branch?", "type": "confirm"},
        ]
    if action == "checkout":
        return [
            {"id": "branch_name", "label": "Branch to switch to", "type": "text"},
            {"id": "confirm", "label": "Switch branch?", "type": "confirm"},
        ]
    if action == "pr_create":
        return [
            {"id": "title", "label": "Pull request title", "type": "text"},
            {"id": "body", "label": "Pull request summary", "type": "text", "optional": True},
            {"id": "base", "label": "Base branch", "type": "text", "optional": True},
            {"id": "confirm", "label": "Create this pull request?", "type": "confirm"},
        ]
    if action == "pr_merge":
        return [
            {"id": "pr_number", "label": "Pull request number", "type": "text"},
            {"id": "confirm", "label": "Merge this pull request?", "type": "confirm"},
        ]
    return []


def missing_fields(action, args, dirty_files):
    missing = []
    if action == "commit" and not (args.commit_message or "").strip():
        missing.append("commit_message")
    if action == "push":
        if args.branch_mode not in ("current", "new"):
            missing.append("branch_mode")
        if args.branch_mode == "new" and not valid_branch(args.branch_name or ""):
            missing.append("branch_name")
        if dirty_files and not (args.commit_message or "").strip():
            missing.append("commit_message")
    if action in ("branch", "checkout") and not valid_branch(args.branch_name or ""):
        missing.append("branch_name")
    if action == "pr_create" and not (args.title or "").strip():
        missing.append("title")
    if action == "pr_merge" and not str(args.pr_number or "").strip().isdigit():
        missing.append("pr_number")
    if action in MUTATING and args.confirm != "yes":
        missing.append("confirm")
    return missing


def do_commit(cwd: Path, message: str):
    files = dirty(cwd)
    if not files:
        return 1, "Nothing to commit."
    code, out = run(["git", "add", "-A"], cwd)
    if code != 0:
        return code, out
    return run(["git", "commit", "-m", message], cwd)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--workspace", required=True)
    parser.add_argument("--action", required=True)
    parser.add_argument("--branch-mode", dest="branch_mode", default="")
    parser.add_argument("--branch-name", dest="branch_name", default="")
    parser.add_argument("--branch", dest="branch_alias", default="")
    parser.add_argument("--commit-message", dest="commit_message", default="")
    parser.add_argument("--title", default="")
    parser.add_argument("--body", default="")
    parser.add_argument("--base", default="")
    parser.add_argument("--pr-number", dest="pr_number", default="")
    parser.add_argument("--confirm", default="")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    if args.branch_alias and not args.branch_mode:
        args.branch_mode = args.branch_alias

    ws = Path(args.workspace).resolve()
    action = args.action.strip()
    allowed = {"status", "fetch", "pull", "commit", "push", "branch", "checkout", "pr_create", "pr_merge"}
    if action not in allowed:
        return emit({"ok": False, "message": f"Unknown action: {action}"}, 2)
    if not (ws / ".git").exists() and run(["git", "rev-parse", "--is-inside-work-tree"], ws)[0] != 0:
        return emit({"ok": False, "message": "Workspace is not a git repo."}, 2)

    dirty_files = dirty(ws)
    prompts = prompts_for(action, dirty_files)
    missing = missing_fields(action, args, dirty_files)
    if missing:
        extra = {
            "branch": current_branch(ws),
            "dirty_files": dirty_files[:40],
            "dirty_count": len(dirty_files),
        }
        # CLI test greps for the word confirm
        if "confirm" in missing:
            print("confirm required", file=sys.stderr)
        return need(action, missing, prompts, extra)

    if action == "status":
        code, out = run(["git", "status", "-sb"], ws)
        gh_code, gh_out = run(["gh", "status"], ws)
        text = out + ("\n\n" + gh_out if gh_out else "")
        return emit({"ok": code == 0, "action": action, "output": text, "gh_ok": gh_code == 0}, 0 if code == 0 else 1)

    if action == "fetch":
        code, out = run(["git", "fetch", "--all", "--prune"], ws)
        return emit({"ok": code == 0, "action": action, "output": out}, 0 if code == 0 else 1)

    if action == "pull":
        code, out = run(["git", "pull", "--ff-only"], ws)
        return emit({"ok": code == 0, "action": action, "output": out}, 0 if code == 0 else 1)

    if action == "commit":
        code, out = do_commit(ws, args.commit_message.strip())
        return emit({"ok": code == 0, "action": action, "output": out}, 0 if code == 0 else 1)

    if action == "branch":
        code, out = run(["git", "checkout", "-b", args.branch_name], ws)
        return emit({"ok": code == 0, "action": action, "output": out}, 0 if code == 0 else 1)

    if action == "checkout":
        code, out = run(["git", "checkout", args.branch_name], ws)
        return emit({"ok": code == 0, "action": action, "output": out}, 0 if code == 0 else 1)

    if action == "push":
        logs = []
        if args.branch_mode == "new":
            code, out = run(["git", "checkout", "-b", args.branch_name], ws)
            logs.append(out)
            if code != 0:
                return emit({"ok": False, "action": action, "output": "\n".join(logs)}, 1)
        if dirty(ws):
            code, out = do_commit(ws, args.commit_message.strip())
            logs.append(out)
            if code != 0:
                return emit({"ok": False, "action": action, "output": "\n".join(logs)}, 1)
        branch = current_branch(ws)
        code, out = run(["git", "push", "-u", "origin", "HEAD"], ws)
        logs.append(out)
        return emit(
            {
                "ok": code == 0,
                "action": action,
                "branch": branch,
                "output": "\n".join(x for x in logs if x),
            },
            0 if code == 0 else 1,
        )

    if action == "pr_create":
        cmd = ["gh", "pr", "create", "--title", args.title.strip()]
        body = (args.body or args.title).strip()
        cmd.extend(["--body", body])
        if args.base.strip():
            cmd.extend(["--base", args.base.strip()])
        code, out = run(cmd, ws)
        return emit({"ok": code == 0, "action": action, "output": out}, 0 if code == 0 else 1)

    if action == "pr_merge":
        code, out = run(["gh", "pr", "merge", str(args.pr_number).strip(), "--merge"], ws)
        return emit({"ok": code == 0, "action": action, "output": out}, 0 if code == 0 else 1)

    return emit({"ok": False, "message": "Unhandled action"}, 2)


if __name__ == "__main__":
    sys.exit(main())
