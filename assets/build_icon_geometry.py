#!/usr/bin/env python3
"""Build static card-icon geometry from the current PNG pixels, never at runtime."""
import hashlib
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
FOLDERS = [
    "icons/weapons", "icons/armor", "icons/consumables", "icons/ammo",
    "icons/garden", "icons/items", "icons/currency",
    "icons/servants", "icons/vehicle-ammo", "icons/workbench", "icons/merchant", "icons/ui",
]
# 武器分類的唯一來源是遊戲資料；新增槍械不必再同步一份圖片名單。
weapon_source = (ROOT / "js/02-data-items.js").read_text(encoding="utf-8").split("const WEAPONS=", 1)[1].split("\n};", 1)[0]
WEAPON_INFO = {}
for quoted, plain, body in re.findall(
    r"^\s*(?:'([^']+)'|([A-Za-z0-9]+)):\s*\{([^\n]*)", weapon_source, re.MULTILINE
):
    type_match = re.search(r"\btype:'([^']+)'", body)
    cal_match = re.search(r"\bcal:'([^']+)'", body)
    if type_match:
        WEAPON_INFO[quoted or plain] = (type_match.group(1), cal_match.group(1) if cal_match else "")
WEAPON_KINDS = {"手槍":"pistol", "手榴彈":"throwable", "刺刀":"melee", "刀":"melee"}
GUN_TYPES = {"突擊步槍", "衝鋒槍", "狙擊槍", "機槍", "霰彈槍", "火箭筒"}
def weapon_kind(base):
    weapon_type, cal = WEAPON_INFO.get(base, ("", ""))
    if weapon_type in GUN_TYPES:
        return "gun_" + weapon_type + "_" + cal
    return WEAPON_KINDS.get(weapon_type, "other")
GUN_KINDS = {weapon_kind(base) for base, (weapon_type, _) in WEAPON_INFO.items() if weapon_type in GUN_TYPES}
HEAD = {"ssh68", "sssh94", "kolpak", "6b47", "6b47m", "altyn", "kiver", "maska", "zsh12m"}
FACE = {"balaclava", "gp7", "ballglasses"}
TOP = {"paca", "6b13", "6b13m", "6b23", "6b231", "6b232", "zhuk6a", "zhuk3", "defender2", "6b45", "redutm"}
SHOES = {"workboots", "tactboots", "lowaz", "haix", "belleville"}
MATERIAL_IDS = {"wood", "metal", "screws", "cloth", "gears", "electronics"}
WIDTH = {"pistol": .90, "melee": .78, "throwable": .50,
         "head": .68, "face": .52, "top": .68, "pants": .50, "shoes": .56,
         "backpack": .65, "consumable": .68, "ammo": .65, "material": .96, "category_seed": .78, "other": .68}
for kind in GUN_KINDS:
    WIDTH[kind] = .96
for kind in list(WIDTH):
    WIDTH[kind + "_named"] = WIDTH[kind]


def size_class(rel):
    stem = Path(rel).stem
    base = stem.split("_")[0]
    if rel == "icons/ui/seed.png": return "category_seed"
    if rel in {"icons/ui/check.png", "icons/ui/check-selected.png", "icons/ui/check-researched.png", "icons/ui/node-locked.png", "icons/ui/node-researchable.png", "icons/ui/node-researching.png"}: return "check"
    if rel.startswith("icons/items/") and stem in MATERIAL_IDS: return "material"
    if rel.startswith("icons/weapons/"):
        kind = weapon_kind(base)
        # 配件會改變組合圖的實際長度，不能反過來壓縮未改裝的基礎武器。
        return kind + "_named" if rel.startswith("icons/weapons/named/") else kind
    if rel.startswith("icons/armor/"):
        if stem in HEAD: return "head"
        if stem in FACE: return "face"
        if stem in TOP: return "top"
        if stem == "cargopants": return "pants"
        if stem in SHOES: return "shoes"
        if stem == "bplarge": return "backpack"
    if rel.startswith("icons/consumables/"): return "consumable"
    if rel.startswith("icons/ammo/"): return "ammo"
    if rel.startswith("icons/items/mod_scope_"): return "mod_scope"
    if rel.startswith("icons/items/mod_grip_"): return "mod_grip"
    if rel.startswith("icons/items/mod_mag_"): return "mod_mag"
    if rel == "icons/garden/ammo_pack.png": return "ammo_pack"
    if rel == "icons/garden/seeds/seed_pack.png": return "seed"
    if rel.startswith("icons/garden/seeds/"): return "seed"
    if rel.startswith("icons/garden/crops/"): return "crop"
    if rel.startswith("icons/garden/sprouts/"): return "sprout"
    if rel.startswith("icons/garden/mature/"): return "mature"
    if rel.startswith("icons/garden/rotten/"): return "rotten"
    if rel == "icons/garden/liquor.png": return "consumable"
    if rel in {"icons/garden/soil.png", "icons/garden/plot_default.png", "icons/garden/red_soil.png", "icons/garden/black_soil.png"}: return "soil"
    if rel.startswith("icons/garden/"): return "background"
    if rel.startswith("icons/items/pg"): return "rocket"
    if rel.startswith("icons/vehicle-ammo/rounds/"): return "vehicle_ammo"
    if rel.endswith("_bg.png"): return "background"
    if rel.startswith("icons/currency/"): return "currency"
    if rel.startswith("icons/servants/"): return "servant"
    if rel.startswith("icons/vehicle-ammo/belts/"): return "belt"
    return "other"


rows = []
for folder in FOLDERS:
    for path in (ROOT / folder).rglob("*.png"):
        rel = path.relative_to(ROOT).as_posix()
        # True left views are only drawn by the puppet, never used as shop cards.
        if rel.startswith("icons/weapons/left/") or rel.startswith("icons/weapons/named/left/"):
            continue
        rgba = np.array(Image.open(path).convert("RGBA"))
        height, width = rgba.shape[:2]
        ys, xs = np.where(rgba[:, :, 3] > 8)
        if not len(xs):
            continue
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        box_w, box_h = x1 - x0, y1 - y0
        cx = (x0 + x1) / 2 / width * 100
        if rel.startswith("icons/weapons/"):
            # Keep the horizontal frame center; only vertical mass is useful for guns.
            weights = rgba[:, :, 3][ys, xs].astype(float) / 255
            cy = float((ys * weights).sum() / weights.sum()) / height * 100
        else:
            cy = (y0 + y1) / 2 / height * 100
        kind = size_class(rel)
        target = WIDTH[kind] if kind in WIDTH else WIDTH["other"]
        height_target = .50 if kind == "pistol" else .96
        by_width = target * 100 * width / box_w
        by_height = height_target * 100 * width / box_h
        rows.append({"rel":rel,"kind":kind,"width":width,"cx":cx,"cy":cy,"widthCap":by_width/width,"heightCap":by_height/width,"target":target,"heightTarget":height_target,"heightRatio":box_h/width,"widthRatio":box_w/height})

# 同類共用寬、高兩個類別級上限；兩者的比例不含單圖尺寸，
# 因此同一容器中的所有同類圖片會走同一個 cqw／cqh 分支，來源縮放率一致。
class_width_scale = {}
class_height_scale = {}
for row in rows:
    kind = row["kind"]
    class_width_scale[kind] = min(class_width_scale.get(kind,float("inf")),row["widthCap"])
    class_height_scale[kind] = min(class_height_scale.get(kind,float("inf")),row["heightCap"])
out = {}
for row in rows:
    kind = row["kind"]
    by_width = class_width_scale[kind] * row["width"]
    by_height = class_height_scale[kind] * row["width"]
    out[row["rel"]] = [round(row["cx"],3),round(row["cy"],3),round(by_width,6),round(by_height,6),row["target"],row["heightTarget"],round(row["heightRatio"],6),round(row["widthRatio"],6)]

text = "/* Generated by assets/build_icon_geometry.py from current RGBA bounds. */\n"
text += "window.ITEM_ICON_GEOMETRY=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
target_path = ROOT / "js/00-icon-geometry.js"
target_path.write_bytes(text.encode("utf-8"))
index_path = ROOT / "index.html"
index = index_path.read_bytes().decode("utf-8")
token = hashlib.sha256(text.encode("utf-8")).hexdigest()[:10]
index, count = re.subn(r"js/00-icon-geometry\.js\?v=[\w-]+", "js/00-icon-geometry.js?v=" + token, index, count=1)
if count != 1:
    raise SystemExit("Missing versioned icon geometry reference")
index_path.write_bytes(index.encode("utf-8"))
print(json.dumps({"icons": len(out), "version": token, "parts": sum(key.startswith("icons/items/mod_") for key in out)}, ensure_ascii=False))
