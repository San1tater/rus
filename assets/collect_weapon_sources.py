#!/usr/bin/env python3
"""Collect the exact validated model/render for every current weapon resource."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parent
PROJECT = WORKSPACE / "rus-V.1.47"
TOOL = WORKSPACE / "tarkov-route-b/塔科夫路線B_v0.9.0"
sys.path.insert(0, str(TOOL / "routeB"))

from project_catalog import PROJECT_WEAPONS
from project_mods import configurations, assemble_mod
from run_mod_batch import collect_existing
from studio_server import Studio

OUT = TOOL / "work/standardized-assets"
studio = Studio()
entries = {}
errors = []


def add(name, gun, items, kind):
    directory = collect_existing(gun, items)
    if directory is None:
        errors.append(f"No validated source: {name}")
        return
    report = directory / "render/render_report.json"
    entries[name] = {
        "name": name, "gun": gun, "kind": kind,
        "sourceDirectory": str(directory),
        "model": json.loads(report.read_text("utf-8"))["model"],
        "renderReport": str(report),
        "leftImage": str(directory / "render/left.png"),
        "rightImage": str(directory / "render/right.png"),
    }

for gun in PROJECT_WEAPONS:
    add(gun, gun, studio.stock_items(gun), "default")
for config in configurations(PROJECT):
    stock = studio.stock_items(config["gun"])
    items, _ = assemble_mod(stock, studio.templates, config["gun"], config["mag"], config["scope"], config["grip"])
    add(config["name"], config["gun"], items, "modified")

if errors:
    raise SystemExit("\n".join(errors))
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "source-map.json").write_text(json.dumps({
    "fixedOrtho": 1.3905619428064047,
    "globalRigScale": 0.2706766917293233,
    "count": len(entries),
    "entries": entries,
}, ensure_ascii=False, indent=2), "utf-8")
print(json.dumps({"resources": len(entries), "default": len(PROJECT_WEAPONS), "modified": len(entries)-len(PROJECT_WEAPONS), "output": str(OUT)}, ensure_ascii=False))
