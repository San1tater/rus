#!/usr/bin/env python3
"""Bake fixed hip alignment and correct the front-leg layer for both facings."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / "js/10b-puppet-rig.js"
MARKER = "window.__PUPPET_BAKE__="
HIP_INSET = 8

text = PATH.read_bytes().decode("utf-8")
start = text.index(MARKER) + len(MARKER)
bake, end = json.JSONDecoder().raw_decode(text[start:])
changed = False
offsets = bake.get("hipOffsets")
if offsets is None:
    previous = bake.get("hipInset", 0)
    if previous not in (0, HIP_INSET):
        raise SystemExit(f"Unexpected existing hip inset: {previous}")
    offsets = {}
    for facing in ("R", "L"):
        idle = bake["anim"][facing]["idle"]["f"][0]["L"]
        torso = idle[bake["ix"]["torso"]]
        front = idle[bake["ix"]["left_thigh"]]
        rear_line = torso[0] + (-torso[3] / 2 if facing == "R" else torso[3] / 2)
        target = rear_line + (front[3] / 2 if facing == "R" else -front[3] / 2)
        front_delta = target - front[0]
        back_delta = 0 if previous else (-HIP_INSET if facing == "R" else HIP_INSET)
        for animation in bake["anim"][facing].values():
            for frame in animation["f"]:
                rows = frame["L"]
                for part in ("right_thigh", "right_shin"):
                    rows[bake["ix"][part]][0] += back_delta
                for part in ("left_thigh", "left_shin"):
                    rows[bake["ix"][part]][0] += front_delta
        offsets[facing] = {
            "right": -HIP_INSET if facing == "R" else HIP_INSET,
            "left": (previous + front_delta),
        }
    bake.pop("hipInset", None)
    bake["hipOffsets"] = offsets
    changed = True

layout_version = bake.get("hipLayoutVersion", 1)
if layout_version < 2:
    for facing in ("R", "L"):
        idle = bake["anim"][facing]["idle"]["f"][0]["L"]
        torso = idle[bake["ix"]["torso"]]
        rear = idle[bake["ix"]["right_thigh"]]
        torso_left, torso_right = torso[0] - torso[3] / 2, torso[0] + torso[3] / 2
        rear_left, rear_right = rear[0] - rear[3] / 2, rear[0] + rear[3] / 2
        correction = max(0, torso_left - rear_left) if facing == "L" else -max(0, rear_right - torso_right)
        if correction:
            for animation in bake["anim"][facing].values():
                for frame in animation["f"]:
                    rows = frame["L"]
                    for part in ("right_thigh", "right_shin"):
                        rows[bake["ix"][part]][0] += correction
            offsets[facing]["right"] += correction
    bake["hipLayoutVersion"] = 2
    changed = True
elif layout_version != 2:
    raise SystemExit(f"Unexpected hip layout version: {layout_version}")

order = bake["order"]["L"]
corrected = [part for part in order if part not in ("left_thigh", "left_shin")]
insert_at = corrected.index("face") + 1
corrected[insert_at:insert_at] = ["left_thigh", "left_shin"]
if corrected != order:
    bake["order"]["L"] = corrected
    changed = True

if changed:
    PATH.write_bytes((text[:start] + json.dumps(bake, ensure_ascii=False, separators=(",", ":")) + text[start+end:]).encode("utf-8"))
print(json.dumps({"hipOffsets": offsets, "frontLegLayerCorrected": corrected != order, "unchanged": not changed}))
