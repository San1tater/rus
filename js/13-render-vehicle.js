
'use strict';

/* 車體、艙門、槍口與命中邊界共用同一個實繪 x。 */
function _vehicleScreenX(b){
  return (b && typeof b.x === 'number' ? b.x : 0) + ((b && b._cameraXOffset) || 0);
}
window._vehicleScreenX = _vehicleScreenX;
window._syncVehicleCameraProjection = function(cameraWorldX){
  const b = window.BTRSupport, ex = window._explore;
  if(!b || !b.active || typeof b.vehicleWorldX !== 'number' || !(b.width > 0)) return;
  const cam = typeof cameraWorldX === 'number' ? cameraWorldX : (ex ? ex.worldX : 0);
  const sm = computeScreenMetrics(b.width, b.height), ppm = sm.bgPixelsPerMeter;
  const hr = typeof EXPLORE_HERO_X_RATIO === 'number' ? EXPLORE_HERO_X_RATIO : .25;
  const projectedLeft = hr + (b.vehicleWorldX - cam) * ppm / b.width;
  b._cameraXOffset = projectedLeft - b.x;
};

const VEHICLE_REAL_HEIGHTS = {
/* rev-btr90-h: btr90 3.05 → 3.30。
   2.98（h4）為炮塔頂／基礎結構（探照燈），不含外掛 Konkurs 發射筒；
   標準型發射架在炮塔正上方，筒＋支架高出 0.30~0.40m，整車 ≈3.3
   （Forecast International DACH_RECNO=1002；zh/en Wikipedia BTR-90）。
   圖像自檢（243px，地面在底）：H=3.30 → 車體頂 2.27（h3 2.28）、
   2A42 砲口 2.54、ATGM 砲口 3.12 落在頂帶；H=3.05 則車體頂差 0.18m、
   ATGM 砲口 2.88 反而低於炮塔頂，且頂帶僅 0.07m 容不下發射筒。
   本图为正上方掛法，非 Berezhok 兩側掛法（後者總高 ≈3.0）。 */
/* rev-veh-realh2: 實車高 = 地面 → 圖片最頂端可見部件（含車頂武器）。使用者提供，勿改。 */
btr80: 2.50, btr80a: 2.85, btr82: 2.85, btr82a: 2.88, btr90: 3.30,
t80: 2.75, t80b: 2.78, t80bv: 2.78, t80u: 2.75, t80uk: 2.80, t80um: 2.80,
bmp1: 2.15, bmp1m: 2.35, bmp2: 2.45, bmp3: 2.65, bmp3m: 2.65,
  bmp3a: 3.15, bmd4: 2.45
};
/* rev-veh-scale-fn: 縮放唯一真相源（只回傳繪製高，不涉及定位 / 下沉）。
   人偶實際視覺高 = H×CHAR_HEIGHT_FACTOR×(455.74/386)；
   載具可見內容高 = 實車高/1.7 × 人偶視覺高；targetH 為整圖高，故除以內容高佔比。 */
window._vehScaleH = function(vid, sceneH, contentH){
var rh = (typeof VEHICLE_REAL_HEIGHTS !== 'undefined' && VEHICLE_REAL_HEIGHTS[vid]) ? VEHICLE_REAL_HEIGHTS[vid] : 2.5;
var chf = (typeof CHAR_HEIGHT_FACTOR === 'number') ? CHAR_HEIGHT_FACTOR : 0.58;
var phm = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
var ch = (typeof contentH === 'number' && isFinite(contentH) && contentH >= 0.1) ? contentH : 1;
if(!(sceneH > 0)) return 0;
return (rh / phm) * (sceneH * chf * (455.74 / 386)) / ch;
};

/* rev142: 載具可被發現半徑 R = 80 × 車高 / 玩家身高，取整十 */
window.getVehicleDetectableR = function(vid){
  const _h = VEHICLE_REAL_HEIGHTS[vid] || 2.5;
  const _playerH = (typeof PLAYER_HEIGHT_M !== 'undefined') ? PLAYER_HEIGHT_M : 1.7;
  return Math.round(80 * _h / _playerH / 10) * 10;
};

function _measureImgContentBounds(img){
  if(!window._vehContentBoundsCache) window._vehContentBoundsCache = {};
  const key = img.src || '';
  if(key && window._vehContentBoundsCache[key]) return window._vehContentBoundsCache[key];
  const w = img.naturalWidth, h = img.naturalHeight;
  if(!w || !h) return null;
  try {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const cx = c.getContext('2d');
    cx.drawImage(img, 0, 0);
    const data = cx.getImageData(0, 0, w, h).data;
    let minX = w, maxX = -1, minY = h, maxY = -1;
    for(let y = 0; y < h; y++){
      const off = y * w * 4;
      for(let x = 0; x < w; x++){
        if(data[off + x * 4 + 3] > 10){
          if(x < minX) minX = x;
          if(x > maxX) maxX = x;
          if(y < minY) minY = y;
          if(y > maxY) maxY = y;
        }
      }
    }
    if(maxX < 0) return null;
    const b = { minX: minX / w, maxX: (maxX + 1) / w, minY: minY / h, maxY: (maxY + 1) / h };
    if(key) window._vehContentBoundsCache[key] = b;
    return b;
  } catch(e){
    return null;
  }
}

const _imgCache = new Map();
function _loadVehicleImg(id){
  const _p = "icons/vehicles/" + id + ".png";
  const _v = (typeof assetSuffix === "function") ? assetSuffix(_p) : "";
  const _key = id + _v;
  if(_imgCache.has(_key)) return _imgCache.get(_key);
  const img = new Image();
  img.src = _p + _v;
  _imgCache.set(_key, img);
  return img;
}

function _isImgReady(src){
  if(!src) return false;
  if(typeof HTMLCanvasElement !== 'undefined' && src instanceof HTMLCanvasElement) return src.width > 0 && src.height > 0;
  return !!(src.complete && src.naturalWidth);
}
function _getSrcKey(src){
  if(!src) return '';
  if(src._baseId) return src._baseId;
  return src.src || '';
}
function _getMaskYAtX(ann, nx){
  if(!ann.trackMask || !ann.trackMask.points) return 1;
  const pts = ann.trackMask.points.slice().sort(function(a,b){ return a.x - b.x; });
  if(pts.length < 2) return 1;
  if(nx <= pts[0].x) return pts[0].y;
  if(nx >= pts[pts.length-1].x) return pts[pts.length-1].y;
  for(let i = 0; i < pts.length-1; i++){
    if(nx >= pts[i].x && nx <= pts[i+1].x){
      const t = (nx - pts[i].x) / (pts[i+1].x - pts[i].x);
      return pts[i].y + (pts[i+1].y - pts[i].y) * t;
    }
  }
  return 1;
}

const _wheelClipCache = new Map();
function _getWheelClip(img, ann, wheel, cw, ch){
  const cx = wheel.cx * cw;
  const cy = wheel.cy * ch;
  const r = wheel.r * cw;
  const size = Math.ceil(r * 2);
  if(size < 3) return null;
  if(!_isImgReady(img)) return null;

  const maskOn = ann.trackMask && ann.trackMask.enabled;
  const loopOn = ann.trackLoop && ann.trackLoop.points && ann.trackLoop.points.length >= 3;
  const maskKey = maskOn ? ann.trackMask.points.map(function(p){ return p.x.toFixed(3) + "," + p.y.toFixed(3); }).join(";") : "off";
  const loopKey = loopOn ? ann.trackLoop.points.map(function(p){ return p.x.toFixed(3) + "," + p.y.toFixed(3); }).join(";") : "off";
  const sc = ann.trackScroll || {};
  let _ty0 = sc.textureY0, _ty1 = sc.textureY1;
  if(_ty0 == null || !isFinite(_ty0)) _ty0 = 0.6;
  if(_ty1 == null || !isFinite(_ty1)) _ty1 = 1.0;
  if(_ty0 > _ty1){ const _t = _ty0; _ty0 = _ty1; _ty1 = _t; }
  const texKey = _ty0.toFixed(3) + "," + _ty1.toFixed(3);

  const key = _getSrcKey(img) + "|" + cw + "x" + ch + "|" + cx.toFixed(1) + "|" + cy.toFixed(1) + "|" + size + "|" + maskKey + "|" + loopKey + "|" + texKey;
  if(_wheelClipCache.has(key)) return _wheelClipCache.get(key);

  const c = document.createElement("canvas"); c.width = size; c.height = size;
  const cc = c.getContext("2d");
  cc.save();
  cc.beginPath(); cc.arc(size/2, size/2, size/2 - 0.5, 0, Math.PI * 2); cc.clip();
  cc.drawImage(img, -(cx - size/2), -(cy - size/2), cw, ch);
  cc.restore();

  let cutY_A = -1;
  if(maskOn && ann.trackMask.points.length >= 2){
    cutY_A = _getMaskYAtX(ann, wheel.cx) * ch - (cy - size/2);
  }

  let cutY_B = -1;
  if(loopOn){
    const _ptInPoly = function(px, py, pts){
      let inside = false;
      for(let i = 0, j = pts.length-1; i < pts.length; j = i++){
        const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
        if(((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside;
      }
      return inside;
    };
    const _polyTopYAtX = function(x, pts){
      let topY = 1e9;
      for(let i = 0; i < pts.length; i++){
        const p1 = pts[i], p2 = pts[(i+1) % pts.length];
        if((p1.x <= x && p2.x >= x) || (p2.x <= x && p1.x >= x)){
          if(p1.x === p2.x) topY = Math.min(topY, p1.y, p2.y);
          else {
            const t = (x - p1.x) / (p2.x - p1.x);
            topY = Math.min(topY, p1.y + t * (p2.y - p1.y));
          }
        }
      }
      return topY === 1e9 ? -1 : topY;
    };
    let inTrack = _ptInPoly(wheel.cx, wheel.cy, ann.trackLoop.points);
    if(!inTrack){
      for(let i = 0; i < 16; i++){
        const ang = (i / 16) * Math.PI * 2;
        const nx = wheel.cx + Math.cos(ang) * wheel.r;
        const ny = wheel.cy + Math.sin(ang) * wheel.r * (cw / ch);
        if(_ptInPoly(nx, ny, ann.trackLoop.points)){ inTrack = true; break; }
      }
    }
    if(inTrack){
      const trackTopY = _polyTopYAtX(wheel.cx, ann.trackLoop.points);
      if(trackTopY >= 0){
        const texH = (_ty1 - _ty0) * ch;
        cutY_B = (trackTopY * ch + texH) - (cy - size/2);
      }
    }
  }

  let finalCutY = -1;
  if(cutY_A !== -1) finalCutY = cutY_A;
  if(cutY_B !== -1) finalCutY = finalCutY === -1 ? cutY_B : Math.max(finalCutY, cutY_B);

  let maxWheelCy = 0, hasWheel = false;
  if(ann.wheels){
    for(let wi = 0; wi < ann.wheels.length; wi++){
      if(ann.wheels[wi].cy > maxWheelCy){ maxWheelCy = ann.wheels[wi].cy; hasWheel = true; }
    }
  }
  if(hasWheel){
    const limitY_local = maxWheelCy * ch - (cy - size/2);
    if(finalCutY > limitY_local) finalCutY = limitY_local;
  }
  if(finalCutY > size / 2) finalCutY = size / 2;

  if(finalCutY > 0.5 && finalCutY < size - 0.5){
    cc.save();
    cc.globalCompositeOperation = "destination-out";
    cc.fillRect(0, 0, size, finalCutY);
    cc.restore();

    const isLargeCut = finalCutY > size / 2;
    if(isLargeCut){
      const fan = document.createElement("canvas"); fan.width = size; fan.height = size;
      const fx = fan.getContext("2d");
      fx.save();
      fx.beginPath();
      fx.moveTo(size/2, size/2);
      fx.arc(size/2, size/2, size/2, Math.PI * 0.25, Math.PI * 0.75);
      fx.closePath(); fx.clip();
      fx.drawImage(img, -(cx - size/2), -(cy - size/2), cw, ch);
      fx.restore();
      cc.save();
      cc.globalCompositeOperation = "destination-over";
      for(let j = 1; j <= 7; j++){
        cc.save();
        cc.translate(size/2, size/2);
        cc.rotate((Math.PI/4) * j);
        cc.translate(-size/2, -size/2);
        cc.drawImage(fan, 0, 0);
        cc.restore();
      }
      cc.restore();
    } else {
      const temp = document.createElement("canvas"); temp.width = size; temp.height = size;
      const tc = temp.getContext("2d"); tc.drawImage(c, 0, 0);
      cc.save();
      cc.globalCompositeOperation = "destination-over";
      const angles = [15,-15,30,-30,45,-45,60,-60,90,-90];
      for(let k = 0; k < angles.length; k++){
        cc.save();
        cc.translate(size/2, size/2);
        cc.rotate(angles[k] * Math.PI / 180);
        cc.translate(-size/2, -size/2);
        cc.drawImage(temp, 0, 0);
        cc.restore();
      }
      cc.restore();
    }
  }

  cc.save();
  cc.globalCompositeOperation = "destination-in";
  cc.beginPath(); cc.arc(size/2, size/2, size/2 - 0.5, 0, Math.PI * 2); cc.fill();
  cc.restore();

  _wheelClipCache.set(key, c);
  if(_wheelClipCache.size > 40) _wheelClipCache.delete(_wheelClipCache.keys().next().value);
  return c;
}

const _maskCache = new Map();
function _getMaskLayer(img, ann, cw, ch){
  if(!ann.trackMask || !ann.trackMask.enabled || ann.trackMask.points.length < 2) return null;
  const key = _getSrcKey(img) + "|" + ann.trackMask.points.map(function(p){ return p.x.toFixed(3) + "," + p.y.toFixed(3); }).join(";") + "|" + cw + "x" + ch;
  if(_maskCache.has(key)) return _maskCache.get(key);
  const c = document.createElement("canvas"); c.width = cw; c.height = ch;
  const cc = c.getContext("2d");
  const pts = ann.trackMask.points.slice().sort(function(a,b){ return a.x - b.x; });
  cc.beginPath();
  cc.moveTo(pts[0].x * cw, 0);
  for(const p of pts) cc.lineTo(p.x * cw, p.y * ch);
  cc.lineTo(pts[pts.length-1].x * cw, 0);
  cc.closePath();
  cc.clip();
  cc.drawImage(img, 0, 0, cw, ch);
  _maskCache.set(key, c);
  if(_maskCache.size > 20) _maskCache.delete(_maskCache.keys().next().value);
  return c;
}

function _drawTrackBand(ctx, img, ann, cw, ch, animTime, vel){
  const sc = ann.trackScroll;
  if(!sc || !sc.enabled) return;
  if(!ann.trackLoop || !ann.trackLoop.points || ann.trackLoop.points.length < 3) return;
  const W = cw, H = ch;
  const rawPts = ann.trackLoop.points.map(function(p){ return { x: p.x * W, y: p.y * H }; });
  const n = rawPts.length;
  let totalLen = 0;
  const segs = [];
  for(let i = 0; i < n; i++){
    const p1 = rawPts[i], p2 = rawPts[(i + 1) % n];
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if(len < 0.5) continue;
    segs.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, ux: dx / len, uy: dy / len, len: len, startLen: totalLen });
    totalLen += len;
  }
  if(totalLen < 1) return;
  let cx = 0, cy = 0;
  for(let i = 0; i < n; i++){ cx += rawPts[i].x; cy += rawPts[i].y; }
  cx /= n; cy /= n;

  let _y0 = sc.textureY0, _y1 = sc.textureY1;
  if(_y0 == null || !isFinite(_y0)) _y0 = 0.6;
  if(_y1 == null || !isFinite(_y1)) _y1 = 1.0;
  let _x0 = Math.max(0, Math.min(1, sc.textureX0));
  let _x1 = Math.max(0, Math.min(1, sc.textureX1));
  if(_x0 > _x1){ const _t = _x0; _x0 = _x1; _x1 = _t; }
  if(_y0 > _y1){ const _t = _y0; _y0 = _y1; _y1 = _t; }

  const imgW = img.naturalWidth || img.width || W;
  const imgH = img.naturalHeight || img.height || H;
  const srcX = _x0 * imgW;
  const srcY = _y0 * imgH;
  const srcTileW = (_x1 - _x0) * imgW;
  const srcTileH = (_y1 - _y0) * imgH;
  const dstTileW = (_x1 - _x0) * W;
  const dstTileH = (_y1 - _y0) * H;
  if(srcTileW < 1 || srcTileH < 1 || dstTileW < 1 || dstTileH < 1) return;

  let _minY = 1, _maxY = 0;
  for(const p of ann.trackLoop.points){
    if(p.y < _minY) _minY = p.y;
    if(p.y > _maxY) _maxY = p.y;
  }
  const limitY = ((_minY + _maxY) / 2) * H;

  function sampleArc(s){
    s = s % totalLen;
    if(s < 0) s += totalLen;
    for(let i = 0; i < segs.length; i++){
      const seg = segs[i];
      if(s >= seg.startLen && s <= seg.startLen + seg.len){
        const t = (s - seg.startLen) / seg.len;
        return { x: seg.x1 + (seg.x2 - seg.x1) * t, y: seg.y1 + (seg.y2 - seg.y1) * t, ux: seg.ux, uy: seg.uy };
      }
    }
    const last = segs[segs.length - 1];
    return { x: last.x2, y: last.y2, ux: last.ux, uy: last.uy };
  }
  function normalToCenter(p){
    let nx = -p.uy, ny = p.ux;
    if(nx * (cx - p.x) + ny * (cy - p.y) < 0){ nx = -nx; ny = -ny; }
    return { nx: nx, ny: ny };
  }

  const dir = sc.direction || -1;
  const ext = 1.5;
  const steps = Math.ceil(totalLen / dstTileW) + 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(rawPts[0].x, rawPts[0].y);
  for(let i = 1; i < n; i++) ctx.lineTo(rawPts[i].x, rawPts[i].y);
  ctx.closePath();
  ctx.clip();

  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  for(let k = 0; k < steps; k++){
    const s0 = k * dstTileW;
    const a = sampleArc(s0);
    const b = sampleArc(s0 + dstTileW);
    const na = normalToCenter(a);
    const nb = normalToCenter(b);
    ctx.beginPath();
    ctx.moveTo(a.x - a.ux * ext, a.y - a.uy * ext);
    ctx.lineTo(b.x + b.ux * ext, b.y + b.uy * ext);
    ctx.lineTo(b.x + b.ux * ext + nb.nx * dstTileH, b.y + b.uy * ext + nb.ny * dstTileH);
    ctx.lineTo(a.x - a.ux * ext + na.nx * dstTileH, a.y - a.uy * ext + na.ny * dstTileH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  for(let k = 0; k < steps; k++){
    const s0 = k * dstTileW;
    const a = sampleArc(s0);
    const b = sampleArc(s0 + dstTileW);
    const na = normalToCenter(a);
    const nb = normalToCenter(b);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x - a.ux * ext, a.y - a.uy * ext);
    ctx.lineTo(b.x + b.ux * ext, b.y + b.uy * ext);
    ctx.lineTo(b.x + b.ux * ext + nb.nx * dstTileH, b.y + b.uy * ext + nb.ny * dstTileH);
    ctx.lineTo(a.x - a.ux * ext + na.nx * dstTileH, a.y - a.uy * ext + na.ny * dstTileH);
    ctx.closePath();
    ctx.clip();
    ctx.beginPath();
    ctx.rect(0, 0, W, limitY);
    ctx.clip();
    let mx = (na.nx + nb.nx) / 2, my = (na.ny + nb.ny) / 2;
    const _mlen = Math.hypot(mx, my) || 1;
    mx /= _mlen; my /= _mlen;
    ctx.translate(-mx * dstTileH, -my * dstTileH);
    ctx.drawImage(img, 0, 0, W, H);
    ctx.restore();
  }

  if(sc.useTexture){
    let offset = (animTime * vel * dir) % dstTileW;
    if(offset < 0) offset += dstTileW;
    ctx.globalAlpha = (sc.textureOpacity != null ? sc.textureOpacity : 0.85);
    ctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingEnabled = true;
    for(let k = 0; k < steps; k++){
      const s0 = offset + k * dstTileW;
      const a = sampleArc(s0);
      const b = sampleArc(s0 + dstTileW);
      const na = normalToCenter(a);
      const nb = normalToCenter(b);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x + nb.nx * dstTileH, b.y + nb.ny * dstTileH);
      ctx.lineTo(a.x + na.nx * dstTileH, a.y + na.ny * dstTileH);
      ctx.closePath();
      ctx.clip();
      ctx.translate(a.x, a.y);
      ctx.transform(a.ux, a.uy, na.nx, na.ny, 0, 0);
      ctx.translate(0, dstTileH);
      ctx.scale(1, -1);
      const det = a.ux * na.ny - a.uy * na.nx;
      if(det < 0){ ctx.scale(-1, 1); ctx.translate(-dstTileW, 0); }
      ctx.drawImage(img, srcX, srcY, srcTileW, srcTileH, 0, 0, dstTileW, dstTileH);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

const _doorClipCache = new Map();
function _makeDoorClip(img, pts, cw, ch){
  const key = _getSrcKey(img) + '|' + cw + 'x' + ch + '|' + pts.map(function(p){ return p.x.toFixed(3) + ',' + p.y.toFixed(3); }).join(';');
  if(_doorClipCache.has(key)) return _doorClipCache.get(key);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for(const p of pts){
    const px = p.x * cw, py = p.y * ch;
    if(px < minX) minX = px;
    if(py < minY) minY = py;
    if(px > maxX) maxX = px;
    if(py > maxY) maxY = py;
  }
  const bw = Math.ceil(maxX - minX), bh = Math.ceil(maxY - minY);
  if(bw < 2 || bh < 2) return null;
  const c = document.createElement('canvas'); c.width = bw; c.height = bh;
  const cc = c.getContext('2d');
  cc.beginPath();
  cc.moveTo(pts[0].x * cw - minX, pts[0].y * ch - minY);
  for(let i = 1; i < pts.length; i++) cc.lineTo(pts[i].x * cw - minX, pts[i].y * ch - minY);
  cc.closePath();
  cc.clip();
  cc.drawImage(img, -minX, -minY, cw, ch);
  const result = { canvas: c, minX: minX, minY: minY, bw: bw, bh: bh };
  _doorClipCache.set(key, result);
  if(_doorClipCache.size > 40) _doorClipCache.delete(_doorClipCache.keys().next().value);
  return result;
}

function _drawDoorBorderGradient(ctx, pts, cw, ch){
  if(!pts || pts.length < 3) return;
  const pxPts = pts.map(function(p){ return { x: p.x * cw, y: p.y * ch }; });
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pxPts[0].x, pxPts[0].y);
  for(let i = 1; i < pxPts.length; i++) ctx.lineTo(pxPts[i].x, pxPts[i].y);
  ctx.closePath();
  ctx.lineWidth = Math.max(1, cw * 0.0016);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(180,180,180,0.55)';
  ctx.stroke();
  ctx.restore();
}

function _renderDoor(ctx, img, ann, door, cw, ch, openAngle, backColor){
  if(Math.abs(openAngle || 0) <= 0.01) return;
  if(!door || !door.polygon || door.polygon.length < 3) return;
  const pts = door.polygon;
  const x1 = door.hingeP1.x * cw, y1 = door.hingeP1.y * ch;
  const x2 = door.hingeP2.x * cw, y2 = door.hingeP2.y * ch;
  const ang = (openAngle || 0) * Math.PI / 180;
  const cosA = Math.cos(ang);
  const showBack = cosA < 0;
  const alpha = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(alpha);
  ctx.scale(1, cosA);
  ctx.rotate(-alpha);
  ctx.translate(-x1, -y1);
  if(showBack){
    ctx.fillStyle = backColor || door.fillColor || '#0c0c0c';
    ctx.beginPath();
    ctx.moveTo(pts[0].x * cw, pts[0].y * ch);
    for(let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * cw, pts[i].y * ch);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    let _bMnX = Infinity, _bMnY = Infinity, _bMxX = -Infinity, _bMxY = -Infinity;
    for(const p of pts){
      const _px = p.x * cw, _py = p.y * ch;
      if(_px < _bMnX) _bMnX = _px;
      if(_py < _bMnY) _bMnY = _py;
      if(_px > _bMxX) _bMxX = _px;
      if(_py > _bMxY) _bMxY = _py;
    }
    const _bCx = (_bMnX + _bMxX) / 2, _bCy = (_bMnY + _bMxY) / 2;
    const _bR = Math.max(_bMxX - _bMnX, _bMxY - _bMnY) / 2 || 1;
    const _bG = ctx.createRadialGradient(_bCx, _bCy, _bR * 0.15, _bCx, _bCy, _bR);
    _bG.addColorStop(0, 'rgba(0,0,0,0)');
    _bG.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = _bG;
    ctx.fillRect(_bMnX, _bMnY, _bMxX - _bMnX, _bMxY - _bMnY);
    ctx.restore();
  } else {
    const clip = _makeDoorClip(img, pts, cw, ch);
    if(clip){
      ctx.drawImage(clip.canvas, clip.minX, clip.minY, clip.bw, clip.bh);
    }
  }
  if(Math.abs(openAngle || 0) > 3){
    _drawDoorBorderGradient(ctx, pts, cw, ch);
  }
  ctx.restore();
}

function _drawVehicleContent(ctx, id, cw, ch, animTime, opts){
  opts = opts || {};
  const ann = VEHICLE_ANNOTATIONS[id];
  if(!ann) return;
  const img = _loadVehicleImg(id);
  if(!img.complete || !img.naturalWidth) return;

  const _drawSrc = (opts && opts.baseImage) || img;

  if(ann.doors && ann.doors.fusion && ann.doors.fusion.length > 0){
    const doorOpen = opts.doorOpen || 0;
    for(const d of ann.doors.fusion){
      if(!d.polygon || d.polygon.length < 3) continue;
      const ang = 90 - doorOpen * 0.5;
      const cosA = Math.cos(ang * Math.PI / 180);
      if(Math.abs(cosA) < 0.05) continue;

      const pts = d.polygon;
      const x1 = d.hingeP1.x * cw, y1 = d.hingeP1.y * ch;
      const x2 = d.hingeP2.x * cw, y2 = d.hingeP2.y * ch;
      if(Math.hypot(x2 - x1, y2 - y1) < 0.01) continue;

      const alpha = Math.atan2(y2 - y1, x2 - x1);

      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(alpha);
      ctx.scale(1, cosA);
      ctx.rotate(-alpha);
      ctx.translate(-x1, -y1);

      ctx.fillStyle = d.fillColor || "#000000";
      ctx.beginPath();
      ctx.moveTo(pts[0].x * cw, pts[0].y * ch);
      for(let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * cw, pts[i].y * ch);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(180,180,180,0.55)";
      ctx.lineWidth = Math.max(1, cw * 0.0016);
      ctx.stroke();
      ctx.restore();
    }
  }

  const hasTrackLoop = ann.trackLoop && ann.trackLoop.points && ann.trackLoop.points.length >= 3;
  const hasTrackScroll = ann.trackScroll && ann.trackScroll.enabled;

  if(hasTrackLoop && hasTrackScroll){
    ctx.drawImage(_drawSrc, 0, 0, cw, ch);
    const vel = opts.trackVel == null ? 60 : opts.trackVel;
    _drawTrackBand(ctx, _drawSrc, ann, cw, ch, animTime, vel);
  } else {
    ctx.drawImage(_drawSrc, 0, 0, cw, ch);
  }

  if(ann.wheels && ann.wheels.length){
    for(const wheel of ann.wheels){
      const cx = wheel.cx * cw;
      const cy = wheel.cy * ch;
      const r = wheel.r * cw;
      const clip = _getWheelClip(_drawSrc, ann, wheel, cw, ch);
      if(clip){
        const lengthM = window.SceneModel.vehicleLengthMeters(id);
        const radiusM = (opts.wheelRadiusM || wheel.r * lengthM);
        const rot = (wheel.rotSpeed || 1) * animTime / radiusM;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.drawImage(clip, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }
  }

  const maskC = _getMaskLayer(_drawSrc, ann, cw, ch);
  if(maskC) ctx.drawImage(maskC, 0, 0);

  if(ann.doors){
    const doorOpen = opts.doorOpen || 0;
    if(doorOpen > 3){
      const allDoors = [];
      if(ann.doors.lower) for(const d of ann.doors.lower) allDoors.push(d);
      if(ann.doors.upper) for(const d of ann.doors.upper) allDoors.push(d);
      if(ann.doors.hatch) for(const d of ann.doors.hatch) allDoors.push(d);
      ctx.save();
      ctx.fillStyle = "#000000";
      for(const d of allDoors){
        if(!d.polygon || d.polygon.length < 3) continue;
        ctx.beginPath();
        ctx.moveTo(d.polygon[0].x * cw, d.polygon[0].y * ch);
        for(let i = 1; i < d.polygon.length; i++) ctx.lineTo(d.polygon[i].x * cw, d.polygon[i].y * ch);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    if(ann.doors.lower && ann.doors.lower.length){
      for(const d of ann.doors.lower) _renderDoor(ctx, _drawSrc, ann, d, cw, ch, doorOpen * (110 / 180), "#0c0c0c");
    }
    if(ann.doors.upper && ann.doors.upper.length){
      for(const d of ann.doors.upper) _renderDoor(ctx, _drawSrc, ann, d, cw, ch, doorOpen, "#0c0c0c");
    }
    if(ann.doors.hatch && ann.doors.hatch.length){
      for(const d of ann.doors.hatch) _renderDoor(ctx, _drawSrc, ann, d, cw, ch, doorOpen * 0.5, "#0c0c0c");
    }
  }
}

function renderVehicle(ctx, id, x, y, w, h, animTime, opts){
  opts = opts || {};
  const ann = VEHICLE_ANNOTATIONS[id];
  if(!ann) return;
  const img = _loadVehicleImg(id);
  if(!img.complete || !img.naturalWidth) return;
  const cw = w, ch = h;

  const recoils = opts.recoils || {};
  let hasRecoil = false;
  const areas = ann.weaponAreas || [];
  for(const a of areas){
    const wid = a.weaponId || '__default__';
    if(recoils[wid] && recoils[wid] > 0.1){ hasRecoil = true; break; }
  }

  if(!hasRecoil){
    ctx.save();
    ctx.translate(x, y);
    _drawVehicleContent(ctx, id, cw, ch, animTime, opts);
    ctx.restore();
    return;
  }

  if(!window._vehRecoilCache) window._vehRecoilCache = {};
  const cache = window._vehRecoilCache;
  if(!cache.baseC || cache.baseC.width !== cw || cache.baseC.height !== ch){
    cache.baseC = document.createElement('canvas');
    cache.baseC.width = cw; cache.baseC.height = ch;
    cache.bodyC = document.createElement('canvas');
    cache.bodyC.width = cw; cache.bodyC.height = ch;
    cache.wepC = document.createElement('canvas');
    cache.wepC.width = cw; cache.wepC.height = ch;
  }
  const baseC = cache.baseC, baseX = baseC.getContext('2d');
  const bodyC = cache.bodyC, bodyX = bodyC.getContext('2d');
  const wepC = cache.wepC, wepX = wepC.getContext('2d');

  baseX.setTransform(1, 0, 0, 1, 0, 0);
  baseX.clearRect(0, 0, cw, ch);
  _drawVehicleContent(baseX, id, cw, ch, animTime, opts);

  bodyX.setTransform(1, 0, 0, 1, 0, 0);
  bodyX.clearRect(0, 0, cw, ch);
  bodyX.drawImage(baseC, 0, 0);
  bodyX.globalCompositeOperation = 'destination-out';
  for(const a of areas){
    const pts = a.polygon;
    if(!pts || pts.length < 3) continue;
    bodyX.beginPath();
    bodyX.moveTo(pts[0].x * cw, pts[0].y * ch);
    for(let i = 1; i < pts.length; i++) bodyX.lineTo(pts[i].x * cw, pts[i].y * ch);
    bodyX.closePath();
    bodyX.fill();
  }
  bodyX.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.translate(x, y);

  for(const a of areas){
    const wid = a.weaponId || '__default__';
    const rx = recoils[wid] || 0;
    if(rx <= 0.1) continue;
    const pts = a.polygon;
    if(!pts || pts.length < 3) continue;

    wepX.setTransform(1, 0, 0, 1, 0, 0);
    wepX.clearRect(0, 0, cw, ch);
    wepX.drawImage(baseC, -rx, 0);
    wepX.globalCompositeOperation = 'destination-in';
    wepX.beginPath();
    wepX.moveTo(pts[0].x * cw - rx, pts[0].y * ch);
    for(let i = 1; i < pts.length; i++) wepX.lineTo(pts[i].x * cw - rx, pts[i].y * ch);
    wepX.closePath();
    wepX.fill();
    wepX.globalCompositeOperation = 'source-over';

    ctx.drawImage(wepC, 0, 0);
  }

  ctx.drawImage(bodyC, 0, 0);
  ctx.restore();
}

window.VehicleRenderer = { render: renderVehicle };

/* rev-veh-aabb: 載具 AABB 從遊戲圖像比例推導（橫向=車長，縱向=車高）
 * 圖像已按玩家 1.7m 高度等比例縮放，所以 imgRatio × realH = 車長（米）
 * 返回 { width: 車長, height: 車高, centerY: 車高/2 } */
window.getVehicleAABB = function(vid){
  var realH = (typeof VEHICLE_REAL_HEIGHTS !== 'undefined' && VEHICLE_REAL_HEIGHTS[vid]) ? VEHICLE_REAL_HEIGHTS[vid] : 2.5;
  var ann = (typeof VEHICLE_ANNOTATIONS !== 'undefined') ? VEHICLE_ANNOTATIONS[vid] : null;
  if(!ann || !ann.imageSize || !ann.imageSize.h){
    return { width: realH * 2.5, height: realH, centerY: realH / 2 };
  }
  var imgRatio = ann.imageSize.w / ann.imageSize.h;
  var length = realH * imgRatio;
  return { width: length, height: realH, centerY: realH / 2 };
};

window.computeVehicleDustSource = function(ann){
  if(!ann) return null;
  if(ann.trackLoop && ann.trackLoop.points && ann.trackLoop.points.length >= 2){
    var pts = ann.trackLoop.points;
    var _dustMaxX = 0, _dustMaxY = 0;
    for(var _di = 0; _di < pts.length; _di++){
      if(pts[_di].x > _dustMaxX) _dustMaxX = pts[_di].x;
      if(pts[_di].y > _dustMaxY) _dustMaxY = pts[_di].y;
    }
    var bottomPts = pts.filter(function(p){ return p.y >= _dustMaxY - 0.15 && p.x <= _dustMaxX * 0.85; });
    if(bottomPts.length > 0){
      var maxY = 0;
      for(var i = 0; i < bottomPts.length; i++){ if(bottomPts[i].y > maxY) maxY = bottomPts[i].y; }
      var bottomLine = bottomPts.filter(function(p){ return Math.abs(p.y - maxY) < 0.05; });
      if(bottomLine.length >= 2){
        var p1 = bottomLine[0], p2 = bottomLine[bottomLine.length - 1];
        var t = Math.random();
        return { cx: p1.x + (p2.x - p1.x) * t, cy: p1.y + (p2.y - p1.y) * t, r: 0.015 };
      }
      var srcPt = bottomPts[Math.floor(Math.random() * bottomPts.length)];
      return { cx: srcPt.x, cy: srcPt.y, r: 0.015 };
    }
  }
  if(ann.wheels && ann.wheels.length > 0){
    var _wArr = ann.wheels.filter(function(w){ return w.cx < 0.95; });
    if(_wArr.length > 0){ return _wArr[Math.floor(Math.random() * _wArr.length)]; }
  }
  return null;
};

window.spawnDust = function(particles, px, py, wheel, targetW, targetH, wheelSpd){
  const mult = (wheelSpd === 20) ? 1.5 : 1.0;
  const baseVx = -(5.0 + Math.random() * 4.0) * mult;
  const baseVy = -(1.5 + Math.random() * 2.0) * mult;
  particles.push({
    x: px + wheel.cx * targetW + (Math.random() - 0.5) * wheel.r * targetW * 0.5,
    y: py + wheel.cy * targetH + wheel.r * targetW,
    vx: baseVx, vy: baseVy, life: 1,
    size: (6 + Math.random() * 10) * (wheelSpd === 20 ? 2.0 : 1.5),
    hue: 28 + Math.random() * 18
  });
};
window.updateAndDrawDust = function(ctx, particles, dt){
  const step = dt * 60;
  for(let i = particles.length - 1; i >= 0; i--){
    const p = particles[i];
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.vy += 0.08 * step;
    p.vx *= Math.pow(0.97, step);
    p.life -= 0.016 * step;
    if(p.life <= 0){ particles.splice(i, 1); continue; }
    const radius = p.size * (1.5 - p.life * 0.45);
    const _alpha = Math.max(0, p.life) * 0.65;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    grad.addColorStop(0, 'hsla(' + p.hue + ', 35%, 48%, ' + _alpha + ')');
    grad.addColorStop(1, 'hsla(' + p.hue + ', 35%, 48%, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.fill();
  }
};

/* 玩家是否在車上：唯一真相源。相位機是 phase 的唯一寫入者，此函式是「在車上」的唯一定義。
   上車＝arrive（含入艙動畫）；下車＝exit（出艙即已下車，載員同幀重建）；
   enter / leave / wreck 皆不在車上。所有模組一律讀它，不再各自列相位清單。 */
window._isPlayerMounted = function(){
  var b = window.BTRSupport;
  if(!b || !b.active) return false;
  var p = b.phase;
  if(b._disembarked) return false;
  if(window._isBossSweep && window._isBossSweep()){
    return p === 'arrive' || p === 'sink' || p === 'center' || p === 'support' || p === 'lift' || p === 'exit' || p === 'wreckPause' || p === 'wreck' || p === 'sweepOut';
  }
  return p === 'arrive' || p === 'sink' || p === 'center' || p === 'support' || p === 'lift';
};
/* rev-active-vid: 現役載具 id 唯一出口。支援中一律用 start() 鎖定的車，
   車庫切換只影響下一次召喚，不污染進行中的戰鬥 / 彈藥 / 損傷。 */
window._activeVehicleId = function(){
  var b = window.BTRSupport;
  if(b && b.active && b.vehicleId) return b.vehicleId;
  var g = (typeof _garageInitState === 'function') ? _garageInitState() : null;
  return (g && g.currentVehicle) ? g.currentVehicle : 'btr80';
};
/* rev-veh-hit-edge-rescan: 全車重新量測（2026-11-23）。
   每張圖按高度均分 64 帶，記錄該帶最右側 alpha>10 像素的歸一化 x；空帶就近填補。
   執行期唯讀，不需搜尋、不需掃描圖片。 */
window.VEHICLE_HIT_EDGE = {
  bmp3a:[[0.3662,0.4749],[0.3662,0.4799],[0.3662,0.4799],[0.3662,0.4799],[0.3662,0.4816],[0.3662,0.4816],[0.3662,0.5736],[0.3662,0.5753],[0.3662,0.5753],[0.3662,0.5736],[0.3512,0.5819],[0.3528,0.5853],[0.3528,0.689],[0.3528,0.704],[0.3512,0.704],[0.3495,0.7023],[0.3445,0.704],[0.3244,0.903],[0.3261,0.9699],[0.3294,0.9699],[0.3328,0.9716],[0.3344,0.9013],[0.3378,0.694],[0.1923,0.6839],[0.1906,0.6873],[0.0535,0.6923],[0.0318,0.903],[0.0217,0.9281],[0.0201,0.9298],[0.0151,0.9298],[0.0151,0.9298],[0.0151,0.9298],[0.0151,0.9599],[0.0151,0.9799],[0.0151,0.9799],[0.0151,0.9799],[0.0151,0.9766],[0.0151,0.9716],[0.0151,0.9666],[0.0151,0.9632],[0.0167,0.9582],[0.0151,0.9548],[0.0151,0.9498],[0.0151,0.9498],[0.0151,0.9482],[0.0151,0.9398],[0.0151,0.9365],[0.0151,0.9314],[0.0184,0.908],[0.0268,0.903],[0.0268,0.903],[0.0284,0.8946],[0.0284,0.888],[0.0284,0.8746],[0.0619,0.8595],[0.0686,0.8528],[0.0769,0.8395],[0.0903,0.8328],[0.0987,0.8244],[0.1154,0.811],[0.1221,0.7977],[0.1371,0.7893],[0.1455,0.7759],[0.1522,0.7676]],

bmd4:[[0.3453,0.5486],[0.3453,0.5647],[0.3453,0.5647],[0.3453,0.5647],[0.3453,0.5647],[0.3453,0.5647],[0.3453,0.5647],[0.3435,0.5647],[0.3435,0.5647],[0.3435,0.5737],[0.3381,0.6169],[0.3381,0.6241],[0.3363,0.6385],[0.3381,0.991],[0.3507,0.991],[0.3507,0.991],[0.3507,0.991],[0.3471,0.991],[0.2122,0.8705],[0.1673,0.7662],[0.0306,0.8399],[0.0216,0.8255],[0.018,0.8273],[0.0162,0.8291],[0.018,0.8273],[0.0252,0.8273],[0.0252,0.8273],[0.0252,0.8561],[0.0252,0.8723],[0.0252,0.8849],[0.0234,0.8921],[0.0234,0.8939],[0.0234,0.8939],[0.0216,0.8903],[0.0216,0.8885],[0.0216,0.8849],[0.0216,0.8831],[0.0216,0.8813],[0.0198,0.8777],[0.0198,0.8759],[0.018,0.8723],[0.018,0.8705],[0.0162,0.8597],[0.0162,0.8453],[0.0144,0.8309],[0.0126,0.8183],[0.0144,0.8201],[0.0288,0.8219],[0.0396,0.8219],[0.0414,0.8165],[0.0414,0.7896],[0.0504,0.7806],[0.0558,0.7806],[0.0558,0.7644],[0.0701,0.7572],[0.0791,0.75],[0.0863,0.741],[0.0971,0.7284],[0.1043,0.7212],[0.1133,0.7068],[0.1313,0.6996],[0.1385,0.6924],[0.1457,0.6835],[0.1547,0.6745]],
bmp1:[[0.0569,0.0624],[0.0569,0.578],[0.0569,0.6422],[0.0569,0.6606],[0.0569,0.6587],[0.0569,0.6679],[0.0569,0.6587],[0.055,0.6092],[0.0569,0.6294],[0.0569,0.6294],[0.0569,0.6294],[0.0569,0.7578],[0.0569,0.7578],[0.0532,0.7578],[0.0532,0.7578],[0.0532,0.7046],[0.0532,0.7431],[0.044,0.745],[0.0128,0.7633],[0.0092,0.8183],[0.0037,0.8294],[0.0128,0.8587],[0.0073,0.9394],[0.0055,0.9578],[0.0055,0.9596],[0.0037,0.9908],[0.0018,0.9908],[0,1],[0,1],[0,0.9982],[0,0.9908],[0,0.9853],[0.011,0.9908],[0.0128,0.9908],[0.0147,0.9872],[0.0165,0.9927],[0.0183,0.9927],[0.0165,0.9321],[0.0165,0.9229],[0.0147,0.9211],[0.0147,0.9156],[0.0257,0.9083],[0.0275,0.9083],[0.0294,0.9064],[0.033,0.9138],[0.0349,0.8661],[0.0422,0.8624],[0.0404,0.855],[0.0422,0.8495],[0.0532,0.8459],[0.055,0.8312],[0.0606,0.8239],[0.0716,0.8239],[0.0789,0.8147],[0.0899,0.8073],[0.0954,0.7963],[0.1083,0.789],[0.1229,0.7798],[0.1248,0.7725],[0.1394,0.7615],[0.1431,0.756],[0.1578,0.745],[0.1615,0.7376],[0.1688,0.7248]],
bmp1m:[[0.0495,0.055],[0.0495,0.2697],[0.0495,0.3688],[0.0495,0.4349],[0.0495,0.4367],[0.0495,0.4954],[0.0495,0.6954],[0.0495,0.6972],[0.0495,0.6972],[0.0495,0.5064],[0.0495,0.5064],[0.0495,0.5064],[0.0495,0.5064],[0.0495,0.6294],[0.0495,0.6294],[0.0495,0.6294],[0.0495,0.6294],[0.0477,0.6294],[0.0459,0.6294],[0.0459,0.6239],[0.0459,0.7156],[0.0128,0.7486],[0.0073,0.7486],[0.0037,0.822],[0.0018,0.8294],[0.011,0.833],[0.0073,0.956],[0.0055,0.9578],[0.0037,0.989],[0.0018,0.9908],[0,1],[0,1],[0,1],[0,0.9908],[0,0.9835],[0.011,0.9908],[0.0128,0.989],[0.0147,0.9927],[0.0183,0.9927],[0.0202,0.9376],[0.022,0.9321],[0.022,0.9229],[0.0257,0.9193],[0.0275,0.9083],[0.0294,0.9083],[0.0312,0.9138],[0.033,0.9138],[0.0349,0.8642],[0.0422,0.8606],[0.044,0.855],[0.0459,0.8459],[0.055,0.8349],[0.0606,0.8312],[0.0716,0.8239],[0.0881,0.8128],[0.0899,0.8073],[0.1064,0.7963],[0.1083,0.789],[0.1248,0.7798],[0.1303,0.7615],[0.1431,0.7615],[0.1486,0.7523],[0.1615,0.745],[0.1688,0.7376]],
bmp2:[[0.3468,0.4312],[0.2514,0.4312],[0.2514,0.4312],[0.2514,0.4312],[0.2514,0.4312],[0.255,0.4128],[0.2606,0.4128],[0.2606,0.4147],[0.2606,0.4257],[0.2606,0.4257],[0.2606,0.4257],[0.2606,0.4257],[0.2569,0.4881],[0.244,0.5394],[0.2037,0.5963],[0.2404,0.8422],[0.2367,0.8422],[0.2349,0.8404],[0.2275,0.5413],[0.0661,0.5358],[0.0679,0.6239],[0.0587,0.6257],[0.022,0.7468],[0.011,0.7468],[0.0037,0.789],[0,0.7908],[0.0018,0.811],[0.0037,0.8569],[0.0018,0.9578],[0,0.9578],[0,0.9908],[0,0.9982],[0,1],[0,1],[0,0.9945],[0,0.9872],[0,0.9927],[0.0018,0.9908],[0,0.9927],[0,0.9927],[0.0018,0.9927],[0.0183,0.9358],[0.0202,0.9266],[0.022,0.9174],[0.0239,0.9119],[0.0257,0.9083],[0.0294,0.9083],[0.0312,0.9394],[0.0294,0.8862],[0.0257,0.8569],[0.0312,0.8514],[0.0349,0.8459],[0.044,0.8312],[0.0477,0.8257],[0.0514,0.8147],[0.0899,0.8073],[0.0954,0.7982],[0.1064,0.7908],[0.1248,0.7798],[0.1303,0.7725],[0.1413,0.7615],[0.1486,0.756],[0.1615,0.745],[0.1688,0.7376]],
bmp3:[[0.4358,0.5456],[0.4358,0.549],[0.4358,0.5541],[0.4358,0.5557],[0.4358,0.5845],[0.4358,0.5946],[0.4274,0.5946],[0.4274,0.5946],[0.4274,0.5946],[0.4274,0.7095],[0.4257,0.7247],[0.4257,0.7247],[0.3953,0.723],[0.3953,0.7247],[0.3936,0.924],[0.3936,0.9932],[0.3936,0.9932],[0.3936,0.9932],[0.3936,0.9932],[0.3953,0.799],[0.228,0.799],[0.1419,0.8007],[0.1368,0.8277],[0.0321,0.9274],[0.022,0.9409],[0.0203,0.9426],[0.0135,0.9426],[0.0135,0.9797],[0.0135,0.9865],[0.0135,0.9831],[0.0135,0.9814],[0.0135,0.9764],[0.0135,0.9747],[0.0135,0.9713],[0.0135,0.9662],[0.0135,0.9645],[0.0135,0.9611],[0.0135,0.9578],[0.0169,0.9544],[0.0152,0.9544],[0.0135,0.9527],[0.0135,0.951],[0.0135,0.9476],[0.0135,0.9409],[0.0135,0.9375],[0.0135,0.9375],[0.0135,0.9375],[0.0169,0.9155],[0.0253,0.9105],[0.0253,0.9071],[0.027,0.902],[0.027,0.8953],[0.027,0.8818],[0.0574,0.8733],[0.0676,0.8598],[0.0743,0.853],[0.0895,0.8395],[0.098,0.8311],[0.1064,0.8176],[0.1149,0.8108],[0.1301,0.8024],[0.1368,0.7889],[0.1453,0.7821],[0.152,0.7669]],
bmp3m:[[0.4361,0.5415],[0.4361,0.5447],[0.4361,0.5511],[0.4361,0.5527],[0.4361,0.5799],[0.4361,0.5911],[0.4265,0.5911],[0.4281,0.5911],[0.3035,0.5911],[0.2955,0.6981],[0.2875,0.7125],[0.2843,0.7125],[0.2843,0.7125],[0.2843,0.7125],[0.2843,0.9026],[0.2843,0.9681],[0.2843,0.9681],[0.2843,0.9681],[0.2843,0.9681],[0.2843,0.9026],[0.238,0.7859],[0.1534,0.7859],[0.1502,0.8115],[0.1038,0.8115],[0.0383,0.9153],[0.0351,0.9185],[0.0304,0.9185],[0.0288,0.9457],[0.0288,0.9601],[0.0288,0.9649],[0.0288,0.9744],[0.0288,0.9792],[0.0288,0.9888],[0.0288,0.9952],[0.0288,0.9952],[0.0288,0.992],[0.0288,0.9872],[0.0304,0.984],[0.0304,0.9808],[0.0319,0.976],[0.0304,0.9728],[0.0304,0.9696],[0.0288,0.9649],[0.0288,0.9617],[0.0288,0.9569],[0.0288,0.9537],[0.0288,0.9489],[0.0288,0.9217],[0.0367,0.8946],[0.0415,0.8914],[0.0415,0.8866],[0.0415,0.8754],[0.0431,0.869],[0.0431,0.8626],[0.0735,0.8498],[0.0879,0.8403],[0.0958,0.8291],[0.1038,0.8227],[0.1134,0.8099],[0.1262,0.8035],[0.1342,0.7891],[0.1406,0.7827],[0.1565,0.7764],[0.1645,0.762]],
btr80:[[0.3475,0.3522],[0.3475,0.3522],[0.3475,0.3522],[0.3475,0.3522],[0.3475,0.3522],[0.3475,0.3522],[0.3475,0.6494],[0.3475,0.6572],[0.3475,0.6619],[0.3475,0.7767],[0.3475,0.8019],[0.3475,0.8019],[0.0535,0.8019],[0.0535,0.7972],[0.0535,0.7956],[0.0503,0.7956],[0.0487,0.8113],[0.0456,0.8459],[0.0362,0.8475],[0.033,0.8475],[0.033,0.8475],[0.0252,0.8836],[0.0204,0.8836],[0.0204,0.8836],[0.0204,0.9119],[0.0204,0.956],[0.0189,0.9906],[0.0204,0.9921],[0.0204,0.9969],[0.0204,0.9969],[0.0252,0.9969],[0.0283,0.9906],[0.0314,0.9937],[0.0346,0.9921],[0.0314,0.967],[0.0267,0.9733],[0.0362,0.9701],[0.0377,0.9623],[0.0393,0.956],[0.0425,0.9292],[0.044,0.923],[0.0456,0.9182],[0.0472,0.9135],[0.0393,0.9072],[0.0393,0.9025],[0.0472,0.8978],[0.0597,0.8899],[0.066,0.8852],[0.0802,0.8805],[0.0881,0.8742],[0.1226,0.8711],[0.1226,0.8522],[0.1242,0.8522],[0.1258,0.8506],[0.1274,0.8491],[0.1305,0.8475],[0.1321,0.8443],[0.1368,0.8428],[0.1399,0.8365],[0.1447,0.8349],[0.1509,0.8318],[0.1572,0.8239],[0.1651,0.8176],[0.1745,0.8082]],
btr80a:[[0.6194,0.6403],[0.6161,0.6435],[0.3355,0.6435],[0.3355,0.6435],[0.3355,0.6435],[0.3355,0.7016],[0.3355,0.7],[0.3355,0.8629],[0.3355,0.8629],[0.3355,0.6855],[0.3355,0.6919],[0.3355,0.6968],[0.3355,0.7032],[0.3355,0.8355],[0.0339,0.8387],[0.0339,0.8387],[0.0339,0.8387],[0.0306,0.8371],[0.029,0.8355],[0.0258,0.8468],[0.0161,0.8484],[0.0145,0.8484],[0.0145,0.8839],[0.0032,0.8855],[0,0.8855],[0,0.8952],[0,0.9339],[0,0.9919],[0,0.9968],[0,0.9984],[0,1],[0.0032,1],[0.0081,1],[0.0113,0.9935],[0.0161,0.971],[0.0129,0.9694],[0.0065,0.9694],[0.0145,0.9677],[0.0177,0.9661],[0.021,0.9597],[0.0226,0.9323],[0.0258,0.9258],[0.0274,0.921],[0.0274,0.9145],[0.0194,0.9097],[0.0194,0.9032],[0.0339,0.8968],[0.0452,0.8903],[0.0516,0.8855],[0.0645,0.8806],[0.0726,0.8742],[0.1065,0.8726],[0.1065,0.8532],[0.1081,0.8516],[0.1097,0.8516],[0.1129,0.8484],[0.1145,0.8468],[0.1177,0.8435],[0.1226,0.8403],[0.1274,0.8371],[0.1339,0.8323],[0.1403,0.8242],[0.1484,0.8177],[0.1581,0.8081]],
btr82:[null,[0.3339,0.5297],[0.3339,0.5939],[0.3339,0.6597],[0.3339,0.6597],[0.3339,0.6453],[0.3339,0.7769],[0.3339,0.7769],[0.3339,0.6982],[0.3339,0.6854],[0.3339,0.6902],[0.3339,0.6998],[0.3339,0.8299],[0.3339,0.8331],[0.0337,0.8347],[0.0337,0.8347],[0.0337,0.8347],[0.0289,0.8331],[0.0273,0.8427],[0.0241,0.8443],[0.0144,0.8459],[0.0144,0.8443],[0.0064,0.8812],[0,0.8812],[0,0.8812],[0,0.9005],[0,0.9486],[0,0.9904],[0,0.992],[0,0.9968],[0,0.9968],[0.0032,0.9968],[0.008,0.9904],[0.0112,0.9775],[0.0128,0.9615],[0.0112,0.9631],[0.0048,0.9631],[0.0144,0.9631],[0.0177,0.9615],[0.0193,0.9422],[0.0209,0.9294],[0.0241,0.9213],[0.0257,0.9149],[0.0241,0.9101],[0.0177,0.9037],[0.0193,0.8989],[0.0321,0.8909],[0.0433,0.886],[0.0546,0.8812],[0.0626,0.8748],[0.0738,0.87],[0.1027,0.8507],[0.1043,0.8491],[0.1059,0.8475],[0.1075,0.8475],[0.1108,0.8443],[0.1124,0.8427],[0.1156,0.8411],[0.1204,0.8363],[0.1252,0.8331],[0.1316,0.8283],[0.138,0.8202],[0.1461,0.8138],[0.1557,0.8042]],
btr82a:[[0.4896,0.6148],[0.3387,0.6148],[0.3387,0.6356],[0.3387,0.6356],[0.3387,0.6421],[0.3387,0.6276],[0.3387,0.8507],[0.3387,0.8507],[0.3387,0.6645],[0.3387,0.6661],[0.3387,0.6693],[0.3387,0.6822],[0.3387,0.8395],[0.3387,0.8411],[0.0369,0.8411],[0.0369,0.8411],[0.0369,0.8411],[0.0321,0.8395],[0.0289,0.8491],[0.0257,0.8523],[0.0161,0.8523],[0.0161,0.8523],[0.008,0.8892],[0.0032,0.8892],[0.0016,0.8892],[0.0016,0.9069],[0.0016,0.9518],[0.0016,1],[0.0016,1],[0.0016,1],[0.0016,1],[0.0048,1],[0.0112,0.9984],[0.0144,0.9872],[0.0161,0.9695],[0.0144,0.9663],[0.008,0.9711],[0.0177,0.9711],[0.0193,0.9695],[0.0225,0.9502],[0.0257,0.9342],[0.0289,0.9294],[0.0305,0.923],[0.0273,0.9181],[0.0209,0.9101],[0.0225,0.9053],[0.0337,0.9005],[0.0482,0.8957],[0.0594,0.8909],[0.0722,0.8844],[0.1059,0.8796],[0.1059,0.8571],[0.1075,0.8571],[0.1091,0.8555],[0.1108,0.8539],[0.1124,0.8507],[0.114,0.8491],[0.1172,0.8475],[0.1204,0.8443],[0.1252,0.8395],[0.13,0.8347],[0.138,0.8283],[0.1477,0.8186],[0.1589,0.809]],
btr90:[[0.5151,0.5184],[0.5151,0.6388],[0.4732,0.6388],[0.4716,0.6388],[0.4716,0.6388],[0.4732,0.6388],[0.5151,0.6204],[0.49,0.6204],[0.4916,0.6304],[0.4916,0.6304],[0.4883,0.6304],[0.4866,0.6639],[0.4716,0.7308],[0.4615,0.7475],[0.4599,0.995],[0.4649,0.995],[0.4632,0.8428],[0.4599,0.8462],[0.4565,0.8495],[0.2592,0.8495],[0.0753,0.8478],[0.0719,0.8478],[0.0184,0.8478],[0.0134,0.8896],[0.0084,0.8679],[0.0067,0.898],[0.005,0.9314],[0.0017,0.9515],[0.0017,0.9699],[0,0.9816],[0.0017,0.9816],[0,0.9799],[0,0.9766],[0.0033,0.9565],[0.005,0.9515],[0.0067,0.9565],[0.005,0.9565],[0.0067,0.9548],[0.0084,0.9415],[0.01,0.9314],[0.0117,0.9197],[0.0134,0.9013],[0.0184,0.8946],[0.0201,0.888],[0.0217,0.8813],[0.0234,0.8746],[0.0251,0.8662],[0.0268,0.8595],[0.0485,0.8478],[0.0652,0.8378],[0.0753,0.8395],[0.0753,0.8395],[0.0753,0.8395],[0.0769,0.8395],[0.0786,0.8378],[0.0803,0.8361],[0.0836,0.8344],[0.087,0.8311],[0.092,0.8294],[0.0953,0.8244],[0.102,0.8194],[0.1104,0.8127],[0.1221,0.8043],[0.1371,0.7926]],
t80:[[0.2646,0.3797],[0.2646,0.481],[0.2646,0.5076],[0.2646,0.4671],[0.2646,0.4532],[0.2646,0.4089],[0.2646,0.4089],[0.2646,0.4089],[0.2582,0.4089],[0.2582,0.4089],[0.257,0.4127],[0.257,0.4139],[0.2646,0.4114],[0.2595,0.4114],[0.2646,0.4114],[0.2646,0.4608],[0.1734,0.4608],[0.162,0.4608],[0.162,0.4684],[0.1608,0.4722],[0.019,0.4734],[0.0114,0.481],[0.0063,0.5038],[0.0025,0.6949],[0,0.9924],[0,1],[0,1],[0,1],[0,1],[0,0.9899],[0.0025,0.5215],[0.0038,0.5013],[0.0076,0.557],[0.0127,0.657],[0.0165,0.6747],[0.0329,0.6975],[0.0405,0.7051],[0.0468,0.7101],[0.0532,0.7152],[0.057,0.7177],[0.0392,0.7203],[0.0354,0.7215],[0.0342,0.7203],[0.0329,0.7139],[0.0342,0.7101],[0.0354,0.7101],[0.0392,0.7114],[0.057,0.7089],[0.0608,0.7076],[0.0684,0.7063],[0.0734,0.7063],[0.0759,0.6987],[0.0848,0.6975],[0.0886,0.6899],[0.0937,0.6823],[0.0949,0.6734],[0.1076,0.6709],[0.1152,0.6595],[0.1215,0.6557],[0.1329,0.6443],[0.1367,0.6354],[0.1468,0.6316],[0.1557,0.6215],[0.1646,0.6063]],
t80b:[[0.2734,0.2759],[0.2734,0.3823],[0.2734,0.3823],[0.2734,0.3823],[0.2734,0.3734],[0.2734,0.4646],[0.2734,0.4899],[0.2633,0.4899],[0.2633,0.4392],[0.2633,0.4354],[0.2633,0.3937],[0.2696,0.3937],[0.2696,0.4076],[0.2709,0.4076],[0.2734,0.4051],[0.1848,0.4051],[0.1848,0.4608],[0.1848,0.4608],[0.1797,0.4608],[0.1797,0.462],[0.0304,0.4734],[0.0253,0.481],[0.0203,0.5177],[0.0165,0.6949],[0.0152,0.9924],[0.0139,1],[0.0139,1],[0.0139,1],[0.0152,1],[0.0165,0.9899],[0.019,0.5215],[0.0203,0.5025],[0.0278,0.5367],[0.0304,0.5494],[0.0342,0.6],[0.0532,0.6823],[0.0595,0.6987],[0.062,0.7089],[0.0544,0.7114],[0.0519,0.7139],[0.0519,0.7177],[0.0557,0.7203],[0.0696,0.7203],[0.057,0.7203],[0.0544,0.7101],[0.0532,0.7101],[0.0544,0.7127],[0.0557,0.7089],[0.0608,0.7076],[0.0696,0.7076],[0.0709,0.7063],[0.0734,0.6987],[0.0772,0.6962],[0.0873,0.6886],[0.0911,0.6823],[0.0987,0.6734],[0.1089,0.6709],[0.1152,0.6595],[0.1215,0.6557],[0.1329,0.6443],[0.1367,0.6354],[0.1468,0.6316],[0.1557,0.6203],[0.1646,0.6063]],
t80bv:[[0.3684,0.3759],[0.3684,0.3987],[0.3684,0.3987],[0.3684,0.4924],[0.3646,0.519],[0.362,0.519],[0.362,0.4772],[0.2494,0.4633],[0.262,0.419],[0.262,0.419],[0.262,0.419],[0.1886,0.419],[0.1823,0.419],[0.1557,0.4506],[0.1557,0.4519],[0.1557,0.4532],[0.1557,0.4709],[0.0266,0.4823],[0.0228,0.5051],[0.0165,0.5253],[0.0127,0.5177],[0.0101,0.5215],[0.0063,0.5253],[0.0063,0.6987],[0.0063,0.9924],[0.0063,1],[0.0089,1],[0.0101,1],[0.0139,1],[0.0152,0.9899],[0.0215,0.5215],[0.0203,0.581],[0.0367,0.6494],[0.0418,0.6684],[0.0329,0.6899],[0.0342,0.7051],[0.0342,0.7101],[0.0342,0.7127],[0.0342,0.7152],[0.0342,0.7177],[0.0443,0.7203],[0.043,0.7228],[0.043,0.7241],[0.0456,0.7266],[0.0532,0.7291],[0.0532,0.7304],[0.0544,0.7291],[0.0557,0.719],[0.0608,0.7101],[0.0696,0.7089],[0.0734,0.7076],[0.0759,0.6987],[0.0848,0.6975],[0.0873,0.6899],[0.0937,0.6823],[0.0987,0.6734],[0.1076,0.6709],[0.1139,0.6595],[0.1215,0.6557],[0.1329,0.6443],[0.1367,0.6354],[0.1468,0.6316],[0.1557,0.6215],[0.1633,0.6063]],
t80u:[[0.3861,0.3924],[0.3861,0.5063],[0.3861,0.5329],[0.3861,0.5316],[0.3848,0.4772],[0.3797,0.4557],[0.3506,0.4329],[0.3506,0.4329],[0.2342,0.4329],[0.2342,0.4329],[0.2342,0.4329],[0.2342,0.4329],[0.2342,0.4266],[0.2342,0.4532],[0.2342,0.4532],[0.2342,0.4532],[0.2215,0.4532],[0.0987,0.4532],[0.0924,0.4532],[0.0886,0.9899],[0.0861,1],[0.0835,1],[0.0835,1],[0.0835,1],[0.0835,0.9924],[0.0848,0.9266],[0.0861,0.8354],[0.0899,0.6848],[0.0861,0.6076],[0.0861,0.5557],[0.0557,0.5595],[0.0203,0.5823],[0.0304,0.5924],[0.043,0.6114],[0.0342,0.6519],[0.0342,0.6709],[0.0342,0.6873],[0.0342,0.6937],[0.0342,0.7038],[0.0342,0.7063],[0.0418,0.7089],[0.0354,0.7114],[0.0342,0.7139],[0.0329,0.7165],[0.0329,0.719],[0.0354,0.7203],[0.0392,0.719],[0.0557,0.7177],[0.0608,0.7165],[0.0696,0.7063],[0.0722,0.7063],[0.0759,0.6987],[0.0848,0.6962],[0.0861,0.6873],[0.0937,0.6848],[0.0987,0.6734],[0.1089,0.6709],[0.1152,0.6595],[0.1215,0.6557],[0.1329,0.6443],[0.1367,0.6354],[0.1468,0.6316],[0.1557,0.6203],[0.1646,0.6063]],
t80uk:[null,null,[0.2962,0.3063],[0.2949,0.4291],[0.2949,0.5165],[0.2962,0.543],[0.2949,0.543],[0.2506,0.5025],[0.262,0.4899],[0.262,0.4468],[0.262,0.4468],[0.262,0.4468],[0.2646,0.4468],[0.2646,0.4468],[0.2734,0.4468],[0.2734,0.4608],[0.2734,0.4608],[0.2671,0.4608],[0.2228,0.4608],[0.2025,0.5101],[0.1848,0.5127],[0.1848,0.5139],[0.1861,0.5152],[0.1215,0.6759],[0.119,0.9937],[0.1152,1],[0.1139,1],[0.1127,1],[0.1152,1],[0.0899,0.9329],[0.0886,0.5608],[0.0759,0.5608],[0.0316,0.5937],[0.0177,0.6278],[0.0127,0.6582],[0.0152,0.6747],[0.0152,0.6873],[0.0152,0.6975],[0.0152,0.7051],[0.0177,0.7063],[0.0215,0.7089],[0.0506,0.7127],[0.0468,0.7139],[0.0532,0.7165],[0.0519,0.7203],[0.0532,0.7203],[0.0544,0.7215],[0.0557,0.7165],[0.0608,0.7089],[0.0696,0.7076],[0.0734,0.7076],[0.0759,0.7],[0.0848,0.6975],[0.0873,0.6899],[0.0937,0.6823],[0.0987,0.6734],[0.1076,0.6709],[0.1139,0.6595],[0.1215,0.6557],[0.1329,0.6443],[0.1367,0.6354],[0.1468,0.6316],[0.1557,0.6215],[0.1646,0.6063]],
t80um:[[0.2797,0.3329],[0.2797,0.3975],[0.2797,0.419],[0.2797,0.4203],[0.2797,0.4203],[0.2797,0.5089],[0.2797,0.5354],[0.281,0.5354],[0.281,0.4848],[0.262,0.481],[0.2633,0.4392],[0.2633,0.4392],[0.2633,0.4392],[0.1835,0.4392],[0.1848,0.4544],[0.1835,0.4544],[0.1835,0.4544],[0.1848,0.4544],[0.1835,0.4544],[0.1835,0.4544],[0.1823,0.9899],[0.1823,1],[0.2051,1],[0.2013,1],[0.2127,1],[0.2228,0.9924],[0.2342,0.8709],[0.2342,0.7304],[0.2354,0.6519],[0.219,0.5747],[0.0177,0.5658],[0.0215,0.5608],[0.0215,0.581],[0.0418,0.5911],[0.0342,0.6418],[0.0329,0.6595],[0.0342,0.6987],[0.0342,0.7076],[0.0342,0.7165],[0.0342,0.719],[0.0367,0.719],[0.038,0.7215],[0.0354,0.7215],[0.0329,0.7165],[0.0329,0.7241],[0.0367,0.7241],[0.0405,0.7203],[0.0557,0.719],[0.0582,0.7114],[0.0696,0.7063],[0.0722,0.7063],[0.0747,0.7],[0.0848,0.6975],[0.0873,0.6937],[0.0962,0.6848],[0.0987,0.6734],[0.1101,0.6709],[0.1152,0.6608],[0.1228,0.6557],[0.1291,0.6443],[0.138,0.638],[0.1494,0.6316],[0.1557,0.6215],[0.1658,0.6063]],
card_bg:[[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0,1],[0.001,1]]
};

/* 彈著點螢幕位置：純算術 + 一次查表。回傳歸一化 {nx, ny}。
   Y：地面線 = h*0.95 + yOffset；內容高 px 對應實車高，按命中高度線性取點。
   X：該高度帶的靜態邊緣值 × 實繪圖寬 + 實繪左緣。 */
window._vehicleHitScreenPos = function(vid, hitWorldY){
var b = window.BTRSupport;
if(!b || !b.active) return null;
if(vid && b.vehicleId !== vid) return null;
if(!(b.targetW > 0) || !(b.targetH > 0) || !(b.width > 0) || !(b.height > 0)) return null;
var T = (typeof window.VEHICLE_HIT_EDGE !== "undefined") ? window.VEHICLE_HIT_EDGE[b.vehicleId] : null;
if(!T || !T.length) return null;
var realH = (typeof VEHICLE_REAL_HEIGHTS !== "undefined" && VEHICLE_REAL_HEIGHTS[b.vehicleId]) ? VEHICLE_REAL_HEIGHTS[b.vehicleId] : 2.5;
if(!(realH > 0)) return null;
var cMin = (typeof b._contentMinYRatio === "number") ? b._contentMinYRatio : 0;
var cBot = (typeof b._contentBottomRatio === "number") ? b._contentBottomRatio : 1;
var cH = cBot - cMin;
if(!(cH > 0.01)) return null;
var leftPx = _vehicleScreenX(b) * b.width + (b.shakeX || 0);
var topPy = b.height * 0.95 - cBot * b.targetH + (b.yOffset || 0) + (b.shakeY || 0);
var groundPy = topPy + cBot * b.targetH;
var contentPx = cH * b.targetH;
var hM = (typeof hitWorldY === "number" && isFinite(hitWorldY)) ? hitWorldY : realH * 0.5;
var frac = Math.max(0, Math.min(1, hM / realH));
var syPx = groundPy - frac * contentPx;
var imgNY = (syPx - topPy) / b.targetH;
var N = T.length;
var bi = Math.max(0, Math.min(N - 1, Math.floor(imgNY * N)));
/* rev-edge-lr: 每列 [左緣,右緣]；空列 null → 回 null 讓呼叫端走既有 fallback。
   純數值列為舊格式右緣，保留可讀。列邊界 ceil(i*h/64) 與此處 floor(imgNY*N) 對齊。 */
var _e = T[bi];
if(_e == null) return null;
var _rx = (typeof _e === 'number') ? _e : _e[1];
if(!(_rx > 0)) return null;
var sxPx = leftPx + _rx * b.targetW;
return { nx: sxPx / b.width, ny: syPx / b.height };
};
const BTR_TIMELINE = {
  arriveDur: 2 * (window.DISEMBARK_CLIP_MS || 600) / 1000,
  supportDur: 30, exitDur: 2.0
};
const PHASE_ORDER = ['enter', 'arrive', 'sink', 'center', 'support', 'lift', 'exit', 'leave'];

/* rev-fix-magazine: 僅機槍的彈箱容量與換彈延遲 */
/* 容量對齊 VEHICLE_LOADOUT perBelt：pkt 250 / nsvt 100 / kpvt 50 */
const VEHICLE_MACHINE_GUN_MAGAZINE = {
  'pkt':  { capacity: 250, reloadTime: 30 },
  'nsvt': { capacity: 100, reloadTime: 20 },
  'kpvt': { capacity: 50,  reloadTime: 10 }
};

const MUZZLE_PROFILES = {
  kpvt:    { burst: 5,  intervalMs: 100,   pauseMs: 300,   flashSize: 26, flashColor: '255,200,80',  bulletSize: 3.5, bulletSpeed: 450, projectileType: 'bullet' },
  pkt:     { burst: 5,  intervalMs: 80,    pauseMs: 300,   flashSize: 22, flashColor: '255,220,120', bulletSize: 3,   bulletSpeed: 480, projectileType: 'bullet' },
  nsvt:    { burst: 5,  intervalMs: 80,    pauseMs: 300,   flashSize: 24, flashColor: '255,220,120', bulletSize: 3.5, bulletSpeed: 470, projectileType: 'bullet' },
  '2a72':  { burst: 8, intervalMs: 300,   pauseMs: 600,   flashSize: 32, flashColor: '255,180,60',  bulletSize: 4.5, bulletSpeed: 380, projectileType: 'bullet' },
  '2a42':  { burst: 8, intervalMs: 150,   pauseMs: 600,   flashSize: 34, flashColor: '255,180,60',  bulletSize: 4.5, bulletSpeed: 400, projectileType: 'bullet' },
  '2a72_fast': { burst: 8, intervalMs: 150, pauseMs: 600, flashSize: 32, flashColor: '255,180,60', bulletSize: 4.5, bulletSpeed: 380, projectileType: 'bullet' },
  '2a46':  { burst: 1,  intervalMs: 2500,  pauseMs: 6500,  flashSize: 40, flashColor: '255,140,60',  bulletSize: 6,   bulletSpeed: 300, projectileType: 'bullet' },
  '2a46m1':{ burst: 1,  intervalMs: 2500,  pauseMs: 6500,  flashSize: 40, flashColor: '255,140,60',  bulletSize: 6,   bulletSpeed: 300, projectileType: 'bullet' },
  atgm:    { burst: 1,  intervalMs: 20000, pauseMs: 20000, flashSize: 30, flashColor: '255,200,100', bulletSize: 5,   bulletSpeed: 280, projectileType: 'missile' },
  '2a28':  { burst: 1,  intervalMs: 2500,  pauseMs: 1500,  flashSize: 36, flashColor: '255,150,60',  bulletSize: 5.5, bulletSpeed: 320, projectileType: 'bullet' },
  '2a70':  { burst: 1,  intervalMs: 2500,  pauseMs: 4000,  flashSize: 38, flashColor: '255,145,60',  bulletSize: 5.5, bulletSpeed: 310, projectileType: 'bullet' },
  default: { burst: 3,  intervalMs: 100,   pauseMs: 300,   flashSize: 22, flashColor: '255,200,80',  bulletSize: 3.5, bulletSpeed: 450, projectileType: 'bullet' }
};

const BTRSupport = {
  active: false, vehicleId: 'btr80', startTime: 0,
  phase: 'enter', phaseT: 0, x: -1.5, yOffset: 0,
  _vehicleSpeed: 0, _xSpeed: 0, _zSpeed: 0, _driveActualSpeed: 0,
  vehicleWorldZ: null, _vehicleZOrigin: null, _vehicleVz: 0,
  doorX: -0.735, centerPX: -0.525, doorOffsetRatio: 0.48,
  targetH: 0, targetW: 0, sinkOffset: 0, canvas: null, ctx: null,
  width: 0, height: 0, dpr: 1, raf: null,
  kills: {}, loot: [], killCount: 0, lastTickSec: -1,
  muzzles: [], fireFx: [], dustParticles: [], recoilStates: {}, fireShakes: [], cameraShakes: [],
  playerClipH: 1.0, playerXOffset: 0, doorOpen: 0, shakeX: 0, shakeY: 0, _finished: false,

  fx: {
    smoke: [], tracers: [],
    /* rev-fix-no-stub: spawnJetOne / spawnSpreadOne 真实实现在文件末尾赋值（依赖 _vsMakeSmokeJet
     * 等后续定义的函数）。此处不再放 stub——BTRSupport.start() 必然在文件加载完成后才调用。 */
    spawnMG(x, y, layerOrder){
      const _base = this.targetW || 300;
      this.smoke.push({
        x: x, y: y,
        vx: 0, vy: -_base * 0.2 - Math.random() * _base * 0.1,
        life: 1, rate: 1 / 1.5,
        sizeX: _base * 0.02, sizeY: _base * 0.02,
        growX: _base * 0.1, growY: _base * 0.1,
        alpha0: 0.3, isJet: false, isCore: false,
        friction: 0.96,
        angle: Math.random() * 6.28, spin: (Math.random() - 0.5) * 1,
        worldFactor: 1.0, _layerOrder: layerOrder || 'above'
      });
    },
    spawnTracer(x, y, speed, type, layerOrder, angleDeg){
      /* rev-fix-mg-tracer: 机枪曳光长度 40→60、宽度 1.5→2，随速度提升更明显 */
      this.tracers.push({
        startX: x, startY: y, born: performance.now(),
        speed: speed,
        len: type === 'cannon' ? 80 : 60,
        width: type === 'cannon' ? 3 : 2,
        type: type,
        _layerOrder: layerOrder || 'above',
        _ang: (angleDeg || 0) * Math.PI / 180
      });
    },
    spawnMissileJet(x, y){
      this.smoke.push({
        x: x - 15, y: y,
        vx: -100, vy: (Math.random() - 0.5) * 6,
        life: 1, rate: 1 / 0.15,
        sizeX: 20, sizeY: 8,
        growX: 0, growY: 0,
        alpha0: 0.95, isJet: true, isCore: true,
        friction: 0.8,
        angle: 0, spin: 0, worldFactor: 0.5,
        skipUpdate: true
      });
    },
    spawnMissileSpread(x, y){
      this.smoke.push({
        x: x - 20 + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 10,
        vx: -50 + Math.random() * 20,
        vy: (Math.random() - 0.5) * 20,
        life: 1, rate: 1 / (2.0 + Math.random() * 1.0),
        sizeX: 15, sizeY: 15,
        growX: 30, growY: 30,
        alpha0: 0.35, isJet: false, isCore: false,
        friction: 0.95,
        angle: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.5,
        worldFactor: 1.5,
        skipUpdate: true
      });
    },
    update(now, dt, worldSpeed){ window._vsUpdateSmoke(this.smoke, dt, worldSpeed); },
    draw(ctx){ window._vsDrawSmoke(ctx, this.smoke); },
    drawTracers(ctx, now, layerOrder){
      if(!this.tracers || !this.tracers.length) return;
      ctx.save();
      ctx.shadowColor = 'rgba(255,200,50,0.8)';
      ctx.shadowBlur = 10;
      for(let i = this.tracers.length - 1; i >= 0; i--){
        const t = this.tracers[i];
        const _c = Math.cos(t._ang || 0), _s = Math.sin(t._ang || 0);
        const _dist = (now - t.born) / 1000 * t.speed;
        const tipX = t.startX + _c * _dist;
        const tipY = t.startY + _s * _dist;
        if(tipX - t.len > window._fxViewW(ctx.canvas) + 200){ this.tracers.splice(i, 1); continue; }
        if(layerOrder && (t._layerOrder || 'above') !== layerOrder) continue;
        ctx.save();
        window._vsClipAtMuzzle(ctx, t.startX, t.startY, t._ang || 0);
        const tailX = tipX - _c * t.len;
        const tailY = tipY - _s * t.len;
        const grad = ctx.createLinearGradient(tailX, tailY, tipX, tipY);
        grad.addColorStop(0, 'rgba(255,200,50,0)');
        grad.addColorStop(0.8, 'rgba(255,255,200,0.9)');
        grad.addColorStop(1, '#fff');
        ctx.strokeStyle = grad;
        ctx.lineWidth = t.width;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  },

  start(vid){
    if(this.active){ this._suspend(); } /* rev-session2 */
    this.vehicleId = vid || 'btr80';
    if(!VEHICLE_ANNOTATIONS[this.vehicleId]) this.vehicleId = 'btr80';
    /* 電台與 Boss 都會先建彈藥；直接探索啟動也必須在快照前完成同一步。
       只補缺失欄位，不把既有剩餘彈藥免費補滿。 */
    if(typeof vcEnsureAmmo === 'function') vcEnsureAmmo(this.vehicleId);
    if(typeof VEHICLES !== 'undefined' && VEHICLES[this.vehicleId] && VEHICLES[this.vehicleId].supportDuration) BTR_TIMELINE.supportDur = VEHICLES[this.vehicleId].supportDuration;
    else BTR_TIMELINE.supportDur = 30;

    /* rev-fix-station-snapshot: 支援開啟時凍結車站與彈藥狀態 */
    try {
      this._snap = JSON.parse(JSON.stringify(state.station || { crew:{}, passengers:[] }));
    } catch(e){ this._snap = { crew:{}, passengers:[] }; }
    try {
      if(state.vehicleAmmo && state.vehicleAmmo[this.vehicleId]){
        this._ammoSnap = {}; this._ammoSnap[this.vehicleId] = JSON.parse(JSON.stringify(state.vehicleAmmo[this.vehicleId]));
      } else { this._ammoSnap = null; }
    } catch(e){ this._ammoSnap = null; }

    this.active = true;
    this.startTime = performance.now();
    this.x = -1.5;
    const bossAtStart = (window.BossModule && window.BossModule.battle) ? window.BossModule.battle : null;
    const initialSpeed = (bossAtStart && bossAtStart.sweep) ? bossAtStart._worldSpeed : (window._explore && window._explore._currentSpeed);
    this._vehicleSpeed = Math.max(0, initialSpeed || 0);
    this._xSpeed = 0;
    this._zSpeed = 0;
    this._driveActualSpeed = 0;
    this._dynamicsLastAt = null;
    this._phaseStartedAt = this.startTime;
    /* 行走裝置由實際位移累積相位；靜止接人、登車及停車不消耗動畫時間。 */
    this._driveAnimTime = 0;
    this.vehicleWorldX = null;
    this.vehicleWorldZ = null;
    this._vehicleZOrigin = null;
    this._vehicleVz = 0;
    this._driveLastAt = null;
    this._lastAnimWorldX = null;
    this._lastAnimWorldZ = null;
    this._driveLastX = this.x;
    this._driveMotionRatio = 0;
    this._engagementTarget = null;
    this._engagementRange = 0;
    this._engagedBraking = false;
    this._driveLastYOffset = 0;
    this._lastTick = null;
    this.phase = 'enter';
    this.phaseT = 0;
    this.yOffset = 0; this.doorOpen = 0; this.shakeX = 0; this.shakeY = 0; this.sinkOffset = 0;
    this._driveYOffset = 0;
    this._sVisualOffset = 0;
    this._maneuverDistance = 0;
    this._vehicleZBaseYOffset = this.yOffset;
    this.kills = {}; this.loot = []; this.killCount = 0; this.weaponKills = {}; this.lastTickSec = -1;
    this.fireFx = []; this.dustParticles = []; this.fx.smoke = []; this.fx.tracers = [];
    this.recoilStates = {}; this.fireShakes = []; this.cameraShakes = []; this._resetCameraShake(); this.missiles = []; this.erasedMissilePolys = []; this.erasedBaseImg = null;
    this.playerClipH = 1.0; this.playerXOffset = 0; this._cameraXOffset = 0; this._finished = false; this._disembarkReadyAt = null; this._disembarkPlan = null;
    /* rev-gl-atgm-fix: 按 wid 记录首发射，避免并列机枪 pkt 抢先消耗 */
    this._cannonFirstShotDone = {};
 this._disembarked = false;
 this._rosterIds = (typeof window._vehicleRosterIds === 'function') ? window._vehicleRosterIds(this.vehicleId, this._snap) : null;
    /* rev-eq-lock: 召喚瞬间锁定載員裝備，壽命跟隨整段載員支援 */
    try { if(typeof window._passengerEqLockCapture === 'function') window._passengerEqLockCapture(this._snap); } catch(e){}
    this._setupCanvas();
    this._setupMuzzles();
    const self = this;
    this.raf = requestAnimationFrame(function(t){ self._loop(t); });
  },

  _setupMuzzles(){
    const ann = VEHICLE_ANNOTATIONS[this.vehicleId];
    this.muzzles = [];
    if(!ann || !ann.muzzles) return;
    let mainWid = null;
    for(const mm of ann.muzzles){
      if(mm.weaponId === '2a70'){ mainWid = mm.weaponId; break; }
    }
    for(const m of ann.muzzles){
      let pid = null;
      if((m.weaponId === '2a72' || m.weaponId === '2a42') && mainWid) pid = mainWid;
      const _sg = (m.weaponId === 'atgm' || m.weaponId === 'nsvt') ? null : 'main';
      const _profileKey = (m.weaponId === '2a72' && !pid) ? '2a72_fast' : m.weaponId;
      const _prof = MUZZLE_PROFILES[_profileKey] || MUZZLE_PROFILES.default;
      const _mgDef = VEHICLE_MACHINE_GUN_MAGAZINE[m.weaponId] || null;
      this.muzzles.push({
        weaponId: m.weaponId,
        magazine: _mgDef ? { current: _mgDef.capacity, capacity: _mgDef.capacity, reloadTime: _mgDef.reloadTime } : null,
        mx: m.x, my: m.y,
        angle: m.angle,
        layerOrder: m.layerOrder || 'above',
        _parentId: pid,
        _syncGroup: _sg,
        profile: _prof,
        shotsLeft: _prof.burst,
        nextFireAt: 0, lastFireAt: 0
      });
    }
    window._btrSyncTargets = {};
  },

  _syncActorLayer(){
    const c = this.canvas || document.getElementById('btr-support-canvas');
    if(!c) return;
    /* 車體與玩家、載員、屍體共用實際屏幕底邊排序；z 位移會連續改變遮擋。 */
    const z = String(window.SceneModel.vehicleLayer(this));
    if(c.style.zIndex !== z) c.style.zIndex = z;
  },

  _setupCanvas(){
  /* 圖片晚到時由同一個幾何函數重算，不經後置覆蓋。 */
  const zone = document.getElementById('zone1');
  if(!zone) return;
  let c = document.getElementById('btr-support-canvas');
  if(!c){
    c = document.createElement('canvas');
    c.id = 'btr-support-canvas';
    window.SceneModel.worldRoot(zone).appendChild(c);
  }
  this.canvas = c;
  this._syncActorLayer();
  const dpr = window.getCanvasDpr(2);
  const w = zone.clientWidth, h = zone.clientHeight;
  c.width = Math.floor(w * dpr);
  c.height = Math.floor(h * dpr);
  c.style.width = w + 'px';
  c.style.height = h + 'px';
  this.ctx = c.getContext('2d');
  this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  this.width = w; this.height = h; this.dpr = dpr;
  const ann = (typeof VEHICLE_ANNOTATIONS !== 'undefined') ? VEHICLE_ANNOTATIONS[this.vehicleId] : null;
  const _mi = (typeof _loadVehicleImg === 'function') ? _loadVehicleImg(this.vehicleId) : null;
  _applyVehicleBounds(this, w, h, true);
  /* 圖片晚到：一次性 onload 重跑本函式（僅尺寸計算，所有公式不變） */
  try{
    if(_mi && !_mi.complete && !_mi.__vehScaleHook2){
      _mi.__vehScaleHook2 = true;
      const _self = this;
      _mi.addEventListener('load', function(){
        try{
          if(!_self.active) return;
          if(!_self.canvas || !_self.canvas.isConnected) return;
          _self._setupCanvas();
        }catch(_e2){}
      }, { once:true });
    }
  }catch(_e3){}
},

  _loop(t){
    if(!this.active) return;
    const now = performance.now();
    const el = (now - this.startTime) / 1000;
    this._update(el, now);
    this._updateWorldMotion(now);
    const ownsScene = (typeof currentTab === 'undefined' || currentTab === 'explore') ||
      (currentTab === 'combat' && window.BossModule && window.BossModule.battle && window.BossModule.battle.sweep);
    if(ownsScene) this._render(now);
    if(this.active){
      const self = this;
      this.raf = requestAnimationFrame(function(t){ self._loop(t); });
    }
  },

  _setPhase(phase, now){
    if(this.phase === phase) return;
    /* 先確立相位，再執行進入動作；出艙計畫不得看到上一個 lift 相位。 */
    this.phase = phase;
    if(this._disembarkPlan && this._disembarkPlan.playerDone && this._disembarkPlan.readyIds.size >= this._disembarkPlan.ids.length && phase !== 'exit' && phase !== 'wreckPause') this._disembarkPlan = null;
    this.phaseT = 0;
    this._phaseStartedAt = now == null ? performance.now() : now;
    this._onPhaseEnter(phase);
    if(phase === 'wreck'){
      this.wreckStartTime = this._phaseStartedAt;
      this._wreckStartClipAt = this._phaseStartedAt;
      this._lastWreckTick = this._phaseStartedAt;
    }
  },

  _driveDelta(now){
    const previous = this._dynamicsLastAt;
    this._dynamicsLastAt = now;
    const dt = previous == null ? 0 : Math.min(.1, Math.max(0, (now - previous) / 1000));
    this._driveDt = dt;
    return dt;
  },

  _vehicleRoadSpeed(){
    return (typeof window._vehicleSpeedKmh === 'function') ? window._vehicleSpeedKmh(this.vehicleId) / 3.6 : 22;
  },

  _advanceDrive(now){
    const metrics = (typeof computeScreenMetrics === 'function') ? computeScreenMetrics(this.width, this.height) : null;
    const ppm = (metrics && metrics.bgPixelsPerMeter > 0) ? metrics.bgPixelsPerMeter : (this.height * .58 / 1.7);
    const inSweep = window._isBossSweep && window._isBossSweep();
    const frame = window.SceneModel.driveStep({
      phase: this.phase,
      phaseT: this.phaseT,
      x: this.x,
      yOffset: this._driveYOffset,
      vehicleSpeed: this._vehicleSpeed,
      xSpeed: this._xSpeed,
      zSpeed: this._zSpeed
    }, {
      dt: this._driveDt,
      roadSpeed: this._vehicleRoadSpeed(),
      walkSpeed: (typeof _getPlayerWalkSpeed === 'function') ? _getPlayerWalkSpeed() : 1.4,
      engagementFactor: this._engagementSpeedFactor(),
      inSweep: inSweep,
      dynamics: window.SceneModel.vehicleDynamics((typeof VEHICLES !== 'undefined') ? VEHICLES[this.vehicleId] : null),
      ppm: ppm,
      width: this.width,
      doorX: this.doorX,
      centerPX: this.centerPX,
      sinkOffset: this.sinkOffset,
      arriveDur: BTR_TIMELINE.arriveDur,
      supportDur: BTR_TIMELINE.supportDur,
      exitDur: BTR_TIMELINE.exitDur
    });
    this.phase = frame.state.phase;
    this.phaseT = frame.state.phaseT;
    this.x = frame.state.x;
    this._driveYOffset = frame.state.yOffset;
    this.yOffset = this._driveYOffset + this._sVisualOffset;
    this._vehicleSpeed = frame.state.vehicleSpeed;
    this._xSpeed = frame.state.xSpeed;
    this._zSpeed = frame.state.zSpeed;
    const boss = (window.BossModule && window.BossModule.battle) ? window.BossModule.battle : null;
    if(boss && boss.sweep) boss._worldSpeed = this._vehicleSpeed;
    else if(window._explore && this.phase !== 'wreck') window._explore._currentSpeed = this._vehicleSpeed;
    return frame;
  },

  _update(t, now){
    const dt = this._driveDelta(now);
    if(this.phase === 'wreck'){
      this._updateDisembarkPlan(null, now);
      this._updateWreck(t, now);
      return;
    }
    const phase = this.phase;
    const inSweep = window._isBossSweep && window._isBossSweep();
    /* 掃蕩在接人完成後才停車射擊；抵達與整備階段不提前清除目標。 */
    if(phase === 'support') this._updateSupport(this.phaseT + dt, now);
    else if(phase === 'lift' && !inSweep) this._fireReadyMuzzles(now);

    const frame = this._advanceDrive(now);
    if(frame.finished){
      if(phase === 'sweepOut'){
        this._finished = true;
        this.active = false;
        this.phase = null;
        this._snap = null;
        this._ammoSnap = null;
        try{ this._cleanup(); }catch(e){}
      } else if(!this._finished){
        this._finished = true;
        try { this._finishSupportAndLog(); } catch(e){}
        finally { this._cleanup(); this.active = false; }
      }
      return;
    }

    if(phase === 'wreckPause'){
      this.doorOpen = 0;
      if(inSweep){
        this.playerClipH = 0;
        this.playerXOffset = 0;
      } else {
        const atDisembarkPlane = Math.abs(frame.state.yOffset) <= .01 && Math.abs(frame.state.zSpeed) <= .01 &&
          Math.abs(frame.state.xSpeed) <= .01 && Math.abs(frame.state.vehicleSpeed) <= .01;
        if(atDisembarkPlane){
          if(this._disembarkReadyAt == null) this._disembarkReadyAt = now;
          const p = Math.min(1, (now - this._disembarkReadyAt) / 300);
          if(!this._disembarked) this.playerClipH = 0;
          if(p >= 1 && !this._disembarked && typeof _disembark === 'function'){
            /* 車體可能早於 _forceLeave 的 800ms 計時器回到下車平面。
               必須先完成車轉步戰並取消舊計時器，再重建載員；
               否則延遲結算會把已出艙的 allies / followers 再次清空。 */
            const _cW = window._combat;
            if(_cW && _cW.active && _cW.sceneType === 'vehicle' && typeof window._vehicleToFoot === 'function'){
              try { window._vehicleToFoot(_cW._forceLeaveReason || 'disembark'); }
              catch(e){ console.warn('[wreck toFoot]', e); }
            }
            try { _disembark(); } catch(e){ console.warn('[wreck disembark]', e); }
          }
        } else {
          this._disembarkReadyAt = null;
          if(!this._disembarked) this.playerClipH = 0;
        }
      }
      this._updateDisembarkPlan(frame, now);
      if(frame.nextPhase) this._setPhase(frame.nextPhase, now);
      return;
    }

    if(this.active && window._isPlayerMounted() && !inSweep && window._explore && window._explore._lootingUntil > 0){
      window._explore._lootingUntil = 0;
      window._explore._corpseLootTriggered = false;
    }

    /* 門與玩家動畫只讀相位時間；x／z／速度已在 driveStep 中完成，不在此重寫。 */
    if(phase === 'enter'){
      this.doorOpen = 0;
      this.playerClipH = 1;
      this.playerXOffset = 0;
    } else if(phase === 'arrive'){
      const p = Math.min(1, this.phaseT / BTR_TIMELINE.arriveDur);
      if(p < .25) this.doorOpen = p / .25;
      else if(p < .75) this.doorOpen = 1;
      else this.doorOpen = 1 - (p - .75) / .25;
      if(p < .15) this.playerClipH = 1;
      else if(p < .65) this.playerClipH = 1 - (p - .15) / .5;
      else this.playerClipH = 0;
      this.playerXOffset = 0;
    } else if(phase === 'sink' || phase === 'center' || phase === 'support' || phase === 'lift' || phase === 'leave'){
      this.doorOpen = 0;
    } else if(phase === 'exit'){
      const p = Math.min(1, this.phaseT / BTR_TIMELINE.exitDur);
      if(p < .25) this.doorOpen = p / .25;
      else if(p < .75) this.doorOpen = 1;
      else this.doorOpen = 1 - (p - .75) / .25;
      if(p < .15) this.playerClipH = 0;
      else if(p < .65) this.playerClipH = (p - .15) / .5;
      else this.playerClipH = 1;
      this.playerXOffset = .03 * Math.max(0, 1 - p / .6);
    }
    this._updateDisembarkPlan(frame, now);
    if(frame.nextPhase) this._setPhase(frame.nextPhase, now);
  },

  enterWreckMode(){
    /* rev-fix-wreck-offset: wreck 模式玩家已下车，playerXOffset 归 0，避免 wreck 结束时 12px 跳变 */
    this.playerXOffset = 0;
    if(this.phase === 'wreck' || this.phase === 'wreckPause') return;
    this.phase = 'wreckPause';
    this.phaseT = 0;
    this._phaseStartedAt = performance.now();
    this.wreckPauseStart = this._phaseStartedAt;
    this.wreckPauseDuration = 2000;
    this._disembarkReadyAt = null;
    this._wreckStartYOffset = this.yOffset || 0;
    if(!this._disembarked) this.playerClipH = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.fireShakes = [];
    this.cameraShakes = [];
    this._resetCameraShake();
    for(let i = 0; i < this.muzzles.length; i++){
      this.muzzles[i].nextFireAt = Infinity;
    }
  },

  enterFastLeave(){
    /* 掃蕩不進入一般撤離下車相位，結束只能由 Boss 的 sweepOut 驅動。 */
    if(window._isBossSweep && window._isBossSweep()) return;
    if(this.phase === 'wreck' || this.phase === 'wreckPause' || this.phase === 'lift' || this.phase === 'exit' || this.phase === 'leave') return;
    this._setPhase('lift', performance.now());
    for(let i = 0; i < this.muzzles.length; i++){
      this.muzzles[i].nextFireAt = Infinity;
    }
  },

  _updateDisembarkPlan(frame, now){
    const plan = this._disembarkPlan;
    if(!plan) return;
    const ex = window._explore, c = window._combat, nowWall = Date.now();
    const followers = (ex && ex.passengersFollowing) || [];
    const allies = (c && c.active && c.allies) ? c.allies : [];
    /* 只以「個人已完整出艙並到達戰位」推進 readyIds；死亡或退出戰鬥序列
       不讓剩餘人員永久等待。已就緒記錄保留，不受後續渲染名單清理影響。 */
    for(const id of plan.ids){
      if(plan.readyIds.has(id)) continue;
      let present = false, ready = false;
      for(const s of followers){
        if(!s.srv || s.srv.id !== id) continue;
        present = true;
        if((!s._spawnAt) || (typeof s.srv.hp === 'number' && s.srv.hp <= 0) ||
           (s.srv.injuredUntil && s.srv.injuredUntil > nowWall)) ready = true;
      }
      for(const a of allies){
        if(!a.isPassenger || !a.srv || a.srv.id !== id) continue;
        present = true;
        if((!a._spawnAt) || a.hp <= 0 || (a.srv.injuredUntil && a.srv.injuredUntil > nowWall)) ready = true;
      }
      if(present && ready) plan.readyIds.add(id);
    }
    /* playerStartAt 與每名載員 _spawnAt 使用相同固定間隔，不由赴位耗時重置。 */
    const clipMs = window.DISEMBARK_CLIP_MS || 600;
    const p = plan.playerStartAt === null ? 0 : Math.max(0, Math.min(1, (now - plan.playerStartAt) / clipMs));
    /* 玩家已在真實艙口世界座標；這裡只完成淡入，不自動替玩家走位。 */
    this.doorOpen = 1;
    this.playerClipH = p;
    this.playerXOffset = 0;
    if(p >= 1) plan.playerDone = true;
    if(frame && frame.nextPhase && !plan.playerDone) frame.nextPhase = null;
    if(plan.playerDone && plan.readyIds.size >= plan.ids.length && (this.phase === 'leave' || this.phase === 'wreck')) this._disembarkPlan = null;
  },

  _updateWreck(t, now){
    this.playerClipH = 1;
  },

  _onPhaseEnter(phase){
    /* rev-sweep-session: 車型一律用 start() 鎖定的 vehicleId；
       世界錨點用「當前領軍單位」的 worldX。掃蕩中不得改寫探索狀態。 */
    const _inSweep = !!(window.BossModule && window.BossModule.battle && window.BossModule.battle.sweep);
    const _vid = this.vehicleId;
    const _vdef = (typeof VEHICLES !== 'undefined') ? VEHICLES[_vid] : null;
    const _vh = (_vdef && _vdef.hp) ? _vdef.hp : 500;
    const _c = window._combat;
    /* ===== 登車整備：完成登車時玩家恢復滿 HP／護甲 =====
       arrive 是登車幀；無戰鬥與戰鬥中登車共用。掃蕩借用同一台車，不改探索玩家。 */
    if(phase === 'arrive' && !_inSweep){
      const _plM = (typeof state !== 'undefined') ? state.player : null;
      const _exM = window._explore;
      const _downM = !!(_plM && (
        (typeof _plM.hp === 'number' && _plM.hp <= 0) ||
        (_plM.deadUntil && _plM.deadUntil > Date.now()) ||
        (_exM && _exM.mode === 'dead')
      ));
      const _needsRestore = !!(_plM && (_downM || _plM.hp < _plM.maxHp || _plM.armor < _plM.maxArmor));
      if(_needsRestore){
        _plM.hp = _plM.maxHp;
        _plM.armor = _plM.maxArmor;
        _plM.deadUntil = 0;
        if(_exM){ _exM.deadUntil = 0; if(_exM.mode === 'dead') _exM.mode = 'walk'; }
        if(_downM && typeof heroAnim !== 'undefined' && heroAnim){
          heroAnim.name = 'walk'; heroAnim.frame = 0; heroAnim._deathStart = null;
        }
        if(typeof refreshPlayerStats === 'function') refreshPlayerStats();
        if(typeof save === 'function') save();
        if(typeof pushLog === 'function') pushLog('<span class="pl">玩家</span> 登車整備，恢復滿狀態', [], 'explore');
      }
    }
    const _leadWX = function(c){
      if(c && c.allies && c.allies[0] && typeof c.allies[0].worldX === 'number') return c.allies[0].worldX;
      return (window._explore && window._explore.worldX) ? window._explore.worldX : 0;
    };
    const _toVehicle = function(c){
      c.sceneType = 'vehicle';
      const _wz = (typeof BTRSupport.vehicleWorldZ === 'number') ? BTRSupport.vehicleWorldZ : 0;
      const _zo = (typeof BTRSupport._vehicleZOrigin === 'number') ? BTRSupport._vehicleZOrigin : _wz;
      c.allies = [{ isVehicle:true, vehicleId:_vid, hp:_vh, maxHp:_vh, armorGrid:[30,20,15], armorLevel:5,
        worldX:_leadWX(c), worldZ:_wz, _ballisticZ:_wz - _zo, _vz:0 }];
      /* rev-refund-mag: 上車前已裝填的彈匣退回庫存，不憑空消失 */
if(c._playerMag && c._playerMag.inMag > 0 && c._playerMag.ammoRef && typeof invAdd === 'function'){
invAdd(c._playerMag.ammoRef.id, c._playerMag.ammoRef.rarity || '一般', c._playerMag.inMag);
}
c._playerMag = { inMag:0, ammoRef:null, weaponId:null };
      c._playerReloadEnd = 0;
      c._playerSwitchEnd = 0;
      c._fireAnim = null;
      c._playerAnimUntil = 0;
      c.bullets = c.bullets.filter(function(b){ return b.enemy; });
    };
    if(phase === 'arrive'){
      if(_c && _c.active && _c.sceneType === 'foot') _toVehicle(_c);
    }
    if(phase === 'support'){
      this.lastTickSec = -1;
      if(!_inSweep && typeof window._exploreSetVehicleMode === 'function') window._exploreSetVehicleMode(true);
      if(_c && _c.active && _c.sceneType === 'foot'){
        _toVehicle(_c);
        if(!_inSweep && typeof pushLog === 'function'){
          pushLog('<span class="pl">玩家</span> 進入載具，切換為載具戰', [], 'explore');
        }
      }
    } else if(phase === 'exit'){
      if(_inSweep) return;
      /* 下車：與 arrive 的 _toVehicle 對稱。先轉回步兵，再重建載員，
         避免後續的盟友重置把出艙名單覆蓋。 */
      if(typeof window._vehicleToFoot === 'function'){ try{ window._vehicleToFoot(); }catch(e){ console.warn('[exit toFoot]', e); } }
      if(typeof _disembark === 'function'){ try{ _disembark(); }catch(e){ console.warn('[exit disembark]', e); } }
    }
  },

  _travelShakeOffset(){
    const ratio = Math.max(0, Math.min(1, this._driveMotionRatio || 0));
    if(ratio <= 0) return { x:0, y:0 };
    /* 以累積世界位移模擬低幅路面輸入；時間只改變讀取位置，低速自然放慢。
       水平位置完全交給車輛動力學，車體只保留垂直懸架反應。 */
    const distance = this._driveAnimTime || 0;
    const road = Math.sin(distance * 1.37) * .68 + Math.sin(distance * 3.11 + 1.2) * .24;
    return { x:0, y:road * Math.sqrt(ratio) };
  },
  _updateSupport(phaseT, now){
    this._fireReadyMuzzles(now);
  },
  _muzzleRangeM(m){
    if(typeof window._vehicleWeaponRangeM === 'function') return window._vehicleWeaponRangeM(m.weaponId);
    return (typeof VEHICLE_RANGE_M !== 'undefined' && VEHICLE_RANGE_M[m.weaponId]) || 300;
  },
  _updateEngagementTarget(){
    const p = window._combat && window._combat.allies[0];
    const previous = this._engagementTarget;
    let fallback = null, fallbackRange = 0, retained = null, retainedRange = 0;
    if(p){
      for(const m of this.muzzles){
        const range = this._muzzleRangeM(m);
        const candidate = (typeof window._pickBTRTarget === 'function') ? window._pickBTRTarget(m.weaponId, m._syncGroup) : null;
        if(!candidate || candidate.hp <= 0 || !window.canEngage(range, candidate, Math.abs(candidate.worldX - p.worldX))) continue;
        if(candidate === previous){ retained = candidate; retainedRange = range; }
        if(!fallback){ fallback = candidate; fallbackRange = range; }
      }
    }
    const selected = retained || fallback;
    this._engagementTarget = selected;
    this._engagementRange = selected ? (retained ? retainedRange : fallbackRange) : 0;
    this._engagedBraking = !!selected;
    return selected;
  },
  /* 接敵制動每幀更新，與裝填是否完成無關；只有實際開火才讀 ready。 */
  _fireReadyMuzzles(now){
    const _p = window._combat && window._combat.allies[0];
    const speed = (typeof this._vehicleSpeed === 'number')
      ? Math.abs(this._vehicleSpeed)
      : ((typeof window._currentWorldSpeed === 'function') ? Math.abs(window._currentWorldSpeed()) : 0);
    const _target = this._updateEngagementTarget();
    const _movingFire = (typeof hasSkill === 'function' && hasSkill('vehicleLowSpeedFire'));
    /* 低速射擊不是繞過車速限制：先降至既有步行速度，短停仍沿用原門檻。 */
    const _fireSpeedLimit = (window._isBossSweep&&window._isBossSweep()) ? .35 : (_movingFire ? this._movingFireSpeed() + .01 : .35);
    if(_target && speed > _fireSpeedLimit) return;
    const _ready = [];
    for(const m of this.muzzles){ if(now >= m.nextFireAt) _ready.push(m); }
    if(!_ready.length) return;
    let _mainTarget = null;
    for(const m of _ready){
      if(m._syncGroup === 'main'){
        m._preselectedTarget = (typeof window._pickBTRTarget === 'function') ? window._pickBTRTarget(m.weaponId, 'main') : null;
        if(m._preselectedTarget && !_mainTarget && m.weaponId !== 'pkt') _mainTarget = m._preselectedTarget;
      }
    }
    for(const m of _ready){
      if(m._syncGroup === 'main'){
        if(_mainTarget && m._preselectedTarget !== _mainTarget && _p){
          const _rM = this._muzzleRangeM(m);
          if(window.canEngage(_rM, _mainTarget, Math.abs(_mainTarget.worldX - _p.worldX))) m._preselectedTarget = _mainTarget;
        }
      } else {
        if(_mainTarget && _p){
          const _r = this._muzzleRangeM(m);
          if(window.canEngage(_r, _mainTarget, Math.abs(_mainTarget.worldX - _p.worldX))){
            m._preselectedTarget = _mainTarget;
            continue;
          }
        }
        m._preselectedTarget = (typeof window._pickBTRTarget === 'function') ? window._pickBTRTarget(m.weaponId, m._syncGroup) : null;
      }
    }
    for(const m of _ready){ this._fireMuzzle(m, now); }
  },

  _kickCameraShake(weaponId, now, source){
    let amp = 0.85, duration = 120;
    if(weaponId === '2a46' || weaponId === '2a46m1'){ amp = 2.2; duration = 260; }
    else if(weaponId === '2a70'){ amp = 2.0; duration = 250; }
    else if(weaponId === '2a28'){ amp = 1.8; duration = 240; }
    else if(weaponId === '2a42' || weaponId === '2a72' || weaponId === '2a72_fast'){ amp = 1.45; duration = 190; }
    else if(weaponId === 'atgm'){ amp = 0.9; duration = 180; }
    let dirX = -1, dirY = -.28, falloff = 1;
    const metrics = (typeof computeScreenMetrics === 'function') ? computeScreenMetrics(this.width, this.height) : null;
    const ppm = (metrics && metrics.bgPixelsPerMeter > 0) ? metrics.bgPixelsPerMeter : (this.height * .58 / 1.7);
    if(source && typeof source.x === 'number' && typeof source.y === 'number' && ppm > 0){
      /* 相機是既有跟隨錨點，不是車體本身。氣浪方向由炮口指向該錨點，
         距離只作溫和衰減；不讓車速參與開火衝量的方向或強度。 */
      const heroRatio = (typeof EXPLORE_HERO_X_RATIO === 'number') ? EXPLORE_HERO_X_RATIO : .25;
      const playerHeight = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
      const cameraX = heroRatio * this.width;
      const cameraY = this.height * .95 - playerHeight * ppm;
      const dx = cameraX - source.x, dy = cameraY - source.y;
      const distance = Math.hypot(dx, dy);
      if(distance > .0001){
        dirX = dx / distance; dirY = dy / distance;
        falloff = 1 / (1 + (distance / ppm) * .2);
      }
    }
    const directionLength = Math.hypot(dirX, dirY) || 1;
    dirX /= directionLength; dirY /= directionLength;
    if(!this.cameraShakes) this.cameraShakes = [];
    this.cameraShakes.push({ startTime:now, duration:duration, amp:amp * falloff, dirX:dirX, dirY:dirY });
    if(this.cameraShakes.length > 10) this.cameraShakes.splice(0, this.cameraShakes.length - 10);
  },
  _cameraShakeOffset(now){
    let x = 0, y = 0, write = 0;
    const shakes = this.cameraShakes || [];
    for(let i = 0; i < shakes.length; i++){
      const s = shakes[i], t = (now - s.startTime) / s.duration;
      if(t < 0 || t >= 1) continue;
      /* 每次成功開火在當幀形成完整衝量，之後以固定相位衰減回正。
         方向與幅度已在炮口事件中決定，這裡不再讀車速或車體位移。 */
      const envelope = (1 - t) * (1 - t);
      x += s.dirX * s.amp * envelope * Math.cos(t * Math.PI * 3);
      y += s.dirY * s.amp * envelope * Math.cos(t * Math.PI * 4);
      shakes[write++] = s;
    }
    shakes.length = write;
    return { x:Math.max(-3, Math.min(3, x)), y:Math.max(-2.4, Math.min(2.4, y)) };
  },
  _resetCameraShake(){
    const root = this._cameraShakeRoot;
    if(root) root.style.translate = this._cameraShakeTranslate || '';
    this._cameraShakeRoot = null;
    this._cameraShakeTranslate = '';
  },
  _updateCameraShake(now){
    if(!this.cameraShakes || !this.cameraShakes.length){ this._resetCameraShake(); return; }
    const zone = document.getElementById('zone1');
    const root = zone ? zone.querySelector('.world-camera') : null;
    if(!root){ this._resetCameraShake(); return; }
    const offset = this._cameraShakeOffset(now);
    if(!this.cameraShakes.length){ this._resetCameraShake(); return; }
    if(this._cameraShakeRoot !== root){
      this._resetCameraShake();
      this._cameraShakeRoot = root;
      this._cameraShakeTranslate = root.style.translate || '';
    }
    /* 一次平移整個世界相機；所有世界物件保持相對位置，HUD 不動，世界座標不變。 */
    root.style.translate = offset.x.toFixed(2) + 'px ' + offset.y.toFixed(2) + 'px';
  },
  _kickVehicleBody(weaponId, now, source){
    this._kickCameraShake(weaponId, now, source);
    /* 車體開火反應與相機分開：主炮保留既有量級，機炮、機槍與導彈只有
       更輕的短促反應。武器類別決定反應，不使用車型分支。 */
    const isMain = (weaponId === '2a46' || weaponId === '2a46m1' || weaponId === '2a70' || weaponId === '2a28');
    const isAuto = (weaponId === '2a42' || weaponId === '2a72' || weaponId === '2a72_fast');
    let ratio = 0.014, duration = 520, minAmp = 2.4;
    if(weaponId === '2a46' || weaponId === '2a46m1'){ ratio = 0.018; duration = 620; minAmp = 3.2; }
    else if(weaponId === '2a70'){ ratio = 0.016; duration = 580; minAmp = 2.8; }
    else if(isAuto){ ratio = 0.001; duration = 190; minAmp = .30; }
    else if(weaponId === 'atgm'){ ratio = 0.0008; duration = 180; minAmp = .25; }
    else { ratio = 0.0006; duration = 140; minAmp = .18; }
    if(!isMain && !isAuto && weaponId !== 'atgm' && weaponId !== 'pkt' && weaponId !== 'kpvt' && weaponId !== 'nsvt') return;
    const ampX = Math.max(minAmp, this.targetW * ratio);
    if(!this.fireShakes) this.fireShakes = [];
    this.fireShakes.push({ startTime:now, duration:duration, ampX:ampX, ampY:ampX * 0.46 });
    if(this.fireShakes.length > 8) this.fireShakes.splice(0, this.fireShakes.length - 8);
  },
  _fireShakeOffset(now){
    let x = 0, y = 0, write = 0;
    const shakes = this.fireShakes || [];
    for(let i = 0; i < shakes.length; i++){
      const s = shakes[i], t = (now - s.startTime) / s.duration;
      if(t < 0 || t >= 1) continue;
      const kick = t < 0.08 ? t / 0.08 : Math.pow(1 - (t - 0.08) / 0.92, 2);
      const rock = Math.sin(t * Math.PI * 4) * (1 - t);
      x -= s.ampX * kick;
      y += s.ampY * rock;
      shakes[write++] = s;
    }
    shakes.length = write;
    const maxX = Math.max(7, this.targetW * 0.035), maxY = Math.max(3, this.targetW * 0.012);
    return { x:Math.max(-maxX, Math.min(maxX, x)), y:Math.max(-maxY, Math.min(maxY, y)) };
  },

  _fireMuzzle(m, now){
    const currentBattle = (typeof battle !== 'undefined') ? battle : null;
    if(currentBattle && currentBattle.sweep && this.phase !== 'support'){
      m.nextFireAt = now + 250;
      m._preselectedTarget = null;
      return;
    }
    /* rev-fix-weapon-usable: 炮塔卡死 / 武器 HP 歸零時該炮不能開火 */
    const _vid0 = window._activeVehicleId();
    if(typeof window._isVehicleWeaponUsable === 'function' && !window._isVehicleWeaponUsable(m.weaponId, _vid0)){
      m.nextFireAt = now + 500; m._preselectedTarget = null; return;
    }
    /* rev-fix-magazine: 換彈結束後補滿下一箱 */
    if(m.magazine && m.magazine.current <= 0){
      m.magazine.current = m.magazine.capacity;
      m._reloading = false;
    }
    if(typeof window._vehicleWeaponsDead === 'function' && window._vehicleWeaponsDead()){
      m.nextFireAt = now + 500;
      m._preselectedTarget = null;
      return;
    }
    const _vid = window._activeVehicleId();
    const _liveAmmoFM = window._getLiveVehicleAmmo(_vid);
    const _ammo = _liveAmmoFM && _liveAmmoFM[m.weaponId];
    if(!_ammo || _ammo.current <= 0){
      m.shotsLeft = m.profile.burst;
      m._preselectedTarget = null;
      m.nextFireAt = now + 300;
      return;
    }
    const _isAtgm = (m.weaponId === 'atgm');
    const _fireRes = (typeof window._onBTRFire === 'function')
      ? window._onBTRFire(m.weaponId, now, m._syncGroup, m._preselectedTarget, m.profile.burst - m.shotsLeft + 1)
      : false;
    const _fired = (_fireRes === true) || (_fireRes && _fireRes.ok);
    m._preselectedTarget = null;
    if(!_fired){
      /* 無論是否處於連發中，失敗都不得扣彈、後坐或播放槍口／曳光效果。 */
      m.nextFireAt = now + 500;
      return;
    }
    m.lastFireAt = now;
    const ann = VEHICLE_ANNOTATIONS[this.vehicleId];
    const travelShake = this._travelShakeOffset();
    const priorFireShake = this._fireShakeOffset(now);
    const priorBasePx = _vehicleScreenX(this) * this.width + travelShake.x + priorFireShake.x;
    const priorBasePy = this.height * 0.95 - (this._contentBottomRatio || 1) * this.targetH + this.yOffset + travelShake.y + priorFireShake.y;
    const isMG = (m.weaponId === 'pkt' || m.weaponId === 'nsvt' || m.weaponId === 'kpvt');
    const isATGM = _isAtgm;
    /* rev-atgm-visual-speed-v2: 导弹视觉速度 = 真实速度 × 像素/米
     * 屏幕只显示 2-3m 世界距离，导弹穿越屏幕的时间 = screenRightWorld / 速度
     * 9M14 (120m/s) / 9M113 (200m/s) / 9M119M (350m/s) 都在 5-20ms 内穿过屏幕
     * 尾烟按距离生成（见 _updateMissiles）形成长轨迹，弥补导弹瞬时穿越的视觉 */
    const _atgmRealSpeedMps = (_fireRes && typeof _fireRes.realSpeedMps === 'number' && _fireRes.realSpeedMps > 0) ? _fireRes.realSpeedMps : 200;
    const _screenMetrics = (typeof window.computeScreenMetrics === 'function')
      ? window.computeScreenMetrics(this.width, this.height)
      : { bgPixelsPerMeter: (this.height * 0.58 / 1.7) };
    const _atgmSpeedPx = _atgmRealSpeedMps * _screenMetrics.bgPixelsPerMeter;
    const _atgmFlightDurMs = 5000;
    const isMain = (m.weaponId === '2a46' || m.weaponId === '2a46m1' || m.weaponId === '2a28' || m.weaponId === '2a70');
    let parentRc = 0;
    if(m._parentId && this.recoilStates[m._parentId]){
      const prs = this.recoilStates[m._parentId];
      const pt = now - prs.startTime;
      if(pt >= 0 && pt <= prs.duration){
        const pp = Math.min(1, pt / prs.duration);
        const pRcP = pp < 0.08 ? pp / 0.08 : Math.pow(1 - (pp - 0.08) / 0.92, 2.4);
        parentRc = prs.dist * this.targetW * pRcP;
      }
    }
    let muzzleX = priorBasePx + m.mx * this.targetW - parentRc;
    let muzzleY = priorBasePy + m.my * this.targetH;
    this._kickVehicleBody(m.weaponId, now, { x:muzzleX, y:muzzleY });
    /* 新衝量只影響本發之後的繪製；炮口與相機方向仍取開火當下的實際位置。 */
    const fireShake = this._fireShakeOffset(now);
    const basePx = _vehicleScreenX(this) * this.width + travelShake.x + fireShake.x;
    const basePy = this.height * 0.95 - (this._contentBottomRatio || 1) * this.targetH + this.yOffset + travelShake.y + fireShake.y;
    muzzleX = basePx + m.mx * this.targetW - parentRc;
    muzzleY = basePy + m.my * this.targetH;

    if(isMG) this.fx.spawnMG(muzzleX, muzzleY, m.layerOrder);

    if(!isATGM){
      /* rev-fix-mg-tracer: 机枪曳光每 2 发一条 + 速度提到 2000px/s（穿全屏 200ms） */
      let showTracer = false;
      const _shotIdx = m.profile.burst - m.shotsLeft + 1;
      if(isMain) showTracer = Math.random() < 0.5;
      else if(isMG) showTracer = (_shotIdx % 2 === 0);
      else showTracer = (_shotIdx % 4 === 0);
      if(showTracer){
        let _trAng = 0;
        if(typeof m.angle === 'number') _trAng = m.angle;
        else if(window.MUZZLE_ANGLES && window.MUZZLE_ANGLES[m.weaponId]) _trAng = window.MUZZLE_ANGLES[m.weaponId];
        this.fx.spawnTracer(muzzleX, muzzleY, isMG ? 2000 : 1200, isMG ? 'mg' : 'cannon', m.layerOrder, _trAng);
      }
    }

    let triggerFlash = false;
    if(isMain) triggerFlash = true;
    else if(isMG) triggerFlash = Math.random() < 0.05;
    else if(isATGM) triggerFlash = true;
    else triggerFlash = (m.shotsLeft === m.profile.burst) ? Math.random() < 0.3 : Math.random() < 0.05;

    this.fireFx.push({
      mx: m.mx, my: m.my,
      spawnX: muzzleX, spawnY: muzzleY,
      startTime: now, endTime: now + 600,
      size: m.profile.flashSize,
      layerOrder: m.layerOrder || 'above',
      weaponId: m.weaponId,
      triggerFlash: triggerFlash
    });

    m.shotsLeft--;
    if(m.shotsLeft <= 0){
      m.shotsLeft = m.profile.burst;
      /* rev-gl-atgm: reloadMs 由 _onBTRFire 按弹种动态定 */
      var _reloadMs = (_fireRes && typeof _fireRes.reloadMs === 'number') ? _fireRes.reloadMs : m.profile.pauseMs;
      m.nextFireAt = now + _reloadMs;
    }
    else { m.nextFireAt = now + m.profile.intervalMs; }

    /* rev-fix-magazine: 機槍扣彈箱；打空則進入換彈延遲，覆蓋 nextFireAt */
    if(m.magazine){
      m.magazine.current -= 1;
      if(m.magazine.current <= 0){
        m.magazine.current = 0;
        m.nextFireAt = now + m.magazine.reloadTime * 1000;
        m.shotsLeft = m.profile.burst;
        m._reloading = true;
      }
    }

    if(!this.recoilStates) this.recoilStates = {};
    let rcDist = 0, rcDur = 500;
    let foundDist = false;
    if(ann && ann.weaponAreas){
      for(const area of ann.weaponAreas){
        if(area.weaponId === m.weaponId && typeof area.recoilDist === 'number'){ rcDist = area.recoilDist; foundDist = true; break; }
      }
    }
    if(!foundDist){
      if(m.weaponId === '2a46' || m.weaponId === '2a46m1') rcDist = 0.10;
      else if(m.weaponId === '2a28') rcDist = 0.055;
      else if(m.weaponId === '2a70') rcDist = 0.085;
      else if(m.weaponId === 'atgm') rcDist = 0.040;
    }
    if(!foundDist && (m.weaponId === '2a72' || m.weaponId === '2a42')) rcDist = m._parentId ? 0 : 0.015;
    if(m.weaponId === '2a46' || m.weaponId === '2a46m1' || m.weaponId === '2a70' || m.weaponId === '2a28') rcDur = 900;
    else if(m.weaponId === 'atgm') rcDur = 600;
    this.recoilStates[m.weaponId] = {
      startTime: now, duration: rcDur, dist: rcDist,
      _smokeActive: !isMG && !isATGM,
      _lastJetTime: now, _lastSpreadTime: now,
      _staticMuzzleX: muzzleX, _muzzleY: muzzleY,
      _isMain: isMain
    };

    if(isATGM && _fireRes && _fireRes.ammoId === '9m14'){
if(!this.erasedMissileImgs) this.erasedMissileImgs = [];
      const _ann49 = VEHICLE_ANNOTATIONS[this.vehicleId];
      let _pushed49 = false;
      if(_ann49 && _ann49.missiles && _ann49.missiles.length){
        for(let _mi49 = 0; _mi49 < _ann49.missiles.length; _mi49++){
          const _mis49 = _ann49.missiles[_mi49];
          if(_mis49.weaponId !== 'atgm' || !_mis49.polygon || _mis49.polygon.length < 3) continue;
          let _ex49 = -1;
          for(let _ei49 = 0; _ei49 < this.erasedMissilePolys.length; _ei49++){
            if(this.erasedMissilePolys[_ei49] === _mis49.polygon){ _ex49 = _ei49; break; }
          }
          if(_ex49 < 0){
            this.erasedMissilePolys.push(_mis49.polygon);
            this.erasedBaseImg = null;
            _ex49 = this.erasedMissilePolys.length - 1;
          }
          if(!this.erasedMissileImgs[_ex49] || !this.erasedMissileImgs[_ex49].canvas){
            const _img49 = _loadVehicleImg(this.vehicleId);
            if(_img49 && _img49.complete && _img49.naturalWidth){
              const _nw49 = _img49.naturalWidth, _nh49 = _img49.naturalHeight;
              const _poly49 = _mis49.polygon;
              let _mnX49 = 1, _mxX49 = 0, _mnY49 = 1, _mxY49 = 0;
              for(let _pi49 = 0; _pi49 < _poly49.length; _pi49++){
                const _pt49 = _poly49[_pi49];
                if(_pt49.x < _mnX49) _mnX49 = _pt49.x;
                if(_pt49.x > _mxX49) _mxX49 = _pt49.x;
                if(_pt49.y < _mnY49) _mnY49 = _pt49.y;
                if(_pt49.y > _mxY49) _mxY49 = _pt49.y;
              }
              const _tc49 = document.createElement('canvas');
              _tc49.width = _nw49; _tc49.height = _nh49;
              const _tcx49 = _tc49.getContext('2d');
              _tcx49.drawImage(_img49, 0, 0);
              _tcx49.globalCompositeOperation = 'destination-in';
              _tcx49.beginPath();
              _tcx49.moveTo(_poly49[0].x * _nw49, _poly49[0].y * _nh49);
              for(let _pj49 = 1; _pj49 < _poly49.length; _pj49++) _tcx49.lineTo(_poly49[_pj49].x * _nw49, _poly49[_pj49].y * _nh49);
              _tcx49.closePath(); _tcx49.fill();
              this.erasedMissileImgs[_ex49] = {
                canvas: _tc49, imgW: _nw49, imgH: _nh49,
                box: { minX: _mnX49, maxX: _mxX49, minY: _mnY49, maxY: _mxY49, w: _mxX49 - _mnX49, h: _mxY49 - _mnY49 }
              };
            }
          }
          if(this.erasedMissileImgs[_ex49] && this.erasedMissileImgs[_ex49].canvas){
            const _c49 = this.erasedMissileImgs[_ex49];
            this.missiles.push({
              img: _c49.canvas, imgW: _c49.imgW, imgH: _c49.imgH, box: _c49.box,
              x: muzzleX, y: muzzleY, startTime: now,
              lastJetTime: now, lastSpreadTime: now,
              speed: _atgmSpeedPx, isImageEntity: true, _flightDurMs: _atgmFlightDurMs
            });
            _pushed49 = true;
          }
        }
      }
      if(!_pushed49){
        this.missiles.push({ x: muzzleX, y: muzzleY, startTime: now, lastJetTime: now, lastSpreadTime: now, speed: _atgmSpeedPx, _flightDurMs: _atgmFlightDurMs });
      }
    }
    m.recoilDur = rcDur;
    m.smokeDur = isMG ? 200 : rcDur;
  },

  _offroadSpeed(){
    const def = (typeof VEHICLES !== 'undefined') ? VEHICLES[this.vehicleId] : null;
    const raw = def && def.speedOffroad != null ? def.speedOffroad : (def && def.speedRoad) || 80;
    const kmh = parseFloat(raw);
    return (isFinite(kmh) && kmh > 0 ? kmh : 80) / 3.6;
  },

  _sManeuverReady(){
    return this.phase === 'support' &&
      (typeof hasSkill === 'function' && hasSkill('vehicleSManeuver'));
  },

  _updateSManeuver(now, motion, elapsed, ppm){
    const active = this._sManeuverReady();
    if(!active){
      this._sVisualOffset = 0;
      this.yOffset = this._driveYOffset;
      this._vehicleVz = 0;
      this.vehicleWorldZ = this._vehicleZOrigin;
      return;
    }
    const geo = window.STRATA_CONST && window.STRATA_CONST.GEO;
    if(!geo) return;
    this._maneuverDistance += Math.abs(motion.worldDelta || 0);
    const dynamics = window.SceneModel.vehicleDynamics((typeof VEHICLES !== 'undefined') ? VEHICLES[this.vehicleId] : null);
    const speed = this._offroadSpeed();
    const turnRadius = dynamics.accel > 0 ? (speed * speed) / dynamics.accel : Infinity;
    const wavelength = turnRadius > 0 ? 2 * Math.PI * turnRadius : Infinity;
    const phase = wavelength > 0 ? (this._maneuverDistance / wavelength) * Math.PI * 2 : 0;
    /* S 偏移獨立於 sinkOffset；深度直接沿用 GEO.yOf，不把防切邊校正算成 z。 */
    const amplitude = Math.min(geo.D_VEH, 1 - geo.D_VEH);
    const depth = geo.D_VEH + amplitude * Math.sin(phase);
    const offset = (geo.yOf(depth) - geo.yOf(geo.D_VEH)) * this.height;
    this._vehicleVz = elapsed > 0 ? (offset - this._sVisualOffset) / elapsed / ppm : 0;
    this._sVisualOffset = offset;
    this.yOffset = this._driveYOffset + offset;
    this.vehicleWorldZ = this._vehicleZOrigin + offset / ppm;
  },

  _movingFireSpeed(){
    if(typeof hasSkill !== 'function' || !hasSkill('vehicleLowSpeedFire')) return .35;
    /* 低速相對於本車道路性能，不套用玩家步行速度。 */
    return this._vehicleRoadSpeed() * .25;
  },

  _engagementSpeedFactor(){
    const road = this._vehicleRoadSpeed();
    /* 接敵後的前進速度先由射擊方式決定；S 只改變深度，不能覆蓋低速門檻。 */
    if(this._engagedBraking){
      if(window._isBossSweep && window._isBossSweep()) return 0;
      if(typeof hasSkill !== 'function' || !hasSkill('vehicleLowSpeedFire')) return 0;
      return road > 0 ? Math.min(1, this._movingFireSpeed() / road) : 0;
    }
    if(this._sManeuverReady(performance.now())) return road > 0 ? Math.min(1, this._offroadSpeed() / road) : 1;
    return 1;
  },

  _getBTRWorldSpeed(){
    const metrics = (typeof computeScreenMetrics === 'function') ? computeScreenMetrics(this.width, this.height) : null;
    const ppm = (metrics && metrics.bgPixelsPerMeter > 0) ? metrics.bgPixelsPerMeter : (this.height * .58 / 1.7);
    return Math.abs(this._driveActualSpeed || 0) * ppm;
  },

  _updateRecoilSmoke(now){
    const basePx = _vehicleScreenX(this) * this.width + this.shakeX;
    const basePy = this.height * 0.95 - (this._contentBottomRatio || 1) * this.targetH + this.yOffset + this.shakeY;
    for(const m of this.muzzles){
      const rs = this.recoilStates[m.weaponId];
      if(!rs || !rs._smokeActive) continue;
      const t = now - rs.startTime;
      if(t < 0) continue;
      const p = Math.min(1, t / rs.duration);
      const _rcP = p < 0.08 ? p / 0.08 : Math.pow(1 - (p - 0.08) / 0.92, 2.4);
      let _totalRcPx = rs.dist * this.targetW * _rcP;
      if(m._parentId){
        const prs = this.recoilStates[m._parentId];
        if(prs){
          const pt = now - prs.startTime;
          if(pt >= 0 && pt <= prs.duration){
            const pp = Math.min(1, pt / prs.duration);
            const pRcP = pp < 0.08 ? pp / 0.08 : Math.pow(1 - (pp - 0.08) / 0.92, 2.4);
            _totalRcPx += prs.dist * this.targetW * pRcP;
          }
        }
      }
      const _muzzleXNow = basePx + m.mx * this.targetW - _totalRcPx;
      const _muzzleYNow = basePy + m.my * this.targetH;
      const isMain = rs._isMain;
      const JET_INTERVAL = isMain ? 16 : 24;
      const SPREAD_INTERVAL = isMain ? 24 : 32;
      const JET_MAX_TIME = isMain ? 150 : 250;
      const _jetXNow = _muzzleXNow;
      const _jetYNow = _muzzleYNow;
      while(now - rs._lastJetTime >= JET_INTERVAL && t <= JET_MAX_TIME){
        let jetAngle = 0;
        if(typeof m.angle === 'number') jetAngle = m.angle;
        else if(window.MUZZLE_ANGLES && window.MUZZLE_ANGLES[m.weaponId]) jetAngle = window.MUZZLE_ANGLES[m.weaponId];
        this.fx.spawnJetOne(_jetXNow, _jetYNow, m.weaponId, jetAngle, _muzzleXNow, m.layerOrder);
        rs._lastJetTime += JET_INTERVAL;
      }
      const SPREAD_OFFSET = isMain ? this.targetW * 0.45 : this.targetW * 0.25;
      const _spreadXNow = _muzzleXNow + SPREAD_OFFSET;
      while(now - rs._lastSpreadTime >= SPREAD_INTERVAL && t <= rs.duration){
        this.fx.spawnSpreadOne(_spreadXNow, _muzzleYNow, m.weaponId, m.layerOrder);
        rs._lastSpreadTime += SPREAD_INTERVAL;
      }
      if(t > rs.duration) rs._smokeActive = false;
    }
  },

  _updateMissiles(now, dt){
    if(!this.missiles || !this.missiles.length) return;
    for(let i = this.missiles.length - 1; i >= 0; i--){
      const mis = this.missiles[i];
      const _dxThisFrame = mis.speed * dt;
      mis.x += _dxThisFrame;
      /* rev-smoke-by-distance: 按本帧移动距离生成烟雾，保证高速穿屏密度
       * 每 5px 一个 jet，每 10px 一个 spread */
      if(_dxThisFrame > 0){
        const _nJet = Math.max(1, Math.ceil(_dxThisFrame / 5));
        for(let _kj = 0; _kj < _nJet; _kj++){
          const _tJ = (_kj + 1) / _nJet;
          const _pxJ = mis.x - _dxThisFrame + _dxThisFrame * _tJ;
          this.fx.spawnMissileJet(_pxJ, mis.y);
        }
        const _nSpread = Math.max(1, Math.ceil(_dxThisFrame / 10));
        for(let _ks = 0; _ks < _nSpread; _ks++){
          const _tS = (_ks + 1) / _nSpread;
          const _pxS = mis.x - _dxThisFrame + _dxThisFrame * _tS;
          this.fx.spawnMissileSpread(_pxS, mis.y);
        }
      }
      /* 飞出屏幕右侧 200px 清理 */
      if(mis.x > this.width + 200){
        this.missiles.splice(i, 1);
        continue;
      }
      /* 安全上限 5s（防止死循环） */
      if(now - mis.startTime > (mis._flightDurMs || 5000)){
        this.missiles.splice(i, 1);
        continue;
      }
    }
  },

  _updateWorldMotion(now){
    const _vid = window._activeVehicleId();
    let _maxSpd = 80 / 3.6;
    if(typeof VEHICLES !== 'undefined' && VEHICLES[_vid] && VEHICLES[_vid].speedRoad) _maxSpd = VEHICLES[_vid].speedRoad / 3.6;
    const driveElapsed = this._driveLastAt == null ? 0 : Math.max(0, (now - this._driveLastAt) / 1000);
    const metrics = (typeof computeScreenMetrics === 'function') ? computeScreenMetrics(this.width, this.height) : null;
    const ppm = (metrics && metrics.bgPixelsPerMeter > 0) ? metrics.bgPixelsPerMeter : (this.height * 0.58 / 1.7);
    const cameraSpeed = Math.max(0, this._vehicleSpeed || 0);
    const heroRatio = (typeof EXPLORE_HERO_X_RATIO === 'number') ? EXPLORE_HERO_X_RATIO : .25;
    const cameraWorldX = (window.BossModule && window.BossModule.battle) ? window.BossModule.battle.playerWorldX : ((window._explore && window._explore.worldX) || 0);
    if(this.vehicleWorldZ == null){
      this.vehicleWorldZ = window.SceneModel.groundZFromOffset(this.yOffset || 0, ppm);
      this._vehicleZOrigin = this.vehicleWorldZ;
    }
    if(this.vehicleWorldX == null) this.vehicleWorldX = cameraWorldX + (this.x - heroRatio) * this.width / Math.max(ppm, .0001);
    const previousYOffset = this._driveLastYOffset == null ? this.yOffset : this._driveLastYOffset;
    const motion = window.SceneModel.motionStep({
      elapsed: driveElapsed, screenX: this.x,
      previousScreenX: this._driveLastX == null ? this.x : this._driveLastX,
      width: this.width, ppm: ppm, cameraSpeed: cameraSpeed, maxSpeed: _maxSpd,
      depthDelta: (this.yOffset - previousYOffset) / Math.max(.0001, ppm)
    });
    this.vehicleWorldX += motion.worldDelta;
    this._updateSManeuver(now, motion, driveElapsed, ppm);
    if(window._combat && window._combat.sceneType === 'vehicle' && window._combat.allies && window._combat.allies[0]){
      const _targetZ = window._combat.allies[0];
      _targetZ.worldZ = this.vehicleWorldZ;
      _targetZ._vz = this._vehicleVz;
      _targetZ._ballisticZ = this.vehicleWorldZ - this._vehicleZOrigin;
    }
    if(this._lastAnimWorldX == null){ this._lastAnimWorldX = this.vehicleWorldX; this._lastAnimWorldZ = this.vehicleWorldZ; }
    const _animDX = this.vehicleWorldX - this._lastAnimWorldX;
    const _animDZ = this.vehicleWorldZ - this._lastAnimWorldZ;
    const _animTravel = Math.hypot(_animDX, _animDZ);
    this._lastAnimWorldX = this.vehicleWorldX;
    this._lastAnimWorldZ = this.vehicleWorldZ;
    this._driveActualSpeed = motion.travelVelocity;
    this._driveAnimTime = (this._driveAnimTime || 0) + _animTravel;
    this._driveMotionRatio = _maxSpd > 0 && driveElapsed > 0
      ? Math.min(1, _animTravel / driveElapsed / _maxSpd) : 0;
    this._driveLastAt = now;
    this._driveLastX = this.x;
    this._driveLastYOffset = this.yOffset;
    /* 普通行進由 driveStep 的 x 呈現；探索與車輛各有積分時鐘，
       不得在每幀用另一循環重投影。停穩的殘骸則已是固定世界物件，
       必須隨玩家相機投影，不能繼續佔用舊屏幕座標。 */
    if(this.phase === 'wreck'){
      const viewX = (typeof window._exploreViewX === 'function') ? window._exploreViewX(window._explore) : cameraWorldX;
      window._syncVehicleCameraProjection(viewX);
    }
  },

  _render(now){
    return this._renderFrame(now);
  },

  _renderFrame(now){
    this._syncActorLayer();
    this._updateCameraShake(now);
    /* 圖片晚到時，在權威渲染入口重算一次邊界；準備完成後不再重複量測。 */
    try{
      if(this.active && !this._boundsReady && this.width > 0){
        window._vehApplyBounds(this, this.width, this.height);
      }
    }catch(e){}
    const _travelShake = this._travelShakeOffset();
    const _fireShake = this._fireShakeOffset(now);
    /* 行進懸架與開火車體反應分別計算，只在實繪時合成；不改寫世界運動。 */
    this.shakeX = _travelShake.x + _fireShake.x;
    this.shakeY = _travelShake.y + _fireShake.y;
    try {
      const ctx = this.ctx;
      if(!ctx) return;
      ctx.clearRect(0, 0, this.width, this.height);
      const ann = VEHICLE_ANNOTATIONS[this.vehicleId];
      if(!ann) return;

      const px = _vehicleScreenX(this) * this.width + this.shakeX;
      const py = this.height * 0.95 - (this._contentBottomRatio || 1) * this.targetH + this.yOffset + this.shakeY;

      const recoilsPx = {};
      if(this.recoilStates){
        for(const wid in this.recoilStates){
          const rs = this.recoilStates[wid];
          const t = (now - rs.startTime) / rs.duration;
          if(t < 1){
            const p = t < 0.08 ? t / 0.08 : Math.pow(1 - (t - 0.08) / 0.92, 2.4);
            recoilsPx[wid] = rs.dist * this.targetW * p;
          } else if(wid !== '__default__'){
            delete this.recoilStates[wid];
          }
        }
      }
      for(const m of this.muzzles){
        if(m._parentId && recoilsPx[m._parentId]){
          recoilsPx[m.weaponId] = (recoilsPx[m.weaponId] || 0) + recoilsPx[m._parentId];
        }
      }

      const dt = Math.min(0.05, Math.max(0, (now - (this._lastTick || now)) / 1000));
      this._lastTick = now;
      this._updateMissiles(now, dt);
      const worldSpeed = this._getBTRWorldSpeed();
      this._updateRecoilSmoke(now);
      this.fx.update(now, dt, worldSpeed);

      let _renderOpts;
      if(this.phase === 'wreck'){
        _renderOpts = { trackVel: 0, doorOpen: 0, recoils: {} };
      } else {
        /* 履帶以每公尺圖像寬度滾動，輪子以實際半徑旋轉；animTime 已是累積位移公尺。 */
        const lengthM = window.SceneModel.vehicleLengthMeters(this.vehicleId);
        _renderOpts = { trackVel: this.targetW / lengthM, doorOpen: (this.doorOpen || 0) * 180, recoils: recoilsPx };
      }

      if(this.erasedMissilePolys && this.erasedMissilePolys.length > 0){
        if(!this.erasedBaseImg){
          const _bImg53 = _loadVehicleImg(this.vehicleId);
          if(_bImg53 && _bImg53.complete && _bImg53.naturalWidth){
            const _nw53 = _bImg53.naturalWidth, _nh53 = _bImg53.naturalHeight;
            const _ec53 = document.createElement('canvas');
            _ec53.width = _nw53; _ec53.height = _nh53;
            const _ecx53 = _ec53.getContext('2d');
            _ecx53.drawImage(_bImg53, 0, 0);
            _ecx53.globalCompositeOperation = 'destination-out';
            _ecx53.fillStyle = '#000';
            for(let _pi53 = 0; _pi53 < this.erasedMissilePolys.length; _pi53++){
              const _poly53 = this.erasedMissilePolys[_pi53];
              if(!_poly53 || _poly53.length < 3) continue;
              _ecx53.beginPath();
              _ecx53.moveTo(_poly53[0].x * _nw53, _poly53[0].y * _nh53);
              for(let _pj53 = 1; _pj53 < _poly53.length; _pj53++) _ecx53.lineTo(_poly53[_pj53].x * _nw53, _poly53[_pj53].y * _nh53);
              _ecx53.closePath();
              _ecx53.fill();
            }
            this.erasedBaseImg = _ec53;
          }
        }
        if(this.erasedBaseImg) _renderOpts.baseImage = this.erasedBaseImg;
      }

      if(this.fx && this.fx.smoke){
        const _smokeBelow = this.fx.smoke.filter(p => p._layerOrder === 'below');
        window._vsDrawSmoke(ctx, _smokeBelow);
      }

      for(const fx of this.fireFx){
        if(fx.layerOrder !== 'below') continue;
        this._drawOneFireFx(ctx, fx, now, px, py);
      }

      this.fx.drawTracers(ctx, now, 'below');

      (window.VehicleRenderer && window.VehicleRenderer.render || renderVehicle)(ctx, this.vehicleId, px, py, this.targetW, this.targetH, this._driveAnimTime || 0, _renderOpts);

      if(this.fx && this.fx.smoke){
        const _smokeAbove = this.fx.smoke.filter(p => p._layerOrder !== 'below');
        window._vsDrawSmoke(ctx, _smokeAbove);
      }

      if(this.missiles && this.missiles.length){
        for(const mis of this.missiles){
          if(mis.isImageEntity && mis.img){
            const _srcX = mis.box.minX * mis.imgW;
            const _srcY = mis.box.minY * mis.imgH;
            const _srcW = mis.box.w * mis.imgW;
            const _srcH = mis.box.h * mis.imgH;
            const _drawW = mis.box.w * this.width;
            const _drawH = mis.box.h * this.height;
            const _drawX = mis.x + this.shakeX - _drawW / 2;
            const _drawY = mis.y + this.shakeY - _drawH / 2;
            ctx.drawImage(mis.img, _srcX, _srcY, _srcW, _srcH, _drawX, _drawY, _drawW, _drawH);
          } else {
            ctx.save();
            ctx.translate(mis.x + this.shakeX, mis.y + this.shakeY);
            ctx.fillStyle = 'rgba(255, 200, 50, 0.8)';
            ctx.beginPath();
            ctx.moveTo(-15, 0);
            ctx.lineTo(-30 - Math.random() * 10, -4);
            ctx.lineTo(-30 - Math.random() * 10, 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ddd';
            ctx.beginPath();
            ctx.ellipse(0, 0, 12, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      for(const fx of this.fireFx){
        if(fx.layerOrder === 'below') continue;
        this._drawOneFireFx(ctx, fx, now, px, py);
      }

      this.fx.drawTracers(ctx, now, 'above');

      if(!this.dustParticles) this.dustParticles = [];
      const wheelSpd = Math.abs(this._driveActualSpeed || 0);
      const intensity = Math.min(1, this._driveMotionRatio || 0);
      if(intensity > 0.01 && Math.random() < intensity){
        const _dustSrc = window.computeVehicleDustSource(ann);
        if(_dustSrc) window.spawnDust(this.dustParticles, px, py, _dustSrc, this.targetW, this.targetH, wheelSpd);
      }
      window.updateAndDrawDust(ctx, this.dustParticles, dt);
    } finally {
      this.shakeX = 0;
      this.shakeY = 0;
    }
  },

  _drawOneFireFx(ctx, fx, now, px, py){
    const age = now - fx.startTime, total = fx.endTime - fx.startTime;
    if(age > total) return;
    const t = age / total;
    const x = fx.spawnX !== undefined ? fx.spawnX : (px + fx.mx * this.targetW);
    const y = fx.spawnY !== undefined ? fx.spawnY : (py + fx.my * this.targetH);
    if(t < 0.15 && fx.triggerFlash){
      const ft = t / 0.15;
      const isCannon = (fx.weaponId === '2a42' || fx.weaponId === '2a72' || fx.weaponId === '2a46' || fx.weaponId === '2a46m1' || fx.weaponId === '2a28' || fx.weaponId === '2a70');
      const isMain = (fx.weaponId === '2a46' || fx.weaponId === '2a46m1');
      const fxX = x + this.targetW * (isCannon ? 0.12 : 0.04) + (Math.random() - 0.5) * 10;
      const fxY = y + (Math.random() - 0.5) * (isMain ? 12 : 6);
      const baseR = fx.size * (isMain ? 3.0 : (isCannon ? 2.0 : 0.8));
      const fade = 1 - ft;
      ctx.save();
      ctx.translate(fxX, fxY);
      ctx.scale(isMain ? 3.5 : 2.2, 1);
      const gCore = ctx.createRadialGradient(0, 0, 0, 0, 0, baseR);
      gCore.addColorStop(0, 'rgba(255,255,230,' + (fade * 0.95) + ')');
      gCore.addColorStop(0.3, 'rgba(255,230,120,' + (fade * 0.8) + ')');
      gCore.addColorStop(0.6, 'rgba(255,140,40,' + (fade * 0.4) + ')');
      gCore.addColorStop(1, 'rgba(200,50,10,0)');
      ctx.fillStyle = gCore;
      ctx.beginPath();
      ctx.arc(0, 0, baseR, 0, Math.PI * 2);
      ctx.fill();
      if(isCannon){
        const gSecondary = ctx.createRadialGradient(baseR * 1.5, 0, 0, baseR * 1.5, 0, baseR * 0.8);
        gSecondary.addColorStop(0, 'rgba(255,200,100,' + (fade * 0.6) + ')');
        gSecondary.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = gSecondary;
        ctx.beginPath();
        ctx.arc(baseR * 1.5, 0, baseR * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  },

  _finishSupportAndLog(){
    const vid = this.vehicleId;
    const vehName = (typeof VEHICLES !== 'undefined' && VEHICLES[vid]) ? VEHICLES[vid].name : vid;
    const exp = (this.killCount || 0) * 10;
    const loot = this.loot || [];
    const kills = this.kills || {};
    if(exp > 0){
      if(typeof _garageAddVehicleExp === 'function') _garageAddVehicleExp(vid, exp);
      if(typeof save === 'function') save();
    }
    const hasContent = (this.killCount > 0) || (loot.length > 0) || (exp > 0);
    if(typeof pushLog === 'function'){
      if(hasContent){
        const parts = [];
        if(this.killCount > 0) parts.push('擊殺 ' + this.killCount + ' 名敵人');
        if(loot.length) parts.push('獲得戰利品');
        if(exp > 0) parts.push('經驗 +' + exp);
        pushLog('<span class="pl">' + vehName + '</span> ' + parts.join(' · ') + '，<span class="log-link">點擊查看詳情</span>', loot.slice(), 'btr');
        state.logs[state.logs.length - 1].btrKills = Object.assign({}, kills);
        state.logs[state.logs.length - 1].btrWeaponKills = Object.assign({}, this.weaponKills || {});
        state.logs[state.logs.length - 1].btrExp = exp;
        state.logs[state.logs.length - 1].btrTotalKills = this.killCount || 0;
        state.logs[state.logs.length - 1].vehicleId = vid;
      } else {
        pushLog('<span class="pl">' + vehName + '</span> 支援結束', [], 'explore');
      }
    }
    if(typeof currentTab !== 'undefined' && currentTab === 'explore' && typeof renderZone3Log === 'function') renderZone3Log();
  },

  /* rev-sweep-session: 掃蕩 = 另一場戰鬥，需要借用同一台 BTRSupport。
   探索支援期間若發起掃蕩，start() 的 if(this.active) return 會直接空跑，
   玩家又讀到探索的 playerClipH=0 → 玩家與載具雙雙隱形。
   這裡把當前 session 完整凍結（含時間軸），掃蕩結束後原樣續行。 */
_suspend(){
    if(!this.active) return null;
    const s = {
      at: performance.now(),
      vehicleId: this.vehicleId, startTime: this.startTime,
      phase: this.phase, phaseT: this.phaseT,
      x: this.x, yOffset: this.yOffset, doorOpen: this.doorOpen,
      _driveYOffset: this._driveYOffset, _sVisualOffset: this._sVisualOffset,
      _vehicleSpeed: this._vehicleSpeed, _xSpeed: this._xSpeed, _zSpeed: this._zSpeed,
      _driveAnimTime: this._driveAnimTime, vehicleWorldX: this.vehicleWorldX,
      vehicleWorldZ: this.vehicleWorldZ, _vehicleZOrigin: this._vehicleZOrigin, _vehicleVz: this._vehicleVz,
      _lastAnimWorldX: this._lastAnimWorldX, _lastAnimWorldZ: this._lastAnimWorldZ,
      _engagementTarget: this._engagementTarget, _engagementRange: this._engagementRange, _engagedBraking: this._engagedBraking,
      playerClipH: this.playerClipH, playerXOffset: this.playerXOffset,
      shakeX: this.shakeX, shakeY: this.shakeY,
      muzzles: this.muzzles, fireFx: this.fireFx, dustParticles: this.dustParticles,
      recoilStates: this.recoilStates, fireShakes: this.fireShakes, cameraShakes: this.cameraShakes, missiles: this.missiles,
      smoke: this.fx.smoke, tracers: this.fx.tracers,
      erasedMissilePolys: this.erasedMissilePolys,
      erasedMissileImgs: this.erasedMissileImgs, erasedBaseImg: this.erasedBaseImg,
      kills: this.kills, loot: this.loot, killCount: this.killCount, weaponKills: this.weaponKills,
      _finished: this._finished, _cannonFirstShotDone: this._cannonFirstShotDone,
      _snap: this._snap, _ammoSnap: this._ammoSnap, _disembarked: this._disembarked, _rosterIds: this._rosterIds,
      lastTickSec: this.lastTickSec,
      wreckPauseStart: this.wreckPauseStart, wreckPauseDuration: this.wreckPauseDuration,
      wreckStartTime: this.wreckStartTime, _wreckStartYOffset: this._wreckStartYOffset,
      combat: window._combat || null,
      combatActive: !!window._combatActive,
      disembarkPlan: this._disembarkPlan || null,
      exMode: (window._explore ? window._explore.mode : null),
      exSpeed: (window._explore ? window._explore._currentSpeed : 0)
    };
    if(this.raf){ cancelAnimationFrame(this.raf); this.raf = null; }
    this._resetCameraShake();
    if(this.canvas){ this.canvas.remove(); this.canvas = null; this.ctx = null; }
    this.active = false;
    this._suspended = s;
    return s;
  },
  _resume(){
    /* rev-session2: 原樣續行被凍結的 session。所有時間節點整體平移 gap，
       否則恢復瞬間全部槍口 / 後座 / 曳光會同時過期而爆一波。 */
    const s = this._suspended;
    if(!s) return false;
    this._suspended = null;
    const gap = performance.now() - s.at;
    this.vehicleId = s.vehicleId;
    this.startTime = s.startTime + gap;
    this.phase = s.phase; this.phaseT = s.phaseT;
    this.x = s.x; this.yOffset = s.yOffset; this.doorOpen = s.doorOpen;
    this._driveYOffset = s._driveYOffset || 0;
    this._sVisualOffset = s._sVisualOffset || 0;
    this._vehicleSpeed = s._vehicleSpeed || 0; this._xSpeed = s._xSpeed || 0; this._zSpeed = s._zSpeed || 0;
    this._driveAnimTime = s._driveAnimTime || 0; this.vehicleWorldX = s.vehicleWorldX;
    this.vehicleWorldZ = (typeof s.vehicleWorldZ === 'number') ? s.vehicleWorldZ : null;
    this._vehicleZOrigin = (typeof s._vehicleZOrigin === 'number') ? s._vehicleZOrigin : null;
    this._vehicleVz = s._vehicleVz || 0;
    this._lastAnimWorldX = (typeof s._lastAnimWorldX === 'number') ? s._lastAnimWorldX : null;
    this._lastAnimWorldZ = (typeof s._lastAnimWorldZ === 'number') ? s._lastAnimWorldZ : null;
    this._engagementTarget = s._engagementTarget || null; this._engagementRange = s._engagementRange || 0;
    this._engagedBraking = !!s._engagedBraking;
    this._dynamicsLastAt = null; this._driveLastAt = null; this._driveLastX = this.x; this._driveLastYOffset = this.yOffset;
    this._driveActualSpeed = 0;
    this.playerClipH = s.playerClipH; this.playerXOffset = s.playerXOffset;
    this.shakeX = s.shakeX; this.shakeY = s.shakeY;
    this.muzzles = s.muzzles || []; this.fireFx = s.fireFx || [];
    this.dustParticles = s.dustParticles || [];
    this.recoilStates = s.recoilStates || {}; this.fireShakes = s.fireShakes || []; this.cameraShakes = s.cameraShakes || []; this.missiles = s.missiles || [];
    this.fx.smoke = s.smoke || []; this.fx.tracers = s.tracers || [];
    this.erasedMissilePolys = s.erasedMissilePolys || [];
    this.erasedMissileImgs = s.erasedMissileImgs || [];
    this.erasedBaseImg = s.erasedBaseImg || null;
    this.kills = s.kills || {}; this.loot = s.loot || [];
    this.killCount = s.killCount || 0; this.weaponKills = s.weaponKills || {};
    this._finished = s._finished; this._cannonFirstShotDone = s._cannonFirstShotDone || {};
    this._snap = s._snap; this._ammoSnap = s._ammoSnap; this._disembarked = s._disembarked; this._rosterIds = s._rosterIds; this._disembarkPlan = s.disembarkPlan || null;
    this.lastTickSec = s.lastTickSec; this._lastTick = performance.now();
    this.wreckPauseStart = s.wreckPauseStart ? s.wreckPauseStart + gap : s.wreckPauseStart;
    this.wreckPauseDuration = s.wreckPauseDuration;
    this.wreckStartTime = s.wreckStartTime ? s.wreckStartTime + gap : s.wreckStartTime;
    this._lastWreckTick = performance.now();
    this._wreckStartYOffset = s._wreckStartYOffset;
    for(const m of this.muzzles){
      if(isFinite(m.nextFireAt)) m.nextFireAt += gap;
      if(isFinite(m.lastFireAt)) m.lastFireAt += gap;
    }
    for(const k in this.recoilStates){ if(this.recoilStates[k]) this.recoilStates[k].startTime += gap; }
    for(const s of this.fireShakes){ s.startTime += gap; }
    for(const s of this.cameraShakes){ s.startTime += gap; }
    for(const f of this.fireFx){ f.startTime += gap; f.endTime += gap; }
    for(const mi of this.missiles){ mi.startTime += gap; }
    for(const tr of this.fx.tracers){ tr.born += gap; }
    if(s.combat && (!window._combat || !window._combat.active)){
      window._combat = s.combat;
      window._combatActive = s.combatActive;
      s.combat.lastTick = performance.now();
    }
    if(window._explore && s.exMode){
      window._explore.mode = s.exMode;
      window._explore._currentSpeed = s.exSpeed;
    }
    this.active = true;
    this._setupCanvas();
    const self = this;
    this.raf = requestAnimationFrame(function(t){ self._loop(t); });
    return true;
  },
  /* rev-sweep-out: 撞擊 / 擊殺後，車保持原速衝出屏幕，不被 Boss 卡住。
   世界仍以車速滾動（背景不停），車相對屏幕再加速右移直到出緣。 */
  enterSweepOut(){
    if(this.phase === 'sweepOut') return;
    this.phase = 'sweepOut';
    this.phaseT = 0;
    this._phaseStartedAt = performance.now();
    this.doorOpen = 0;
    this.playerClipH = 0;
    this.playerXOffset = 0;
    for(let i = 0; i < this.muzzles.length; i++){ this.muzzles[i].nextFireAt = Infinity; }
  },_cleanup(){
    /* rev-sweep-session: 掃蕩已在 _executeSweep 預扣信物 / 私酒 / 彈藥等值，
       不得再把車戰彈藥快照寫回，也不得污染探索的拾取 / 模式狀態。 */
    const _inSweep = !!(window.BossModule && window.BossModule.battle && window.BossModule.battle.sweep);
    if(!_inSweep){
      try {
        if(this._ammoSnap && this._ammoSnap[this.vehicleId] && state.vehicleAmmo && state.vehicleAmmo[this.vehicleId]){
          const src = this._ammoSnap[this.vehicleId], dst = state.vehicleAmmo[this.vehicleId];
          for(const wid in src){
            if(!dst[wid]) dst[wid] = {};
            if(typeof src[wid].current === 'number') dst[wid].current = src[wid].current;
            if(src[wid].breakdown && dst[wid].breakdown){
              for(const k in src[wid].breakdown) dst[wid].breakdown[k] = src[wid].breakdown[k];
            }
          }
        }
      } catch(e){ console.warn('[cleanup sync]', e); }
    }
    this._snap = null; this._ammoSnap = null; this._disembarkPlan = null;
    try {
      if(window._combat && window._combat.active && window._combat.sceneType === 'vehicle'){
        const cb = window._combat.onResolve;
        if(typeof window._combatCleanup === 'function'){ try { window._combatCleanup(); } catch(e){} }
        if(typeof cb === 'function'){ try { cb(true); } catch(e){} }
      }
    } catch(e){}
    if(!_inSweep && window._explore){
      window._explore._lootingUntil = 0;
      window._explore._corpseLootTriggered = false;
      if(window._explore.mode === 'combat') window._explore.mode = 'walk';
    }
    if(!window._combat || !window._combat.active || window._combat.sceneType === 'vehicle'){
      window._combatActive = false;
    }
    if(this.raf){ cancelAnimationFrame(this.raf); this.raf = null; }
    this._resetCameraShake();
    if(this.canvas){ this.canvas.remove(); this.canvas = null; this.ctx = null; }
    this.fireFx = [];
    this.fireShakes = [];
    this.cameraShakes = [];
    this.muzzles = [];
    this.dustParticles = [];
    this.fx.smoke = [];
    this.fx.tracers = [];
    this.missiles = [];
  },

  stop(){ this._cleanup(); this.active = false; }
};

window.BTRSupport = BTRSupport;

window._openBTRSupportDetail = function(log){
  if(!log) return;
  const kills = log.btrKills || {};
  const loot = log.items || [];
  const exp = log.btrExp || 0;
  const vehId = log.vehicleId || 'btr80';
  const vehName = (VEHICLES[vehId] && VEHICLES[vehId].name) || vehId;
  const totalKills = log.btrTotalKills || 0;
  const totalLoot = loot.reduce(function(s, it){ return s + (it.count || 0); }, 0);

  const summary = vehName + ' 火力支援 · 擊殺 ' + totalKills + ' 名 · 繳獲 ' + totalLoot + ' 件物資' + (exp > 0 ? ' · 經驗 +' + exp : '');
  let body = '<div style="font-size:11px;color:#7a6f60;margin-bottom:8px;line-height:1.5">' + summary + '</div>';

  if(Object.keys(kills).length){
    const kc = !!window._collapseStates['btr.__enemy_kills__'];
    body += '<div class="cat-header" data-btr-cat="__enemy_kills__" style="cursor:pointer"><span>💀 敵人擊殺 (' + totalKills + ')</span><span>' + (kc ? '▶' : '▼') + '</span></div>';
    if(!kc){
      for(const eid in kills){
        const eDef = (typeof ENEMIES !== 'undefined' && ENEMIES[eid]) || { name: eid };
        body += '<div class="stat-line"><span class="k">' + eDef.name + '</span><span class="v">×' + kills[eid] + '</span></div>';
      }
    }
  }
  const weaponKills = log.btrWeaponKills || {};
  if(Object.keys(weaponKills).length){
    const wkc = !!window._collapseStates['btr.__weapon_kills__'];
    body += '<div class="cat-header" data-btr-cat="__weapon_kills__" style="cursor:pointer"><span>🎯 武器表現 (' + Object.keys(weaponKills).length + ')</span><span>' + (wkc ? '▶' : '▼') + '</span></div>';
    if(!wkc){
      const _weaponNameMap = { '2a46':'125mm 2A46','2a46m1':'125mm 2A46M-1','2a70':'100mm 2A70','2a28':'73mm 2A28','2a42':'30mm 2A42','2a72':'30mm 2A72','kpvt':'14.5mm KPVT','nsvt':'12.7mm NSVT','pkt':'7.62mm PKT','atgm':'ATGM' };
      const _ammoNameMap = { '3bm42':'3BM42 穿甲','3of26':'3OF26 高爆','3bk29':'3BK29 破甲','3uof17':'3UOF17 高爆','pg15v':'PG-15V 破甲','og15v':'OG-15V 高爆' };
      /* rev-report-order: 固定按車站配置序，不再用擊殺先後（for...in 插入序） */
      const _wkKeys = Object.keys(weaponKills).sort(function(a, b){
      var pa = a.split(':'), pb = b.split(':');
      var ka = (typeof window._vehicleWeaponSortKey === 'function') ? window._vehicleWeaponSortKey(pa[0], pa[1]) : 0;
      var kb = (typeof window._vehicleWeaponSortKey === 'function') ? window._vehicleWeaponSortKey(pb[0], pb[1]) : 0;
      if(ka !== kb) return ka - kb;
      return a.localeCompare(b);
      });
      for(const wk of _wkKeys){
        const parts = wk.split(':');
        const wName = (parts[0] === 'atgm' && typeof window._vehicleWeaponDisplayName === 'function')
          ? window._vehicleWeaponDisplayName('atgm', vehId)
          : (_weaponNameMap[parts[0]] || parts[0]);
        const aName = parts[1] ? (_ammoNameMap[parts[1]] || parts[1]) : '';
        const disp = wName + (aName ? ' · ' + aName : '');
        body += '<div class="stat-line"><span class="k">' + disp + '</span><span class="v">×' + weaponKills[wk] + '</span></div>';
      }
    }
  }

  if(loot.length){
    const merged = {};
    for(const it of loot){
      const k = it.id + '@' + it.rarity;
      if(!merged[k]) merged[k] = { id: it.id, rarity: it.rarity, count: 0 };
      merged[k].count += it.count;
    }
    const items = Object.values(merged);
    const groups = { weapon: [], armor: [], ammo: [], consume: [], material: [], misc: [] };
    for(const it of items){
      const cat = itemCat(it.id);
      if(groups[cat]) groups[cat].push(it);
      else groups.misc.push(it);
    }
    for(const g in groups){
      groups[g].sort(function(a, b){
        const rd = RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity);
        if(rd !== 0) return rd;
        const ad = itemDef(a.id) || { name: a.id };
        const bd = itemDef(b.id) || { name: b.id };
        return (ad.name || '').localeCompare(bd.name || '', 'zh-Hant');
      });
    }
    const names = { weapon: '⚔️ 武器', armor:'🛡️ 裝備', ammo:'🔫 彈藥', consume:'💊 消耗品', material:'🔧 材料', misc:'📦 其他' };
    for(const g in groups){
      if(!groups[g].length) continue;
      const col = !!window._collapseStates['btr.' + g];
      body += '<div class="cat-header" data-btr-cat="' + g + '" style="cursor:pointer"><span>' + names[g] + ' (' + groups[g].length + ')</span><span>' + (col ? '▶' : '▼') + '</span></div>';
      if(!col){
        for(const it of groups[g]){
          const d = itemDef(it.id) || { name: it.id };
          const sub = it.rarity + (d.type ? ' · ' + d.type : '');
          body += '<div class="item-row" data-iid="' + it.id + '" data-irar="' + it.rarity + '"><div class="icon" style="background:' + rarityBg(it.rarity) + '">' + itemIcon(it.id, 30) + '</div><div class="info"><div class="nm ' + rarityClass(it.rarity) + '">' + d.name + '</div><div class="sub">' + sub + '</div></div><div class="cnt">×' + it.count + '</div></div>';
        }
      }
    }
  } else {
    body += '<div class="empty-hint" style="margin:10px 0">無掉落</div>';
  }

  const ft = document.createElement('div');
  ft.className = 'modal-ft';
  ft.innerHTML = '';
  const bd = openModal({ title: '支援報告', body: body, footer: ft });

  const headers = bd.querySelectorAll('.cat-header[data-btr-cat]');
  for(const header of headers){
    header.onclick = function(){
      const key = header.getAttribute('data-btr-cat');
      window._collapseStates['btr.' + key] = !window._collapseStates['btr.' + key];
      closeModal();
      window._openBTRSupportDetail(log);
    };
  }

  const rows = bd.querySelectorAll('.item-row[data-iid]');
  for(const row of rows){
    row.onclick = function(){
      const iid = row.getAttribute('data-iid');
      const irar = row.getAttribute('data-irar');
      if(typeof openItemDetail === 'function'){
        openItemDetail(iid, irar, function(){ window._openBTRSupportDetail(log); });
      }
    };
  }
};

window.MUZZLE_PROFILES = MUZZLE_PROFILES;

window._vsMakeSmokeJet = function(x, y, weaponId, angle){
  const _base = 300;
  const isHeavy = (weaponId === '2a46' || weaponId === '2a46m1' || weaponId === 'atgm');
  const isATGM = (weaponId === 'atgm');

  let vx = 0, vy = 0;
  let sizeX = 0, sizeY = 0, growX = 0, growY = 0;
  let offsetX = -30;

  if(isATGM){
    vx = _base * 40; vy = (Math.random() - 0.5) * _base * 0.01;
    sizeX = _base * 0.2; sizeY = _base * 0.01;
    growX = _base * 6.0; growY = _base * 0.1;
    offsetX = -60;
  } else if(isHeavy){
    vx = _base * 40; vy = (Math.random() - 0.5) * _base * 0.02;
    sizeX = _base * 0.25; sizeY = _base * 0.035;
    growX = _base * 10.0; growY = _base * 0.6;
    offsetX = -60;
  } else {
    vx = _base * 30; vy = (Math.random() - 0.5) * _base * 0.01;
    sizeX = _base * 0.2; sizeY = _base * 0.015;
    growX = _base * 8.0; growY = _base * 0.4;
    offsetX = -60;
  }

  if(angle){
    const rad = angle * Math.PI / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const nx = vx * cos - vy * sin;
    const ny = vx * sin + vy * cos;
    vx = nx; vy = ny;
  }

  return {
    x: x + offsetX, y: y, vx: vx, vy: vy,
    life: 1, rate: 1 / 0.15,
    sizeX: sizeX, sizeY: sizeY,
    growX: growX, growY: growY,
    alpha0: 1.0, isJet: true, isCore: true,
    friction: 0.92,
    angle: 0, spin: 0, worldFactor: 0.1, skipUpdate: false
  };
};

window._vsMakeSmokeSpread = function(x, y, weaponId){
  const _base = 300;
  const isHeavy = (weaponId === '2a46' || weaponId === '2a46m1' || weaponId === 'atgm');
  if(isHeavy){
    return {
      x: x + (Math.random() - 0.5) * _base * 0.2,
      y: y + (Math.random() - 0.5) * _base * 0.2,
      vx: (Math.random() - 0.5) * _base * 0.5,
      vy: (Math.random() - 0.5) * _base * 0.5,
      life: 1, rate: 1 / (2.0 + Math.random() * 0.8),
      sizeX: _base * 0.3, sizeY: _base * 0.3,
      growX: _base * 3.5, growY: _base * 3.5,
      alpha0: 0.22, isJet: false, isCore: false,
      friction: 0.92,
      angle: Math.random() * 6.28,
      spin: (Math.random() - 0.5) * 0.5,
      worldFactor: 1.5, skipUpdate: true
    };
  }
  return {
    x: x + (Math.random() - 0.5) * _base * 0.2,
    y: y + (Math.random() - 0.5) * _base * 0.15,
    vx: (Math.random() - 0.5) * _base * 0.4,
    vy: (Math.random() - 0.5) * _base * 0.4,
    life: 1, rate: 1 / (1.5 + Math.random() * 0.6),
    sizeX: _base * 0.2, sizeY: _base * 0.2,
    growX: _base * 2.5, growY: _base * 2.5,
    alpha0: 0.18, isJet: false, isCore: false,
    friction: 0.94,
    angle: Math.random() * 6.28,
    spin: (Math.random() - 0.5) * 0.5,
    worldFactor: 1.5, skipUpdate: true
  };
};

window._vsUpdateSmoke = function(particles, dt, worldSpeed){
  for(let i = particles.length - 1; i >= 0; i--){
    const p = particles[i];
    if(p.skipUpdate){ p.skipUpdate = false; continue; }
    const driftSpeed = worldSpeed * (p.worldFactor || 0);
    p.x += (p.vx - driftSpeed) * dt;
    p.y += p.vy * dt;
    const _fric = Math.pow(p.friction, dt * 60);
    p.vx *= _fric;
    p.vy *= _fric;
    p.sizeX += p.growX * dt;
    p.sizeY += p.growY * dt;
    p.life -= p.rate * dt;
    p.angle += p.spin * dt;
    if(p.life <= 0) particles.splice(i, 1);
  }
};

window._vsClipAtMuzzle = function(ctx, mx, my, angleRad){
  const _c = Math.cos(angleRad), _s = Math.sin(angleRad);
  const _px = -_s, _py = _c;
  const _BIG = 10000;
  ctx.beginPath();
  ctx.moveTo(mx + _px * _BIG, my + _py * _BIG);
  ctx.lineTo(mx - _px * _BIG, my - _py * _BIG);
  ctx.lineTo(mx - _px * _BIG + _c * _BIG, my - _py * _BIG + _s * _BIG);
  ctx.lineTo(mx + _px * _BIG + _c * _BIG, my + _py * _BIG + _s * _BIG);
  ctx.closePath();
  ctx.clip();
};

window._vsDrawSmoke = function(ctx, particles){
  for(const p of particles){
    let a = 0;
    if(p.isJet){
      a = p.alpha0 * Math.pow(Math.max(0, p.life), 2.0);
    } else {
      a = p.alpha0 * Math.pow(Math.max(0, p.life), 4.0);
    }
    if(a < 0.005) continue;
    ctx.save();
    if(p.isJet && p._muzzleX !== undefined){
      if(p._muzzleAngle !== undefined){
        window._vsClipAtMuzzle(ctx, p._muzzleX, p._muzzleY !== undefined ? p._muzzleY : p.y, p._muzzleAngle * Math.PI / 180);
      } else {
        ctx.beginPath();
        ctx.rect(p._muzzleX, 0, window._fxViewW(ctx.canvas), window._fxViewH(ctx.canvas));
        ctx.clip();
      }
    }
    ctx.translate(p.x, p.y);
    if(p.isJet){
      ctx.scale(p.sizeX / Math.max(1, p.sizeY), 1);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.sizeY);
      g.addColorStop(0, 'rgba(255, 255, 255, 1)');
      g.addColorStop(0.4, 'rgba(230, 240, 255, 0.8)');
      g.addColorStop(1, 'rgba(200, 210, 220, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.sizeY, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(p.angle);
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.sizeX);
      g.addColorStop(0, 'rgba(235, 235, 240, 0.9)');
      g.addColorStop(0.5, 'rgba(210, 210, 215, 0.2)');
      g.addColorStop(1, 'rgba(190, 190, 195, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.sizeX, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
};

BTRSupport.fx.spawnJetOne = function(x, y, weaponId, angle, muzzleX, layerOrder){
  const p = window._vsMakeSmokeJet(x, y, weaponId, angle);
  if(p){
    p._muzzleX = muzzleX;
    p._muzzleY = y;
    p._muzzleAngle = angle || 0;
    p._layerOrder = layerOrder || 'above';
  }
  this.smoke.push(p);
};
BTRSupport.fx.spawnSpreadOne = function(x, y, weaponId, layerOrder){
  const p = window._vsMakeSmokeSpread(x, y, weaponId);
  if(p) p._layerOrder = layerOrder || 'above';
  this.smoke.push(p);
};

window._vDetonateFx = function(veh){
  const layer = document.getElementById('battle-fx') || document.getElementById('explore-fx');
  if(!layer) return;
  const fx = document.createElement('div');
  fx.style.cssText = 'position:absolute;pointer-events:none;z-index:30;left:50%;top:60%;transform:translate(-50%,-50%)';
  const glow = document.createElement('div');
  glow.style.cssText = 'width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,rgba(255,200,80,0.95) 0%,rgba(255,80,20,0.6) 40%,transparent 70%);animation:detonateGlow 0.6s ease-out forwards';
  fx.appendChild(glow);
  for(let i = 0; i < 20; i++){
    const f = document.createElement('div');
    f.style.cssText = 'position:absolute;width:8px;height:8px;background:' + (i % 2 ? '#ff8800' : '#ffcc44') + ';border-radius:50%;left:0;top:0';
    const ang = (i / 20) * Math.PI * 2;
    const dist = 60 + Math.random() * 80;
    const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
    f.animate([
      {transform:'translate(0,0) scale(1)', opacity:1},
      {transform:'translate(' + dx + 'px,' + dy + 'px) scale(0.3)', opacity:0}
    ], {duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'forwards'});
    fx.appendChild(f);
  }
  layer.appendChild(fx);
  setTimeout(function(){ fx.remove(); }, 1200);
};
if(!document.getElementById('detonateStyle')){
  const st = document.createElement('style');
  st.id = 'detonateStyle';
  st.textContent = '@keyframes detonateGlow{0%{transform:scale(0.3);opacity:1}100%{transform:scale(2.2);opacity:0}}';
  document.head.appendChild(st);
}

/* 首次建立與晚載圖片共用同一套尺寸、車門、槍口邊界與下沉計算。
   initialSetup 僅保留兩條既有路徑的 readiness 與特效寬度同步差異。 */
function _applyVehicleBounds(btr, w, h, initialSetup){
  const ann = (typeof VEHICLE_ANNOTATIONS !== 'undefined') ? VEHICLE_ANNOTATIONS[btr.vehicleId] : null;
  if(!ann || !(w > 0) || !(h > 0)) return false;

  let minY = 0, maxY = 1, contentH = 1, imageReady = false, contentReady = false;
  try{
    const img = _loadVehicleImg(btr.vehicleId);
    imageReady = !!(img && img.complete && img.naturalWidth);
    if(imageReady){
      const bounds = _measureImgContentBounds(img);
      if(bounds){
        minY = bounds.minY;
        maxY = bounds.maxY;
        contentH = maxY - minY;
        contentReady = true;
      }
    }
  }catch(e){}
  if(!isFinite(contentH) || contentH < 0.1){ contentH = 1; minY = 0; maxY = 1; }

  btr._contentMinYRatio = minY;
  btr._contentBottomRatio = maxY;
  btr._contentH = contentH;
  btr._boundsReady = initialSetup ? imageReady : contentReady;

  const realH = VEHICLE_REAL_HEIGHTS[btr.vehicleId] || 2.5;
  const chf = (typeof CHAR_HEIGHT_FACTOR === 'number') ? CHAR_HEIGHT_FACTOR : 0.58;
  const phm = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
  const pxPerMeter = h * chf * (455.74 / 386) / phm;
  btr.targetH = (typeof window._vehScaleH === 'function')
    ? window._vehScaleH(btr.vehicleId, h, contentH)
    : realH * pxPerMeter / contentH;
  btr.targetW = btr.targetH * (ann.imageSize.w / ann.imageSize.h);
  if(initialSetup && btr.fx) btr.fx.targetW = btr.targetW;

  const playerCenterX = w * ((typeof EXPLORE_HERO_X_RATIO === 'number') ? EXPLORE_HERO_X_RATIO : 0.25);
  let doorRatio = 0.48;
  if(ann.doors){
    let doors = [];
    if(ann.doors.fusion && ann.doors.fusion.length) doors = ann.doors.fusion;
    else{
      if(ann.doors.upper) doors = doors.concat(ann.doors.upper);
      if(ann.doors.lower) doors = doors.concat(ann.doors.lower);
      if(ann.doors.hatch) doors = doors.concat(ann.doors.hatch);
    }
    let sumX = 0, count = 0;
    for(const door of doors){
      if(!door.polygon) continue;
      for(const point of door.polygon){ sumX += point.x; count++; }
    }
    if(count > 0) doorRatio = sumX / count;
  }
  btr.doorOffsetRatio = doorRatio;
  btr.doorX = (playerCenterX - doorRatio * btr.targetW) / w;

  let maxMuzzleX = 0;
  if(ann.muzzles){
    for(const muzzle of ann.muzzles){ if(muzzle.x > maxMuzzleX) maxMuzzleX = muzzle.x; }
  }
  const maxAllowedLeft = w * 0.9 - 12 - maxMuzzleX * btr.targetW;
  const leftPx = Math.min(w / 2 - btr.targetW / 2, maxAllowedLeft);
  btr.centerPX = leftPx / w;

  const imageTop = h * 0.95 - maxY * btr.targetH;
  btr.sinkOffset = imageTop < 4 ? 4 - imageTop : 0;
  return btr._boundsReady;
}
window._vehApplyBounds = _applyVehicleBounds;

/* 實際艙門在當前車體繪製中的屏幕比例；出艙人偶與測試共用，不使用固定屏幕位置。 */
window._vehicleDoorScreenRatio = function(){
  const b = window.BTRSupport;
  if(!b || !b.active || !(b.width > 0)) return null;
  return _vehicleScreenX(b) + (b.doorOffsetRatio * b.targetW + (b.shakeX || 0)) / b.width;
};

/* 實繪車體幾何（歸一化螢幕 Y）：曳光 / 火箭 / 命中特效對齊用 */
window._vehicleRenderMetrics = function(){
  var b = window.BTRSupport;
  if(!b || !b.active || !(b.targetH > 0) || !(b.height > 0)) return null;
  var h = b.height;
  var cMin = (typeof b._contentMinYRatio === 'number') ? b._contentMinYRatio : 0;
  var cBot = (typeof b._contentBottomRatio === 'number') ? b._contentBottomRatio : 1;
  var yOff = (b.yOffset || 0);
  var botN = (h * 0.95 + yOff) / h;
  var topN = botN - (cBot - cMin) * b.targetH / h;
  return { topN: topN, botN: botN, centerN: (topN + botN) / 2 };
};

/* 實繪車體中心 → 世界米（供統一武器核心 aimY / 命中視覺反算） */
window._vehicleAimWorldY = function(){
  var m = window._vehicleRenderMetrics();
  if(!m) return null;
  var chf = (typeof CHAR_HEIGHT_FACTOR === 'number') ? CHAR_HEIGHT_FACTOR : 0.58;
  var phm = (typeof PLAYER_HEIGHT_M === 'number') ? PLAYER_HEIGHT_M : 1.7;
  return Math.max(0.15, (0.95 - m.centerN) * phm / chf);
};

/* ===== rev-veh-scale-rig:end ===== */
