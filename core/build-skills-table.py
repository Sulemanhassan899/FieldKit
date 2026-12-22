#!/usr/bin/env python3
"""Write Skills-tab tables: name, how to run, what it does."""
from __future__ import annotations

import json
import sys
from pathlib import Path


def read_json(path: Path, default):
    try:
        return json.loads(path.read_text())
    except (OSError, json.JSONDecodeError):
        return default


def skill_row(name: str, catalog: dict) -> dict:
    for row in catalog.get("agent_skills") or []:
        if row.get("name") == name:
            return row
    return {
        "name": name,
        "run": f"Say: use {name}",
        "does": "Active skill for this project. Ask the agent to use it.",
    }


def core_skills(kit: Path, catalog: dict) -> list[dict]:
    rows = []
    seen = set()
    skills_dir = kit / "skills"
    if skills_dir.is_dir():
        for skill_md in sorted(skills_dir.glob("*/SKILL.md")):
            name = skill_md.parent.name
            desc = ""
            for line in skill_md.read_text(errors="replace").splitlines()[:25]:
                if line.startswith("description:"):
                    desc = line.split(":", 1)[1].strip().strip("\"'")
                    break
            catalog_row = skill_row(name, catalog)
            rows.append(
                {
                    "name": name,
                    "run": catalog_row.get("run") or f"Say: use {name}",
                    "does": desc or catalog_row.get("does") or "Core kit skill.",
                }
            )
            seen.add(name)
    for row in catalog.get("agent_skills") or []:
        if row["name"] not in seen:
            rows.append(row)
            seen.add(row["name"])
    return rows


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: build-skills-table.py <project_root>", file=sys.stderr)
        return 2
    project_root = Path(sys.argv[1]).resolve()
    kit = Path(__file__).resolve().parent.parent
    catalog = read_json(kit / "core" / "command-catalog.json", {})
    skills_path = project_root / "skills.json"
    current = read_json(skills_path, {"active": [], "library": "library/awesome-skills"})
    active = current.get("active") or []
    agent_skills = [skill_row(name, catalog) for name in active]
    seen = {row["name"] for row in agent_skills}
    for row in catalog.get("agent_skills") or []:
        if row["name"] not in seen and row["name"] in {"archify", "zero-drift", "human-gates"}:
            agent_skills.append(row)
            seen.add(row["name"])
    library = read_json(kit / "library" / "skills-by-category.json", {})
    payload = {
        "active": active,
        "library": current.get("library") or "library/awesome-skills",
        "library_count": library.get("count") or 0,
        "library_categories": library.get("category_count") or 0,
        "tables": {
            "core_skills": core_skills(kit, catalog),
            "agent_skills": agent_skills,
            "agent_commands": catalog.get("agent_commands") or [],
            "github_commands": catalog.get("github_commands") or [],
        },
    }
    skills_path.write_text(json.dumps(payload, indent=2) + "\n")
    print(
        f"skills tables: {len(payload['tables']['core_skills'])} core, "
        f"{len(agent_skills)} active, {library.get('count') or 0} library"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
