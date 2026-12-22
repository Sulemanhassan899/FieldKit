#!/usr/bin/env python3
"""Write kit dashboard files for use with no project attached."""
from __future__ import annotations

import json
import sys
from datetime import datetime
from importlib.machinery import SourceFileLoader
from pathlib import Path


SUMMARY = (
    "No project is attached. The dashboard still opens. "
    "Skills, agent commands, and GitHub commands are available. "
    "Open a project folder and say wake up to attach that project."
)


def main() -> int:
    kit = Path(__file__).resolve().parent.parent
    dash = kit / "dashboard"
    dash.mkdir(parents=True, exist_ok=True)
    overview_mod = SourceFileLoader(
        "build_overview", str(kit / "core" / "build-overview.py")
    ).load_module()
    overview = {
        "attached": False,
        "project_name": "",
        "project_type": "",
        "workspace": "",
        "full_summary": SUMMARY,
        "last_push": {"error": "No project is attached, so there is no GitHub remote to read."},
        "security": {
            "status": "idle",
            "count": 0,
            "findings": [],
            "summary": "No project is attached. Security scan waits until you say wake up in a project.",
        },
        "work_summary": {
            "text": SUMMARY,
            "next_step": "Open a project and say wake up, or browse the Skills tab.",
        },
        "tab_summaries": {
            "overview": SUMMARY,
            "system": "No project is attached. Architecture appears after wake up.",
            "qa": "No project is attached. QA runs appear after wake up.",
            "review": "No project is attached. Review findings appear after wake up.",
            "security": "No project is attached. Security scan appears after wake up.",
            "skills": "Core kit skills and the full Awesome Skills library are available with no project attached.",
            "github": "No project is attached. GitHub command groups are listed on the Skills tab. Repo actions wait for wake up.",
            "release": "No project is attached. Run, test, and ship commands appear after wake up.",
        },
        "github_actions": list(overview_mod.GITHUB_ACTIONS),
        "updated": datetime.now().isoformat(timespec="seconds"),
        "next_step": "Open a project and say wake up.",
    }
    (dash / "overview.json").write_text(json.dumps(overview, indent=2) + "\n")
    (dash / "summary.md").write_text("# Kit dashboard\n\n" + SUMMARY + "\n")
    (dash / "review").mkdir(exist_ok=True)
    (dash / "security").mkdir(exist_ok=True)
    (dash / "github").mkdir(exist_ok=True)
    (dash / "review" / "findings.json").write_text('{"findings":[]}\n')
    (dash / "security" / "scan.json").write_text('{"findings":[]}\n')
    (dash / "github" / "status.json").write_text('{"branch":"","pr":null,"ci":"unknown"}\n')
    builder = kit / "core" / "build-skills-table.py"
    if builder.exists():
        import subprocess

        subprocess.run([sys.executable, str(builder), str(dash)], check=False)
    print(SUMMARY)
    return 0


if __name__ == "__main__":
    sys.exit(main())
