#!/usr/bin/env python3
"""Group the Awesome Skills library by category for the Skills tab."""
from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path


def main() -> int:
    kit = Path(__file__).resolve().parent.parent
    index_path = kit / "library" / "awesome-skills" / "skills_index.json"
    out_path = kit / "library" / "skills-by-category.json"
    if not index_path.exists():
        print("missing skills_index.json", file=sys.stderr)
        return 1
    items = json.loads(index_path.read_text())
    grouped = defaultdict(list)
    for item in items:
        name = item.get("name") or item.get("id") or ""
        if not name:
            continue
        category = item.get("category") or "uncategorized"
        desc = (item.get("description") or "").strip().replace("\n", " ")
        grouped[category].append(
            {
                "name": name,
                "does": desc[:280] or "Awesome Skills library skill.",
                "run": f"Say: use {name}",
                "risk": item.get("risk") or "",
                "category": category,
            }
        )
    categories = []
    for name in sorted(grouped, key=lambda n: (-len(grouped[n]), n)):
        skills = sorted(grouped[name], key=lambda s: s["name"].lower())
        categories.append({"name": name, "count": len(skills), "skills": skills})
    payload = {
        "count": sum(c["count"] for c in categories),
        "category_count": len(categories),
        "categories": categories,
    }
    out_path.write_text(json.dumps(payload) + "\n")
    print(f"library {payload['count']} skills in {payload['category_count']} categories")
    return 0


if __name__ == "__main__":
    sys.exit(main())
