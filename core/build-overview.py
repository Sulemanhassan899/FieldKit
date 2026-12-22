#!/usr/bin/env python3
"""Build a full project brief for the Live Guide Overview tab."""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path


GITHUB_ACTIONS = [
    {
        "id": "status",
        "label": "Status",
        "mutates": False,
        "prompts": [],
    },
    {
        "id": "fetch",
        "label": "Fetch",
        "mutates": False,
        "prompts": [],
    },
    {
        "id": "pull",
        "label": "Pull",
        "mutates": True,
        "prompts": [
            {"id": "confirm", "label": "Pull latest commits into this branch?", "type": "confirm"}
        ],
    },
    {
        "id": "commit",
        "label": "Commit",
        "mutates": True,
        "prompts": [
            {"id": "commit_message", "label": "Commit name", "type": "text"},
            {"id": "confirm", "label": "Create this commit?", "type": "confirm"},
        ],
    },
    {
        "id": "push",
        "label": "Push",
        "mutates": True,
        "prompts": [
            {
                "id": "branch_mode",
                "label": "Push to the current branch or a new branch?",
                "type": "choice",
                "options": [
                    {"id": "current", "label": "Current branch"},
                    {"id": "new", "label": "New branch"},
                ],
            },
            {
                "id": "branch_name",
                "label": "New branch name",
                "type": "text",
                "when": {"branch_mode": "new"},
            },
            {
                "id": "commit_message",
                "label": "Commit name (needed if there are uncommitted changes)",
                "type": "text",
                "optional": True,
            },
            {"id": "confirm", "label": "Push now?", "type": "confirm"},
        ],
    },
    {
        "id": "branch",
        "label": "New branch",
        "mutates": True,
        "prompts": [
            {"id": "branch_name", "label": "New branch name", "type": "text"},
            {"id": "confirm", "label": "Create and switch to this branch?", "type": "confirm"},
        ],
    },
    {
        "id": "checkout",
        "label": "Switch branch",
        "mutates": True,
        "prompts": [
            {"id": "branch_name", "label": "Branch to switch to", "type": "text"},
            {"id": "confirm", "label": "Switch branch?", "type": "confirm"},
        ],
    },
    {
        "id": "pr_create",
        "label": "Create PR",
        "mutates": True,
        "prompts": [
            {"id": "title", "label": "Pull request title", "type": "text"},
            {"id": "body", "label": "Pull request summary", "type": "text", "optional": True},
            {"id": "base", "label": "Base branch", "type": "text", "optional": True},
            {"id": "confirm", "label": "Create this pull request?", "type": "confirm"},
        ],
    },
    {
        "id": "pr_merge",
        "label": "Merge PR",
        "mutates": True,
        "prompts": [
            {"id": "pr_number", "label": "Pull request number", "type": "text"},
            {"id": "confirm", "label": "Merge this pull request?", "type": "confirm"},
        ],
    },
]


def run(cmd, cwd=None, timeout=20):
    try:
        p = subprocess.run(
            cmd,
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        return p.returncode, (p.stdout or "").strip(), (p.stderr or "").strip()
    except (FileNotFoundError, subprocess.TimeoutExpired) as err:
        return 1, "", str(err)


def read_json(path: Path, default):
    try:
        return json.loads(path.read_text())
    except (OSError, json.JSONDecodeError):
        return default


def project_description(ws: Path) -> str:
    pub = ws / "pubspec.yaml"
    if pub.exists():
        for line in pub.read_text(errors="replace").splitlines():
            if line.startswith("description:"):
                return line.split(":", 1)[1].strip().strip("\"'")
    pkg = ws / "package.json"
    if pkg.exists():
        data = read_json(pkg, {})
        if data.get("description"):
            return str(data["description"])
    for name in ("README.md", "readme.md", "README"):
        p = ws / name
        if p.exists():
            for line in p.read_text(errors="replace").splitlines():
                line = line.strip()
                if line and not line.startswith("#"):
                    return line[:240]
    return ""


def feature_areas(ws: Path) -> list[str]:
    names = []
    for folder in (ws / "lib" / "features", ws / "src", ws / "app", ws / "features"):
        if folder.is_dir():
            names.extend(sorted(p.name for p in folder.iterdir() if p.is_dir() and not p.name.startswith(".")))
            if names:
                break
    return names[:16]


def git_info(ws: Path) -> dict:
    info = {
        "branch": "",
        "dirty_count": 0,
        "dirty_files": [],
        "last_local_commit": {},
        "remote": "",
        "owner_repo": "",
    }
    code, out, _ = run(["git", "-C", str(ws), "rev-parse", "--is-inside-work-tree"])
    if code != 0:
        return info
    _, branch, _ = run(["git", "-C", str(ws), "branch", "--show-current"])
    info["branch"] = branch
    _, status, _ = run(["git", "-C", str(ws), "status", "--short"])
    files = [ln[3:] if len(ln) > 3 else ln for ln in status.splitlines() if ln.strip()]
    info["dirty_files"] = files[:40]
    info["dirty_count"] = len(files)
    _, log, _ = run(["git", "-C", str(ws), "log", "-1", "--format=%h|%cI|%s"])
    if log and "|" in log:
        sha, date, msg = log.split("|", 2)
        info["last_local_commit"] = {"sha": sha, "date": date, "message": msg}
    _, remote, _ = run(["git", "-C", str(ws), "remote", "get-url", "origin"])
    info["remote"] = remote
    m = re.search(r"github\.com[:/](.+?)(?:\.git)?$", remote)
    if m:
        info["owner_repo"] = m.group(1)
    return info


def last_github_push(owner_repo: str, branch: str) -> dict:
    if not owner_repo:
        return {"error": "No GitHub remote found."}
    code, meta, err = run(["gh", "api", f"repos/{owner_repo}"])
    if code != 0:
        return {"error": err or "Could not read GitHub repo."}
    try:
        repo = json.loads(meta)
    except json.JSONDecodeError:
        return {"error": "GitHub repo response was not JSON."}
    result = {
        "repo": owner_repo,
        "url": repo.get("html_url") or f"https://github.com/{owner_repo}",
        "description": repo.get("description") or "",
        "default_branch": repo.get("default_branch") or "",
        "pushed_at": repo.get("pushed_at") or "",
        "branch": branch,
    }
    query = f"repos/{owner_repo}/commits?per_page=1"
    if branch:
        query = f"repos/{owner_repo}/commits?sha={branch}&per_page=1"
    code, body, err = run(["gh", "api", query])
    if code != 0 and branch:
        code, body, err = run(["gh", "api", f"repos/{owner_repo}/commits?per_page=1"])
    if code != 0:
        result["error"] = err or "Could not read last GitHub commit."
        return result
    try:
        commits = json.loads(body)
        commit = commits[0] if commits else {}
        sha = (commit.get("sha") or "")[:7]
        c = commit.get("commit") or {}
        result.update(
            {
                "sha": sha,
                "date": (c.get("committer") or {}).get("date") or (c.get("author") or {}).get("date") or "",
                "message": (c.get("message") or "").splitlines()[0] if c.get("message") else "",
                "author": ((c.get("author") or {}).get("name") or ""),
            }
        )
    except (json.JSONDecodeError, IndexError, TypeError):
        result["error"] = "Could not parse last GitHub commit."
    return result


def security_brief(project_root: Path) -> dict:
    scan = read_json(project_root / "security" / "scan.json", {"findings": []})
    findings = scan.get("findings") or []
    items = []
    for f in findings:
        items.append(
            {
                "file": f.get("file") or f.get("location") or "",
                "finding": f.get("finding") or f.get("message") or "Finding",
            }
        )
    status = "clear" if not items else "needs review"
    summary = (
        "No security findings in the last scan."
        if not items
        else f"{len(items)} security finding(s). Check the listed files before commit or push. Secret values are not shown."
    )
    return {
        "status": status,
        "updated": scan.get("updated") or "",
        "count": len(items),
        "findings": items,
        "summary": summary,
    }


def review_brief(project_root: Path) -> dict:
    data = read_json(project_root / "review" / "findings.json", {"findings": []})
    findings = data.get("findings") or []
    return {
        "reviewer": data.get("reviewer") or "",
        "count": len(findings),
        "findings": findings,
        "summary": (
            "No review findings yet."
            if not findings
            else f"{len(findings)} review finding(s). Read them before commit."
        ),
    }


def qa_brief(project_root: Path) -> dict:
    results = project_root / "qa" / "results"
    if not results.is_dir():
        return {"summary": "No QA run yet.", "run_id": "", "counts": {}}
    runs = [p for p in results.iterdir() if p.is_dir() and not p.name.startswith(".") and p.name != "sample_run"]
    runs.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    if not runs:
        return {"summary": "No QA run yet.", "run_id": "", "counts": {}}
    latest = runs[0]
    summary = read_json(latest / "summary.json", {})
    counts = summary.get("counts") or summary.get("stats") or {}
    title = summary.get("title") or latest.name
    return {
        "run_id": latest.name,
        "title": title,
        "counts": counts,
        "summary": f"Latest QA run: {title}.",
    }


def work_summary(ws: Path, git: dict, review: dict, security: dict, qa: dict) -> dict:
    task = ws / "TASK.md"
    task_state = ""
    if task.exists():
        text = task.read_text(errors="replace")
        m = re.search(r"## Current State\n(.+?)(?:\n## |\Z)", text, re.S)
        if m:
            task_state = " ".join(m.group(1).split())[:500]
    dirty = git.get("dirty_count") or 0
    branch = git.get("branch") or "(no branch)"
    last = git.get("last_local_commit") or {}
    lines = [
        f"You are on branch {branch}.",
        f"{dirty} local file(s) have uncommitted changes." if dirty else "Working tree is clean.",
    ]
    if last.get("message"):
        lines.append(f"Last local commit: {last.get('sha', '')} {last.get('message')}.")
    lines.append(review.get("summary") or "")
    lines.append(security.get("summary") or "")
    lines.append(qa.get("summary") or "")
    if task_state:
        lines.append(f"Task note: {task_state}")
    next_step = "Review the local changes, then commit only after you confirm."
    if security.get("count"):
        next_step = "Check the security findings first, then decide on commit or push."
    elif not dirty:
        next_step = "Working tree is clean. You can pull, push, or start the next task."
    return {
        "text": " ".join(x for x in lines if x),
        "next_step": next_step,
        "dirty_count": dirty,
        "branch": branch,
        "task_state": task_state,
    }


def full_summary(name, typ, ws, desc, features, overview, git) -> str:
    bits = [
        f"{name} is a {typ} project at {ws}.",
    ]
    if desc:
        bits.append(desc.rstrip(".") + ".")
    if features:
        bits.append("Main areas: " + ", ".join(features) + ".")
    bits.append(
        f"Run with `{overview.get('run') or ''}`. Test with `{overview.get('test') or ''}`. Build with `{overview.get('build') or ''}`."
    )
    if git.get("branch"):
        bits.append(f"Current git branch: {git['branch']}.")
    if git.get("remote"):
        bits.append(f"Remote: {git['remote']}.")
    if overview.get("reviewer"):
        bits.append(f"Reviewer: {overview['reviewer']}.")
    skills = overview.get("active_skills") or []
    if skills:
        bits.append("Active skills: " + ", ".join(skills) + ".")
    return " ".join(bits)


def tab_summaries(full, last_push, security, work, review, qa, skills, git) -> dict:
    push_line = last_push.get("error") or (
        f"Last GitHub push {last_push.get('sha', '')} on {last_push.get('date', '')}: {last_push.get('message', '')}."
    )
    skill_list = skills.get("active") or []
    return {
        "overview": work.get("text") or full,
        "system": "This tab shows the current system architecture for the attached project.",
        "qa": qa.get("summary") or "No QA run yet.",
        "review": review.get("summary") or "No review yet.",
        "security": security.get("summary") or "No scan yet.",
        "skills": ("Active skills: " + ", ".join(skill_list) + ".") if skill_list else "No skill set yet.",
        "github": f"Branch {git.get('branch') or 'unknown'}. {push_line} Use the buttons; mutating commands ask for details and confirm.",
        "release": f"Run: ready if the project type is known. Test and ship commands are in the project summary. {work.get('next_step')}",
    }


def main():
    if len(sys.argv) < 3:
        print("Usage: build-overview.py <workspace> <project_root>", file=sys.stderr)
        return 2
    ws = Path(sys.argv[1]).resolve()
    project_root = Path(sys.argv[2]).resolve()
    project_root.mkdir(parents=True, exist_ok=True)
    overview_path = project_root / "overview.json"
    overview = read_json(overview_path, {})
    name = overview.get("project_name") or ws.name
    typ = overview.get("project_type") or "unknown"
    desc = project_description(ws)
    features = feature_areas(ws)
    git = git_info(ws)
    last_push = last_github_push(git.get("owner_repo") or "", git.get("branch") or "")
    security = security_brief(project_root)
    review = review_brief(project_root)
    qa = qa_brief(project_root)
    skills_builder = Path(__file__).resolve().parent / "build-skills-table.py"
    if skills_builder.exists():
        subprocess.run([sys.executable, str(skills_builder), str(project_root)], check=False)
    skills = read_json(project_root / "skills.json", {"active": overview.get("active_skills") or []})
    work = work_summary(ws, git, review, security, qa)
    full = full_summary(name, typ, str(ws), desc, features, overview, git)
    overview.update(
        {
            "project_name": name,
            "project_type": typ,
            "workspace": str(ws),
            "description": desc,
            "features": features,
            "full_summary": full,
            "last_push": last_push,
            "security": security,
            "review": review,
            "qa": qa,
            "git": {
                "branch": git.get("branch"),
                "dirty_count": git.get("dirty_count"),
                "dirty_files": git.get("dirty_files"),
                "last_local_commit": git.get("last_local_commit"),
                "remote": git.get("remote"),
            },
            "work_summary": work,
            "github_actions": GITHUB_ACTIONS,
            "tab_summaries": tab_summaries(full, last_push, security, work, review, qa, skills, git),
            "updated": datetime.now().isoformat(timespec="seconds"),
        }
    )
    overview_path.write_text(json.dumps(overview, indent=2) + "\n")
    summary_path = project_root / "summary.md"
    summary_path.write_text(
        "\n".join(
            [
                f"# {name} summary",
                "",
                full,
                "",
                "## Last GitHub push",
                json.dumps(last_push, indent=2),
                "",
                "## Security",
                security["summary"],
                "",
                "## Work summary",
                work["text"],
                "",
                f"Next: {work['next_step']}",
                "",
            ]
        )
    )
    status_path = project_root / "github" / "status.json"
    status_path.parent.mkdir(parents=True, exist_ok=True)
    status_path.write_text(
        json.dumps(
            {
                "branch": git.get("branch") or "",
                "pr": None,
                "ci": "unknown",
                "remote": git.get("remote") or "",
                "last_push": last_push,
                "dirty_count": git.get("dirty_count") or 0,
            },
            indent=2,
        )
        + "\n"
    )
    print(full)
    return 0


if __name__ == "__main__":
    sys.exit(main())
