/* ══════════ compose.js ══════════ */
/* ═══════════════════════════════════════════════════════════════════════════
   STRATA WORLD · 06 · 合成器（編輯器預覽與遊戲執行期共用同一份）
   back = 玩家/載具之下的所有層；front = 玩家/載具之上的所有層。
   一切以世界公尺定位，跨節點連續，沒有任何黑畫面切換。
   ═══════════════════════════════════════════════════════════════════════════ */
(function (G) {
  'use strict';
  var C = G.STRATA_CONST, K = G.STRATA_KIT, GEO = C.GEO, SM = G.SceneModel;
  if(!SM) throw new Error('SceneModel must load before editor composer');
  var GT = GEO.GT, WALK = GEO.WALK, NEAR = GEO.NEAR, HERO_X = GEO.HERO_X;
  var S_FAR = GEO.S_FAR, S_NEAR = GEO.S_NEAR, S_FORE = GEO.S_FORE;
  var PERSP_K = GEO.PERSP_K, FLAT = GEO.FLAT_SQUASH;

  var _wcMap = {}, _wpMap = {}, _rowsMap = {}, _idx = null, _idxRoute = null;

  function mkCanvas(w, h) {
    if (G.__strataMakeCanvas) return G.__strataMakeCanvas(w, h);
    if (typeof document !== 'undefined') { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    return null;
  }
  function buildIndex(route) {
    if (_idxRoute === route && _idx) return _idx;
    var walls = [], gnds = [], frames = [], props = [], flats = [], fores = [], lamps = [];
    for (var i = 0; i < route.els.length; i++) {
      var e = route.els[i];
      if (e.t === 'wall') walls.push(e);
      else if (e.t === 'ground') gnds.push(e);
      else if (e.t === 'frame') frames.push(e);
      else if (e.t === 'prop') props.push(e);
      else if (e.t === 'flat') flats.push(e);
      else if (e.t === 'fore') fores.push(e);
      else if (e.t === 'lamp') lamps.push(e);
    }
    _idx = { walls: walls, gnds: gnds, frames: frames, props: props, flats: flats, fores: fores, lamps: lamps };
    _idxRoute = route; return _idx;
  }
  function wallH(idx, x) {
    var m = 0;
    for (var i = 0; i < idx.walls.length; i++) {
      var w = idx.walls[i]; if (w.a === 'wall_fence') continue;
      if (x >= w.x0 && x <= w.x1) { var t = (x - w.x0) / Math.max(.001, w.x1 - w.x0); var h = w.h + (w.h1 - w.h) * t; if (h > m) m = h; }
    }
    return m;
  }
  /* 所有前景間距都以世界公尺表示；渲染、命中框與編輯器共用此契約。 */
  function foreStep(fo, m) {
    if (!m) return 0;
    var w = Math.max(.05, m.w || 1);
    if (m.jm > 0) return Math.max(.05, w - m.jm);
    if (m.pl) {
      if (fo.mode === 'continuous' || !(fo.step > 0)) return Math.max(.05, w - (m.ov || 0));
      return Math.max(.05, fo.step);
    }
    return Math.max(.05, w - (m.ov || 0));
  }
  /* 單一實際尺寸紋理磚。createPattern 由瀏覽器連續填充，避免逐片取整閃縫。 */
  function wallTile(id, im, m, k) {
    var w = Math.max(2, Math.round(m.w * k)), h = Math.max(2, Math.round(m.h * k));
    var key = id + '@' + w + 'x' + h;
    if (_wpMap[key]) return _wpMap[key];
    var cv = mkCanvas(w, h); if (!cv) return null;
    var cx = cv.getContext('2d');
    cx.imageSmoothingEnabled = true;
    cx.drawImage(im, 0, 0, im.width || im._sw, im.height || im._sh, 0, 0, w, h);
    _wpMap[key] = cv; return cv;
  }
  function rowsFor(H) {
    var key = H + '';
    if (_rowsMap[key]) return _rowsMap[key];
    var gtY = GT * H, span = H - gtY;
    var step = Math.max(1, Math.ceil(span / 96));
    var arr = [], pzMax = 1 / (1 - PERSP_K);
    for (var y = Math.floor(gtY); y < H; y += step) {
      var d = Math.max(0, (y - gtY) / span), d2 = Math.min(1, Math.max(0, (y + step - gtY) / span));
      var pz = 1 / (1 - PERSP_K * d), pz2 = 1 / (1 - PERSP_K * d2);
      arr.push({ y: y, h: step, d: d, s: GEO.scaleAt(d), v: (pz - 1) / (pzMax - 1), v2: (pz2 - 1) / (pzMax - 1) });
    }
    _rowsMap[key] = arr; return arr;
  }
  /* 元素依 x 排序 → 二分搜尋可視區間，避免每幀掃描整條路線 */
  function lb(arr, x) {
    var lo = 0, hi = arr.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (arr[mid].x < x) lo = mid + 1; else hi = mid; }
    return lo;
  }
  function nodeAt(route, x) {
    var ns = route.nodes;
    for (var i = 0; i < ns.length; i++) if (x >= ns[i].x0 && x < ns[i].x1) return ns[i];
    return x < ns[0].x0 ? ns[0] : ns[ns.length - 1];
  }
  function envAt(route, x) {
    var n = nodeAt(route, x), a = n.env, b = a, t = 0, BL = 3.5;
    var i = route.nodes.indexOf(n);
    if (x - n.x0 < BL && i > 0) { b = route.nodes[i - 1].env; t = 1 - (x - n.x0) / BL; }
    else if (n.x1 - x < BL && i < route.nodes.length - 1) { b = route.nodes[i + 1].env; t = 1 - (n.x1 - x) / BL; }
    return { a: a, b: b, t: Math.max(0, Math.min(1, t)) * .999, node: n };
  }

  /* 貼地貼花的尺寸深度各自不同，執行期只投影可見命令；水平速度仍與地面統一。 */
  function drawFlats(back, o) {
    var W = o.W, H = o.H, x = o.x, route = o.route, A = o.A, M = o.M;
    if (!route || !A || !M) return;
    var ppm = GEO.ppmOf(H), ppmS = GEO.ppmSizeOf(H), heroPx = HERO_X * W;
    var idx = buildIndex(route), wl = x - heroPx / (ppm * SM.worldScrollScale), wr = wl + W / (ppm * SM.worldScrollScale);
    function sx(wx) { return heroPx + (wx - x) * ppm * SM.worldScrollScale; }
    var fLo = lb(idx.flats, wl - 5), fHi = Math.min(idx.flats.length, lb(idx.flats, wr + 5) + 1);
    for (var i = fLo; i < fHi; i++) {
      var fl = idx.flats[i], fa = A[fl.a], fm = M[fl.a]; if (!fa || !fm) continue;
      var s = GEO.scaleAt(fl.d), k = ppmS * s;
      var fx = sx(fl.x); if (fx < -200 || fx > W + 200) continue;
      var fw = fm.w * k, fh = fm.h * k * FLAT, fy = GEO.yOf(fl.d) * H;
      back.drawImage(fa, 0, 0, fa.width || fa._sw, fa.height || fa._sh, fx - fw / 2, fy - fh / 2, fw, fh);
    }
  }

  function drawBands(back, o, env, kind) {
    var W = o.W, H = o.H, x = o.x, A = o.A, M = o.M;
    var ppm = GEO.ppmOf(H), gtY = GT * H, reg = C.REG[o.route.region];
    function band(list, p, alpha, hazeA) {
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var im = A[list[i]], mm = M[list[i]]; if (!im || !mm) continue;
        var iw = im.width || im._sw, ih = im.height || im._sh;
        var hPx = Math.max(8, mm.hf * H), wPx = hPx * (iw / ih);
        var off = -((x * ppm * p) % wPx); if (off > 0) off -= wPx;
        var y = gtY - hPx + 1;
        back.globalAlpha = alpha;
        for (var dx = off; dx < W; dx += wPx) back.drawImage(im, 0, 0, iw, ih, Math.round(dx), y, Math.ceil(wPx) + 1, hPx);
        if (hazeA > 0) {
          var hg = back.createLinearGradient(0, y, 0, gtY);
          hg.addColorStop(0, K.al(reg.haze, 0));
          hg.addColorStop(.55, K.al(reg.haze, hazeA * alpha * .45));
          hg.addColorStop(1, K.al(reg.haze, hazeA * alpha));
          back.fillStyle = hg; back.fillRect(0, y, W, hPx);
        }
        back.globalAlpha = 1;
      }
    }
    var p = SM.worldScrollScale, haze = kind === 'vista' ? .30 : .17;
    var a = env.a[kind], b = env.b[kind];
    if ((a || []).join(',') === (b || []).join(',')) { band(a, p, 1, haze); return; }
    band(a, p, 1 - env.t, haze);
    if (env.t > .01) band(b, p, env.t, haze);
  }

  function paint(back, front, o) {
    var W = o.W, H = o.H, x = o.x, route = o.route, A = o.A, M = o.M, t = o.t || 0;
    if (!route || !A || !W || !H) return;
    var L = o.layers || {};
    var nearCtx = o.nearCtx || front;
    function on(k) { return L[k] !== false; }
    /* ppm＝位置換算（事件對齊）；ppmS＝尺寸換算（對齊人偶視覺高）。兩者不可互換。 */
    var ppm = GEO.ppmOf(H), ppmS = GEO.ppmSizeOf(H), gtY = GT * H, walkY = WALK * H, nearY = NEAR * H;
    /* 離屏快取可擴寬，但世界投影仍使用原視窗錨點與統一水平速度。 */
    var heroPx = o.heroPx == null ? HERO_X * W : o.heroPx;
    var idx = buildIndex(route);
    var kFar = ppmS * S_FAR, kFarP = ppm * SM.worldScrollScale;   /* 尺寸保留深度；水平裁剪與世界平移統一。 */
    function sx(wx) { return heroPx + (wx - x) * ppm * SM.worldScrollScale; }
    /* 牆體、地面與景物共用同一世界水平投影。 */
    var env = o.envOverride || envAt(route, x + (W * .5 - heroPx) / ppm);
    var reg = C.REG[route.region], pal = reg.pal;

    back.clearRect(0, 0, W, H);
    front.clearRect(0, 0, W, H);
    nearCtx.clearRect(0, 0, W, H);
    back.imageSmoothingEnabled = true; front.imageSmoothingEnabled = true;

    /* ── 1. 天穹：全幅拉伸，永遠補滿頂部 ── */
    if (on('sky')) {
      var sa = A[env.a.sky], sb = A[env.b.sky], sameSky = env.a.sky === env.b.sky;
      if (sa) { back.globalAlpha = sameSky ? 1 : 1 - env.t; back.drawImage(sa, 0, 0, sa.width || sa._sw, sa.height || sa._sh, 0, 0, W, H); back.globalAlpha = 1; }
      else { back.fillStyle = '#0d0b0a'; back.fillRect(0, 0, W, H); }
      if (!sameSky && env.t > .01 && sb) { back.globalAlpha = env.t; back.drawImage(sb, 0, 0, sb.width || sb._sw, sb.height || sb._sh, 0, 0, W, H); back.globalAlpha = 1; }
    } else if (!o.transparentBase) { back.fillStyle = '#0b0a09'; back.fillRect(0, 0, W, H); }

    /* ── 2/3. 遠景 + 中遠景：低成本共享命令；交叉溶接不在離屏快取中凍結。 ── */
    if (on('vista')) drawBands(back, o, env, 'vista');
    if (on('far')) drawBands(back, o, env, 'far');

    /* ── 4. 垂直墙面（含開口挖穿）── */
    var wl = x - heroPx / kFarP, wr = wl + W / kFarP;
    var visWalls = [], visFrames = [];
    var i, e;
    for (i = 0; i < idx.walls.length; i++) { e = idx.walls[i]; if (e.x1 > wl - 2 && e.x0 < wr + 2) visWalls.push(e); }
    for (i = 0; i < idx.frames.length; i++) { e = idx.frames[i]; if (e.x > wl - 4 && e.x < wr + 4) visFrames.push(e); }

    if (on('wall') && visWalls.length) {
      var ck = W + 'x' + H, slot = _wcMap[ck];
      if (!slot) { var ncv = mkCanvas(W, H); slot = _wcMap[ck] = { cv: ncv, cx: ncv ? ncv.getContext('2d') : null }; }
      var _wc = slot.cv, wc = slot.cx;
      if (wc) {
        wc.clearRect(0, 0, W, H);
        for (i = 0; i < visWalls.length; i++) {
          var w = visWalls[i], tile = A[w.a], tm = M[w.a]; if (!tile || !tm) continue;
          var d0 = sx(w.x0), d1 = sx(w.x1);
          var ramp = Math.abs(w.h1 - w.h) > .02;
          var wh0 = Math.min(w.h, tm.h), wh1 = Math.min(w.h1, tm.h);
          var top0 = gtY - wh0 * kFar, top1 = gtY - wh1 * kFar;
          /* 室內屋頂：開闊地不補 ceiling；a/b 環境在過渡區依 env.t 交叉溶接。 */
          if (w.cl && on('ceiling')) {
            var topY = gtY - (ramp ? Math.min(wh0, wh1) : Math.max(wh0, wh1)) * kFar;
            var cx0 = Math.max(-2, d0), cx1 = Math.min(W + 2, d1);
            function drawCeil(cim, alpha) {
              if (!cim || alpha <= 0 || topY <= 0 || cx1 <= cx0) return;
              wc.save(); wc.globalAlpha = alpha;
              wc.drawImage(cim, 0, 0, cim.width || cim._sw, cim.height || cim._sh, cx0, 0, cx1 - cx0, topY + 1);
              wc.restore();
            }
            drawCeil(env.a.ceil ? (A[env.a.ceil] || A['sky_hall']) : null, env.b.ceil !== env.a.ceil ? 1 - env.t : 1);
            if (env.t > .01 && env.b.ceil !== env.a.ceil) drawCeil(env.b.ceil ? (A[env.b.ceil] || A['sky_hall']) : null, env.t);
          }
          if (!on('wallBody')) continue;
          /* 牆身是一個連續多邊形：先填不透明基底，再以同一 pattern 填紋理。
             不再逐片 Math.round / +1px，也不再將斜牆拆成 3px 取樣條。 */
          wc.beginPath(); wc.moveTo(d0, top0); wc.lineTo(d1, top1);
          wc.lineTo(d1, gtY + 1); wc.lineTo(d0, gtY + 1); wc.closePath();
          if (!tm.al) { wc.fillStyle = tm.base || '#5a5248'; wc.fill(); }
          var wtc = wallTile(w.a, tile, tm, kFar);
          if (wtc) {
            var pat = wc.createPattern(wtc, 'repeat');
            if (pat) {
              wc.save(); wc.clip(); wc.translate(d0, gtY - wtc.height);
              wc.fillStyle = pat;
              wc.fillRect(Math.max(-2, d0) - d0, 0, Math.min(W + 2, d1) - Math.max(-2, d0), wtc.height + 2);
              wc.restore();
            }
          }
          /* 壓頂沿真實牆頂繪製；斜牆也只是同一條連續邊，不產生逐幀抖動。 */
          var capH = Math.max(2, .10 * kFar);
          wc.save(); wc.lineCap = 'butt'; wc.lineWidth = capH;
          wc.strokeStyle = K.al(K.sh(tm.base || '#5a5248', .30), tm.al ? .45 : .85);
          wc.beginPath(); wc.moveTo(d0, top0); wc.lineTo(d1, top1); wc.stroke();
          wc.restore();
          /* 端 faces：全高前景截面會遮住開闊界面的硬邊，這裡只保留接觸陰影。 */
          var hL = wallH(idx, w.x0 - .25), hR = wallH(idx, w.x1 + .25);
          if (hL < wh0 - .15 && d0 > -20 && d0 < W + 20) {
            var eW = Math.max(3, .16 * kFar);
            var gL = wc.createLinearGradient(d0, 0, d0 + eW, 0);
            gL.addColorStop(0, K.al('#000', .55)); gL.addColorStop(1, K.al('#000', 0));
            wc.fillStyle = gL; wc.fillRect(d0, top0, eW, wh0 * kFar);
            wc.fillStyle = K.al(K.sh(tm.base || '#5a5248', .42), .5); wc.fillRect(d0 - 1, top0, 2, wh0 * kFar);
          }
          if (hR < wh1 - .15 && d1 > -20 && d1 < W + 20) {
            var eW2 = Math.max(3, .16 * kFar);
            var gR = wc.createLinearGradient(d1 - eW2, 0, d1, 0);
            gR.addColorStop(0, K.al('#000', 0)); gR.addColorStop(1, K.al('#000', .55));
            wc.fillStyle = gR; wc.fillRect(d1 - eW2, top1, eW2, wh1 * kFar);
          }
        }
        /* 開口框也先畫進牆體離屏層；接著統一挖空，避免框素材的不透明窗心重新封住洞口。 */
        if (on('wallBody')) for (i = 0; i < visFrames.length; i++) {
          var f2 = visFrames[i], fa = A[f2.a], fm2 = M[f2.a]; if (!fa || !fm2) continue;
          var fw2 = fm2.w * kFar, fh2 = fm2.h * kFar;
          var fx2 = sx(f2.x) - fw2 / 2, fy2 = gtY - (fm2.y + fm2.h) * kFar;
          if (fx2 > W || fx2 + fw2 < 0) continue;
          wc.drawImage(fa, 0, 0, fa.width || fa._sw, fa.height || fa._sh, fx2, fy2, fw2, fh2);
        }
        /* 牆體與框體完成後才挖開口；背景層因此能真正穿過窗洞／門洞。 */
        wc.globalCompositeOperation = 'destination-out';
        for (i = 0; i < visFrames.length; i++) {
          var f = visFrames[i], fm = M[f.a]; if (!fm || !fm.cut) continue;
          var fw = fm.w * kFar, fh = fm.h * kFar;
          var fx = sx(f.x) - fw / 2, fy = gtY - (fm.y + fm.h) * kFar;
          var cx = fx + fm.cut.x * fw, cy = fy + fm.cut.y * fh, cw = fm.cut.w * fw, ch = fm.cut.h * fh;
          wc.fillStyle = '#000';
          if (fm.cut.arch) {
            wc.beginPath(); wc.moveTo(cx, cy + ch); wc.lineTo(cx, cy + ch * .45);
            wc.quadraticCurveTo(cx + cw / 2, cy - ch * .12, cx + cw, cy + ch * .45); wc.lineTo(cx + cw, cy + ch); wc.closePath(); wc.fill();
          } else if (fm.cut.jag) {
            wc.beginPath();
            for (var q = 0; q <= 16; q++) {
              var a = q / 16 * 6.2832, rj = .5 + .07 * Math.sin(q * 2.7 + f.x);
              var jx = cx + cw / 2 + Math.cos(a) * cw * rj, jy = cy + ch / 2 + Math.sin(a) * ch * rj;
              if (q === 0) wc.moveTo(jx, jy); else wc.lineTo(jx, jy);
            }
            wc.closePath(); wc.fill();
          } else wc.fillRect(cx, cy, cw, ch);
        }
        wc.globalCompositeOperation = 'source-over';
        back.drawImage(_wc, 0, 0);
      }
    }
    var pLo = lb(idx.props, wl - 9), pHi = Math.min(idx.props.length, lb(idx.props, wr + 9) + 1);
    /* 遠景本體先於地面；入土部分由後面的透視地面自然遮住。 */
    if (on('prop') && on('propFar')) {
      for (i = pLo; i < pHi; i++) {
        var fp = idx.props[i];
        if (fp.d === 'far' && !(fp.combatCover && G.CoverSystem)) drawProp(back, fp, false, 'skip');
      }
    }

    /* ── 5. 水平地面：透視平面，紋理向右斜 45° ── */
    if (on('ground')) {
      var rows = rowsFor(H);
      var gtop = x - heroPx / (ppm * SM.worldScrollScale), gbot = gtop + W / (ppm * SM.worldScrollScale);
      var vg = [];
      for (i = 0; i < idx.gnds.length; i++) { e = idx.gnds[i]; if (e.x1 > gtop - 2 && e.x0 < gbot + 2) vg.push(e); }
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r], k = ppmS * SM.worldScrollScale, kp = ppm * SM.worldScrollScale;
        for (i = 0; i < vg.length; i++) {
          var gs = vg[i], gt2 = A[gs.a], gm = M[gs.a]; if (!gt2 || !gm) continue;
          var giw = gt2.width || gt2._sw, gih = gt2.height || gt2._sh;
          var twPx = gm.w * k, endX = Math.min(W, sx(gs.x1));
          if (endX <= 0) continue;
          var sy3 = (row.v * gih * 1.35) % gih, sh3 = Math.max(1, (row.v2 - row.v) * gih * 1.35);
          if (sy3 + sh3 > gih) sh3 = gih - sy3;
          var wl2 = x + (0 - heroPx) / kp;
          var n0b = Math.floor((wl2 - gs.x0) / gm.w);
          for (var n2 = n0b; ; n2++) {
            var dx2 = sx(gs.x0 + n2 * gm.w);
            if (dx2 >= endX) break;
            if (dx2 + twPx < 0) continue;
            back.drawImage(gt2, 0, sy3, giw, sh3, Math.floor(dx2), row.y, Math.ceil(twPx) + 1, row.h);
          }
        }
      }
      /* 遠端接縫陰影 */
      var gsh = back.createLinearGradient(0, gtY, 0, gtY + Math.max(4, H * .022));
      gsh.addColorStop(0, K.al('#000', .55)); gsh.addColorStop(1, K.al('#000', 0));
      back.fillStyle = gsh; back.fillRect(0, gtY, W, Math.max(4, H * .022));
    }

    /* ── 6. 貼地貼花：尺寸深度各自不同，水平投影與地面統一。 ── */
    if (on('flat')) drawFlats(back, o);

    /* ── 7. 景物：位置與接觸來自 SceneModel，遮蔽由實際繪製順序完成 ── */
    function drawPropShadow(c, p, pm, pw, ph, cx4) {
      if (p.y || p.sink) return;
      var model = SM.compileProp(p, pm, GEO, H, ph);
      c.save(); c.globalAlpha = .38;
      K.ell(c, cx4, model.supportY + Math.max(1, ph * .012), pw * .52, Math.max(2, pw * .055), '#000');
      c.restore();
    }
    function drawProp(c, p, forceFront, shadowMode) {
      var pa = A[p.a], pm = M[p.a]; if (!pa || !pm) return;
      var isNear = p.d === 'near';
      if (!!forceFront !== isNear) return;
      var planeDef = SM.plane(GEO, p.d), k4 = ppmS * planeDef.scale;
      var pw = pm.w * k4, ph = pm.h * k4;
      var cx4 = SM.projectX(planeDef, p.x, x, heroPx, ppm);
      if (cx4 + pw / 2 < -40 || cx4 - pw / 2 > W + 40) return;
      var mode = shadowMode || o.propShadowMode;
      if (mode === 'only') { drawPropShadow(c, p, pm, pw, ph, cx4); return; }
      if (mode !== 'skip') drawPropShadow(c, p, pm, pw, ph, cx4);
      var model = SM.compileProp(p, pm, GEO, H, ph);
      c.save();
      if (p.flip) { c.translate(cx4, 0); c.scale(-1, 1); c.translate(-cx4, 0); }
      c.drawImage(pa, 0, 0, pa.width || pa._sw, pa.height || pa._sh, cx4 - pw / 2, model.top, pw, ph);
      c.restore();
    }
    if (on('prop') && on('propFar')) {
      for (i = pLo; i < pHi; i++) {
        var sp = idx.props[i];
        if (sp.d === 'far') drawPropShadow(back, sp, M[sp.a], M[sp.a].w * ppmS * S_FAR, M[sp.a].h * ppmS * S_FAR, SM.projectX(SM.plane(GEO, 'far'), sp.x, x, heroPx, ppm));
      }
    }
    if (on('prop') && on('propWalk')) {
      for (i = pLo; i < pHi; i++) {
        var bp = idx.props[i]; if (bp.d !== 'walk') continue;
        drawProp(back, bp, false);
      }
    }
    /* 吊頂燈 */
    if (on('prop') && on('lamp')) {
      for (i = 0; i < idx.lamps.length; i++) {
        var lp = idx.lamps[i], la = A[lp.a], lm = M[lp.a]; if (!la || !lm) continue;
        var lx = sx(lp.x); if (lx < -120 || lx > W + 120) continue;
        var lw = lm.w * kFar, lh = lm.h * kFar;
        back.drawImage(la, 0, 0, la.width || la._sw, la.height || la._sh, lx - lw / 2, H * .04, lw, lh);
      }
    }

    /* ── 8. 玩家之前的近景 ── */
    if (on('near') && on('propNear')) for (i = pLo; i < pHi; i++) if (idx.props[i].d === 'near') drawProp(nearCtx, idx.props[i], true);

    /* ── 9. 前景：貼視窗下緣 + 自然裁切（載具下調也不浮空） ── */
    if (on('fore')) {
      var kF = ppmS * S_FORE, foreBase = H * (1 + GEO.FORE_CROP);
      var kFP = ppm * SM.worldScrollScale, fwl = x - heroPx / kFP, fwr = fwl + W / kFP;
      for (i = 0; i < idx.fores.length; i++) {
        var fo = idx.fores[i];
        var fim = A[fo.a], fmm = M[fo.a]; if (!fim || !fmm) continue;
        var fw4 = fmm.w * kF, fh4 = fmm.h * kF;
        if (fo.x1 < fwl - 3 || fo.x0 > fwr + 3) continue;
        /* join：接口固定重合；pile：完整堆體可連續重合，也可按 step 離散成堆。
           不再強制把間距壓成條帶，也不以端點 alpha 羽化掩蓋裁切。 */
        var stp = foreStep(fo, fmm);
        var n0c = Math.floor((fwl - fo.x0) / stp); if (n0c < 0) n0c = 0;
        for (var n3 = n0c; ; n3++) {
          var wx3 = fo.x0 + n3 * stp; if (wx3 > fo.x1 + .0001) break;
          var dx3 = sx(wx3);
          if (dx3 + fw4 / 2 < 0) continue;
          if (dx3 - fw4 / 2 > W) break;
          front.drawImage(fim, 0, 0, fim.width || fim._sw, fim.height || fim._sh, dx3 - fw4 / 2, foreBase - fh4, fw4, fh4);
        }
      }
    }

    /* ── 10. 氛圍只作用於場景，不覆蓋玩家、載員或載具。
       實體近景仍在 front；光、暗角與調色統一沉到 back。 ── */
    if (on('atmos')) {
      /* 窗光柱 */
      if (on('light') && (on('wall') || o.lightOnly) && env.a.sky !== 'sky_under') {
        back.save(); back.globalCompositeOperation = 'lighter';
        for (i = 0; i < visFrames.length; i++) {
          var f3 = visFrames[i], fm4 = M[f3.a]; if (!fm4 || fm4.it || fm4.dk || !fm4.cut) continue;
          var fw5 = fm4.w * kFar, fh5 = fm4.h * kFar;
          var fx5 = sx(f3.x) - fw5 / 2, fy5 = gtY - (fm4.y + fm4.h) * kFar;
          var cx5 = fx5 + fm4.cut.x * fw5, cy5 = fy5 + fm4.cut.y * fh5, cw5 = fm4.cut.w * fw5, ch5 = fm4.cut.h * fh5;
          if (cx5 > W + 60 || cx5 + cw5 < -60) continue;
          var spread = cw5 * 1.5, drop = walkY + H * .02;
          var g5 = back.createLinearGradient(0, cy5, 0, drop);
          g5.addColorStop(0, K.al(reg.light, reg.lightA)); g5.addColorStop(1, K.al(reg.light, 0));
          back.fillStyle = g5;
          back.beginPath(); back.moveTo(cx5, cy5); back.lineTo(cx5 + cw5, cy5);
          back.lineTo(cx5 + cw5 + spread * .9, drop); back.lineTo(cx5 + spread * .35, drop); back.closePath(); back.fill();
        }
        back.restore();
      }
      /* 暗角與區域調色只依視窗／tier，執行期可整幅快取。 */
      if (on('vignette')) {
        var vg2 = back.createRadialGradient(W * .42, H * .48, Math.min(W, H) * .28, W * .5, H * .5, Math.max(W, H) * .78);
        vg2.addColorStop(0, 'rgba(0,0,0,0)'); vg2.addColorStop(1, 'rgba(0,0,0,' + (o.tier === 2 ? .62 : .48) + ')');
        back.fillStyle = vg2; back.fillRect(0, 0, W, H);
      }
      if (on('grade')) {
        back.save(); back.globalCompositeOperation = 'overlay'; back.globalAlpha = o.tier === 2 ? .20 : .13;
        var gg = back.createLinearGradient(0, 0, 0, H);
        gg.addColorStop(0, pal.cyan); gg.addColorStop(.52, pal.iron); gg.addColorStop(1, pal.key);
        back.fillStyle = gg; back.fillRect(0, 0, W, H); back.restore();
        if (o.tier === 2) { back.save(); back.globalAlpha = .10; back.fillStyle = '#1a0508'; back.fillRect(0, 0, W, H); back.restore(); }
      }
    }
    return { env: env, node: env.node, ppm: ppm };
  }

  /* 導引線（編輯器限定） */
  function guides(c, W, H, x, route) {
    var ppm = GEO.ppmOf(H), ppmS = GEO.ppmSizeOf(H), heroPx = HERO_X * W;
    c.save();
    c.font = '600 9px ui-monospace,Menlo,Consolas,monospace'; c.textBaseline = 'middle';
    var lines = [[GT, '#b6f24a', '地面上邊緣 0.860'], [WALK, '#e8a33d', '玩家腳底／載具 0.950'], [NEAR, '#3fd0e8', '近景 0.965']];
    for (var i = 0; i < lines.length; i++) {
      var y = lines[i][0] * H;
      c.strokeStyle = K.al(lines[i][1], .75); c.lineWidth = 1; c.setLineDash([5, 4]);
      c.beginPath(); c.moveTo(0, y + .5); c.lineTo(W, y + .5); c.stroke(); c.setLineDash([]);
      c.fillStyle = K.al('#0b0a09', .8); c.fillRect(4, y - 7, c.measureText(lines[i][2]).width + 8, 13);
      c.fillStyle = lines[i][1]; c.fillText(lines[i][2], 8, y);
    }
    /* 公尺網格 */
    var s = 1, k = ppm;   /* 公尺網格＝位置換算 */
    var wl = x - heroPx / k;
    var n0 = Math.floor(wl);
    c.strokeStyle = K.al('#e8a33d', .18);
    for (var n = n0; ; n++) {
      var dx = heroPx + (n - x) * k; if (dx > W) break;
      if (dx < 0) continue;
      c.beginPath(); c.moveTo(dx + .5, GT * H); c.lineTo(dx + .5, H); c.stroke();
      if (n % 5 === 0) { c.fillStyle = K.al('#e8a33d', .55); c.fillText(n + 'm', dx + 3, H - 8); }
    }
    c.strokeStyle = K.al('#ff4d9d', .5); c.beginPath(); c.moveTo(heroPx + .5, 0); c.lineTo(heroPx + .5, H); c.stroke();
    c.restore();
    puppet(c, W, H, false);
  }

  /* ── 人偶比例參考 ─────────────────────────────────────────────────────────
     遊戲人偶：腳底 0.95H、視覺高 0.684828H（＝1.7 m）、中心 x = 0.25W。
     方塊輪廓只存在於人偶本身；這裡畫它是為了讓構圖有正確的量尺依據。
     outline=true → 編輯器：虛線外框＋量尺，不填色，避免被誤認為素材。
     outline=false → QA：實心方塊人偶，直接判斷遮擋與比例。 */
  function puppet(c, W, H, solid) {
    var hP = GEO.PUPPET_H * H, feet = GEO.FEET * H, cx = GEO.HERO_X * W;
    var top = feet - hP;
    /* 方塊人偶的節塊比例（頭 / 軀幹 / 腿），以 1.7 m 為 1 */
    var headH = hP * .155, torsoH = hP * .400, legH = hP - headH - torsoH;
    var bw = hP * .290, hw = hP * .215;
    var blocks = [
      [cx - hw / 2, top, hw, headH],                              // 頭＋盔
      [cx - bw / 2, top + headH, bw, torsoH],                     // 軀幹＋裝備
      [cx - bw / 2, top + headH + torsoH, bw * .42, legH],        // 左腿
      [cx + bw * .08, top + headH + torsoH, bw * .42, legH]       // 右腿
    ];
    c.save();
    if (solid) {
      c.globalAlpha = .92;
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        c.fillStyle = i === 0 ? '#6d6a52' : (i === 1 ? '#4a4f3a' : '#3c4030');
        c.fillRect(b[0], b[1], b[2], b[3]);
        c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1; c.strokeRect(b[0] + .5, b[1] + .5, b[2] - 1, b[3] - 1);
      }
    } else {
      c.setLineDash([4, 3]); c.lineWidth = 1;
      c.strokeStyle = K.al('#ff4d9d', .85);
      c.strokeRect(cx - bw / 2 + .5, top + .5, bw, hP);
      c.strokeStyle = K.al('#ff4d9d', .38);
      c.beginPath();
      c.moveTo(cx - bw / 2, top + headH); c.lineTo(cx + bw / 2, top + headH);
      c.moveTo(cx - bw / 2, top + headH + torsoH); c.lineTo(cx + bw / 2, top + headH + torsoH);
      c.stroke(); c.setLineDash([]);
      var lbl = '人偶 1.7m = ' + (GEO.PUPPET_H * 100).toFixed(1) + '%H';
      c.font = '600 9px ui-monospace,Menlo,Consolas,monospace'; c.textBaseline = 'middle';
      var tw = c.measureText(lbl).width + 8;
      c.fillStyle = K.al('#0b0a09', .82); c.fillRect(cx + bw / 2 + 4, top + 2, tw, 13);
      c.fillStyle = '#ff4d9d'; c.fillText(lbl, cx + bw / 2 + 8, top + 8.5);
    }
    c.restore();
  }

  G.STRATA_RENDER = {
    paint: paint, bands: drawBands, flats: drawFlats, rowsFor: rowsFor,
    guides: guides, puppet: puppet, nodeAt: nodeAt, envAt: envAt, buildIndex: buildIndex, wallH: wallH, foreStep: foreStep,
    invalidate: function () { _idx = null; _idxRoute = null; _wcMap = {}; _wpMap = {}; _rowsMap = {}; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
