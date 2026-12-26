#!/usr/bin/env python3
"""Offline weapon-image and anchor builder. No work is deferred to the game runtime."""
import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parent
TOOL = WORKSPACE / "tarkov-route-b/塔科夫路線B_v0.9.0"
WORK = TOOL / "work/standardized-assets"
SOURCE = json.loads((WORK / "source-map.json").read_text("utf-8"))
BLENDER = TOOL / "blender/blender.exe"
EXTRACTOR = TOOL / "work/diagnostics/extract_weapon_geometry.py"
MARGIN = 12


def read_json(path):
    return json.loads(Path(path).read_text("utf-8"))


def alpha_bbox(image):
    box = image.getchannel("A").getbbox()
    if not box:
        raise RuntimeError("Empty weapon image")
    return box


def scale_canvas(image, factor):
    if abs(factor - 1) < 1e-10:
        return image.copy()
    width, height = image.size
    scaled = image.resize((max(1, round(width * factor)), max(1, round(height * factor))), Image.Resampling.LANCZOS)
    result = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    result.paste(scaled, (round((width - scaled.width) / 2), round((height - scaled.height) / 2)))
    return result


def point_local(geometry, name, side, factor, offset, crop, width):
    values = geometry["views"].get(side, {})
    if name not in values:
        return None
    x, y = values[name]
    x = x * factor + offset[0]
    y = y * factor + offset[1]
    if side == "left":
        x = width - 1 - x
    return [x - crop[0], y - crop[1]]


def build_entry(name, source, original):
    report = read_json(source["renderReport"])
    width, height = report["resolution"]
    old_ortho = report["ortho_scale"]
    factor = old_ortho / SOURCE["fixedOrtho"]
    left = scale_canvas(Image.open(source["leftImage"]).convert("RGBA"), factor)
    right = scale_canvas(Image.open(source["rightImage"]).convert("RGBA"), factor)
    left = ImageOps.mirror(left)
    boxes = [alpha_bbox(left), alpha_bbox(right)]
    crop = [
        max(0, min(box[0] for box in boxes) - MARGIN),
        max(0, min(box[1] for box in boxes) - MARGIN),
        min(width, max(box[2] for box in boxes) + MARGIN),
        min(height, max(box[3] for box in boxes) + MARGIN),
    ]
    crop_w, crop_h = crop[2]-crop[0], crop[3]-crop[1]
    offset = ((width - width * factor) / 2, (height - height * factor) / 2)
    offset = (round(offset[0]), round(offset[1]))
    geometry_path = WORK / "geometry" / f"{name}.json"
    geometry = read_json(geometry_path) if geometry_path.is_file() else None
    needs_geometry = not geometry or geometry.get("geometryVersion") != 2
    if geometry and original["type"] == "primary" and "stock_rear" not in geometry["views"].get("right", {}) and "body_rear" not in geometry["views"].get("right", {}):
        needs_geometry = True
    if needs_geometry:
        geometry_path.parent.mkdir(parents=True, exist_ok=True)
        proc = subprocess.run([
            str(BLENDER), "-b", "-noaudio", "--factory-startup", "--python-exit-code", "1",
            "--python", str(EXTRACTOR), "--", source["model"], source["renderReport"], str(geometry_path),
        ], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
        (WORK / "geometry.log").open("a", encoding="utf-8").write(f"\n=== {name} ===\n" + proc.stdout + proc.stderr)
        if proc.returncode or not geometry_path.is_file():
            raise RuntimeError(f"Geometry extraction failed: {name}")
        geometry = read_json(geometry_path)

    def combined(point_name, required=False):
        points = [point_local(geometry, point_name, side, factor, offset, crop, width) for side in ("left", "right")]
        points = [point for point in points if point is not None]
        if not points:
            if required:
                raise RuntimeError(f"Missing {point_name}: {name}")
            return None
        if len(points) == 2 and math.dist(points[0], points[1]) > 3:
            raise RuntimeError(f"Side mismatch {point_name}: {name} {math.dist(points[0], points[1]):.2f}px")
        if len(points) == 1:
            return points[0]
        return [(points[0][0]+points[1][0])/2, (points[0][1]+points[1][1])/2]

    trigger = combined("trigger")
    trigger_source = geometry["selection"]["triggerMesh"]
    if trigger is None:
        # Some models merge the trigger into the receiver. The game-defined
        # pistol-grip mount is the common geometric fallback, not a per-gun override.
        trigger = combined("mod_pistol_grip", required=True)
        trigger_source = "mod_pistol_grip_slot_fallback"
    muzzle = combined("fireport", required=True)
    stock = combined("stock_rear")
    stock_source = geometry["selection"]["stockMesh"]
    if stock is None and original["type"] == "primary":
        stock = combined("body_rear")
        stock_source = geometry["selection"].get("bodyParts")
    support = combined("support")
    grip = combined("grip")
    prefix = "icons/weapons/named/" if source["kind"] == "modified" else "icons/weapons/"
    right_path = WORK / prefix / f"{name}.png"
    left_path = WORK / prefix / "left" / f"{name}.png"
    right_path.parent.mkdir(parents=True, exist_ok=True)
    left_path.parent.mkdir(parents=True, exist_ok=True)
    # Store the visible union, not a mostly transparent 1536x512 canvas. The
    # game uses the cropped image directly and all anchors are already crop-local.
    right.crop(crop).save(right_path, optimize=True)
    left.crop(crop).save(left_path, optimize=True)
    project = {
        "type": original["type"], "scale": SOURCE["globalRigScale"], "rotation": original["rotation"],
        "trim": {"x": 0, "y": 0, "w": crop_w, "h": crop_h},
        "R": {"tu": trigger[0]/crop_w, "tv": trigger[1]/crop_h-0.5},
        "L": {"tu": trigger[0]/crop_w, "tv": trigger[1]/crop_h-0.5},
        "stock": None if stock is None else {"x": stock[0], "y": stock[1]},
        # wpGunSupport consumes rig-space offsets; convert image pixels offline.
        "support": None if support is None else {"dx": (support[0]-trigger[0])*SOURCE["globalRigScale"], "dy": (support[1]-trigger[1])*SOURCE["globalRigScale"]},
    }
    return {
        "kind": source["kind"], "gun": source["gun"], "model": source["model"],
        "oldOrtho": old_ortho, "factor": factor, "crop": {"x": crop[0], "y": crop[1], "w": crop_w, "h": crop_h},
        "right": right_path.relative_to(WORK).as_posix(), "left": left_path.relative_to(WORK).as_posix(),
        "muzzle": {"x": muzzle[0], "y": muzzle[1], "source": geometry["selection"]["muzzleNode"]},
        "trigger": {"x": trigger[0], "y": trigger[1], "source": trigger_source},
        "stock": None if stock is None else {"x": stock[0], "y": stock[1], "source": stock_source},
        "support": None if support is None else {"x": support[0], "y": support[1], "source": geometry["selection"]["supportSlot"]},
        "grip": None if grip is None else {"x": grip[0], "y": grip[1], "source": geometry["selection"]["gripMesh"]},
        "project": project,
    }


def main():
    bake_text = (ROOT / "js/10b-puppet-rig.js").read_text("utf-8")
    marker = "window.__PUPPET_BAKE__="
    bake = json.JSONDecoder().raw_decode(bake_text[bake_text.index(marker)+len(marker):])[0]
    result = {}
    names = sorted(SOURCE["entries"])
    for index, name in enumerate(names, 1):
        source = SOURCE["entries"][name]
        original = bake["attach"].get(name) or bake["attach"][source["gun"]]
        result[name] = build_entry(name, source, original)
        if index % 10 == 0 or index == len(names):
            print(f"BUILD {index}/{len(names)}", flush=True)
    manifest = {
        "version": 2,
        "output": "shared_crop_visible_union",
        "canvas": [1536, 512],
        "orthoScale": SOURCE["fixedOrtho"],
        "globalRigScale": SOURCE["globalRigScale"],
        "handAnchor": "arm_end_center_to_trigger",
        "leftHand": "actual_foregrip_handguard_or_bipod",
        "muzzle": "installed_muzzle_exit_else_barrel_fireport",
        "weapons": result,
    }
    (WORK / "weapon-rig.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), "utf-8")
    print(json.dumps({"complete": len(result), "output": str(WORK / "weapon-rig.json")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
