#!/usr/bin/env python3
"""Apply the completed offline weapon assets to the working game copy."""
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parent

def read_text(path):
    return path.read_bytes().decode("utf-8")

def write_text(path, text):
    path.write_bytes(text.encode("utf-8"))
TOOL = WORKSPACE / "tarkov-route-b/塔科夫路線B_v0.9.0"
WORK = TOOL / "work/standardized-assets"
manifest = json.loads((WORK / "weapon-rig.json").read_text("utf-8"))
if len(manifest["weapons"]) != 236:
    raise SystemExit("Expected 236 generated weapon resources")

for name, row in manifest["weapons"].items():
    for key in ("right", "left"):
        source = WORK / row[key]
        target = ROOT / row[key]
        if not source.is_file():
            raise SystemExit(f"Missing generated image: {source}")
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)

part_manifest = TOOL / "output/mod-part-png/manifest.json"
parts = json.loads(read_text(part_manifest))["parts"]
if len(parts) != 14:
    raise SystemExit(f"Expected 14 validated modification parts, got {len(parts)}")
for part in parts:
    source = TOOL / "output/mod-part-png" / part["file"]
    target = ROOT / part["file"]
    with Image.open(source) as image:
        if image.size != (512, 512) or image.mode != "RGBA" or not image.getchannel("A").getbbox():
            raise SystemExit(f"Invalid modification part: {source}")
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, target)

subprocess.run([sys.executable, str(ROOT / "assets/refine_puppet_geometry.py")], cwd=ROOT, check=True)

rig_path = ROOT / "js/10b-puppet-rig.js"
text = read_text(rig_path)
marker = "window.__PUPPET_BAKE__="
start = text.index(marker) + len(marker)
bake, end = json.JSONDecoder().raw_decode(text[start:])
for name, row in manifest["weapons"].items():
    bake["attach"][name] = row["project"]
    bake["muzzle"][name] = {"x": row["muzzle"]["x"], "y": row["muzzle"]["y"]}
text = text[:start] + json.dumps(bake, ensure_ascii=False, separators=(",", ":")) + text[start+end:]
old_icon = "function iconImg(id){if(typeof getHeroImg!=='function'||typeof getItemIconPath!=='function')return null;try{return getHeroImg(getItemIconPath(id));}catch(e){return null;}}"
new_icon = "function iconImg(id,flip){if(typeof getHeroImg!=='function'||typeof getItemIconPath!=='function')return null;try{var path=getItemIconPath(id);if(flip&&typeof window.getItemIconPathForSide==='function')path=window.getItemIconPathForSide(id,true);return getHeroImg(path);}catch(e){return null;}}"
if old_icon in text:
    text = text.replace(old_icon, new_icon, 1)
elif new_icon not in text:
    raise SystemExit("Missing iconImg integration point")
old_draw = "var im=iconImg(o.weaponId);if(!im||!im.complete||!im.naturalWidth)return;"
new_draw = "var im=iconImg(o.weaponId,f==='L');if(!im||!im.complete||!im.naturalWidth)return;"
if old_draw in text:
    text = text.replace(old_draw, new_draw, 1)
elif new_draw not in text:
    raise SystemExit("Missing drawGun integration point")
static_support = "var SUPPORT={ak74n:{dx:73.40890158746475,dy:-12.804164800428806},pkm:{dx:104.28954940451715,dy:-1.5811515177102913},rpd:{dx:81.87561861195958,dy:-10.302420938821664}};\nObject.keys(SUPPORT).forEach(function(id){if(B.attach[id])B.attach[id].support=SUPPORT[id];});\n"
if static_support in text:
    text = text.replace(static_support, "", 1)
write_text(rig_path, text)

items_path = ROOT / "js/02-data-items.js"
items = read_text(items_path)
anchor = "window.getItemIconPath = function(id){"
if anchor not in items:
    raise SystemExit("Missing item icon path function")
helper = """window.getItemIconPathForSide = function(id, flip){
  var base = window.getItemIconPath(id);
  if(!flip || !base) return base;
  var match = /^icons\\/weapons\\/(named\\/)?([^/]+)\\.png$/i.exec(base);
  if(!match) return base;
  var left = 'icons/weapons/' + (match[1] || '') + 'left/' + match[2] + '.png';
  var assets = window.WASTELAND_ASSET_MANIFEST && window.WASTELAND_ASSET_MANIFEST.assets;
  return assets && assets[left] ? left : base;
};

"""
if "window.getItemIconPathForSide = function" not in items:
    items = items.replace(anchor, helper + anchor, 1)
write_text(items_path, items)

assets_path = ROOT / "js/00-assets.js"
assets = read_text(assets_path)
old_optional = "      optional: path.indexOf('icons/weapons/named/') === 0,"
new_optional = """      /* Only hashed base-manifest files are required. Source-only references may
         have their own UI fallback; one missing optional icon must not block activation. */
      optional: true,"""
if old_optional in assets:
    assets = assets.replace(old_optional, new_optional, 1)
write_text(assets_path, assets)

index_path = ROOT / "index.html"
index = read_text(index_path)
index = index.replace("js/10b-puppet-rig.js?v=puppet-sequence-1", "js/10b-puppet-rig.js?v=puppet-assets-1")
index = index.replace("js/02-data-items.js?v=2763ecdf0b", "js/02-data-items.js?v=puppet-assets-1")
index = index.replace("js/00-assets.js?v=3667a0be78", "js/00-assets.js?v=puppet-assets-1")
styles_token = hashlib.sha256((ROOT / "styles.css").read_bytes()).hexdigest()[:10]
index, styles_count = re.subn(r"styles\.css\?v=[\w-]+", "styles.css?v=" + styles_token, index, count=1)
if styles_count != 1:
    raise SystemExit("Missing versioned styles.css reference")
write_text(index_path, index)

subprocess.run([sys.executable, str(ROOT / "assets/build_icon_geometry.py")], cwd=ROOT, check=True)
subprocess.run([sys.executable, str(ROOT / "assets/build_manifest.py")], cwd=ROOT, check=True)
subprocess.run([sys.executable, str(ROOT / "assets/build_manifest.py"), "--check"], cwd=ROOT, check=True)
print(json.dumps({"applied": len(manifest["weapons"]), "parts": len(parts), "manifest": str(ROOT / "js/asset-manifest.js")}, ensure_ascii=False))
